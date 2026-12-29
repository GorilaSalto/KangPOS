import { AssertRule, AuthConfig, CollectionItem, KangposCollection, KangposFolder, KangposRequest, KV, MultipartFile, RequestBody } from '../types';
import { newAuth, newBody, newRequest, normalizeRequest, parseCurl, parseUrlQueryParams, uid } from '../utils/utils';

export interface KangposExportFile {
  type: 'kangpos';
  version: number;
  exportedAt?: number;
  collections: KangposCollection[];
}

function kvList(list: { key?: string; name?: string; value?: string; disabled?: boolean; isDisabled?: boolean }[] | undefined): KV[] {
  return (list || [])
    .filter(h => h && (h.key || h.name))
    .map(h => ({ name: h.key || h.name || '', value: String(h.value ?? ''), disabled: !!(h.disabled || h.isDisabled) }));
}

function extractPostmanEvents(events: PostmanEvent[] | undefined): { pre: string; test: string } {
  let pre = '';
  let test = '';
  for (const ev of events || []) {
    const code = Array.isArray(ev.script?.exec) ? ev.script!.exec!.join('\n') : typeof ev.script?.exec === 'string' ? ev.script.exec : '';
    if (!code.trim()) continue;
    if (ev.listen === 'prerequest') pre = pre ? pre + '\n' + code : code;
    if (ev.listen === 'test') test = test ? test + '\n' + code : code;
  }
  return { pre, test };
}

function mapPostmanBody(pmBody: PostmanBody | undefined): RequestBody {
  const body = newBody();
  if (!pmBody) return body;
  const mode = pmBody.mode;
  if (mode === 'raw') {
    const lang = (pmBody.options?.raw?.language || pmBody.rawLanguage || '').toLowerCase();
    if (lang === 'json') body.type = 'json';
    else if (lang === 'xml') body.type = 'xml';
    else if (lang === 'html') body.type = 'html';
    else body.type = 'raw';
    body.raw = typeof pmBody.raw === 'string' ? pmBody.raw : '';
  } else if (mode === 'urlencoded') {
    body.type = 'form';
    body.form = kvList(pmBody.urlencoded);
  } else if (mode === 'formdata') {
    body.type = 'formdata';
    body.formdata = (pmBody.formdata || [])
      .filter(f => f && f.key)
      .map(f => {
        const isFile = f.type === 'file' || (Array.isArray(f.src) && f.src.length > 0) || typeof f.src === 'string';
        const src = Array.isArray(f.src) ? f.src[0] : f.src;
        const part: MultipartFile = {
          name: f.key,
          value: '',
          type: isFile ? 'file' : 'text',
          disabled: !!f.disabled
        };
        if (isFile && src) {
          part.fileName = src.split(/[\\/]/).pop() || src;
          part.filePath = src;
        }
        if (!isFile) part.value = f.value || '';
        return part;
      });
  } else if (mode === 'graphql' && pmBody.graphql) {
    body.type = 'graphql';
    body.graphql.query = typeof pmBody.graphql.query === 'string' ? pmBody.graphql.query : '';
    body.graphql.variables =
      typeof pmBody.graphql.variables === 'string' ? pmBody.graphql.variables : JSON.stringify(pmBody.graphql.variables || {}, null, 2);
  } else if (mode === 'file') {
    body.type = 'binary';
    const src = pmBody.file?.src;
    const p = Array.isArray(src) ? src[0] : typeof src === 'string' ? src : '';
    body.binaryPath = p;
    body.binaryName = p ? p.split(/[\\/]/).pop() || p : '';
  }
  return body;
}

