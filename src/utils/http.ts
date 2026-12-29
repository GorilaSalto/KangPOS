import * as http from 'http';
import * as https from 'https';
import * as zlib from 'zlib';
import * as crypto from 'crypto';
import * as fs from 'fs';
import { HttpProxyAgent } from 'http-proxy-agent';
import { HttpsProxyAgent } from 'https-proxy-agent';
import { AuthConfig, HttpClientConfig, HttpHeader, HttpResponse, KangposRequest } from '../types';
import { applyPathParams, guessMime, normalizeUrl, parseSetCookieHeader } from './utils';

export interface SendOptions {
  signal?: AbortSignal;
  cookieHeader?: string;
}

function createProxyAgents(proxy: string): { httpAgent?: http.Agent; httpsAgent?: https.Agent } {
  try {
    return {
      httpAgent: new HttpProxyAgent(proxy),
      httpsAgent: new HttpsProxyAgent(proxy)
    };
  } catch {
    return {};
  }
}

function findHeaderKey(headers: Record<string, string>, name: string): string | undefined {
  const lower = name.toLowerCase();
  return Object.keys(headers).find(k => k.toLowerCase() === lower);
}

function hasHeader(headers: Record<string, string>, name: string): boolean {
  return findHeaderKey(headers, name) !== undefined;
}

function setHeaderIfMissing(headers: Record<string, string>, name: string, value: string): void {
  if (!hasHeader(headers, name)) headers[name] = value;
}

function deleteHeader(headers: Record<string, string>, name: string): void {
  const key = findHeaderKey(headers, name);
  if (key) delete headers[key];
}

async function decodeBody(buffer: Buffer, encoding: string): Promise<Buffer> {
  try {
    if (!encoding) return buffer;
    const enc = encoding.toLowerCase();
    if (enc.includes('br')) return zlib.brotliDecompressSync(buffer);
    if (enc.includes('gzip')) return zlib.gunzipSync(buffer);
    if (enc.includes('deflate')) return zlib.inflateSync(buffer);
    return buffer;
  } catch {
    return buffer;
  }
}

