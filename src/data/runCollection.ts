import * as vscode from 'vscode';
import * as crypto from 'crypto';
import * as vm from 'vm';
import { HttpClientConfig, HttpResponse, KangposCollection, KangposRequest, KV, RunAssertResult, RunResult } from '../types';
import { evaluateAsserts } from '../utils/asserts';
import { sendRequest } from '../utils/http';
import { deepClone, interpolateVars, normalizeRequest } from '../utils/utils';
import { store } from './store';

export function httpClientConfig(): HttpClientConfig {
  const cfg = vscode.workspace.getConfiguration('kangpos');
  return {
    timeout: cfg.get<number>('requestTimeout', 0),
    followRedirects: cfg.get<boolean>('followRedirects', true),
    maxRedirects: cfg.get<number>('maxRedirects', 10),
    verifySsl: cfg.get<boolean>('verifySsl', true),
    proxy: cfg.get<string>('proxy', '') || '',
    manageCookies: cfg.get<boolean>('manageCookies', true)
  };
}

export function applyCollectionDefaults(req: KangposRequest, collection?: KangposCollection): KangposRequest {
  const merged = normalizeRequest(deepClone(req), req._id);
  if (!collection) return merged;

  // Inherit baseUrl if request url is relative
  if (collection.baseUrl && merged.url && !/^https?:\/\//i.test(merged.url) && !merged.url.startsWith('{{')) {
    const base = collection.baseUrl.replace(/\/+$/, '');
    const suffix = merged.url.startsWith('/') ? merged.url : '/' + merged.url;
    merged.url = base + suffix;
  }

  // Merge collection headers (request headers take precedence case-insensitively)
  if (collection.headers && collection.headers.length > 0) {
    const existing = new Set(merged.headers.filter(h => !h.disabled && h.name).map(h => h.name.toLowerCase()));
    const inherited: KV[] = [];
    for (const h of collection.headers) {
      if (!h.disabled && h.name && !existing.has(h.name.toLowerCase())) {
        inherited.push({ ...h });
      }
    }
    merged.headers = [...inherited, ...merged.headers];
  }

  // Inherit collection auth when request auth is 'inherit'
  if (merged.auth.type === 'inherit' && collection.auth && collection.auth.type !== 'inherit') {
    merged.auth = deepClone(collection.auth);
  }

  return merged;
}

export function resolveRequest(req: KangposRequest, vars: Record<string, string>): KangposRequest {
  const resolved = normalizeRequest(deepClone(req), req._id);
  resolved.url = interpolateVars(resolved.url || '', vars);
  resolved.name = interpolateVars(resolved.name || '', vars);
  resolved.headers = (resolved.headers || []).map(h => ({
    ...h,
    name: interpolateVars(h.name, vars),
    value: interpolateVars(h.value, vars)
  }));
  resolved.pathParams = (resolved.pathParams || []).map(p => ({
    ...p,
    name: interpolateVars(p.name, vars),
    value: interpolateVars(p.value, vars)
  }));
  if (resolved.auth) {
    resolved.auth.basic = {
      username: interpolateVars(resolved.auth.basic.username, vars),
      password: interpolateVars(resolved.auth.basic.password, vars)
    };
    resolved.auth.bearer = {
      token: interpolateVars(resolved.auth.bearer.token, vars),
      prefix: resolved.auth.bearer.prefix !== undefined ? interpolateVars(resolved.auth.bearer.prefix, vars) : 'Bearer'
    };
    resolved.auth.apikey = {
      key: interpolateVars(resolved.auth.apikey.key, vars),
      value: interpolateVars(resolved.auth.apikey.value, vars),
      in: resolved.auth.apikey.in
    };
    resolved.auth.oauth2 = {
      ...resolved.auth.oauth2,
      tokenUrl: interpolateVars(resolved.auth.oauth2.tokenUrl, vars),
      clientId: interpolateVars(resolved.auth.oauth2.clientId, vars),
      clientSecret: interpolateVars(resolved.auth.oauth2.clientSecret, vars),
      scope: interpolateVars(resolved.auth.oauth2.scope, vars),
      username: interpolateVars(resolved.auth.oauth2.username, vars),
      password: interpolateVars(resolved.auth.oauth2.password, vars),
      accessToken: interpolateVars(resolved.auth.oauth2.accessToken, vars),
      refreshToken: interpolateVars(resolved.auth.oauth2.refreshToken, vars)
    };
    if (resolved.auth.digest) {
      resolved.auth.digest = {
        username: interpolateVars(resolved.auth.digest.username, vars),
        password: interpolateVars(resolved.auth.digest.password, vars)
      };
    }
  }
  if (resolved.body) {
    resolved.body.raw = interpolateVars(resolved.body.raw, vars);
    resolved.body.form = (resolved.body.form || []).map(f => ({
      ...f,
      name: interpolateVars(f.name, vars),
      value: interpolateVars(f.value, vars)
    }));
    resolved.body.formdata = (resolved.body.formdata || []).map(f => ({
      ...f,
      name: interpolateVars(f.name, vars),
      value: interpolateVars(f.value, vars)
    }));
    resolved.body.graphql = {
      query: interpolateVars(resolved.body.graphql.query, vars),
      variables: interpolateVars(resolved.body.graphql.variables, vars)
    };
  }
  if (resolved.tests) {
    resolved.tests = resolved.tests.map(t => ({
      ...t,
      path: interpolateVars(t.path, vars),
      value: interpolateVars(t.value, vars)
    }));
  }
  return resolved;
}