function mapPostmanAuth(pmAuth: PostmanAuth | undefined): AuthConfig {
  const auth = newAuth();
  if (!pmAuth || !pmAuth.type) return auth;
  switch (pmAuth.type) {
    case 'basic': {
      auth.type = 'basic';
      for (const item of pmAuth.basic || []) {
        if (item.key === 'username') auth.basic.username = item.value || '';
        if (item.key === 'password') auth.basic.password = item.value || '';
      }
      break;
    }
    case 'bearer': {
      auth.type = 'bearer';
      for (const item of pmAuth.bearer || []) {
        if (item.key === 'token') auth.bearer.token = item.value || '';
      }
      break;
    }
    case 'apikey': {
      auth.type = 'apikey';
      for (const item of pmAuth.apikey || []) {
        if (item.key === 'key') auth.apikey.key = item.value || '';
        if (item.key === 'value') auth.apikey.value = item.value || '';
        if (item.key === 'in') auth.apikey.in = item.value === 'query' ? 'query' : 'header';
      }
      break;
    }
    case 'digest': {
      auth.type = 'digest';
      auth.digest = { username: '', password: '' };
      for (const item of pmAuth.digest || []) {
        if (item.key === 'username') auth.digest.username = item.value || '';
        if (item.key === 'password') auth.digest.password = item.value || '';
      }
      break;
    }
    case 'oauth2': {
      auth.type = 'oauth2';
      for (const item of pmAuth.oauth2 || []) {
        if (item.key === 'accessToken') auth.oauth2.accessToken = item.value || '';
        if (item.key === 'accessTokenUrl') auth.oauth2.tokenUrl = item.value || '';
        if (item.key === 'clientId') auth.oauth2.clientId = item.value || '';
        if (item.key === 'clientSecret') auth.oauth2.clientSecret = item.value || '';
        if (item.key === 'scope') auth.oauth2.scope = item.value || '';
      }
      break;
    }
    case 'noauth':
    default:
      auth.type = 'none';
      break;
  }
  return auth;
}

function mapPostmanUrl(pmUrl: PostmanUrl | string | undefined): { url: string; params: KV[]; pathParams: KV[] } {
  if (!pmUrl) return { url: '', params: [], pathParams: [] };
  if (typeof pmUrl === 'string') return { url: pmUrl, params: parseUrlQueryParams(pmUrl), pathParams: [] };
  let raw = pmUrl.raw || '';
  if (!raw && pmUrl.host) {
    const proto = pmUrl.protocol ? pmUrl.protocol + '://' : 'https://';
    const host = Array.isArray(pmUrl.host) ? pmUrl.host.join('.') : pmUrl.host;
    const port = pmUrl.port ? ':' + pmUrl.port : '';
    const p = Array.isArray(pmUrl.path) ? '/' + pmUrl.path.join('/') : pmUrl.path ? '/' + pmUrl.path : '';
    raw = proto + host + port + p;
  }
  const params = Array.isArray(pmUrl.query) && pmUrl.query.length > 0 ? kvList(pmUrl.query) : parseUrlQueryParams(raw);
  const pathParams = Array.isArray(pmUrl.variable) ? kvList(pmUrl.variable) : [];
  return { url: raw, params, pathParams };
}

function postmanDescription(desc: unknown): string {
  if (!desc) return '';
  if (typeof desc === 'string') return desc;
  const d = desc as { content?: string };
  return d.content || '';
}

function walkPostmanItems(items: PostmanItem[], folderName: string | null): { request: KangposRequest; folderName: string }[] {
  const result: { request: KangposRequest; folderName: string }[] = [];
  for (const item of items || []) {
    if (item.item) {
      const subName = folderName ? folderName + ' / ' + (item.name || 'folder') : item.name || 'folder';
      result.push(...walkPostmanItems(item.item, subName));
    } else if (item.request) {
      const req = newRequest(item.name || 'Request');
      const r = item.request;
      req.method = (typeof r.method === 'string' ? r.method : 'GET').toUpperCase();
      const urlData = mapPostmanUrl(r.url);
      req.url = urlData.url;
      req.params = urlData.params;
      req.pathParams = urlData.pathParams;
      req.headers = kvList(r.header);
      req.body = mapPostmanBody(r.body);
      req.auth = r.auth ? mapPostmanAuth(r.auth) : newAuth();
      req.docs = postmanDescription(item.description || r.description);
      const events = extractPostmanEvents(item.event);
      req.preRequestScript = events.pre;
      req.script = events.test;
      result.push({ request: normalizeRequest(req, req._id), folderName: folderName || '' });
    }
  }
  return result;
}

