import * as crypto from 'crypto';
import { AssertRule, AuthConfig, BodyType, CookieEntry, KangposRequest, KV, RequestBody, RequestSettings } from '../types';

export const METHODS = ['GET', 'POST', 'PUT', 'DELETE', 'PATCH', 'HEAD', 'OPTIONS'];

const FIRST_NAMES = ['Alex', 'Jordan', 'Taylor', 'Morgan', 'Casey', 'Riley', 'Avery', 'Quinn', 'Sora', 'Budi', 'Siti', 'Rina'];
const LAST_NAMES = ['Smith', 'Johnson', 'Williams', 'Brown', 'Jones', 'Garcia', 'Miller', 'Davis', 'Santoso', 'Wijaya'];

export function uid(): string {
  if (typeof crypto.randomUUID === 'function') return crypto.randomUUID();
  return crypto.randomBytes(16).toString('hex');
}

export function deepClone<T>(value: T): T {
  return JSON.parse(JSON.stringify(value)) as T;
}

export function escapeHtml(str: string): string {
  return String(str)
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

function randomPick<T>(arr: T[]): T {
  return arr[Math.floor(Math.random() * arr.length)];
}

export function interpolateVars(input: string, vars: Record<string, string>): string {
  if (!input || input.indexOf('{{') === -1) return input;
  return input.replace(/\{\{\s*([^}]+?)\s*\}\}/g, (m, name) => {
    const key = String(name).trim();
    if (key === '$guid' || key === '$randomUuid' || key === '$randomUUID') return uid();
    if (key === '$timestamp') return String(Math.floor(Date.now() / 1000));
    if (key === '$timestampMs') return String(Date.now());
    if (key === '$isoTimestamp') return new Date().toISOString();
    if (key === '$randomInt') return String(Math.floor(Math.random() * 1000));
    if (key === '$randomHex8') return crypto.randomBytes(4).toString('hex');
    if (key === '$randomBoolean') return Math.random() < 0.5 ? 'true' : 'false';
    if (key === '$randomFirstName') return randomPick(FIRST_NAMES);
    if (key === '$randomLastName') return randomPick(LAST_NAMES);
    if (key === '$randomFullName') return randomPick(FIRST_NAMES) + ' ' + randomPick(LAST_NAMES);
    if (key === '$randomUserName') return (randomPick(FIRST_NAMES) + Math.floor(Math.random() * 999)).toLowerCase();
    if (key === '$randomEmail') return (randomPick(FIRST_NAMES) + '.' + randomPick(LAST_NAMES) + Math.floor(Math.random() * 99) + '@example.com').toLowerCase();
    if (key === '$randomAlphaNumeric') {
      const chars = 'abcdefghijklmnopqrstuvwxyzABCDEFGHIJKLMNOPQRSTUVWXYZ0123456789';
      return chars[Math.floor(Math.random() * chars.length)];
    }
    if (key === '$randomIP') {
      return [1, 2, 3, 4].map(() => Math.floor(Math.random() * 255)).join('.');
    }
    if (key === '$randomColor') {
      return '#' + crypto.randomBytes(3).toString('hex');
    }
    const v = vars[key];
    return v === undefined ? m : v;
  });
}

export interface PathResult {
  found: boolean;
  value: unknown;
}

export function getJsonPath(obj: unknown, path: string): PathResult {
  if (!path) return { found: false, value: undefined };
  let p = path.trim();
  if (p.startsWith('$')) p = p.slice(1);
  if (p.startsWith('.')) p = p.slice(1);
  if (!p) return { found: true, value: obj };
  const tokens = p.split('.').flatMap(t => {
    const parts: string[] = [];
    const re = /([^[\]]*)\[(-?\d+)\]/g;
    let match: RegExpExecArray | null;
    let consumed = 0;
    while ((match = re.exec(t)) !== null) {
      if (match.index > consumed || match[1]) parts.push(match[1]);
      parts.push(match[2]);
      consumed = match.index + match[0].length;
    }
    if (consumed < t.length) parts.push(t.slice(consumed));
    return parts.filter(x => x !== '');
  });
  let current: unknown = obj;
  for (const token of tokens) {
    if (current === null || current === undefined) return { found: false, value: undefined };
    if (Array.isArray(current) && /^-?\d+$/.test(token)) {
      let idx = parseInt(token, 10);
      if (idx < 0) idx = current.length + idx;
      if (idx >= current.length || idx < 0) return { found: false, value: undefined };
      current = current[idx];
      continue;
    }
    if (token === 'length' && Array.isArray(current)) {
      current = current.length;
      continue;
    }
    if (typeof current !== 'object') return { found: false, value: undefined };
    current = (current as Record<string, unknown>)[token];
  }
  return { found: current !== undefined, value: current };
}