export interface SendOutcome {
  response?: HttpResponse;
  error?: string;
  tests: RunAssertResult[];
  testPassed: number;
  testFailed: number;
}

export async function sendResolvedRequest(
  original: KangposRequest,
  collectionId: string | undefined,
  onEnvSet?: (name: string, value: string) => void,
  activeEnvId?: string,
  signal?: AbortSignal
): Promise<SendOutcome> {
  const collection = collectionId ? store.getCollection(collectionId) : undefined;
  const vars = store.variablesFor(collectionId);
  const preLogs: RunAssertResult[] = [];
  const working = applyCollectionDefaults(original, collection);

  const applyEnvUpdates = (sets: { name: string; value: string }[], unsets: string[]): void => {
    for (const set of sets) {
      vars[set.name] = set.value;
      if (onEnvSet) onEnvSet(set.name, set.value);
      else if (activeEnvId) store.setVarInto(activeEnvId, set.name, set.value);
    }
    for (const key of unsets) {
      delete vars[key];
      if (!onEnvSet && activeEnvId) store.unsetVarFrom(activeEnvId, key);
    }
  };

  // Run Collection & Request Pre-request scripts
  const preScripts = [collection?.preRequestScript, working.preRequestScript].filter((s): s is string => !!(s && s.trim()));
  for (const scriptCode of preScripts) {
    const preRes = runPreRequestScript(scriptCode, working, vars);
    applyEnvUpdates(preRes.sets, preRes.unsets);
    preLogs.push(...preRes.outcomes);
    preLogs.push(...preRes.logs.map(log => ({ pass: true, name: 'pre-script log', message: log })));
  }

  const resolved = resolveRequest(working, vars);
  const cfg = httpClientConfig();
  const useCookies = resolved.settings?.useCookies !== undefined ? resolved.settings.useCookies : cfg.manageCookies !== false;

  let cookieHeader = '';
  if (useCookies && resolved.url) {
    try {
      const normalized = /^https?:\/\//i.test(resolved.url) ? resolved.url : 'https://' + resolved.url;
      const matching = store.getCookiesForUrl(normalized);
      if (matching.length > 0) {
        cookieHeader = matching.map(c => `${c.name}=${c.value}`).join('; ');
      }
    } catch {
      // ignore invalid URL here; sendRequest will report it
    }
  }

  let response: HttpResponse | undefined;
  let error: string | undefined;
  try {
    response = await sendRequest(resolved, cfg, { signal, cookieHeader: cookieHeader || undefined });
  } catch (e) {
    error = e instanceof Error ? e.message : String(e);
  }

  const outcomes: RunAssertResult[] = [...preLogs];
  let sets: { name: string; value: string }[] = [];
  let unsets: string[] = [];

  if (response) {
    // Store response cookies into Cookie Jar
    if (useCookies) {
      const setCookieHeaders = response.headers.filter(h => h.name.toLowerCase() === 'set-cookie').map(h => h.value);
      if (setCookieHeaders.length > 0) {
        store.saveCookiesFromHeaders(response.sentRequest?.url || resolved.url, setCookieHeaders);
      }
    }

    const result = evaluateAsserts(resolved.tests || [], response, vars);
    outcomes.push(...result.outcomes);
    sets = result.sets;

    const postScripts = [collection?.postResponseScript, resolved.script].filter((s): s is string => !!(s && s.trim()));
    for (const scriptCode of postScripts) {
      const scriptResult = runScript(scriptCode, response, vars);
      outcomes.push(...scriptResult.outcomes);
      sets = sets.concat(scriptResult.sets);
      unsets = unsets.concat(scriptResult.unsets);
      outcomes.push(...scriptResult.logs.map(log => ({ pass: true, name: 'console.log', message: log })));
    }
  }

  applyEnvUpdates(sets, unsets);

  const testPassed = outcomes.filter(o => o.pass).length;
  const testFailed = outcomes.filter(o => !o.pass).length;
  return { response, error, tests: outcomes, testPassed, testFailed };
}