function insertByFolderName(col: KangposCollection, request: KangposRequest, folderName: string): void {
  if (!folderName) {
    col.items.push(request);
    return;
  }
  const segments = folderName.split(' / ');
  let items: CollectionItem[] = col.items;
  for (const seg of segments) {
    let folder = items.find(i => (i as KangposFolder).type === 'folder' && i.name === seg) as KangposFolder | undefined;
    if (!folder) {
      folder = { _id: uid(), type: 'folder', name: seg, items: [] };
      items.push(folder);
    }
    items = folder.items;
  }
  items.push(request);
}

export function importPostman(json: unknown): KangposCollection[] {
  const collections: KangposCollection[] = [];
  const source: PostmanCollection[] = Array.isArray(json) ? (json as PostmanCollection[]) : [json as PostmanCollection];
  for (const pc of source) {
    if (!pc || !pc.info) continue;
    const events = extractPostmanEvents(pc.event);
    const col: KangposCollection = {
      _id: uid(),
      name: pc.info.name || 'Imported Collection',
      items: [],
      createdAt: Date.now(),
      envVars: kvList(pc.variable),
      auth: pc.auth ? mapPostmanAuth(pc.auth) : undefined,
      preRequestScript: events.pre,
      postResponseScript: events.test,
      description: postmanDescription(pc.info.description)
    };
    const flat = walkPostmanItems(pc.item || [], null);
    for (const entry of flat) {
      insertByFolderName(col, entry.request, entry.folderName);
    }
    collections.push(col);
  }
  return collections;
}

export function exportPostman(col: KangposCollection): Record<string, unknown> {
  const mapAuth = (auth?: AuthConfig): Record<string, unknown> | undefined => {
    if (!auth || auth.type === 'none' || auth.type === 'inherit') return undefined;
    if (auth.type === 'basic') {
      return {
        type: 'basic',
        basic: [
          { key: 'username', value: auth.basic.username, type: 'string' },
          { key: 'password', value: auth.basic.password, type: 'string' }
        ]
      };
    }
    if (auth.type === 'bearer') {
      return { type: 'bearer', bearer: [{ key: 'token', value: auth.bearer.token, type: 'string' }] };
    }
    if (auth.type === 'apikey') {
      return {
        type: 'apikey',
        apikey: [
          { key: 'key', value: auth.apikey.key, type: 'string' },
          { key: 'value', value: auth.apikey.value, type: 'string' },
          { key: 'in', value: auth.apikey.in, type: 'string' }
        ]
      };
    }
    if (auth.type === 'digest' && auth.digest) {
      return {
        type: 'digest',
        digest: [
          { key: 'username', value: auth.digest.username, type: 'string' },
          { key: 'password', value: auth.digest.password, type: 'string' }
        ]
      };
    }
    return undefined;
  };

  const mapBody = (body: RequestBody): Record<string, unknown> | undefined => {
    if (!body || body.type === 'none') return undefined;
    if (body.type === 'json' || body.type === 'xml' || body.type === 'html' || body.type === 'raw') {
      return {
        mode: 'raw',
        raw: body.raw,
        options: { raw: { language: body.type === 'raw' ? 'text' : body.type } }
      };
    }
    if (body.type === 'form') {
      return {
        mode: 'urlencoded',
        urlencoded: (body.form || []).map(f => ({ key: f.name, value: f.value, disabled: !!f.disabled, type: 'text' }))
      };
    }
    if (body.type === 'formdata') {
      return {
        mode: 'formdata',
        formdata: (body.formdata || []).map(f =>
          f.type === 'file'
            ? { key: f.name, type: 'file', src: f.filePath || f.fileName || '', disabled: !!f.disabled }
            : { key: f.name, value: f.value, type: 'text', disabled: !!f.disabled }
        )
      };
    }
    if (body.type === 'graphql') {
      return { mode: 'graphql', graphql: { query: body.graphql.query, variables: body.graphql.variables } };
    }
    if (body.type === 'binary') {
      return { mode: 'file', file: { src: body.binaryPath || body.binaryName || '' } };
    }
    return undefined;
  };

  const mapItems = (items: CollectionItem[]): unknown[] =>
    items.map(it => {
      if ((it as KangposFolder).type === 'folder') {
        const f = it as KangposFolder;
        return { name: f.name, item: mapItems(f.items) };
      }
      const r = normalizeRequest(it as KangposRequest, it._id);
      const events: unknown[] = [];
      if (r.preRequestScript?.trim()) {
        events.push({ listen: 'prerequest', script: { type: 'text/javascript', exec: r.preRequestScript.split('\n') } });
      }
      if (r.script?.trim()) {
        events.push({ listen: 'test', script: { type: 'text/javascript', exec: r.script.split('\n') } });
      }
      const pmReq: Record<string, unknown> = {
        method: r.method,
        header: (r.headers || []).map(h => ({ key: h.name, value: h.value, disabled: !!h.disabled })),
        url: {
          raw: r.url,
          query: (r.params || []).map(p => ({ key: p.name, value: p.value, disabled: !!p.disabled })),
          variable: (r.pathParams || []).map(p => ({ key: p.name, value: p.value }))
        },
        description: r.docs || undefined
      };
      const b = mapBody(r.body);
      if (b) pmReq.body = b;
      const a = mapAuth(r.auth);
      if (a) pmReq.auth = a;
      return {
        name: r.name,
        event: events.length ? events : undefined,
        request: pmReq
      };
    });

  return {
    info: {
      name: col.name,
      description: col.description || undefined,
      schema: 'https://schema.getpostman.com/json/collection/v2.1.0/collection.json'
    },
    item: mapItems(col.items),
    variable: (col.envVars || []).map(v => ({ key: v.name, value: v.value, disabled: !!v.disabled })),
    auth: mapAuth(col.auth)
  };
}

