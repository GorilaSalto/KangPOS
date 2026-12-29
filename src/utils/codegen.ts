import { KangposRequest } from '../types';
import { applyPathParams } from './utils';

function effectiveUrl(req: KangposRequest): string {
  let url = applyPathParams(req.url || '', req.pathParams);
  if (req.auth && req.auth.type === 'apikey' && req.auth.apikey.in === 'query' && req.auth.apikey.key) {
    const joiner = url.includes('?') ? '&' : '?';
    url += joiner + encodeURIComponent(req.auth.apikey.key) + '=' + encodeURIComponent(req.auth.apikey.value || '');
  }
  return url;
}

function headerPairs(req: KangposRequest, includeBasicAuthHeader = true): { name: string; value: string }[] {
  const pairs: { name: string; value: string }[] = [];
  const seen = new Set<string>();
  const add = (name: string, value: string): void => {
    const key = name.toLowerCase();
    if (seen.has(key)) return;
    seen.add(key);
    pairs.push({ name, value });
  };
  for (const h of req.headers || []) {
    if (h.disabled || !h.name) continue;
    add(h.name, h.value);
  }
  if (req.auth) {
    if (req.auth.type === 'basic' && includeBasicAuthHeader) {
      const encoded = Buffer.from((req.auth.basic.username || '') + ':' + (req.auth.basic.password || '')).toString('base64');
      add('Authorization', 'Basic ' + encoded);
    } else if (req.auth.type === 'bearer' && req.auth.bearer.token) {
      const prefix = req.auth.bearer.prefix !== undefined ? req.auth.bearer.prefix.trim() : 'Bearer';
      add('Authorization', prefix ? prefix + ' ' + req.auth.bearer.token : req.auth.bearer.token);
    } else if (req.auth.type === 'apikey' && req.auth.apikey.in === 'header' && req.auth.apikey.key) {
      add(req.auth.apikey.key, req.auth.apikey.value);
    } else if (req.auth.type === 'oauth2' && req.auth.oauth2.accessToken) {
      add('Authorization', 'Bearer ' + req.auth.oauth2.accessToken);
    }
  }
  if (req.body && req.body.type !== 'none' && req.body.type !== 'formdata' && !seen.has('content-type')) {
    const map: Record<string, string> = {
      json: 'application/json',
      xml: 'application/xml',
      html: 'text/html',
      raw: 'text/plain',
      form: 'application/x-www-form-urlencoded',
      graphql: 'application/json',
      binary: 'application/octet-stream'
    };
    if (map[req.body.type]) add('Content-Type', map[req.body.type]);
  }
  return pairs;
}

function bodyPayload(req: KangposRequest): {
  bodyString: string;
  form: { name: string; value: string; type: 'text' | 'file'; fileName?: string; filePath?: string }[] | null;
} {
  const body = req.body;
  if (!body || body.type === 'none') return { bodyString: '', form: null };
  switch (body.type) {
    case 'json':
    case 'xml':
    case 'html':
    case 'raw':
      return { bodyString: body.raw || '', form: null };
    case 'form': {
      const pairs = (body.form || [])
        .filter(f => !f.disabled && f.name)
        .map(f => encodeURIComponent(f.name) + '=' + encodeURIComponent(f.value));
      return { bodyString: pairs.join('&'), form: null };
    }
    case 'formdata':
      return { bodyString: '', form: (body.formdata || []).filter(f => !f.disabled && f.name) };
    case 'graphql': {
      let variables: unknown = {};
      try {
        variables = body.graphql.variables ? JSON.parse(body.graphql.variables) : {};
      } catch {
        variables = {};
      }
      return { bodyString: JSON.stringify({ query: body.graphql.query, variables }), form: null };
    }
    case 'binary':
      return { bodyString: '<binary file: ' + (body.binaryPath || body.binaryName || 'file') + '>', form: null };
    default:
      return { bodyString: '', form: null };
  }
}