function createExpect(actual: unknown, negated = false) {
  const check = (cond: boolean, msg: string): void => {
    const ok = negated ? !cond : cond;
    if (!ok) throw new Error(negated ? `Expected NOT: ${msg}` : msg);
  };
  const api: Record<string, unknown> = {
    get to() { return api; },
    get be() { return api; },
    get been() { return api; },
    get is() { return api; },
    get that() { return api; },
    get which() { return api; },
    get and() { return api; },
    get has() { return api; },
    get have() { return api; },
    get with() { return api; },
    get at() { return api; },
    get of() { return api; },
    get same() { return api; },
    get not() { return createExpect(actual, !negated); },
    eql(expected: unknown) {
      check(JSON.stringify(actual) === JSON.stringify(expected), `Expected ${JSON.stringify(actual)} to deeply equal ${JSON.stringify(expected)}`);
      return api;
    },
    equal(expected: unknown) {
      check(actual === expected, `Expected ${String(actual)} to equal ${String(expected)}`);
      return api;
    },
    equals(expected: unknown) {
      return (api.equal as (e: unknown) => unknown)(expected);
    },
    a(typeName: string) {
      const t = actual === null ? 'null' : Array.isArray(actual) ? 'array' : typeof actual;
      check(t === typeName.toLowerCase(), `Expected type ${typeName}, got ${t}`);
      return api;
    },
    an(typeName: string) {
      return (api.a as (t: string) => unknown)(typeName);
    },
    include(val: unknown) {
      if (typeof actual === 'string') check(actual.includes(String(val)), `Expected "${actual}" to include "${String(val)}"`);
      else if (Array.isArray(actual)) check(actual.includes(val), `Expected array to include ${JSON.stringify(val)}`);
      else check(false, `Expected value to include ${String(val)}`);
      return api;
    },
    contain(val: unknown) {
      return (api.include as (v: unknown) => unknown)(val);
    },
    property(prop: string, val?: unknown) {
      const has = actual !== null && typeof actual === 'object' && prop in (actual as Record<string, unknown>);
      check(has, `Expected object to have property "${prop}"`);
      if (has && arguments.length > 1) {
        const propVal = (actual as Record<string, unknown>)[prop];
        check(propVal === val, `Expected property "${prop}" to equal ${String(val)}, got ${String(propVal)}`);
      }
      return api;
    },
    lengthOf(n: number) {
      const len = typeof actual === 'string' || Array.isArray(actual) ? actual.length : -1;
      check(len === n, `Expected length ${n}, got ${len}`);
      return api;
    },
    above(n: number) {
      check(Number(actual) > n, `Expected ${String(actual)} to be above ${n}`);
      return api;
    },
    below(n: number) {
      check(Number(actual) < n, `Expected ${String(actual)} to be below ${n}`);
      return api;
    },
    least(n: number) {
      check(Number(actual) >= n, `Expected ${String(actual)} to be at least ${n}`);
      return api;
    },
    most(n: number) {
      check(Number(actual) <= n, `Expected ${String(actual)} to be at most ${n}`);
      return api;
    },
    oneOf(list: unknown[]) {
      check(Array.isArray(list) && list.includes(actual), `Expected ${JSON.stringify(actual)} to be one of ${JSON.stringify(list)}`);
      return api;
    },
    match(re: RegExp) {
      check(re.test(String(actual)), `Expected "${String(actual)}" to match ${String(re)}`);
      return api;
    },
    get true() { check(actual === true, `Expected true, got ${String(actual)}`); return api; },
    get false() { check(actual === false, `Expected false, got ${String(actual)}`); return api; },
    get null() { check(actual === null, `Expected null, got ${String(actual)}`); return api; },
    get undefined() { check(actual === undefined, `Expected undefined, got ${String(actual)}`); return api; },
    get ok() { check(!!actual, `Expected truthy, got ${String(actual)}`); return api; },
    get empty() {
      const isEmpty = actual === '' || (Array.isArray(actual) && actual.length === 0) || (actual !== null && typeof actual === 'object' && Object.keys(actual).length === 0);
      check(isEmpty, `Expected empty value`);
      return api;
    }
  };
  return api;
}