export function importThunderClient(json: unknown): KangposCollection[] {
  const raw = json as ThunderCollection;
  if (!raw || !raw.colName || !Array.isArray(raw.requests)) return [];
  const col: KangposCollection = {
    _id: uid(),
    name: raw.colName,
    items: [],
    createdAt: Date.now(),
    envVars: []
  };
  const folderMap = new Map<string, KangposFolder>();
  for (const f of raw.folders || []) {
    folderMap.set(f._id, { _id: uid(), type: 'folder', name: f.name || 'Folder', items: [] });
  }
  for (const f of raw.folders || []) {
    const node = folderMap.get(f._id)!;
    if (f.containerId && folderMap.has(f.containerId)) {
      folderMap.get(f.containerId)!.items.push(node);
    } else {
      col.items.push(node);
    }
  }
  for (const tr of raw.requests || []) {
    const req = newRequest(tr.name || tr.url || 'Request');
    req.method = (tr.method || 'GET').toUpperCase();
    req.url = tr.url || '';
    req.headers = kvList(tr.headers);
    req.params = Array.isArray(tr.params) && tr.params.length > 0 ? kvList(tr.params) : parseUrlQueryParams(req.url);
    if (tr.body) {
      const bt = (tr.body.type || '').toLowerCase();
      if (bt === 'json') {
        req.body.type = 'json';
        req.body.raw = tr.body.raw || '';
      } else if (bt === 'xml') {
        req.body.type = 'xml';
        req.body.raw = tr.body.raw || '';
      } else if (bt === 'text' || bt === 'raw') {
        req.body.type = 'raw';
        req.body.raw = tr.body.raw || '';
      } else if (bt === 'formencoded') {
        req.body.type = 'form';
        req.body.form = kvList(tr.body.form);
      } else if (bt === 'formdata') {
        req.body.type = 'formdata';
        req.body.formdata = [
          ...(tr.body.form || []).map(f => ({ name: f.name || '', value: f.value || '', type: 'text' as const, disabled: !!f.isDisabled })),
          ...(tr.body.files || []).map(f => ({ name: f.name || '', value: '', type: 'file' as const, fileName: f.value || '', filePath: f.value || '' }))
        ];
      } else if (bt === 'graphql' && tr.body.graphql) {
        req.body.type = 'graphql';
        req.body.graphql = { query: tr.body.graphql.query || '', variables: tr.body.graphql.variables || '' };
      }
    }
    if (tr.auth) {
      if (tr.auth.type === 'bearer') {
        req.auth.type = 'bearer';
        req.auth.bearer.token = tr.auth.bearer || '';
      } else if (tr.auth.type === 'basic') {
        req.auth.type = 'basic';
        req.auth.basic = { username: tr.auth.basic?.username || '', password: tr.auth.basic?.password || '' };
      }
    }
    const normalized = normalizeRequest(req, req._id);
    if (tr.containerId && folderMap.has(tr.containerId)) {
      folderMap.get(tr.containerId)!.items.push(normalized);
    } else {
      col.items.push(normalized);
    }
  }
  return [col];
}