function bufferFromRequest(req: KangposRequest, headers: Record<string, string>): { body?: Buffer; preview?: string; error?: string } {
  const body = req.body;
  if (!body || body.type === 'none') return {};
  switch (body.type) {
    case 'json': {
      setHeaderIfMissing(headers, 'Content-Type', 'application/json');
      const raw = body.raw || '';
      return { body: Buffer.from(raw, 'utf8'), preview: raw };
    }
    case 'xml': {
      setHeaderIfMissing(headers, 'Content-Type', 'application/xml');
      const raw = body.raw || '';
      return { body: Buffer.from(raw, 'utf8'), preview: raw };
    }
    case 'html': {
      setHeaderIfMissing(headers, 'Content-Type', 'text/html');
      const raw = body.raw || '';
      return { body: Buffer.from(raw, 'utf8'), preview: raw };
    }
    case 'raw': {
      setHeaderIfMissing(headers, 'Content-Type', 'text/plain');
      const raw = body.raw || '';
      return { body: Buffer.from(raw, 'utf8'), preview: raw };
    }
    case 'form': {
      setHeaderIfMissing(headers, 'Content-Type', 'application/x-www-form-urlencoded');
      const encoded = (body.form || [])
        .filter(f => !f.disabled && f.name)
        .map(f => encodeURIComponent(f.name) + '=' + encodeURIComponent(f.value))
        .join('&');
      return { body: Buffer.from(encoded, 'utf8'), preview: encoded };
    }
    case 'graphql': {
      setHeaderIfMissing(headers, 'Content-Type', 'application/json');
      let variables: unknown = {};
      if (body.graphql.variables && body.graphql.variables.trim()) {
        try {
          variables = JSON.parse(body.graphql.variables);
        } catch (e) {
          return { error: 'GraphQL variables is not valid JSON: ' + String(e) };
        }
      }
      const payload = JSON.stringify({ query: body.graphql.query, variables });
      return { body: Buffer.from(payload, 'utf8'), preview: payload };
    }
    case 'binary': {
      setHeaderIfMissing(headers, 'Content-Type', body.binaryName ? guessMime(body.binaryName) : 'application/octet-stream');
      if (body.binaryPath && fs.existsSync(body.binaryPath)) {
        try {
          const buf = fs.readFileSync(body.binaryPath);
          return { body: buf, preview: `<binary file: ${body.binaryName || body.binaryPath} (${buf.length} bytes)>` };
        } catch (e) {
          return { error: 'Failed to read binary file: ' + (e instanceof Error ? e.message : String(e)) };
        }
      }
      if (body.binaryData) {
        const buf = Buffer.from(body.binaryData, 'base64');
        return { body: buf, preview: `<binary file: ${body.binaryName || 'file'} (${buf.length} bytes)>` };
      }
      return { error: 'No file selected for binary body' };
    }
    case 'formdata': {
      const boundary = '----KangposBoundary' + Math.random().toString(36).slice(2);
      deleteHeader(headers, 'Content-Type');
      headers['Content-Type'] = 'multipart/form-data; boundary=' + boundary;
      const chunks: Buffer[] = [];
      const previewParts: string[] = [];
      const fields = body.formdata || [];
      for (const field of fields) {
        if (field.disabled || !field.name) continue;
        chunks.push(Buffer.from('--' + boundary + '\r\n', 'utf8'));
        if (field.type === 'file') {
          let data: Buffer | null = null;
          const fileName = field.fileName || 'file';
          const diskPath = field.filePath || field.fileName || field.value;
          if (diskPath && fs.existsSync(diskPath)) {
            try {
              data = fs.readFileSync(diskPath);
            } catch {
              data = null;
            }
          }
          if (!data && field.base64) {
            data = Buffer.from(field.base64, 'base64');
          }
          if (!data) continue;
          const ct = field.contentType || guessMime(fileName);
          chunks.push(
            Buffer.from(
              'Content-Disposition: form-data; name="' + field.name + '"; filename="' + fileName.replace(/"/g, '') + '"\r\n',
              'utf8'
            )
          );
          chunks.push(Buffer.from('Content-Type: ' + ct + '\r\n\r\n', 'utf8'));
          chunks.push(data);
          chunks.push(Buffer.from('\r\n', 'utf8'));
          previewParts.push(`${field.name}=@${fileName} (${data.length} bytes)`);
        } else {
          chunks.push(Buffer.from('Content-Disposition: form-data; name="' + field.name + '"\r\n', 'utf8'));
          if (field.contentType) {
            chunks.push(Buffer.from('Content-Type: ' + field.contentType + '\r\n', 'utf8'));
          }
          chunks.push(Buffer.from('\r\n', 'utf8'));
          chunks.push(Buffer.from(field.value || '', 'utf8'));
          chunks.push(Buffer.from('\r\n', 'utf8'));
          previewParts.push(`${field.name}=${field.value}`);
        }
      }
      chunks.push(Buffer.from('--' + boundary + '--\r\n', 'utf8'));
      return { body: Buffer.concat(chunks), preview: previewParts.join('\n') };
    }
    default:
      return {};
  }
}

function applyAuth(
  auth: AuthConfig | undefined,
  headers: Record<string, string>,
  queryAppend: { name: string; value: string }[],
  token: string | null
): void {
  if (!auth) return;
  switch (auth.type) {
    case 'basic':
      setHeaderIfMissing(
        headers,
        'Authorization',
        'Basic ' + Buffer.from((auth.basic.username || '') + ':' + (auth.basic.password || '')).toString('base64')
      );
      break;
    case 'bearer': {
      const prefix = auth.bearer.prefix !== undefined ? auth.bearer.prefix.trim() : 'Bearer';
      const val = prefix ? prefix + ' ' + (auth.bearer.token || '') : auth.bearer.token || '';
      setHeaderIfMissing(headers, 'Authorization', val);
      break;
    }
    case 'apikey':
      if (auth.apikey.key) {
        if (auth.apikey.in === 'query') {
          queryAppend.push({ name: auth.apikey.key, value: auth.apikey.value });
        } else {
          setHeaderIfMissing(headers, auth.apikey.key, auth.apikey.value);
        }
      }
      break;
    case 'oauth2':
      if (token) {
        setHeaderIfMissing(headers, 'Authorization', 'Bearer ' + token);
      } else if (auth.oauth2.accessToken) {
        setHeaderIfMissing(headers, 'Authorization', 'Bearer ' + auth.oauth2.accessToken);
      }
      break;
    default:
      break;
  }
}

function md5(s: string): string {
  return crypto.createHash('md5').update(s).digest('hex');
}

function buildDigestAuthHeader(
  challenge: string,
  method: string,
  uri: string,
  username: string,
  password: string
): string | null {
  if (!/^digest\s+/i.test(challenge)) return null;
  const params: Record<string, string> = {};
  const re = /([a-zA-Z0-9_-]+)=(?:"([^"]*)"|([^\s,]*))/g;
  let m: RegExpExecArray | null;
  while ((m = re.exec(challenge)) !== null) {
    params[m[1].toLowerCase()] = m[2] !== undefined ? m[2] : m[3];
  }
  const realm = params.realm || '';
  const nonce = params.nonce || '';
  if (!nonce) return null;
  const qop = params.qop ? params.qop.split(',')[0].trim() : '';
  const opaque = params.opaque || '';
  const nc = '00000001';
  const cnonce = crypto.randomBytes(8).toString('hex');
  const ha1 = md5(`${username}:${realm}:${password}`);
  const ha2 = md5(`${method}:${uri}`);
  const response = qop
    ? md5(`${ha1}:${nonce}:${nc}:${cnonce}:${qop}:${ha2}`)
    : md5(`${ha1}:${nonce}:${ha2}`);
  const parts = [
    `username="${username}"`,
    `realm="${realm}"`,
    `nonce="${nonce}"`,
    `uri="${uri}"`,
    `response="${response}"`
  ];
  if (qop) parts.push(`qop=${qop}`, `nc=${nc}`, `cnonce="${cnonce}"`);
  if (opaque) parts.push(`opaque="${opaque}"`);
  return 'Digest ' + parts.join(', ');
}