export function runPreRequestScript(
  code: string,
  req: KangposRequest,
  vars: Record<string, string>
): { outcomes: RunAssertResult[]; sets: { name: string; value: string }[]; unsets: string[]; logs: string[] } {
  const outcomes: RunAssertResult[] = [];
  const sets: { name: string; value: string }[] = [];
  const unsets: string[] = [];
  const logs: string[] = [];
  const localVars = { ...vars };

  const setVar = (name: string, value: unknown): void => {
    if (!name) return;
    const str = String(value);
    localVars[name] = str;
    sets.push({ name, value: str });
  };
  const unsetVar = (name: string): void => {
    if (!name) return;
    delete localVars[name];
    unsets.push(name);
  };
  const envApi = {
    get: (name: string) => localVars[name],
    set: setVar,
    unset: unsetVar,
    has: (name: string) => Object.prototype.hasOwnProperty.call(localVars, name)
  };

  const sandbox: Record<string, unknown> = {
    request: {
      get method() { return req.method; },
      set method(v: string) { req.method = v; },
      get url() { return req.url; },
      set url(v: string) { req.url = v; },
      headers: {
        get: (name: string) => req.headers.find(h => !h.disabled && h.name.toLowerCase() === name.toLowerCase())?.value,
        add: (name: string, value: string) => req.headers.push({ name, value: String(value), disabled: false }),
        upsert: (name: string, value: string) => {
          const found = req.headers.find(h => h.name.toLowerCase() === name.toLowerCase());
          if (found) { found.value = String(value); found.disabled = false; }
          else req.headers.push({ name, value: String(value), disabled: false });
        },
        remove: (name: string) => {
          req.headers = req.headers.filter(h => h.name.toLowerCase() !== name.toLowerCase());
        }
      },
      body: req.body
    },
    env: localVars,
    Buffer,
    crypto,
    btoa: (s: string) => Buffer.from(String(s), 'utf8').toString('base64'),
    atob: (s: string) => Buffer.from(String(s), 'base64').toString('utf8'),
    console: {
      log: (...args: unknown[]) => logs.push(args.map(a => (typeof a === 'string' ? a : JSON.stringify(a))).join(' ')),
      error: (...args: unknown[]) => logs.push('[error] ' + args.map(a => (typeof a === 'string' ? a : JSON.stringify(a))).join(' ')),
      warn: (...args: unknown[]) => logs.push('[warn] ' + args.map(a => (typeof a === 'string' ? a : JSON.stringify(a))).join(' '))
    },
    kangpos: {
      setEnvVar: setVar,
      getEnvVar: (name: string) => localVars[name],
      setVar,
      getVar: (name: string) => localVars[name],
      unsetVar
    },
    tc: {
      setVar,
      getVar: (name: string) => localVars[name]
    },
    pm: {
      environment: envApi,
      globals: envApi,
      variables: envApi,
      collectionVariables: envApi,
      request: {
        headers: {
          add: (h: { key?: string; name?: string; value: string } | string, val?: string) => {
            if (typeof h === 'string') req.headers.push({ name: h, value: String(val || ''), disabled: false });
            else req.headers.push({ name: h.key || h.name || '', value: String(h.value || ''), disabled: false });
          },
          upsert: (h: { key?: string; name?: string; value: string }) => {
            const k = h.key || h.name || '';
            const found = req.headers.find(x => x.name.toLowerCase() === k.toLowerCase());
            if (found) { found.value = String(h.value || ''); found.disabled = false; }
            else req.headers.push({ name: k, value: String(h.value || ''), disabled: false });
          }
        }
      }
    }
  };
  try {
    vm.createContext(sandbox);
    vm.runInContext(code, sandbox, { timeout: 3000 });
  } catch (e) {
    outcomes.push({ pass: false, name: 'pre-request script', message: 'Script error: ' + (e instanceof Error ? e.message : String(e)) });
  }
  return { outcomes, sets, unsets, logs };
}

