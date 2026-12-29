import * as vscode from 'vscode';
import { AuthConfig, KangposCollection, KV } from '../types';
import { store } from '../data/store';
import { newAuth } from '../utils/utils';

export class CollectionPanel {
  private static panels = new Map<string, vscode.WebviewPanel>();

  static show(collectionId: string): void {
    const col = store.getCollection(collectionId);
    if (!col) {
      void vscode.window.showInformationMessage('Kangpos: Collection not found');
      return;
    }
    const existing = CollectionPanel.panels.get(collectionId);
    if (existing) {
      existing.reveal();
      return;
    }
    const panel = vscode.window.createWebviewPanel(
      'kangposCollection',
      'Collection · ' + col.name,
      { viewColumn: vscode.ViewColumn.Active, preserveFocus: false },
      { enableScripts: true, retainContextWhenHidden: true }
    );
    CollectionPanel.panels.set(collectionId, panel);
    panel.onDidDispose(() => {
      CollectionPanel.panels.delete(collectionId);
    });
    panel.webview.onDidReceiveMessage(msg => {
      const m = msg as { command: string; [key: string]: unknown };
      if (m.command === 'save') {
        store.updateCollectionSettings(collectionId, {
          name: typeof m.name === 'string' ? m.name : undefined,
          baseUrl: typeof m.baseUrl === 'string' ? m.baseUrl : '',
          description: typeof m.description === 'string' ? m.description : '',
          auth: m.auth as AuthConfig,
          headers: (m.headers as KV[]) || [],
          envVars: (m.envVars as KV[]) || [],
          preRequestScript: typeof m.preRequestScript === 'string' ? m.preRequestScript : '',
          postResponseScript: typeof m.postResponseScript === 'string' ? m.postResponseScript : ''
        });
        const updated = store.getCollection(collectionId);
        if (updated) panel.title = 'Collection · ' + updated.name;
        void panel.webview.postMessage({ command: 'saved' });
        vscode.window.setStatusBarMessage('Kangpos: Collection settings saved', 2500);
      }
    });
    panel.webview.html = collectionHtml(col);
  }
}