export async function fetchOauthToken(
  auth: AuthConfig,
  config: HttpClientConfig
): Promise<{ token: string; refreshToken?: string; raw?: Record<string, unknown>; error?: string }> {
  const oauth = auth.oauth2;
  if (!oauth.tokenUrl) return { token: '', error: 'OAuth2: token URL is empty' };
  const form = new URLSearchParams();
  if (oauth.grantType === 'client_credentials') {
    form.set('grant_type', 'client_credentials');
    form.set('client_id', oauth.clientId);
    form.set('client_secret', oauth.clientSecret);
    if (oauth.scope) form.set('scope', oauth.scope);
  } else if (oauth.grantType === 'password') {
    form.set('grant_type', 'password');
    form.set('client_id', oauth.clientId);
    form.set('client_secret', oauth.clientSecret);
    form.set('username', oauth.username);
    form.set('password', oauth.password);
    if (oauth.scope) form.set('scope', oauth.scope);
  } else if (oauth.grantType === 'refresh_token') {
    form.set('grant_type', 'refresh_token');
    form.set('refresh_token', oauth.refreshToken);
    if (oauth.clientId) form.set('client_id', oauth.clientId);
    if (oauth.clientSecret) form.set('client_secret', oauth.clientSecret);
    if (oauth.scope) form.set('scope', oauth.scope);
  } else {
    return {
      token: '',
      error: 'OAuth2: authorization_code flow requires exchanging code manually or pasting access_token.'
    };
  }
  return new Promise(resolve => {
    try {
      const url = new URL(normalizeUrl(oauth.tokenUrl));
      const isHttps = url.protocol === 'https:';
      const lib = isHttps ? https : http;
      const bodyStr = form.toString();
      const options: https.RequestOptions = {
        method: 'POST',
        hostname: url.hostname,
        port: url.port || (isHttps ? 443 : 80),
        path: url.pathname + url.search,
        headers: {
          'Content-Type': 'application/x-www-form-urlencoded',
          'Accept': 'application/json',
          'Content-Length': Buffer.byteLength(bodyStr)
        },
        rejectUnauthorized: config.verifySsl
      };
      const req = lib.request(options, resp => {
        const chunks: Buffer[] = [];
        resp.on('data', (c: Buffer) => chunks.push(c));
        resp.on('end', () => {
          try {
            const json = JSON.parse(Buffer.concat(chunks).toString('utf8')) as Record<string, unknown>;
            if (typeof json.access_token === 'string' && json.access_token) {
              resolve({
                token: json.access_token,
                refreshToken: typeof json.refresh_token === 'string' ? json.refresh_token : undefined,
                raw: json
              });
            } else {
              resolve({
                token: '',
                error:
                  'OAuth2 token error: ' +
                  String(json.error_description || json.error || 'no access_token in response')
              });
            }
          } catch (e) {
            resolve({ token: '', error: 'OAuth2 token response is not JSON: ' + String(e) });
          }
        });
      });
      req.on('error', (e: Error) => resolve({ token: '', error: 'OAuth2 token request failed: ' + e.message }));
      if (config.timeout > 0) {
        req.setTimeout(config.timeout, () => {
          req.destroy(new Error('OAuth2 token request timeout'));
        });
      }
      req.write(bodyStr);
      req.end();
    } catch (e) {
      resolve({ token: '', error: 'OAuth2 token URL invalid: ' + String(e) });
    }
  });
}