export function formatBytes(bytes: number): string {
  if (isNaN(bytes) || bytes < 0) return '0 B';
  if (bytes === 0) return '0 B';
  const units = ['B', 'KB', 'MB', 'GB'];
  let i = 0;
  let n = bytes;
  while (n >= 1024 && i < units.length - 1) {
    n /= 1024;
    i++;
  }
  return (i === 0 ? n : n.toFixed(2)) + ' ' + units[i];
}

export function formatDuration(ms: number): string {
  if (ms < 1000) return Math.round(ms) + ' ms';
  return (ms / 1000).toFixed(2) + ' s';
}

export function timeAgo(ts: number): string {
  const diff = Date.now() - ts;
  if (diff < 60000) return 'just now';
  if (diff < 3600000) return Math.floor(diff / 60000) + ' min ago';
  if (diff < 86400000) return Math.floor(diff / 3600000) + ' hr ago';
  const days = Math.floor(diff / 86400000);
  if (days === 1) return 'yesterday';
  if (days < 30) return days + ' days ago';
  return new Date(ts).toLocaleDateString();
}

export function newBody(type: BodyType = 'none'): RequestBody {
  return {
    type,
    raw: '',
    form: [],
    formdata: [],
    graphql: { query: '', variables: '' },
    binaryName: '',
    binaryData: '',
    binaryPath: ''
  };
}

export function newAuth(): AuthConfig {
  return {
    type: 'none',
    basic: { username: '', password: '' },
    bearer: { token: '', prefix: 'Bearer' },
    apikey: { key: '', value: '', in: 'header' },
    oauth2: {
      grantType: 'client_credentials',
      tokenUrl: '',
      authUrl: '',
      redirectUri: '',
      clientId: '',
      clientSecret: '',
      scope: '',
      username: '',
      password: '',
      accessToken: '',
      refreshToken: ''
    },
    digest: { username: '', password: '' }
  };
}

export function defaultHeaders(method: string): KV[] {
  const headers: KV[] = [
    { name: 'Accept', value: '*/*', disabled: false },
    { name: 'User-Agent', value: 'KangPOS(@kangpos)', disabled: false }
  ];
  if ((method || '').toUpperCase() === 'POST') {
    headers.push({ name: 'Content-Type', value: 'application/json', disabled: false });
  }
  return headers;
}

export function newRequest(name: string): KangposRequest {
  return {
    _id: uid(),
    name,
    method: 'GET',
    url: '',
    params: [],
    pathParams: [],
    body: newBody(),
    headers: defaultHeaders('GET'),
    auth: newAuth(),
    tests: [],
    preRequestScript: '',
    script: '',
    docs: '',
    settings: {},
    createdAt: Date.now()
  };
}

export function parseUrlQueryParams(url: string): KV[] {
  const out: KV[] = [];
  if (!url) return out;
  const qIdx = url.indexOf('?');
  if (qIdx === -1) return out;
  let query = url.slice(qIdx + 1);
  const hashIdx = query.indexOf('#');
  if (hashIdx > -1) query = query.slice(0, hashIdx);
  if (!query) return out;
  for (const pair of query.split('&')) {
    if (pair === '') continue;
    const eq = pair.indexOf('=');
    const rawName = eq > -1 ? pair.slice(0, eq) : pair;
    const rawValue = eq > -1 ? pair.slice(eq + 1) : '';
    const safeDecode = (s: string): string => {
      try {
        return decodeURIComponent(s.replace(/\+/g, ' '));
      } catch {
        return s;
      }
    };
    out.push({ name: safeDecode(rawName), value: safeDecode(rawValue), disabled: false });
  }
  return out;
}

