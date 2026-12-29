import { AssertRule, RunAssertResult } from '../types';
import { getJsonPath, interpolateVars } from './utils';

export interface EnvSet {
  name: string;
  value: string;
}

export interface AssertEvalResult {
  outcomes: RunAssertResult[];
  sets: EnvSet[];
  logs: string[];
}

export interface EvaluableResponse {
  status: number;
  statusText: string;
  headers: { name: string; value: string }[];
  body: string;
  timeMs: number;
}

function tryParseJson(text: string): { ok: boolean; value: unknown } {
  try {
    return { ok: true, value: JSON.parse(text) };
  } catch {
    return { ok: false, value: undefined };
  }
}

function compareValues(actual: unknown, expected: string): boolean {
  if (typeof actual === 'number') return actual === Number(expected);
  if (typeof actual === 'boolean') return String(actual) === expected.toLowerCase();
  if (actual === null) return expected.toLowerCase() === 'null';
  return String(actual) === expected;
}

function numericCompare(actual: unknown): number | null {
  const n = Number(actual);
  if (isNaN(n)) return null;
  return n;
}

function valueType(val: unknown): string {
  if (val === null) return 'null';
  if (Array.isArray(val)) return 'array';
  return typeof val;
}

function testRegex(text: string, pattern: string): { ok: boolean; error?: string } {
  try {
    const re = new RegExp(pattern);
    return { ok: re.test(text) };
  } catch (e) {
    return { ok: false, error: 'Invalid regex: ' + (e instanceof Error ? e.message : String(e)) };
  }
}

