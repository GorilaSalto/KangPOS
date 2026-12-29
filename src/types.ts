export type AuthType = 'none' | 'inherit' | 'basic' | 'bearer' | 'apikey' | 'oauth2' | 'digest';
export type BodyType = 'none' | 'json' | 'form' | 'formdata' | 'xml' | 'html' | 'raw' | 'binary' | 'graphql';

export interface KV {
  name: string;
  value: string;
  disabled?: boolean;
  description?: string;
  secret?: boolean;
}

export interface MultipartFile {
  name: string;
  value: string;
  type: 'text' | 'file';
  fileName?: string;
  filePath?: string;
  base64?: string;
  contentType?: string;
  disabled?: boolean;
}

export interface OAuth2Config {
  grantType: 'client_credentials' | 'password' | 'authorization_code' | 'refresh_token';
  tokenUrl: string;
  authUrl?: string;
  redirectUri?: string;
  clientId: string;
  clientSecret: string;
  scope: string;
  username: string;
  password: string;
  accessToken: string;
  refreshToken: string;
}

export interface AuthConfig {
  type: AuthType;
  basic: { username: string; password: string };
  bearer: { token: string; prefix?: string };
  apikey: { key: string; value: string; in: 'header' | 'query' };
  oauth2: OAuth2Config;
  digest?: { username: string; password: string };
}

export interface AssertRule {
  id: string;
  type: 'status' | 'header' | 'body' | 'text' | 'time' | 'env';
  action: string;
  path: string;
  value: string;
  varName: string;
  disabled?: boolean;
}

export interface RequestBody {
  type: BodyType;
  raw: string;
  form: KV[];
  formdata: MultipartFile[];
  graphql: { query: string; variables: string };
  binaryName: string;
  binaryData: string;
  binaryPath: string;
}

export interface RequestSettings {
  timeout?: number;
  followRedirects?: boolean;
  verifySsl?: boolean;
  encodeUrl?: boolean;
  useCookies?: boolean;
}

export interface KangposRequest {
  _id: string;
  name: string;
  method: string;
  url: string;
  params?: KV[];
  pathParams?: KV[];
  body: RequestBody;
  headers: KV[];
  auth: AuthConfig;
  tests: AssertRule[];
  preRequestScript?: string;
  script: string;
  docs: string;
  settings?: RequestSettings;
  createdAt?: number;
}

export interface KangposFolder {
  _id: string;
  type: 'folder';
  name: string;
  items: CollectionItem[];
}

export type CollectionItem = KangposRequest | KangposFolder;

export interface KangposCollection {
  _id: string;
  name: string;
  items: CollectionItem[];
  createdAt: number;
  envVars: KV[];
  baseUrl?: string;
  auth?: AuthConfig;
  headers?: KV[];
  preRequestScript?: string;
  postResponseScript?: string;
  description?: string;
}

export interface KangposEnv {
  _id: string;
  name: string;
  type: 'g' | 'e';
  variables: KV[];
}

export interface CookieEntry {
  id: string;
  domain: string;
  path: string;
  name: string;
  value: string;
  expires?: string;
  httpOnly?: boolean;
  secure?: boolean;
  sameSite?: string;
}

export interface HttpHeader {
  name: string;
  value: string;
}

export interface SentRequestInfo {
  method: string;
  url: string;
  headers: HttpHeader[];
  body: string;
  redirects: string[];
}

export interface HttpResponse {
  status: number;
  statusText: string;
  headers: HttpHeader[];
  body: string;
  bodyBase64: string;
  timeMs: number;
  size: number;
  contentType: string;
  cookies?: CookieEntry[];
  sentRequest?: SentRequestInfo;
}

export interface ActivityEntry {
  _id: string;
  name: string;
  method: string;
  url: string;
  request: KangposRequest;
  collectionId?: string;
  status: number;
  timeMs: number;
  size: number;
  createdAt: number;
}

export interface HttpClientConfig {
  timeout: number;
  followRedirects: boolean;
  maxRedirects: number;
  verifySsl: boolean;
  proxy: string;
  manageCookies?: boolean;
}

export interface RunAssertResult {
  pass: boolean;
  name: string;
  message: string;
}

export interface RunResult {
  requestId?: string;
  name: string;
  method: string;
  url?: string;
  status: number;
  ok: boolean;
  timeMs: number;
  size?: number;
  error?: string;
  asserts: RunAssertResult[];
  responseBody?: string;
  responseHeaders?: HttpHeader[];
}