function sampleFromSchema(schema: Record<string, unknown> | undefined, depth = 0): unknown {
  if (!schema || depth > 4) return {};
  if (schema.example !== undefined) return schema.example;
  const type = schema.type;
  if (type === 'object' || schema.properties) {
    const out: Record<string, unknown> = {};
    const props = (schema.properties || {}) as Record<string, Record<string, unknown>>;
    for (const k of Object.keys(props)) {
      out[k] = sampleFromSchema(props[k], depth + 1);
    }
    return out;
  }
  if (type === 'array') return [sampleFromSchema(schema.items as Record<string, unknown>, depth + 1)];
  if (type === 'integer' || type === 'number') return 0;
  if (type === 'boolean') return true;
  if (schema.format === 'email') return 'user@example.com';
  if (schema.format === 'date-time') return new Date().toISOString();
  return 'string';
}

export function importOpenApi(json: unknown): KangposCollection[] {
  const spec = json as Record<string, unknown>;
  if (!spec || (!spec.openapi && !spec.swagger) || !spec.paths) return [];
  const info = (spec.info || {}) as Record<string, unknown>;
  const servers = (spec.servers || []) as { url?: string }[];
  let baseUrl = servers[0]?.url || '';
  if (!baseUrl && spec.host) {
    const schemes = (spec.schemes as string[] | undefined) || ['https'];
    baseUrl = `${schemes[0]}://${String(spec.host)}${String(spec.basePath || '')}`;
  }
  const col: KangposCollection = {
    _id: uid(),
    name: String(info.title || 'OpenAPI Collection'),
    items: [],
    createdAt: Date.now(),
    envVars: baseUrl ? [{ name: 'baseUrl', value: baseUrl.replace(/\/+$/, ''), disabled: false }] : [],
    baseUrl: baseUrl ? '{{baseUrl}}' : '',
    description: String(info.description || '')
  };
  const paths = spec.paths as Record<string, Record<string, Record<string, unknown>>>;
  const validMethods = new Set(['get', 'post', 'put', 'delete', 'patch', 'head', 'options']);
  for (const routePath of Object.keys(paths)) {
    const pathObj = paths[routePath];
    for (const m of Object.keys(pathObj)) {
      if (!validMethods.has(m.toLowerCase())) continue;
      const op = pathObj[m];
      const req = newRequest(String(op.summary || op.operationId || `${m.toUpperCase()} ${routePath}`));
      req.method = m.toUpperCase();
      const convertedPath = routePath.replace(/\{([^}]+)\}/g, ':$1');
      req.url = (baseUrl ? '{{baseUrl}}' : '') + convertedPath;
      req.docs = String(op.description || '');
      const params = (op.parameters || []) as { name?: string; in?: string; example?: unknown }[];
      const queryParams: KV[] = [];
      const pathParams: KV[] = [];
      for (const p of params) {
        if (!p.name) continue;
        if (p.in === 'query') queryParams.push({ name: p.name, value: p.example !== undefined ? String(p.example) : '', disabled: false });
        else if (p.in === 'path') pathParams.push({ name: p.name, value: p.example !== undefined ? String(p.example) : '', disabled: false });
        else if (p.in === 'header') req.headers.push({ name: p.name, value: p.example !== undefined ? String(p.example) : '', disabled: false });
      }
      req.params = queryParams;
      req.pathParams = pathParams;
      const reqBody = op.requestBody as { content?: Record<string, { schema?: Record<string, unknown>; example?: unknown }> } | undefined;
      if (reqBody?.content?.['application/json']) {
        const media = reqBody.content['application/json'];
        req.body.type = 'json';
        const sample = media.example !== undefined ? media.example : sampleFromSchema(media.schema);
        req.body.raw = JSON.stringify(sample, null, 2);
      }
      const tags = (op.tags as string[] | undefined) || [];
      insertByFolderName(col, normalizeRequest(req, req._id), tags[0] || '');
    }
  }
  return [col];
}