export async function sendRequest(
  req: KangposRequest,
  baseConfig: HttpClientConfig,
  opts?: SendOptions
): Promise<HttpResponse> {
  const settings = req.settings || {};
  const config: HttpClientConfig = {
    ...baseConfig,
    timeout: settings.timeout !== undefined ? settings.timeout : baseConfig.timeout,
    followRedirects: settings.followRedirects !== undefined ? settings.followRedirects : baseConfig.followRedirects,
    verifySsl: settings.verifySsl !== undefined ? settings.verifySsl : baseConfig.verifySsl
  };

  if (opts?.signal?.aborted) throw new Error('Request cancelled');

  const auth = req.auth;
  let token: string | null = null;
  if (
    auth &&
    auth.type === 'oauth2' &&
    (auth.oauth2.grantType === 'client_credentials' ||
      auth.oauth2.grantType === 'password' ||
      auth.oauth2.grantType === 'refresh_token') &&
    !auth.oauth2.accessToken
  ) {
    const tokenResult = await fetchOauthToken(auth, config);
    if (tokenResult.error) throw new Error(tokenResult.error);
    token = tokenResult.token;
  }

  const headers: Record<string, string> = {};
  for (const h of req.headers || []) {
    if (!h.disabled && h.name) headers[h.name] = h.value;
  }
  if (opts?.cookieHeader && !hasHeader(headers, 'Cookie')) {
    headers['Cookie'] = opts.cookieHeader;
  }

  const queryAppend: { name: string; value: string }[] = [];
  applyAuth(auth, headers, queryAppend, token);

  const bodyResult = bufferFromRequest(req, headers);
  if (bodyResult.error) throw new Error(bodyResult.error);
  const body = bodyResult.body;
  if (body && !hasHeader(headers, 'Content-Type') && req.body.type !== 'formdata') {
    headers['Content-Type'] = 'application/octet-stream';
  }
  setHeaderIfMissing(headers, 'Accept', '*/*');
  setHeaderIfMissing(headers, 'Accept-Encoding', 'gzip, deflate, br');
  setHeaderIfMissing(headers, 'User-Agent', 'KangPOS(@kangpos)');

  let method = (req.method || 'GET').toUpperCase();
  if (method === 'HEAD') deleteHeader(headers, 'Content-Length');

  let rawUrl = applyPathParams(req.url || '', req.pathParams);
  let urlStr = normalizeUrl(rawUrl);
  if (!urlStr) throw new Error('URL is empty');
  const url = new URL(urlStr);
  for (const q of queryAppend) {
    if (q.name) url.searchParams.append(q.name, q.value);
  }
  urlStr = url.toString();

  if (body && method !== 'HEAD') headers['Content-Length'] = String(body.length);

  const agents = config.proxy ? createProxyAgents(config.proxy) : {};
  const maxRedirects = config.followRedirects ? Math.max(0, config.maxRedirects) : 0;
  let currentUrl = urlStr;
  let redirectCount = 0;
  const redirects: string[] = [];
  const start = process.hrtime.bigint();

  const doSend = (
    targetUrl: string,
    sendBody: Buffer | undefined,
    reqHeaders: Record<string, string>
  ): Promise<{ status: number; statusText: string; headers: HttpHeader[]; data: Buffer; finalHeaders: HttpHeader[] }> => {
    return new Promise((resolve, reject) => {
      if (opts?.signal?.aborted) {
        reject(new Error('Request cancelled'));
        return;
      }
      let parsed: URL;
      try {
        parsed = new URL(targetUrl);
      } catch {
        reject(new Error('Invalid URL: ' + targetUrl));
        return;
      }
      const lib = parsed.protocol === 'https:' ? https : http;
      const mergedHeaders: Record<string, string> = { ...reqHeaders };
      if (!hasHeader(mergedHeaders, 'Host')) mergedHeaders['Host'] = parsed.host;

      const options: https.RequestOptions = {
        method,
        hostname: parsed.hostname,
        port: parsed.port || (parsed.protocol === 'https:' ? 443 : 80),
        path: parsed.pathname + parsed.search,
        headers: mergedHeaders,
        rejectUnauthorized: config.verifySsl
      };
      if (parsed.protocol === 'https:' && agents.httpsAgent) {
        options.agent = agents.httpsAgent;
      } else if (parsed.protocol === 'http:' && agents.httpAgent) {
        options.agent = agents.httpAgent;
      }

      const finalHeaders: HttpHeader[] = Object.keys(mergedHeaders).map(k => ({ name: k, value: mergedHeaders[k] }));
      const clientReq = lib.request(options, resp => {
        const chunks: Buffer[] = [];
        resp.on('data', (c: Buffer) => chunks.push(c));
        resp.on('end', () => {
          cleanupAbort();
          const rawHeaders: HttpHeader[] = [];
          const respHeaders = resp.headers;
          for (const key of Object.keys(respHeaders)) {
            const val = respHeaders[key];
            if (val === undefined) continue;
            if (Array.isArray(val)) {
              for (const v of val) rawHeaders.push({ name: key, value: v });
            } else {
              rawHeaders.push({ name: key, value: val });
            }
          }
          resolve({
            status: resp.statusCode || 0,
            statusText: resp.statusMessage || '',
            headers: rawHeaders,
            data: Buffer.concat(chunks),
            finalHeaders
          });
        });
      });

      const onAbort = (): void => {
        clientReq.destroy(new Error('Request cancelled'));
      };
      const cleanupAbort = (): void => {
        if (opts?.signal) opts.signal.removeEventListener('abort', onAbort);
      };
      if (opts?.signal) opts.signal.addEventListener('abort', onAbort, { once: true });

      clientReq.on('error', (e: Error) => {
        cleanupAbort();
        reject(e);
      });
      if (config.timeout > 0) {
        clientReq.setTimeout(config.timeout, () => {
          cleanupAbort();
          clientReq.destroy(new Error('Request timeout (' + config.timeout + ' ms)'));
        });
      }
      if (sendBody && method !== 'HEAD') clientReq.write(sendBody);
      clientReq.end();
    });
  };

  let lastResponse: {
    status: number;
    statusText: string;
    headers: HttpHeader[];
    data: Buffer;
    finalHeaders: HttpHeader[];
  } | null = null;
  let currentBody: Buffer | undefined = body;
  let digestRetried = false;

  while (true) {
    const response = await doSend(currentUrl, currentBody, headers);
    lastResponse = response;

    // Handle HTTP Digest Auth challenge
    if (response.status === 401 && !digestRetried && auth?.type === 'digest' && auth.digest) {
      const wwwAuth = response.headers.find(h => h.name.toLowerCase() === 'www-authenticate')?.value || '';
      const parsedCur = new URL(currentUrl);
      const digestHeader = buildDigestAuthHeader(
        wwwAuth,
        method,
        parsedCur.pathname + parsedCur.search,
        auth.digest.username || '',
        auth.digest.password || ''
      );
      if (digestHeader) {
        digestRetried = true;
        deleteHeader(headers, 'Authorization');
        headers['Authorization'] = digestHeader;
        continue;
      }
    }

    const location = response.headers.find(h => h.name.toLowerCase() === 'location');
    const isRedirect = response.status >= 300 && response.status < 400 && location;
    if (isRedirect && redirectCount < maxRedirects) {
      redirectCount++;
      let nextUrl: URL;
      try {
        nextUrl = new URL(location.value, currentUrl);
      } catch {
        break;
      }
      redirects.push(`${response.status} -> ${nextUrl.toString()}`);
      const keepMethod = response.status === 307 || response.status === 308;
      const switchToGet =
        response.status === 303 ||
        (!keepMethod && (response.status === 301 || response.status === 302) && method === 'POST');
      if (switchToGet) {
        method = 'GET';
        deleteHeader(headers, 'Content-Length');
        currentBody = undefined;
      } else if (currentBody) {
        deleteHeader(headers, 'Content-Length');
        headers['Content-Length'] = String(currentBody.length);
      }
      currentUrl = nextUrl.toString();
      continue;
    }
    break;
  }

  const end = process.hrtime.bigint();
  const timeMs = Number(end - start) / 1e6;
  if (!lastResponse) throw new Error('No response');
  const encoding = lastResponse.headers.find(h => h.name.toLowerCase() === 'content-encoding')?.value || '';
  const decoded = await decodeBody(lastResponse.data, encoding);
  const contentTypeHeader = lastResponse.headers.find(h => h.name.toLowerCase() === 'content-type')?.value || '';

  let defaultDomain = '';
  try {
    defaultDomain = new URL(currentUrl).hostname;
  } catch {
    defaultDomain = '';
  }
  const cookies = lastResponse.headers
    .filter(h => h.name.toLowerCase() === 'set-cookie')
    .map(h => parseSetCookieHeader(h.value, defaultDomain))
    .filter((c): c is NonNullable<typeof c> => c !== null);

  return {
    status: lastResponse.status,
    statusText: lastResponse.statusText,
    headers: lastResponse.headers,
    body: decoded.toString('utf8'),
    bodyBase64: decoded.toString('base64'),
    timeMs,
    size: decoded.length,
    contentType: contentTypeHeader,
    cookies,
    sentRequest: {
      method,
      url: currentUrl,
      headers: lastResponse.finalHeaders,
      body: bodyResult.preview || '',
      redirects
    }
  };
}