export function extractPathParamNames(url: string): string[] {
  if (!url) return [];
  const qIdx = url.indexOf('?');
  const hashIdx = url.indexOf('#');
  let clean = url;
  if (qIdx > -1) clean = clean.slice(0, qIdx);
  if (hashIdx > -1 && (qIdx === -1 || hashIdx < qIdx)) clean = clean.slice(0, hashIdx);
  // Strip protocol + authority so port numbers like :3000 are not treated as path params
  let pathPart = clean;
  const protoIdx = clean.indexOf('://');
  if (protoIdx > -1) {
    const slashIdx = clean.indexOf('/', protoIdx + 3);
    if (slashIdx === -1) return [];
    pathPart = clean.slice(slashIdx);
  } else {
    const slashIdx = clean.indexOf('/');
    if (slashIdx === -1) return [];
    pathPart = clean.slice(slashIdx);
  }
  const names: string[] = [];
  const re = /\/:([A-Za-z_][A-Za-z0-9_]*)/g;
  let m: RegExpExecArray | null;
  while ((m = re.exec(pathPart)) !== null) {
    if (!names.includes(m[1])) names.push(m[1]);
  }
  return names;
}

export function applyPathParams(url: string, pathParams: KV[] | undefined): string {
  if (!url || !pathParams || pathParams.length === 0) return url;
  const map: Record<string, string> = {};
  for (const p of pathParams) {
    if (!p.disabled && p.name) map[p.name] = p.value || '';
  }
  const qIdx = url.indexOf('?');
  const pathAndHost = qIdx > -1 ? url.slice(0, qIdx) : url;
  const queryAndHash = qIdx > -1 ? url.slice(qIdx) : '';
  const protoIdx = pathAndHost.indexOf('://');
  const slashIdx = protoIdx > -1 ? pathAndHost.indexOf('/', protoIdx + 3) : pathAndHost.indexOf('/');
  if (slashIdx === -1) return url;
  const prefix = pathAndHost.slice(0, slashIdx);
  const pathOnly = pathAndHost.slice(slashIdx);
  const replaced = pathOnly.replace(/\/:([A-Za-z_][A-Za-z0-9_]*)/g, (m, name: string) => {
    if (Object.prototype.hasOwnProperty.call(map, name) && map[name] !== '') {
      return '/' + encodeURIComponent(map[name]);
    }
    return m;
  });
  return prefix + replaced + queryAndHash;
}