function collectionHtml(col: KangposCollection): string {
  const initData = {
    _id: col._id,
    name: col.name,
    baseUrl: col.baseUrl || '',
    description: col.description || '',
    auth: col.auth || newAuth(),
    headers: col.headers || [],
    envVars: col.envVars || [],
    preRequestScript: col.preRequestScript || '',
    postResponseScript: col.postResponseScript || ''
  };
  const json = JSON.stringify(initData).replace(/</g, '\\u003c');
  return `<!DOCTYPE html>
<html>
<head>
<meta charset="UTF-8">
<style>
* { box-sizing: border-box; }
body { margin: 0; padding: 14px 18px 60px; color: var(--vscode-editor-foreground, #ccc); background: var(--vscode-editor-background, #1e1e1e); font-family: var(--vscode-font-family, sans-serif); font-size: 13px; }
input, select, textarea { background: var(--vscode-input-background, #3c3c3c); color: var(--vscode-input-foreground, #ccc); border: 1px solid var(--vscode-input-border, rgba(128,128,128,0.3)); border-radius: 3px; padding: 5px 8px; font-size: 12px; outline: none; }
input:focus, select:focus, textarea:focus { border-color: #29b6f6; }
textarea { font-family: var(--vscode-editor-font-family, monospace); width: 100%; line-height: 1.5; }
button { background: var(--vscode-button-secondaryBackground, #3a3d41); color: var(--vscode-button-secondaryForeground, #fff); border: none; border-radius: 3px; height: 26px; padding: 0 12px; cursor: pointer; font-size: 12px; }
button.primary { background: #29b6f6; color: #fff; font-weight: 600; }
.head { display: flex; align-items: center; gap: 10px; margin-bottom: 14px; }
.head h2 { margin: 0; font-size: 15px; }
.spacer { flex: 1; }
.toast { color: #66bb6a; font-size: 12px; opacity: 0; transition: opacity 0.25s; }
.toast.show { opacity: 1; }
.tabs { display: flex; gap: 16px; border-bottom: 1px solid rgba(128,128,128,0.25); margin-bottom: 14px; }
.tab { padding: 7px 1px; cursor: pointer; font-size: 12.5px; color: var(--vscode-descriptionForeground, #999); border-bottom: 2px solid transparent; }
.tab.active { color: var(--vscode-editor-foreground); border-bottom-color: #29b6f6; font-weight: 500; }
.grid { display: grid; grid-template-columns: 140px 1fr; gap: 8px; align-items: center; max-width: 720px; }
.lbl { font-size: 11px; color: var(--vscode-descriptionForeground, #999); text-transform: uppercase; letter-spacing: 0.4px; }
.hint { color: var(--vscode-descriptionForeground, #888); font-size: 12px; margin: 6px 0 10px; }
.kv-row { display: flex; gap: 6px; margin-bottom: 6px; align-items: center; max-width: 780px; }
.kv-row input[type="text"], .kv-row input[type="password"] { flex: 1; }
.del { background: transparent; color: #999; font-size: 16px; padding: 0 6px; }
.del:hover { color: #ef5350; }
</style>
</head>
<body>
<div class="head">
  <h2>Collection Settings</h2>
  <span id="toast" class="toast">Saved ✓</span>
  <span class="spacer"></span>
  <button id="saveBtn" class="primary">Save Settings</button>
</div>
<div class="tabs" id="tabs"></div>
<div id="body"></div>
<script>
var vscode = acquireVsCodeApi();
var data = ${json};
var tab = 'general';
function $(s) { return document.querySelector(s); }
function $all(s) { return Array.prototype.slice.call(document.querySelectorAll(s)); }
function esc(s) { return String(s === null || s === undefined ? '' : s).replace(/&/g,'&amp;').replace(/</g,'&lt;').replace(/>/g,'&gt;').replace(/"/g,'&quot;'); }

function renderTabs() {
  var defs = [['general','General'],['auth','Auth'],['headers','Headers (' + (data.headers||[]).length + ')'],['vars','Variables (' + (data.envVars||[]).length + ')'],['scripts','Scripts']];
  $('#tabs').innerHTML = defs.map(function (d) { return '<div class="tab' + (tab === d[0] ? ' active' : '') + '" data-t="' + d[0] + '">' + d[1] + '</div>'; }).join('');
  $all('.tab').forEach(function (el) {
    el.addEventListener('click', function () { tab = el.getAttribute('data-t'); renderTabs(); renderBody(); });
  });
}

function renderKvList(list, keyPh, valPh, allowSecret) {
  var html = '';
  list.forEach(function (item, i) {
    html += '<div class="kv-row" data-i="' + i + '">' +
      '<input type="checkbox" data-act="chk"' + (!item.disabled ? ' checked' : '') + '>' +
      '<input type="text" data-act="name" value="' + esc(item.name) + '" placeholder="' + keyPh + '">' +
      '<input type="' + (item.secret ? 'password' : 'text') + '" data-act="val" value="' + esc(item.value) + '" placeholder="' + valPh + '">' +
      (allowSecret ? '<label style="font-size:11px;display:flex;gap:3px;align-items:center"><input type="checkbox" data-act="sec"' + (item.secret ? ' checked' : '') + '>Secret</label>' : '') +
      '<button class="del" data-act="del">&times;</button>' +
    '</div>';
  });
  html += '<button id="addKv">+ Add Row</button>';
  return html;
}

function bindKvList(list) {
  $all('.kv-row').forEach(function (row) {
    var i = parseInt(row.getAttribute('data-i'), 10);
    row.querySelector('[data-act="chk"]').addEventListener('change', function (e) { list[i].disabled = !e.target.checked; });
    row.querySelector('[data-act="name"]').addEventListener('input', function (e) { list[i].name = e.target.value; });
    row.querySelector('[data-act="val"]').addEventListener('input', function (e) { list[i].value = e.target.value; });
    var sec = row.querySelector('[data-act="sec"]');
    if (sec) sec.addEventListener('change', function (e) { list[i].secret = e.target.checked; renderBody(); });
    row.querySelector('[data-act="del"]').addEventListener('click', function () { list.splice(i, 1); renderTabs(); renderBody(); });
  });
  $('#addKv').addEventListener('click', function () { list.push({ name: '', value: '', disabled: false }); renderTabs(); renderBody(); });
}

function renderBody() {
  var b = $('#body');
  if (tab === 'general') {
    b.innerHTML =
      '<div class="grid">' +
        '<div class="lbl">Collection Name</div><input id="cName" value="' + esc(data.name) + '">' +
        '<div class="lbl">Base URL</div><input id="cBaseUrl" value="' + esc(data.baseUrl) + '" placeholder="e.g. https://api.example.com/v1 or {{baseUrl}}">' +
      '</div>' +
      '<div class="hint">Requests in this collection with relative URLs (e.g. <code>/users</code>) automatically prepend Base URL.</div>' +
      '<div class="lbl" style="margin:12px 0 6px">Description</div>' +
      '<textarea id="cDesc" rows="7" placeholder="Collection documentation..."></textarea>';
    $('#cDesc').value = data.description || '';
    $('#cName').addEventListener('input', function (e) { data.name = e.target.value; });
    $('#cBaseUrl').addEventListener('input', function (e) { data.baseUrl = e.target.value; });
    $('#cDesc').addEventListener('input', function (e) { data.description = e.target.value; });
  } else if (tab === 'auth') {
    var a = data.auth;
    var types = [['none','No Auth'],['bearer','Bearer Token'],['basic','Basic Auth'],['apikey','API Key'],['digest','Digest Auth']];
    var html = '<div class="hint">Requests set to <strong>Inherit from Collection</strong> will use this authorization.</div>' +
      '<div class="grid"><div class="lbl">Auth Type</div><select id="aType">' +
      types.map(function (t) { return '<option value="' + t[0] + '"' + (a.type === t[0] ? ' selected' : '') + '>' + t[1] + '</option>'; }).join('') +
      '</select>';
    if (a.type === 'bearer') {
      html += '<div class="lbl">Token</div><input id="aToken" value="' + esc(a.bearer.token) + '">' +
        '<div class="lbl">Prefix</div><input id="aPrefix" value="' + esc(a.bearer.prefix !== undefined ? a.bearer.prefix : 'Bearer') + '">';
    } else if (a.type === 'basic') {
      html += '<div class="lbl">Username</div><input id="aUser" value="' + esc(a.basic.username) + '">' +
        '<div class="lbl">Password</div><input id="aPass" type="password" value="' + esc(a.basic.password) + '">';
    } else if (a.type === 'apikey') {
      html += '<div class="lbl">Key</div><input id="aKey" value="' + esc(a.apikey.key) + '">' +
        '<div class="lbl">Value</div><input id="aVal" value="' + esc(a.apikey.value) + '">' +
        '<div class="lbl">Add to</div><select id="aIn"><option value="header"' + (a.apikey.in === 'header' ? ' selected' : '') + '>Header</option><option value="query"' + (a.apikey.in === 'query' ? ' selected' : '') + '>Query</option></select>';
    } else if (a.type === 'digest') {
      if (!a.digest) a.digest = { username: '', password: '' };
      html += '<div class="lbl">Username</div><input id="dUser" value="' + esc(a.digest.username) + '">' +
        '<div class="lbl">Password</div><input id="dPass" type="password" value="' + esc(a.digest.password) + '">';
    }
    html += '</div>';
    b.innerHTML = html;
    $('#aType').addEventListener('change', function (e) { a.type = e.target.value; renderBody(); });
    var bind = function (id, fn) { var el = $('#' + id); if (el) el.addEventListener('input', function (e) { fn(e.target.value); }); };
    bind('aToken', function (v) { a.bearer.token = v; });
    bind('aPrefix', function (v) { a.bearer.prefix = v; });
    bind('aUser', function (v) { a.basic.username = v; });
    bind('aPass', function (v) { a.basic.password = v; });
    bind('aKey', function (v) { a.apikey.key = v; });
    bind('aVal', function (v) { a.apikey.value = v; });
    bind('dUser', function (v) { a.digest.username = v; });
    bind('dPass', function (v) { a.digest.password = v; });
    var aIn = $('#aIn');
    if (aIn) aIn.addEventListener('change', function (e) { a.apikey.in = e.target.value; });
  } else if (tab === 'headers') {
    b.innerHTML = '<div class="hint">Headers defined here are automatically added to every request in this collection (unless overridden by the request).</div>' +
      renderKvList(data.headers, 'Header Name', 'Value', false);
    bindKvList(data.headers);
  } else if (tab === 'vars') {
    b.innerHTML = '<div class="hint">Collection variables usable with <code>{{var}}</code> inside any request in this collection.</div>' +
      renderKvList(data.envVars, 'Variable Name', 'Value', true);
    bindKvList(data.envVars);
  } else if (tab === 'scripts') {
    b.innerHTML =
      '<div class="lbl" style="margin-bottom:6px">Collection Pre-request Script</div>' +
      '<div class="hint">Runs before every request in this collection.</div>' +
      '<textarea id="cPre" rows="7" spellcheck="false"></textarea>' +
      '<div class="lbl" style="margin:14px 0 6px">Collection Post-response Test Script</div>' +
      '<div class="hint">Runs after every response in this collection.</div>' +
      '<textarea id="cPost" rows="7" spellcheck="false"></textarea>';
    $('#cPre').value = data.preRequestScript || '';
    $('#cPost').value = data.postResponseScript || '';
    $('#cPre').addEventListener('input', function (e) { data.preRequestScript = e.target.value; });
    $('#cPost').addEventListener('input', function (e) { data.postResponseScript = e.target.value; });
  }
}

$('#saveBtn').addEventListener('click', function () {
  vscode.postMessage({
    command: 'save',
    name: data.name,
    baseUrl: data.baseUrl,
    description: data.description,
    auth: data.auth,
    headers: data.headers,
    envVars: data.envVars,
    preRequestScript: data.preRequestScript,
    postResponseScript: data.postResponseScript
  });
});

window.addEventListener('message', function (ev) {
  if (ev.data && ev.data.command === 'saved') {
    var t = $('#toast');
    t.classList.add('show');
    setTimeout(function () { t.classList.remove('show'); }, 1800);
  }
});

renderTabs();
renderBody();
</script>
</body>
</html>`;
}