function curlEscape(s: string): string {
  return "'" + String(s).replace(/'/g, "'\\''") + "'";
}

function jsonSafe(s: string): string {
  return JSON.stringify(s);
}

export function generateCurl(req: KangposRequest): string {
  const parts: string[] = ['curl', '-X', req.method || 'GET'];
  const url = effectiveUrl(req);
  for (const h of headerPairs(req, false)) {
    parts.push('-H ' + curlEscape(h.name + ': ' + h.value));
  }
  if (req.auth && req.auth.type === 'basic') {
    parts.push('-u ' + curlEscape((req.auth.basic.username || '') + ':' + (req.auth.basic.password || '')));
  }
  parts.push(curlEscape(url));
  const payload = bodyPayload(req);
  if (payload.form) {
    for (const f of payload.form) {
      if (f.type === 'file') {
        parts.push('-F ' + curlEscape(f.name + '=@' + (f.filePath || f.fileName || 'file')));
      } else {
        parts.push('-F ' + curlEscape(f.name + '=' + f.value));
      }
    }
  } else if (payload.bodyString) {
    if (req.body.type === 'form') {
      parts.push('--data-urlencode ' + curlEscape(payload.bodyString));
    } else if (req.body.type === 'binary') {
      parts.push('--data-binary ' + curlEscape('@' + (req.body.binaryPath || req.body.binaryName || 'file')));
    } else {
      parts.push('--data-raw ' + curlEscape(payload.bodyString));
    }
  }
  return parts.join(' \\\n  ');
}

export function generateNode(req: KangposRequest): string {
  const lines: string[] = [];
  const url = effectiveUrl(req);
  const headers = headerPairs(req, true);
  const payload = bodyPayload(req);
  if (payload.form) {
    lines.push('const form = new FormData();');
    for (const f of payload.form) {
      if (f.type === 'file') {
        lines.push('form.append(' + jsonSafe(f.name) + ', new Blob([/* file bytes */]), ' + jsonSafe(f.fileName || 'file') + ');');
      } else {
        lines.push('form.append(' + jsonSafe(f.name) + ', ' + jsonSafe(f.value) + ');');
      }
    }
    lines.push('');
  }
  lines.push('const response = await fetch(' + jsonSafe(url) + ', {');
  lines.push('  method: ' + jsonSafe(req.method || 'GET') + ',');
  lines.push('  headers: {');
  for (const h of headers) {
    lines.push('    ' + jsonSafe(h.name) + ': ' + jsonSafe(h.value) + ',');
  }
  lines.push('  },');
  if (payload.form) {
    lines.push('  body: form,');
  } else if (payload.bodyString) {
    lines.push('  body: ' + jsonSafe(payload.bodyString) + ',');
  }
  lines.push('});');
  lines.push('const data = await response.text();');
  lines.push('console.log(response.status, data);');
  return lines.join('\n');
}

export function generateAxios(req: KangposRequest): string {
  const lines: string[] = [];
  const url = effectiveUrl(req);
  const headers = headerPairs(req, true);
  const payload = bodyPayload(req);
  lines.push("const axios = require('axios');");
  lines.push('');
  lines.push('const config = {');
  lines.push('  method: ' + jsonSafe((req.method || 'GET').toLowerCase()) + ',');
  lines.push('  url: ' + jsonSafe(url) + ',');
  lines.push('  headers: {');
  for (const h of headers) {
    lines.push('    ' + jsonSafe(h.name) + ': ' + jsonSafe(h.value) + ',');
  }
  lines.push('  },');
  if (payload.bodyString) {
    lines.push('  data: ' + jsonSafe(payload.bodyString) + ',');
  }
  lines.push('};');
  lines.push('');
  lines.push('axios.request(config)');
  lines.push('  .then((res) => console.log(res.status, res.data))');
  lines.push('  .catch((err) => console.error(err));');
  return lines.join('\n');
}

export function generatePython(req: KangposRequest): string {
  const lines: string[] = [];
  const url = effectiveUrl(req);
  const headers = headerPairs(req, true);
  lines.push('import requests');
  lines.push('');
  lines.push('url = ' + jsonSafe(url));
  lines.push('headers = {');
  for (const h of headers) {
    lines.push('    ' + jsonSafe(h.name) + ': ' + jsonSafe(h.value) + ',');
  }
  lines.push('}');
  const payload = bodyPayload(req);
  if (payload.form) {
    lines.push('files = {');
    for (const f of payload.form) {
      if (f.type === 'file') {
        const p = f.filePath || f.fileName || 'file';
        lines.push('    ' + jsonSafe(f.name) + ': (' + jsonSafe(f.fileName || 'file') + ', open(' + jsonSafe(p) + ", 'rb')),");
      } else {
        lines.push('    ' + jsonSafe(f.name) + ': (None, ' + jsonSafe(f.value) + '),');
      }
    }
    lines.push('}');
    lines.push('response = requests.request(' + jsonSafe(req.method || 'GET') + ', url, headers=headers, files=files)');
  } else if (payload.bodyString) {
    lines.push('payload = ' + jsonSafe(payload.bodyString));
    lines.push('response = requests.request(' + jsonSafe(req.method || 'GET') + ', url, headers=headers, data=payload)');
  } else {
    lines.push('response = requests.request(' + jsonSafe(req.method || 'GET') + ', url, headers=headers)');
  }
  lines.push('print(response.status_code, response.text)');
  return lines.join('\n');
}

export function generateGo(req: KangposRequest): string {
  const lines: string[] = [];
  const url = effectiveUrl(req);
  const payload = bodyPayload(req);
  const isMultipart = !!payload.form;
  lines.push('package main');
  lines.push('');
  lines.push('import (');
  lines.push('    "fmt"');
  if (isMultipart) {
    lines.push('    "bytes"');
    lines.push('    "mime/multipart"');
  } else if (payload.bodyString) {
    lines.push('    "strings"');
  }
  lines.push('    "io"');
  lines.push('    "net/http"');
  lines.push(')');
  lines.push('');
  lines.push('func main() {');
  if (isMultipart) {
    lines.push('    body := &bytes.Buffer{}');
    lines.push('    writer := multipart.NewWriter(body)');
    for (const f of payload.form || []) {
      if (f.type === 'file') {
        lines.push('    fw, _ := writer.CreateFormFile(' + jsonSafe(f.name) + ', ' + jsonSafe(f.fileName || 'file') + ')');
        lines.push('    fw.Write([]byte(' + jsonSafe(f.value || '<file content>') + '))');
      } else {
        lines.push('    writer.WriteField(' + jsonSafe(f.name) + ', ' + jsonSafe(f.value) + ')');
      }
    }
    lines.push('    writer.Close()');
    lines.push('    req, _ := http.NewRequest(' + jsonSafe(req.method || 'GET') + ', ' + jsonSafe(url) + ', body)');
    lines.push('    req.Header.Set("Content-Type", writer.FormDataContentType())');
  } else if (payload.bodyString) {
    lines.push('    payload := ' + jsonSafe(payload.bodyString));
    lines.push('    req, _ := http.NewRequest(' + jsonSafe(req.method || 'GET') + ', ' + jsonSafe(url) + ', strings.NewReader(payload))');
  } else {
    lines.push('    req, _ := http.NewRequest(' + jsonSafe(req.method || 'GET') + ', ' + jsonSafe(url) + ', nil)');
  }
  for (const h of headerPairs(req, true)) {
    lines.push('    req.Header.Set(' + jsonSafe(h.name) + ', ' + jsonSafe(h.value) + ')');
  }
  lines.push('    res, err := http.DefaultClient.Do(req)');
  lines.push('    if err != nil {');
  lines.push('        panic(err)');
  lines.push('    }');
  lines.push('    defer res.Body.Close()');
  lines.push('    resBody, _ := io.ReadAll(res.Body)');
  lines.push('    fmt.Println(res.StatusCode, string(resBody))');
  lines.push('}');
  return lines.join('\n');
}

export function generatePhp(req: KangposRequest): string {
  const lines: string[] = [];
  const url = effectiveUrl(req);
  const payload = bodyPayload(req);
  const headers = headerPairs(req, true);
  lines.push('<?php');
  lines.push('$ch = curl_init();');
  lines.push('curl_setopt($ch, CURLOPT_URL, ' + jsonSafe(url) + ');');
  lines.push('curl_setopt($ch, CURLOPT_RETURNTRANSFER, true);');
  lines.push('curl_setopt($ch, CURLOPT_CUSTOMREQUEST, ' + jsonSafe(req.method || 'GET') + ');');
  if (headers.length > 0) {
    lines.push('curl_setopt($ch, CURLOPT_HTTPHEADER, [');
    for (const h of headers) {
      lines.push('    ' + jsonSafe(h.name + ': ' + h.value) + ',');
    }
    lines.push(']);');
  }
  if (payload.form) {
    lines.push('curl_setopt($ch, CURLOPT_POSTFIELDS, [');
    for (const f of payload.form) {
      if (f.type === 'file') {
        lines.push('    ' + jsonSafe(f.name) + ' => new CURLFile(' + jsonSafe(f.filePath || f.fileName || 'file') + '),');
      } else {
        lines.push('    ' + jsonSafe(f.name) + ' => ' + jsonSafe(f.value) + ',');
      }
    }
    lines.push(']);');
  } else if (payload.bodyString) {
    lines.push('curl_setopt($ch, CURLOPT_POSTFIELDS, ' + jsonSafe(payload.bodyString) + ');');
  }
  lines.push('$response = curl_exec($ch);');
  lines.push('curl_close($ch);');
  lines.push('echo $response;');
  return lines.join('\n');
}

export function generateCsharp(req: KangposRequest): string {
  const lines: string[] = [];
  const url = effectiveUrl(req);
  const payload = bodyPayload(req);
  const headers = headerPairs(req, true);
  const contentType = headers.find(h => h.name.toLowerCase() === 'content-type')?.value || 'application/json';
  lines.push('using System;');
  lines.push('using System.Net.Http;');
  lines.push('using System.Text;');
  lines.push('using System.Threading.Tasks;');
  lines.push('');
  lines.push('class Program');
  lines.push('{');
  lines.push('    static async Task Main()');
  lines.push('    {');
  lines.push('        using var client = new HttpClient();');
  lines.push('        var request = new HttpRequestMessage(new HttpMethod(' + jsonSafe(req.method || 'GET') + '), ' + jsonSafe(url) + ');');
  for (const h of headers) {
    if (h.name.toLowerCase() === 'content-type') continue;
    lines.push('        request.Headers.TryAddWithoutValidation(' + jsonSafe(h.name) + ', ' + jsonSafe(h.value) + ');');
  }
  if (payload.bodyString && !payload.form) {
    lines.push('        request.Content = new StringContent(' + jsonSafe(payload.bodyString) + ', Encoding.UTF8, ' + jsonSafe(contentType) + ');');
  }
  lines.push('        using var response = await client.SendAsync(request);');
  lines.push('        var body = await response.Content.ReadAsStringAsync();');
  lines.push('        Console.WriteLine($"{(int)response.StatusCode} {body}");');
  lines.push('    }');
  lines.push('}');
  return lines.join('\n');
}

export function generateJava(req: KangposRequest): string {
  const lines: string[] = [];
  const url = effectiveUrl(req);
  const payload = bodyPayload(req);
  const headers = headerPairs(req, true);
  lines.push('import java.net.URI;');
  lines.push('import java.net.http.HttpClient;');
  lines.push('import java.net.http.HttpRequest;');
  lines.push('import java.net.http.HttpResponse;');
  lines.push('');
  lines.push('public class Main {');
  lines.push('    public static void main(String[] args) throws Exception {');
  lines.push('        HttpClient client = HttpClient.newHttpClient();');
  lines.push('        HttpRequest request = HttpRequest.newBuilder()');
  lines.push('            .uri(URI.create(' + jsonSafe(url) + '))');
  for (const h of headers) {
    lines.push('            .header(' + jsonSafe(h.name) + ', ' + jsonSafe(h.value) + ')');
  }
  const bodyExpr = payload.bodyString
    ? 'HttpRequest.BodyPublishers.ofString(' + jsonSafe(payload.bodyString) + ')'
    : 'HttpRequest.BodyPublishers.noBody()';
  lines.push('            .method(' + jsonSafe(req.method || 'GET') + ', ' + bodyExpr + ')');
  lines.push('            .build();');
  lines.push('        HttpResponse<String> response = client.send(request, HttpResponse.BodyHandlers.ofString());');
  lines.push('        System.out.println(response.statusCode() + " " + response.body());');
  lines.push('    }');
  lines.push('}');
  return lines.join('\n');
}

export function generateRuby(req: KangposRequest): string {
  const lines: string[] = [];
  const url = effectiveUrl(req);
  const payload = bodyPayload(req);
  const headers = headerPairs(req, true);
  const methodClass: Record<string, string> = {
    GET: 'Get', POST: 'Post', PUT: 'Put', DELETE: 'Delete', PATCH: 'Patch', HEAD: 'Head', OPTIONS: 'Options'
  };
  const cls = methodClass[(req.method || 'GET').toUpperCase()] || 'Get';
  lines.push("require 'net/http'");
  lines.push("require 'uri'");
  lines.push('');
  lines.push('uri = URI.parse(' + jsonSafe(url) + ')');
  lines.push('http = Net::HTTP.new(uri.host, uri.port)');
  lines.push("http.use_ssl = uri.scheme == 'https'");
  lines.push(`request = Net::HTTP::${cls}.new(uri.request_uri)`);
  for (const h of headers) {
    lines.push('request[' + jsonSafe(h.name) + '] = ' + jsonSafe(h.value));
  }
  if (payload.bodyString) {
    lines.push('request.body = ' + jsonSafe(payload.bodyString));
  }
  lines.push('response = http.request(request)');
  lines.push('puts "#{response.code} #{response.body}"');
  return lines.join('\n');
}

export function generateDart(req: KangposRequest): string {
  const lines: string[] = [];
  const url = effectiveUrl(req);
  const payload = bodyPayload(req);
  const headers = headerPairs(req, true);
  lines.push("import 'package:http/http.dart' as http;");
  lines.push('');
  lines.push('void main() async {');
  lines.push('  var request = http.Request(' + jsonSafe(req.method || 'GET') + ', Uri.parse(' + jsonSafe(url) + '));');
  lines.push('  request.headers.addAll({');
  for (const h of headers) {
    lines.push('    ' + jsonSafe(h.name) + ': ' + jsonSafe(h.value) + ',');
  }
  lines.push('  });');
  if (payload.bodyString) {
    lines.push('  request.body = ' + jsonSafe(payload.bodyString) + ';');
  }
  lines.push('  var response = await request.send();');
  lines.push('  print(await response.stream.bytesToString());');
  lines.push('}');
  return lines.join('\n');
}

export function generateHttpie(req: KangposRequest): string {
  const parts = ['http', req.method || 'GET', curlEscape(effectiveUrl(req))];
  for (const h of headerPairs(req, true)) {
    parts.push(curlEscape(h.name + ':' + h.value));
  }
  const payload = bodyPayload(req);
  if (payload.bodyString) {
    return 'echo ' + curlEscape(payload.bodyString) + ' | ' + parts.join(' \\\n  ');
  }
  return parts.join(' \\\n  ');
}

export function generateRawHttp(req: KangposRequest): string {
  const urlStr = effectiveUrl(req);
  let host = '';
  let path = urlStr || '/';
  try {
    const u = new URL(/^https?:\/\//i.test(urlStr) ? urlStr : 'https://' + urlStr);
    host = u.host;
    path = u.pathname + u.search;
  } catch {
    // keep raw
  }
  const lines = [`${req.method || 'GET'} ${path} HTTP/1.1`];
  if (host) lines.push(`Host: ${host}`);
  for (const h of headerPairs(req, true)) {
    lines.push(`${h.name}: ${h.value}`);
  }
  const payload = bodyPayload(req);
  lines.push('');
  if (payload.bodyString) lines.push(payload.bodyString);
  return lines.join('\r\n');
}

export function generateJavaScript(req: KangposRequest): string {
  return generateNode(req);
}

export const CODEGEN_LANGUAGES = [
  { id: 'curl', label: 'cURL', ext: 'shellscript' },
  { id: 'javascript', label: 'JavaScript (fetch)', ext: 'javascript' },
  { id: 'node', label: 'Node.js (fetch)', ext: 'javascript' },
  { id: 'axios', label: 'Node.js (Axios)', ext: 'javascript' },
  { id: 'python', label: 'Python (requests)', ext: 'python' },
  { id: 'go', label: 'Go (net/http)', ext: 'go' },
  { id: 'php', label: 'PHP (cURL)', ext: 'php' },
  { id: 'csharp', label: 'C# (HttpClient)', ext: 'csharp' },
  { id: 'java', label: 'Java (HttpClient)', ext: 'java' },
  { id: 'ruby', label: 'Ruby (Net::HTTP)', ext: 'ruby' },
  { id: 'dart', label: 'Dart (http)', ext: 'dart' },
  { id: 'httpie', label: 'HTTPie', ext: 'shellscript' },
  { id: 'http', label: 'Raw HTTP', ext: 'http' }
];

export function generateCode(lang: string, req: KangposRequest): string {
  switch (lang) {
    case 'curl':
      return generateCurl(req);
    case 'node':
      return generateNode(req);
    case 'javascript':
      return generateJavaScript(req);
    case 'axios':
      return generateAxios(req);
    case 'python':
      return generatePython(req);
    case 'go':
      return generateGo(req);
    case 'php':
      return generatePhp(req);
    case 'csharp':
      return generateCsharp(req);
    case 'java':
      return generateJava(req);
    case 'ruby':
      return generateRuby(req);
    case 'dart':
      return generateDart(req);
    case 'httpie':
      return generateHttpie(req);
    case 'http':
      return generateRawHttp(req);
    default:
      return generateCurl(req);
  }
}