export function normalizeRequest(input: Partial<KangposRequest> | undefined, fallbackId?: string): KangposRequest {
  const r = input || {};
  const baseBody = newBody();
  const inBody = r.body || baseBody;
  const body: RequestBody = {
    type: inBody.type || 'none',
    raw: typeof inBody.raw === 'string' ? inBody.raw : '',
    form: Array.isArray(inBody.form)
      ? inBody.form.map(f => ({ name: String(f.name || ''), value: String(f.value || ''), disabled: !!f.disabled }))
      : [],
    formdata: Array.isArray(inBody.formdata)
      ? inBody.formdata.map(f => ({
          name: String(f.name || ''),
          value: String(f.value || ''),
          type: f.type === 'file' ? 'file' : 'text',
          fileName: f.fileName,
          filePath: f.filePath,
          base64: f.base64,
          contentType: f.contentType,
          disabled: !!f.disabled
        }))
      : [],
    graphql: {
      query: inBody.graphql && typeof inBody.graphql.query === 'string' ? inBody.graphql.query : '',
      variables: inBody.graphql && typeof inBody.graphql.variables === 'string' ? inBody.graphql.variables : ''
    },
    binaryName: typeof inBody.binaryName === 'string' ? inBody.binaryName : '',
    binaryData: typeof inBody.binaryData === 'string' ? inBody.binaryData : '',
    binaryPath: typeof inBody.binaryPath === 'string' ? inBody.binaryPath : ''
  };

  const baseAuth = newAuth();
  const inAuth = r.auth || baseAuth;
  const auth: AuthConfig = {
    type: inAuth.type || 'none',
    basic: {
      username: inAuth.basic?.username || '',
      password: inAuth.basic?.password || ''
    },
    bearer: {
      token: inAuth.bearer?.token || '',
      prefix: inAuth.bearer?.prefix !== undefined ? inAuth.bearer.prefix : 'Bearer'
    },
    apikey: {
      key: inAuth.apikey?.key || '',
      value: inAuth.apikey?.value || '',
      in: inAuth.apikey?.in === 'query' ? 'query' : 'header'
    },
    oauth2: {
      grantType: inAuth.oauth2?.grantType || 'client_credentials',
      tokenUrl: inAuth.oauth2?.tokenUrl || '',
      authUrl: inAuth.oauth2?.authUrl || '',
      redirectUri: inAuth.oauth2?.redirectUri || '',
      clientId: inAuth.oauth2?.clientId || '',
      clientSecret: inAuth.oauth2?.clientSecret || '',
      scope: inAuth.oauth2?.scope || '',
      username: inAuth.oauth2?.username || '',
      password: inAuth.oauth2?.password || '',
      accessToken: inAuth.oauth2?.accessToken || '',
      refreshToken: inAuth.oauth2?.refreshToken || ''
    },
    digest: {
      username: inAuth.digest?.username || '',
      password: inAuth.digest?.password || ''
    }
  };

  const url = typeof r.url === 'string' ? r.url : '';
  const params: KV[] = Array.isArray(r.params)
    ? r.params.map(p => ({ name: String(p.name || ''), value: String(p.value || ''), disabled: !!p.disabled }))
    : parseUrlQueryParams(url);

  const pathParams: KV[] = Array.isArray(r.pathParams)
    ? r.pathParams.map(p => ({ name: String(p.name || ''), value: String(p.value || ''), disabled: !!p.disabled }))
    : [];

  const settings: RequestSettings = r.settings && typeof r.settings === 'object' ? { ...r.settings } : {};

  return {
    _id: r._id || fallbackId || uid(),
    name: typeof r.name === 'string' ? r.name : 'New Request',
    method: typeof r.method === 'string' && r.method ? r.method.toUpperCase() : 'GET',
    url,
    params,
    pathParams,
    body,
    headers: Array.isArray(r.headers)
      ? r.headers.map(h => ({ name: String(h.name || ''), value: String(h.value || ''), disabled: !!h.disabled }))
      : [],
    auth,
    tests: Array.isArray(r.tests) ? r.tests.map(t => ({ ...t })) : [],
    preRequestScript: typeof r.preRequestScript === 'string' ? r.preRequestScript : '',
    script: typeof r.script === 'string' ? r.script : '',
    docs: typeof r.docs === 'string' ? r.docs : '',
    settings,
    createdAt: r.createdAt || Date.now()
  };
}

export function assertLabel(rule: AssertRule): string {
  const targetNames: Record<string, string> = {
    status: 'Status Code',
    header: 'Header',
    body: 'Body',
    text: 'Body Text',
    time: 'Response Time',
    env: 'Set Env Var'
  };
  return targetNames[rule.type] || rule.type;
}