export function runScript(
  code: string,
  response: HttpResponse,
  vars: Record<string, string>
): { outcomes: RunAssertResult[]; sets: { name: string; value: string }[]; unsets: string[]; logs: string[] } {
  const outcomes: RunAssertResult[] = [];
  const sets: { name: string; value: string }[] = [];
  const unsets: string[] = [];
  const logs: string[] = [];
  const localVars = { ...vars };

  let parsedJson: unknown;
  let jsonOk = true;
  try {
    parsedJson = JSON.parse(response.body);
  } catch {
    jsonOk = false;
  }

  const headerObj: Record<string, string> = {};
  for (const h of response.headers) headerObj[h.name] = h.value;

  const setVar = (name: string, value: unknown): void => {
    if (!name) return;
    const str = String(value);
    localVars[name] = str;
    sets.push({ name, value: str });
  };
  const unsetVar = (name: string): void => {
    if (!name) return;
    delete localVars[name];
    unsets.push(name);
  };
  const envApi = {
    get: (name: string) => localVars[name],
    set: setVar,
    unset: unsetVar,
    has: (name: string) => Object.prototype.hasOwnProperty.call(localVars, name)
  };

  const runTest = (name: string, fn: () => void): void => {
    try {
      fn();
      outcomes.push({ pass: true, name, message: 'passed' });
    } catch (e) {
      outcomes.push({ pass: false, name, message: e instanceof Error ? e.message : String(e) });
    }
  };

  const sandbox: Record<string, unknown> = {
    response: {
      status: response.status,
      statusText: response.statusText,
      headers: headerObj,
      body: response.body,
      json: jsonOk ? parsedJson : undefined,
      time: Math.round(response.timeMs),
      size: response.size
    },
    env: localVars,
    Buffer,
    crypto,
    btoa: (s: string) => Buffer.from(String(s), 'utf8').toString('base64'),
    atob: (s: string) => Buffer.from(String(s), 'base64').toString('utf8'),
    console: {
      log: (...args: unknown[]) => logs.push(args.map(a => (typeof a === 'string' ? a : JSON.stringify(a))).join(' ')),
      error: (...args: unknown[]) => logs.push('[error] ' + args.map(a => (typeof a === 'string' ? a : JSON.stringify(a))).join(' ')),
      warn: (...args: unknown[]) => logs.push('[warn] ' + args.map(a => (typeof a === 'string' ? a : JSON.stringify(a))).join(' '))
    },
    kangpos: {
      setEnvVar: setVar,
      getEnvVar: (name: string): string | undefined => localVars[name],
      getVar: (name: string): string | undefined => localVars[name],
      setVar,
      unsetVar,
      assert: (condition: unknown, message?: string): void => {
        outcomes.push({ pass: !!condition, name: 'assert', message: message || (condition ? 'assert passed' : 'assert failed') });
      },
      test: runTest,
      expect: (val: unknown) => createExpect(val)
    },
    tc: {
      setVar,
      getVar: (name: string) => localVars[name],
      test: runTest,
      expect: (val: unknown) => createExpect(val),
      response: {
        status: response.status,
        text: response.body,
        json: jsonOk ? parsedJson : undefined,
        headers: headerObj,
        time: Math.round(response.timeMs)
      }
    },
    pm: {
      environment: envApi,
      globals: envApi,
      variables: envApi,
      collectionVariables: envApi,
      test: runTest,
      expect: (val: unknown) => createExpect(val),
      response: {
        code: response.status,
        status: response.statusText,
        responseTime: Math.round(response.timeMs),
        responseSize: response.size,
        text: () => response.body,
        json: () => {
          if (!jsonOk) throw new Error('Response body is not valid JSON');
          return parsedJson;
        },
        headers: {
          get: (name: string) => {
            const h = response.headers.find(x => x.name.toLowerCase() === name.toLowerCase());
            return h ? h.value : undefined;
          },
          has: (name: string) => response.headers.some(x => x.name.toLowerCase() === name.toLowerCase()),
          all: () => response.headers
        },
        to: {
          have: {
            status: (expected: number | string) => {
              if (typeof expected === 'number') {
                if (response.status !== expected) throw new Error(`Expected status ${expected}, got ${response.status}`);
              } else {
                if (response.statusText !== expected) throw new Error(`Expected status "${expected}", got "${response.statusText}"`);
              }
            },
            header: (name: string, val?: string) => {
              const h = response.headers.find(x => x.name.toLowerCase() === name.toLowerCase());
              if (!h) throw new Error(`Expected header "${name}" to exist`);
              if (val !== undefined && h.value !== val) throw new Error(`Expected header "${name}" to equal "${val}", got "${h.value}"`);
            },
            jsonBody: (pathOrVal?: string) => {
              if (!jsonOk) throw new Error('Expected JSON response body');
              if (pathOrVal && (parsedJson === null || typeof parsedJson !== 'object' || !(pathOrVal in (parsedJson as Record<string, unknown>)))) {
                throw new Error(`Expected JSON body to have property "${pathOrVal}"`);
              }
            }
          }
        }
      }
    }
  };
  try {
    vm.createContext(sandbox);
    vm.runInContext(code, sandbox, { timeout: 3000 });
  } catch (e) {
    outcomes.push({ pass: false, name: 'script', message: 'Script error: ' + (e instanceof Error ? e.message : String(e)) });
  }
  return { outcomes, sets, unsets, logs };
}