export function evaluateAsserts(
  rules: AssertRule[],
  res: EvaluableResponse,
  vars: Record<string, string>
): AssertEvalResult {
  const outcomes: RunAssertResult[] = [];
  const sets: EnvSet[] = [];
  const logs: string[] = [];
  const parsed = tryParseJson(res.body);
  for (const rule of rules || []) {
    if (rule.disabled) continue;
    const pathVal = interpolateVars(rule.path || '', vars);
    const valueVal = interpolateVars(rule.value || '', vars);
    const headerValue = (name: string): string | undefined => {
      const h = res.headers.find(x => x.name.toLowerCase() === name.toLowerCase());
      return h ? h.value : undefined;
    };
    switch (rule.type) {
      case 'status': {
        const actual = res.status;
        const expected = Number(valueVal);
        let pass = false;
        switch (rule.action) {
          case 'equals':
            pass = actual === expected;
            break;
          case 'not_equals':
            pass = actual !== expected;
            break;
          case 'less':
            pass = actual < expected;
            break;
          case 'greater':
            pass = actual > expected;
            break;
          case 'less_equals':
            pass = actual <= expected;
            break;
          case 'greater_equals':
            pass = actual >= expected;
            break;
          default:
            pass = actual === expected;
        }
        outcomes.push({
          pass,
          name: 'Status Code ' + rule.action,
          message: pass ? 'Status is ' + actual : 'Status ' + actual + ' not matching expected ' + valueVal
        });
        break;
      }
      case 'header': {
        const actual = headerValue(pathVal);
        let pass = false;
        let message = '';
        switch (rule.action) {
          case 'exists':
            pass = actual !== undefined;
            message = pass ? 'Header ' + pathVal + ' exists' : 'Header ' + pathVal + ' not found';
            break;
          case 'not_exists':
            pass = actual === undefined;
            message = pass ? 'Header ' + pathVal + ' does not exist' : 'Header ' + pathVal + ' exists';
            break;
          case 'equals':
            pass = actual !== undefined && actual === valueVal;
            message = pass ? 'Header ' + pathVal + ' equals ' + valueVal : 'Header ' + pathVal + ' is ' + (actual === undefined ? 'missing' : actual);
            break;
          case 'contains':
            pass = actual !== undefined && actual.includes(valueVal);
            message = pass ? 'Header ' + pathVal + ' contains ' + valueVal : 'Header ' + pathVal + ' does not contain ' + valueVal;
            break;
          case 'not_contains':
            pass = actual === undefined || !actual.includes(valueVal);
            message = pass ? 'Header ' + pathVal + ' does not contain ' + valueVal : 'Header ' + pathVal + ' contains ' + valueVal;
            break;
          case 'starts_with':
            pass = actual !== undefined && actual.startsWith(valueVal);
            message = pass ? 'Header ' + pathVal + ' starts with ' + valueVal : 'Header ' + pathVal + ' does not start with ' + valueVal;
            break;
          case 'matches_regex': {
            if (actual === undefined) {
              pass = false;
              message = 'Header ' + pathVal + ' not found';
            } else {
              const r = testRegex(actual, valueVal);
              pass = r.ok;
              message = r.error || (pass ? 'Header matches /' + valueVal + '/' : 'Header does not match /' + valueVal + '/');
            }
            break;
          }
          default:
            pass = false;
            message = 'Unknown action ' + rule.action;
        }
        outcomes.push({ pass, name: 'Header ' + rule.action, message });
        break;
      }
      case 'body': {
        if (!parsed.ok) {
          outcomes.push({ pass: false, name: 'Body ' + rule.action, message: 'Response body is not valid JSON' });
          break;
        }
        const found = getJsonPath(parsed.value, pathVal);
        let pass = false;
        let message = '';
        const actualStr = found.found ? (typeof found.value === 'object' && found.value !== null ? JSON.stringify(found.value) : String(found.value)) : '';
        switch (rule.action) {
          case 'exists':
            pass = found.found;
            message = pass ? 'Path ' + pathVal + ' exists' : 'Path ' + pathVal + ' not found';
            break;
          case 'not_exists':
            pass = !found.found;
            message = pass ? 'Path ' + pathVal + ' does not exist' : 'Path ' + pathVal + ' exists';
            break;
          case 'equals':
            pass = found.found && compareValues(found.value, valueVal);
            message = pass ? pathVal + ' equals ' + valueVal : pathVal + ' (' + actualStr + ') != ' + valueVal;
            break;
          case 'not_equals':
            pass = found.found && !compareValues(found.value, valueVal);
            message = pass ? pathVal + ' != ' + valueVal : pathVal + ' equals ' + valueVal;
            break;
          case 'contains':
            pass = found.found && actualStr.includes(valueVal);
            message = pass ? pathVal + ' contains ' + valueVal : pathVal + ' does not contain ' + valueVal;
            break;
          case 'not_contains':
            pass = found.found && !actualStr.includes(valueVal);
            message = pass ? pathVal + ' does not contain ' + valueVal : pathVal + ' contains ' + valueVal;
            break;
          case 'starts_with':
            pass = found.found && actualStr.startsWith(valueVal);
            message = pass ? pathVal + ' starts with ' + valueVal : pathVal + ' does not start with ' + valueVal;
            break;
          case 'matches_regex': {
            if (!found.found) {
              pass = false;
              message = 'Path ' + pathVal + ' not found';
            } else {
              const r = testRegex(actualStr, valueVal);
              pass = r.ok;
              message = r.error || (pass ? pathVal + ' matches /' + valueVal + '/' : pathVal + ' does not match /' + valueVal + '/');
            }
            break;
          }
          case 'is_type': {
            const actualType = found.found ? valueType(found.value) : 'undefined';
            pass = found.found && actualType === valueVal.toLowerCase();
            message = pass ? pathVal + ' is ' + actualType : pathVal + ' is ' + actualType + ', expected ' + valueVal;
            break;
          }
          case 'not_empty': {
            if (!found.found || found.value === null || found.value === '') pass = false;
            else if (Array.isArray(found.value)) pass = found.value.length > 0;
            else if (typeof found.value === 'object') pass = Object.keys(found.value).length > 0;
            else pass = true;
            message = pass ? pathVal + ' is not empty' : pathVal + ' is empty or missing';
            break;
          }
          case 'length_equals': {
            const len = Array.isArray(found.value) ? found.value.length : actualStr.length;
            pass = found.found && len === Number(valueVal);
            message = pass ? 'Length equals ' + valueVal : 'Length (' + len + ') != ' + valueVal;
            break;
          }
          case 'length_greater': {
            const len = Array.isArray(found.value) ? found.value.length : actualStr.length;
            pass = found.found && len > Number(valueVal);
            message = pass ? 'Length (' + len + ') > ' + valueVal : 'Length (' + len + ') not > ' + valueVal;
            break;
          }
          case 'length_less': {
            const len = Array.isArray(found.value) ? found.value.length : actualStr.length;
            pass = found.found && len < Number(valueVal);
            message = pass ? 'Length (' + len + ') < ' + valueVal : 'Length (' + len + ') not < ' + valueVal;
            break;
          }
          case 'greater': {
            const n = numericCompare(found.value);
            pass = found.found && n !== null && n > Number(valueVal);
            message = pass ? pathVal + ' (' + n + ') > ' + valueVal : pathVal + ' not > ' + valueVal;
            break;
          }
          case 'less': {
            const n = numericCompare(found.value);
            pass = found.found && n !== null && n < Number(valueVal);
            message = pass ? pathVal + ' (' + n + ') < ' + valueVal : pathVal + ' not < ' + valueVal;
            break;
          }
          default:
            message = 'Unknown action ' + rule.action;
        }
        outcomes.push({ pass, name: 'Body ' + rule.action, message });
        break;
      }
      case 'text': {
        let pass = false;
        let message = '';
        switch (rule.action) {
          case 'contains':
            pass = res.body.includes(valueVal);
            message = pass ? 'Body contains "' + valueVal + '"' : 'Body does not contain "' + valueVal + '"';
            break;
          case 'not_contains':
            pass = !res.body.includes(valueVal);
            message = pass ? 'Body does not contain "' + valueVal + '"' : 'Body contains "' + valueVal + '"';
            break;
          case 'equals':
            pass = res.body.trim() === valueVal;
            message = pass ? 'Body equals text' : 'Body not equal to text';
            break;
          case 'starts_with':
            pass = res.body.trimStart().startsWith(valueVal);
            message = pass ? 'Body starts with text' : 'Body does not start with text';
            break;
          case 'ends_with':
            pass = res.body.trimEnd().endsWith(valueVal);
            message = pass ? 'Body ends with text' : 'Body does not end with text';
            break;
          case 'matches_regex': {
            const r = testRegex(res.body, valueVal);
            pass = r.ok;
            message = r.error || (pass ? 'Body matches /' + valueVal + '/' : 'Body does not match /' + valueVal + '/');
            break;
          }
          default:
            message = 'Unknown action ' + rule.action;
        }
        outcomes.push({ pass, name: 'Body Text ' + rule.action, message });
        break;
      }
      case 'time': {
        const expected = Number(valueVal);
        let pass = false;
        let message = '';
        switch (rule.action) {
          case 'less':
            pass = res.timeMs < expected;
            message = pass ? 'Time ' + Math.round(res.timeMs) + 'ms < ' + expected + 'ms' : 'Time ' + Math.round(res.timeMs) + 'ms not less than ' + expected + 'ms';
            break;
          case 'greater':
            pass = res.timeMs > expected;
            message = pass ? 'Time ' + Math.round(res.timeMs) + 'ms > ' + expected + 'ms' : 'Time not greater than ' + expected + 'ms';
            break;
          case 'less_equals':
            pass = res.timeMs <= expected;
            message = pass ? 'Time ' + Math.round(res.timeMs) + 'ms <= ' + expected + 'ms' : 'Time exceeds ' + expected + 'ms';
            break;
          default:
            pass = res.timeMs < expected;
            message = 'Time check';
        }
        outcomes.push({ pass, name: 'Response Time ' + rule.action, message });
        break;
      }
      case 'env': {
        if (!parsed.ok) {
          outcomes.push({ pass: false, name: 'Set Env Var', message: 'Response body is not valid JSON' });
          break;
        }
        const found = getJsonPath(parsed.value, pathVal);
        if (found.found && rule.varName) {
          const strVal = typeof found.value === 'object' && found.value !== null ? JSON.stringify(found.value) : String(found.value);
          sets.push({ name: rule.varName, value: strVal });
          outcomes.push({ pass: true, name: 'Set Env Var', message: 'Set {{' + rule.varName + '}} = ' + strVal.slice(0, 60) });
        } else if (!rule.varName) {
          outcomes.push({ pass: false, name: 'Set Env Var', message: 'Variable name is empty' });
        } else {
          outcomes.push({ pass: false, name: 'Set Env Var', message: 'Path ' + pathVal + ' not found in body' });
        }
        break;
      }
    }
  }
  return { outcomes, sets, logs };
}