export function normalizeUrl(raw: string): string {
  const u = raw.trim();
  if (!u) return u;
  if (/^https?:\/\//i.test(u)) return u;
  const host = u.split('/')[0].split('?')[0].split(':')[0];
  const isLocal = /^(localhost|127\.0\.0\.1|0\.0\.0\.0|\[::1\]|.*\.local)$/i.test(host);
  return (isLocal ? 'http://' : 'https://') + u;
}

export function methodColor(method: string): string {
  const colors: Record<string, string> = {
    GET: '#27ae60',
    POST: '#f39c12',
    PUT: '#2980b9',
    PATCH: '#8e44ad',
    DELETE: '#e74c3c',
    HEAD: '#7f8c8d',
    OPTIONS: '#16a085'
  };
  return colors[(method || 'GET').toUpperCase()] || '#7f8c8d';
}

const MIME_MAP: Record<string, string> = {
  json: 'application/json',
  xml: 'application/xml',
  txt: 'text/plain',
  text: 'text/plain',
  html: 'text/html',
  css: 'text/css',
  js: 'application/javascript',
  csv: 'text/csv',
  pdf: 'application/pdf',
  png: 'image/png',
  jpg: 'image/jpeg',
  jpeg: 'image/jpeg',
  gif: 'image/gif',
  svg: 'image/svg+xml',
  webp: 'image/webp',
  ico: 'image/x-icon',
  zip: 'application/zip',
  gz: 'application/gzip',
  mp3: 'audio/mpeg',
  mp4: 'video/mp4',
  webm: 'video/webm',
  woff: 'font/woff',
  woff2: 'font/woff2'
};

export function guessMime(fileName: string): string {
  const ext = (fileName.split('.').pop() || '').toLowerCase();
  return MIME_MAP[ext] || 'application/octet-stream';
}

export function prettyJson(text: string): string {
  try {
    return JSON.stringify(JSON.parse(text), null, 2);
  } catch {
    return text;
  }
}

export function parseSetCookieHeader(headerValue: string, defaultDomain: string): CookieEntry | null {
  if (!headerValue) return null;
  const parts = headerValue.split(';').map(p => p.trim()).filter(Boolean);
  if (parts.length === 0) return null;
  const first = parts[0];
  const eq = first.indexOf('=');
  if (eq <= 0) return null;
  const name = first.slice(0, eq).trim();
  const value = first.slice(eq + 1).trim();
  const entry: CookieEntry = {
    id: uid(),
    domain: defaultDomain.toLowerCase(),
    path: '/',
    name,
    value,
    httpOnly: false,
    secure: false
  };
  for (let i = 1; i < parts.length; i++) {
    const attr = parts[i];
    const aEq = attr.indexOf('=');
    const key = (aEq > -1 ? attr.slice(0, aEq) : attr).trim().toLowerCase();
    const val = aEq > -1 ? attr.slice(aEq + 1).trim() : '';
    if (key === 'domain' && val) entry.domain = val.replace(/^\./, '').toLowerCase();
    else if (key === 'path' && val) entry.path = val;
    else if (key === 'expires' && val) entry.expires = val;
    else if (key === 'max-age' && val) {
      const secs = parseInt(val, 10);
      if (!isNaN(secs)) entry.expires = new Date(Date.now() + secs * 1000).toUTCString();
    } else if (key === 'httponly') entry.httpOnly = true;
    else if (key === 'secure') entry.secure = true;
    else if (key === 'samesite' && val) entry.sameSite = val;
  }
  return entry;
}

export function cookieMatchesUrl(cookie: CookieEntry, targetUrl: URL): boolean {
  if (cookie.expires) {
    const exp = Date.parse(cookie.expires);
    if (!isNaN(exp) && exp < Date.now()) return false;
  }
  if (cookie.secure && targetUrl.protocol !== 'https:') return false;
  const host = targetUrl.hostname.toLowerCase();
  const dom = cookie.domain.replace(/^\./, '').toLowerCase();
  if (host !== dom && !host.endsWith('.' + dom)) return false;
  const reqPath = targetUrl.pathname || '/';
  const cookiePath = cookie.path || '/';
  if (cookiePath !== '/' && !reqPath.startsWith(cookiePath)) return false;
  return true;
}

function tokenizeCurl(text: string): string[] {
  const tokens: string[] = [];
  let current = '';
  let quote: string | null = null;
  let i = 0;
  while (i < text.length) {
    const ch = text[i];
    if (ch === '\\' && i + 1 < text.length && (text[i + 1] === '\n' || text[i + 1] === '\r')) {
      i += 2;
      while (i < text.length && /\s/.test(text[i])) i++;
      continue;
    }
    if (ch === '\\' && quote && i + 1 < text.length) {
      const next = text[i + 1];
      if (quote === '"' && (next === '"' || next === '\\' || next === '$' || next === '`')) {
        current += next;
        i += 2;
        continue;
      }
      if (quote === "'") {
        current += ch + next;
        i += 2;
        continue;
      }
    }
    if (quote) {
      if (ch === quote) {
        if (quote === "'" && text[i + 1] === "'") {
          current += "'";
          i += 2;
          continue;
        }
        quote = null;
        i++;
        continue;
      }
      current += ch;
      i++;
      continue;
    }
    if (ch === '"' || ch === "'") {
      quote = ch;
      i++;
      continue;
    }
    if (/\s/.test(ch)) {
      if (current) {
        tokens.push(current);
        current = '';
      }
      i++;
      continue;
    }
    current += ch;
    i++;
  }
  if (current) tokens.push(current);
  return tokens;
}

export interface CurlResult {
  method: string;
  url: string;
  headers: KV[];
  bodyType: BodyType;
  raw: string;
  form: KV[];
  formdata: { name: string; value: string; type: 'text' | 'file'; fileName?: string }[];
  auth: { username: string; password: string } | null;
}

const CURL_BOOLEAN_FLAGS = new Set([
  '-k', '--insecure', '-L', '--location', '--location-trusted',
  '-s', '--silent', '-S', '--show-error', '--compressed',
  '-G', '--get', '-v', '--verbose', '-i', '--include',
  '-#', '--progress-bar', '-f', '--fail', '-I', '--head',
  '-g', '--globoff', '--http1.1', '--http2', '-4', '--ipv4', '-6', '--ipv6',
  '-N', '--no-buffer', '--raw', '--tr-encoding', '-O', '--remote-name'
]);

const CURL_VALUE_FLAGS = new Set([
  '-m', '--max-time', '--connect-timeout', '-o', '--output',
  '-x', '--proxy', '-U', '--proxy-user', '--resolve', '--interface',
  '--cacert', '--cert', '--key', '--ciphers', '-w', '--write-out',
  '-D', '--dump-header', '-c', '--cookie-jar', '--max-redirs',
  '--retry', '--retry-delay', '--limit-rate', '-T', '--upload-file'
]);

export function parseCurl(text: string): CurlResult {
  let clean = text.trim();
  clean = clean.replace(/^curl\s+/i, '');
  clean = clean.replace(/\^\r?\n/g, ' ');
  const tokens = tokenizeCurl(clean);
  const result: CurlResult = {
    method: '',
    url: '',
    headers: [],
    bodyType: 'none',
    raw: '',
    form: [],
    formdata: [],
    auth: null
  };
  const dataParts: string[] = [];
  let contentType = '';
  let forceGet = false;
  const formParts: { name: string; value: string; type: 'text' | 'file'; fileName?: string }[] = [];

  for (let i = 0; i < tokens.length; i++) {
    const t = tokens[i];
    const next = (): string => {
      i++;
      return tokens[i] !== undefined ? tokens[i] : '';
    };
    if (t === '-X' || t === '--request') {
      result.method = next().toUpperCase();
    } else if (t === '-I' || t === '--head') {
      result.method = 'HEAD';
    } else if (t === '-G' || t === '--get') {
      forceGet = true;
    } else if (t === '-H' || t === '--header') {
      const h = next();
      const idx = h.indexOf(':');
      if (idx > 0) {
        const name = h.slice(0, idx).trim();
        const value = h.slice(idx + 1).trim();
        if (/^content-type$/i.test(name)) contentType = value;
        result.headers.push({ name, value, disabled: false });
      } else if (h.endsWith(';')) {
        result.headers.push({ name: h.slice(0, -1).trim(), value: '', disabled: false });
      }
    } else if (t === '-d' || t === '--data' || t === '--data-raw' || t === '--data-ascii' || t === '--data-binary' || t === '--data-urlencode') {
      const v = next();
      if (t === '--data-urlencode' && v.includes('=')) {
        const idx = v.indexOf('=');
        dataParts.push(v.slice(0, idx) + '=' + encodeURIComponent(v.slice(idx + 1)));
      } else {
        dataParts.push(v);
      }
    } else if (t === '-F' || t === '--form' || t === '--form-string') {
      const v = next();
      const idx = v.indexOf('=');
      if (idx > 0) {
        const name = v.slice(0, idx).trim();
        const value = v.slice(idx + 1);
        if (value.startsWith('@') && t !== '--form-string') {
          const rest = value.slice(1);
          const semi = rest.indexOf(';');
          const fileName = semi > -1 ? rest.slice(0, semi) : rest;
          formParts.push({ name, value: '', type: 'file', fileName });
        } else {
          formParts.push({ name, value, type: 'text' });
        }
      }
    } else if (t === '--url') {
      result.url = next();
    } else if (t === '-u' || t === '--user') {
      const v = next();
      const idx = v.indexOf(':');
      result.auth = { username: idx > -1 ? v.slice(0, idx) : v, password: idx > -1 ? v.slice(idx + 1) : '' };
    } else if (t === '-A' || t === '--user-agent') {
      result.headers.push({ name: 'User-Agent', value: next(), disabled: false });
    } else if (t === '-b' || t === '--cookie') {
      result.headers.push({ name: 'Cookie', value: next(), disabled: false });
    } else if (t === '-e' || t === '--referer') {
      result.headers.push({ name: 'Referer', value: next(), disabled: false });
    } else if (CURL_BOOLEAN_FLAGS.has(t)) {
      // Boolean flag: do NOT consume next token!
    } else if (CURL_VALUE_FLAGS.has(t)) {
      next();
    } else if (t.startsWith('-') && !t.startsWith('--') && t.length > 2) {
      // Combined short flags like -sSLk -> treat as boolean flags
    } else if (t.startsWith('--') && t.includes('=')) {
      // --flag=value form, already self-contained
    } else if (t.startsWith('-')) {
      // Unknown flag: only skip value if next token doesn't look like a URL or another flag
      const peek = tokens[i + 1];
      if (peek && !peek.startsWith('-') && !/^https?:\/\//i.test(peek)) next();
    } else if (!result.url) {
      result.url = t;
    }
  }

  if (forceGet && dataParts.length > 0) {
    result.method = result.method || 'GET';
    const qs = dataParts.join('&');
    if (result.url) {
      result.url += (result.url.includes('?') ? '&' : '?') + qs;
    }
    return result;
  }

  if (result.method) {
    result.method = result.method.toUpperCase();
  } else if (dataParts.length > 0 || formParts.length > 0) {
    result.method = 'POST';
  } else {
    result.method = 'GET';
  }

  if (formParts.length > 0) {
    result.bodyType = 'formdata';
    result.formdata = formParts;
  } else if (dataParts.length > 0) {
    const joined = dataParts.length === 1 ? dataParts[0] : dataParts.join('&');
    const trimmed = joined.trim();
    const looksLikeJson = (trimmed.startsWith('{') && trimmed.endsWith('}')) || (trimmed.startsWith('[') && trimmed.endsWith(']'));
    if (/json/i.test(contentType) || (!contentType && looksLikeJson)) {
      result.bodyType = 'json';
      result.raw = joined;
    } else if (/xml/i.test(contentType)) {
      result.bodyType = 'xml';
      result.raw = joined;
    } else if (/html/i.test(contentType)) {
      result.bodyType = 'html';
      result.raw = joined;
    } else if (/x-www-form-urlencoded/i.test(contentType) || (dataParts.length > 1 && !looksLikeJson)) {
      result.bodyType = 'form';
      result.form = joined.split('&').map(pair => {
        const idx = pair.indexOf('=');
        return {
          name: idx > -1 ? decodeURIComponent(pair.slice(0, idx).replace(/\+/g, ' ')) : pair,
          value: idx > -1 ? decodeURIComponent(pair.slice(idx + 1).replace(/\+/g, ' ')) : '',
          disabled: false
        };
      });
    } else {
      result.bodyType = 'raw';
      result.raw = joined;
    }
  }
  return result;
}