export function importEnvironmentText(rawText: string, fallbackName = 'Imported Env'): { name: string; variables: KV[] } | null {
  const trimmed = rawText.trim();
  if (!trimmed) return null;
  if (trimmed.startsWith('{') || trimmed.startsWith('[')) {
    try {
      const json = JSON.parse(trimmed) as Record<string, unknown>;
      // Postman environment: { name, values: [{ key, value, enabled, type }] }
      if (Array.isArray(json.values)) {
        const vals = (json.values as { key?: string; value?: string; enabled?: boolean; type?: string }[])
          .filter(v => v && v.key)
          .map(v => ({
            name: String(v.key || ''),
            value: String(v.value ?? ''),
            disabled: v.enabled === false,
            secret: v.type === 'secret'
          }));
        return { name: String(json.name || fallbackName), variables: vals };
      }
      // Thunder Client env: { name, data: [{ name, value }] }
      if (Array.isArray(json.data)) {
        const vals = (json.data as { name?: string; value?: string }[])
          .filter(v => v && v.name)
          .map(v => ({ name: String(v.name || ''), value: String(v.value ?? ''), disabled: false }));
        return { name: String(json.name || fallbackName), variables: vals };
      }
      // Kangpos env: { name, variables: [...] }
      if (Array.isArray(json.variables)) {
        return { name: String(json.name || fallbackName), variables: kvList(json.variables as KV[]) };
      }
      // Flat key-value JSON object
      const flat: KV[] = [];
      for (const k of Object.keys(json)) {
        if (typeof json[k] === 'string' || typeof json[k] === 'number' || typeof json[k] === 'boolean') {
          flat.push({ name: k, value: String(json[k]), disabled: false });
        }
      }
      if (flat.length > 0) return { name: fallbackName, variables: flat };
    } catch {
      return null;
    }
  }
  // Parse .env format (KEY=VALUE)
  const vars: KV[] = [];
  for (const line of trimmed.split(/\r?\n/)) {
    const l = line.trim();
    if (!l || l.startsWith('#')) continue;
    const eq = l.indexOf('=');
    if (eq <= 0) continue;
    const key = l.slice(0, eq).replace(/^export\s+/, '').trim();
    let val = l.slice(eq + 1).trim();
    if ((val.startsWith('"') && val.endsWith('"')) || (val.startsWith("'") && val.endsWith("'"))) {
      val = val.slice(1, -1);
    }
    vars.push({ name: key, value: val, disabled: false });
  }
  return vars.length > 0 ? { name: fallbackName, variables: vars } : null;
}

function regenerate(col: KangposCollection): KangposCollection {
  const walk = (items: CollectionItem[]): CollectionItem[] =>
    items.map(item => {
      if ((item as KangposFolder).type === 'folder') {
        const f = item as KangposFolder;
        return { _id: uid(), type: 'folder', name: f.name, items: walk(f.items) };
      }
      const req = normalizeRequest(item as KangposRequest);
      return { ...req, _id: uid() };
    });
  return {
    ...col,
    _id: uid(),
    name: col.name,
    items: walk(col.items || []),
    createdAt: Date.now(),
    envVars: col.envVars ? col.envVars.map(v => ({ ...v })) : [],
    headers: col.headers ? col.headers.map(h => ({ ...h })) : []
  };
}

export function importKangpos(json: unknown): KangposCollection[] {
  const data = json as Partial<KangposExportFile> & Partial<KangposCollection>;
  if (data && data.type === 'kangpos' && Array.isArray(data.collections)) {
    return data.collections.map(regenerate);
  }
  if (Array.isArray(json)) {
    return (json as KangposCollection[]).map(regenerate);
  }
  if (data && Array.isArray(data.items)) {
    return [regenerate(data as KangposCollection)];
  }
  return [];
}