export interface CollectionRunReport {
  collectionId: string;
  collectionName: string;
  startedAt: number;
  finishedAt: number;
  iterations: number;
  total: number;
  passed: number;
  failed: number;
  results: RunResult[];
}

export interface RunCollectionOptions {
  parallel?: boolean;
  parallelCount?: number;
  delayMs?: number;
  iterations?: number;
  requestIds?: string[];
  envId?: string;
  stopOnError?: boolean;
  signal?: AbortSignal;
  onProgress?: (completed: number, total: number, latest: RunResult) => void;
}

export async function runCollection(
  collectionId: string,
  parallelOrOpts: boolean | RunCollectionOptions,
  parallelCount?: number
): Promise<CollectionRunReport | null> {
  const opts: RunCollectionOptions =
    typeof parallelOrOpts === 'boolean'
      ? { parallel: parallelOrOpts, parallelCount }
      : parallelOrOpts;

  const col = store.getCollection(collectionId);
  if (!col) return null;
  let requests = store.listRequests(collectionId);
  if (opts.requestIds && opts.requestIds.length > 0) {
    const allowed = new Set(opts.requestIds);
    requests = requests.filter(r => allowed.has(r.request._id));
  }
  const iterations = Math.max(1, Math.min(50, opts.iterations || 1));
  const totalCount = requests.length * iterations;
  const envId = opts.envId || store.activeEnvId;

  const report: CollectionRunReport = {
    collectionId: col._id,
    collectionName: col.name,
    startedAt: Date.now(),
    finishedAt: 0,
    iterations,
    total: totalCount,
    passed: 0,
    failed: 0,
    results: []
  };
  if (requests.length === 0) {
    report.finishedAt = Date.now();
    return report;
  }

  const runOne = async (request: KangposRequest, iterLabel: string): Promise<RunResult> => {
    const outcome = await sendResolvedRequest(request, collectionId, undefined, envId, opts.signal);
    const result: RunResult = {
      requestId: request._id,
      name: iterations > 1 ? `${request.name} (#${iterLabel})` : request.name,
      method: request.method,
      url: outcome.response?.sentRequest?.url || request.url,
      status: outcome.response ? outcome.response.status : 0,
      ok: !outcome.error && outcome.testFailed === 0,
      timeMs: outcome.response ? outcome.response.timeMs : 0,
      size: outcome.response ? outcome.response.size : 0,
      error: outcome.error,
      asserts: outcome.tests,
      responseBody: outcome.response ? outcome.response.body.slice(0, 100000) : undefined,
      responseHeaders: outcome.response ? outcome.response.headers : undefined
    };
    return result;
  };

  let completed = 0;
  if (opts.parallel) {
    const queue: { request: KangposRequest; iter: number }[] = [];
    for (let it = 1; it <= iterations; it++) {
      for (const r of requests) queue.push({ request: r.request, iter: it });
    }
    const count = Math.max(2, Math.min(10, opts.parallelCount || 4));
    const results: RunResult[] = new Array(queue.length);
    let index = 0;
    const worker = async (): Promise<void> => {
      while (true) {
        if (opts.signal?.aborted) break;
        const current = index++;
        if (current >= queue.length) break;
        const res = await runOne(queue[current].request, String(queue[current].iter));
        results[current] = res;
        completed++;
        if (opts.onProgress) opts.onProgress(completed, totalCount, res);
      }
    };
    await Promise.all(Array.from({ length: Math.min(count, queue.length) }, () => worker()));
    report.results = results.filter(Boolean);
  } else {
    outer: for (let it = 1; it <= iterations; it++) {
      for (const entry of requests) {
        if (opts.signal?.aborted) break outer;
        const res = await runOne(entry.request, String(it));
        report.results.push(res);
        completed++;
        if (opts.onProgress) opts.onProgress(completed, totalCount, res);
        if (opts.stopOnError && !res.ok) break outer;
        if (opts.delayMs && opts.delayMs > 0) {
          await new Promise(resolve => setTimeout(resolve, opts.delayMs));
        }
      }
    }
  }

  report.finishedAt = Date.now();
  report.total = report.results.length;
  report.passed = report.results.filter(r => r.ok).length;
  report.failed = report.results.filter(r => !r.ok).length;
  return report;
}

export async function pickCollection(collections: KangposCollection[]): Promise<KangposCollection | undefined> {
  if (collections.length === 0) return undefined;
  const picks = collections.map((c, i) => ({
    label: c.name,
    description: store.listRequests(c._id).length + ' requests',
    index: i
  }));
  const chosen = await vscode.window.showQuickPick(picks, { placeHolder: 'Select collection' });
  return chosen ? collections[chosen.index] : undefined;
}