export function importAuto(json: unknown): KangposCollection[] {
  if (!json || typeof json !== 'object') return [];
  const obj = json as Record<string, unknown>;
  if (obj.type === 'kangpos' || Array.isArray(obj.items)) return importKangpos(json);
  if (obj.colName && Array.isArray(obj.requests)) return importThunderClient(json);
  if (obj.openapi || obj.swagger) return importOpenApi(json);
  if (obj.info && obj.item) return importPostman(json);
  if (Array.isArray(json)) {
    if (json[0] && (json[0] as Record<string, unknown>).info) return importPostman(json);
    return importKangpos(json);
  }
  return [];
}

export function exportKangpos(collections: KangposCollection[]): KangposExportFile {
  return {
    type: 'kangpos',
    version: 1,
    exportedAt: Date.now(),
    collections: JSON.parse(JSON.stringify(collections)) as KangposCollection[]
  };
}

export function requestFromCurl(text: string, name?: string): KangposRequest {
  const parsed = parseCurl(text);
  const req = newRequest(name || 'cURL Request');
  req.method = parsed.method;
  req.url = parsed.url;
  req.params = parseUrlQueryParams(parsed.url);
  req.headers = parsed.headers;
  req.body = newBody(parsed.bodyType);
  if (parsed.bodyType === 'json' || parsed.bodyType === 'xml' || parsed.bodyType === 'html' || parsed.bodyType === 'raw') {
    req.body.raw = parsed.raw;
  } else if (parsed.bodyType === 'form') {
    req.body.form = parsed.form;
  } else if (parsed.bodyType === 'formdata') {
    req.body.formdata = parsed.formdata.map(f => ({ ...f, disabled: false }));
  }
  if (parsed.auth) {
    req.auth = newAuth();
    req.auth.type = 'basic';
    req.auth.basic = parsed.auth;
  }
  return normalizeRequest(req, req._id);
}

export function requestToAssertDefaults(tests: AssertRule[] | undefined): AssertRule[] {
  return tests || [];
}

interface PostmanVariable {
  key: string;
  value: string;
  disabled?: boolean;
}

interface PostmanEvent {
  listen?: string;
  script?: { exec?: string[] | string };
}

interface PostmanBody {
  mode: string;
  raw?: string;
  rawLanguage?: string;
  options?: { raw?: { language?: string } };
  urlencoded?: { key: string; value: string; disabled?: boolean }[];
  formdata?: { key: string; value: string; type?: string; src?: string | string[]; disabled?: boolean }[];
  graphql?: { query: string; variables?: unknown };
  file?: { src?: string | string[] };
}

interface PostmanAuth {
  type: string;
  basic?: { key: string; value: string }[];
  bearer?: { key: string; value: string }[];
  apikey?: { key: string; value: string; in?: string }[];
  digest?: { key: string; value: string }[];
  oauth2?: { key: string; value: string }[];
}

interface PostmanUrl {
  raw?: string;
  protocol?: string;
  host?: string[] | string;
  port?: string;
  path?: string[] | string;
  query?: { key: string; value: string; disabled?: boolean }[];
  variable?: { key: string; value: string }[];
}

interface PostmanItem {
  name?: string;
  description?: unknown;
  event?: PostmanEvent[];
  item?: PostmanItem[];
  request?: {
    method?: string;
    header?: { key: string; value: string; disabled?: boolean }[];
    url?: PostmanUrl | string;
    body?: PostmanBody;
    auth?: PostmanAuth;
    description?: unknown;
  };
}

interface PostmanCollection {
  info?: { name: string; description?: unknown };
  item?: PostmanItem[];
  variable?: PostmanVariable[];
  auth?: PostmanAuth;
  event?: PostmanEvent[];
}

interface ThunderCollection {
  colName: string;
  folders?: { _id: string; name: string; containerId?: string }[];
  requests?: {
    name?: string;
    url?: string;
    method?: string;
    containerId?: string;
    headers?: { name: string; value: string; isDisabled?: boolean }[];
    params?: { name: string; value: string; isDisabled?: boolean }[];
    body?: {
      type?: string;
      raw?: string;
      form?: { name: string; value: string; isDisabled?: boolean }[];
      files?: { name: string; value: string }[];
      graphql?: { query?: string; variables?: string };
    };
    auth?: {
      type?: string;
      bearer?: string;
      basic?: { username?: string; password?: string };
    };
  }[];
}
