import * as vscode from 'vscode';
import { CookieEntry } from '../types';
import { store } from '../data/store';

export class CookiePanel {
  private static panel: vscode.WebviewPanel | undefined;

  static show(): void {
    if (CookiePanel.panel) {
      CookiePanel.panel.reveal();
      return;
    }
    const panel = vscode.window.createWebviewPanel(
      'kangposCookies',
      'Kangpos · Cookies',
      { viewColumn: vscode.ViewColumn.Active, preserveFocus: false },
      { enableScripts: true, retainContextWhenHidden: true }
    );
    CookiePanel.panel = panel;
    const sub = store.onDidChange(() => {
      if (CookiePanel.panel) {
        void CookiePanel.panel.webview.postMessage({ command: 'refresh', cookies: store.cookies });
      }
    });
    panel.onDidDispose(() => {
      CookiePanel.panel = undefined;
      sub.dispose();
    });
    panel.webview.onDidReceiveMessage(async msg => {
      const m = msg as { command: string; [key: string]: unknown };
      if (m.command === 'upsert') {
        store.upsertCookie(m.cookie as Omit<CookieEntry, 'id'> & { id?: string });
      } else if (m.command === 'delete') {
        store.deleteCookie(String(m.id || ''));
      } else if (m.command === 'clear-domain') {
        store.clearCookies(String(m.domain || ''));
      } else if (m.command === 'clear-all') {
        const confirm = await vscode.window.showWarningMessage('Clear all cookies?', { modal: true }, 'Clear All');
        if (confirm === 'Clear All') store.clearCookies();
      }
    });
    panel.webview.html = cookieHtml(store.cookies);
  }
}

function cookieHtml(cookies: CookieEntry[]): string {
  const json = JSON.stringify(cookies).replace(/</g, '\\u003c');
  return `<!DOCTYPE html>
<html>
<head>
<meta charset="UTF-8">
<style>
* { box-sizing: border-box; }
body { margin: 0; padding: 14px 18px 60px; color: var(--vscode-editor-foreground, #ccc); background: var(--vscode-editor-background, #1e1e1e); font-family: var(--vscode-font-family, sans-serif); font-size: 13px; }
input { background: var(--vscode-input-background, #3c3c3c); color: var(--vscode-input-foreground, #ccc); border: 1px solid var(--vscode-input-border, rgba(128,128,128,0.3)); border-radius: 3px; padding: 4px 8px; font-size: 12px; outline: none; }
input:focus { border-color: #29b6f6; }
button { background: var(--vscode-button-secondaryBackground, #3a3d41); color: var(--vscode-button-secondaryForeground, #fff); border: none; border-radius: 3px; height: 25px; padding: 0 10px; cursor: pointer; font-size: 12px; }
button.primary { background: #29b6f6; color: #fff; }
button.danger { background: #c62828; color: #fff; }
.head { display: flex; gap: 8px; align-items: center; margin-bottom: 12px; flex-wrap: wrap; }
.head h2 { margin: 0; font-size: 15px; }
.spacer { flex: 1; }
.addform { display: flex; gap: 6px; flex-wrap: wrap; margin-bottom: 14px; padding: 10px; border: 1px solid rgba(128,128,128,0.22); border-radius: 4px; background: rgba(128,128,128,0.05); }
.domain-box { border: 1px solid rgba(128,128,128,0.24); border-radius: 4px; margin-bottom: 12px; overflow: hidden; }
.domain-head { display: flex; align-items: center; gap: 8px; padding: 7px 10px; background: rgba(128,128,128,0.1); font-weight: 600; }
table { width: 100%; border-collapse: collapse; font-size: 12px; }
th, td { text-align: left; padding: 5px 8px; border-bottom: 1px solid rgba(128,128,128,0.14); word-break: break-word; }
th { font-size: 10.5px; color: var(--vscode-descriptionForeground); text-transform: uppercase; }
td.mono { font-family: var(--vscode-editor-font-family, monospace); }
.hint { color: var(--vscode-descriptionForeground, #888); font-size: 12px; margin: 6px 0 12px; }
</style>
</head>
<body>
<div class="head">
  <h2>Cookie Jar</h2>
  <input id="search" placeholder="Filter domain or name..." style="width:220px">
  <span class="spacer"></span>
  <button id="clearAll" class="danger">Clear All Cookies</button>
</div>
<div class="hint">Cookies returned via <code>Set-Cookie</code> are stored automatically and sent on matching requests.</div>
<div class="addform">
  <input id="cDomain" placeholder="Domain (e.g. api.example.com)" style="flex:2;min-width:140px">
  <input id="cPath" placeholder="Path" value="/" style="width:70px">
  <input id="cName" placeholder="Cookie Name" style="flex:2;min-width:110px">
  <input id="cValue" placeholder="Cookie Value" style="flex:3;min-width:140px">
  <button id="addBtn" class="primary">+ Add Cookie</button>
</div>
<div id="list"></div>
<script>
var vscode = acquireVsCodeApi();
var cookies = ${json};
var q = '';
function $(s) { return document.querySelector(s); }
function $all(s) { return Array.prototype.slice.call(document.querySelectorAll(s)); }
function esc(s) { return String(s === null || s === undefined ? '' : s).replace(/&/g,'&amp;').replace(/</g,'&lt;').replace(/>/g,'&gt;').replace(/"/g,'&quot;'); }

function render() {
  var filtered = cookies.filter(function (c) {
    if (!q) return true;
    var lq = q.toLowerCase();
    return (c.domain||'').toLowerCase().indexOf(lq) > -1 || (c.name||'').toLowerCase().indexOf(lq) > -1 || (c.value||'').toLowerCase().indexOf(lq) > -1;
  });
  if (filtered.length === 0) {
    $('#list').innerHTML = '<div class="hint" style="text-align:center;padding:24px">No cookies stored.</div>';
    return;
  }
  var groups = {};
  filtered.forEach(function (c) {
    var d = c.domain || 'unknown';
    if (!groups[d]) groups[d] = [];
    groups[d].push(c);
  });
  var html = '';
  Object.keys(groups).sort().forEach(function (dom) {
    var items = groups[dom];
    html += '<div class="domain-box"><div class="domain-head"><span>' + esc(dom) + ' (' + items.length + ')</span><span class="spacer"></span>' +
      '<button data-cleardom="' + esc(dom) + '">Clear Domain</button></div>' +
      '<table><thead><tr><th>Name</th><th>Value</th><th>Path</th><th>Expires</th><th>Flags</th><th></th></tr></thead><tbody>';
    items.forEach(function (c) {
      var flags = [c.httpOnly ? 'HttpOnly' : '', c.secure ? 'Secure' : '', c.sameSite ? 'SameSite=' + c.sameSite : ''].filter(Boolean).join(', ');
      html += '<tr><td class="mono">' + esc(c.name) + '</td><td class="mono">' + esc(c.value) + '</td><td>' + esc(c.path || '/') + '</td><td>' + esc(c.expires || 'Session') + '</td><td>' + esc(flags) + '</td>' +
        '<td><button data-del="' + esc(c.id) + '" style="background:transparent;color:#ef5350">&times;</button></td></tr>';
    });
    html += '</tbody></table></div>';
  });
  $('#list').innerHTML = html;
  $all('[data-del]').forEach(function (b) {
    b.addEventListener('click', function () { vscode.postMessage({ command: 'delete', id: b.getAttribute('data-del') }); });
  });
  $all('[data-cleardom]').forEach(function (b) {
    b.addEventListener('click', function () { vscode.postMessage({ command: 'clear-domain', domain: b.getAttribute('data-cleardom') }); });
  });
}

$('#search').addEventListener('input', function (e) { q = e.target.value; render(); });
$('#clearAll').addEventListener('click', function () { vscode.postMessage({ command: 'clear-all' }); });
$('#addBtn').addEventListener('click', function () {
  var domain = $('#cDomain').value.trim();
  var name = $('#cName').value.trim();
  if (!domain || !name) return;
  vscode.postMessage({ command: 'upsert', cookie: { domain: domain, path: $('#cPath').value.trim() || '/', name: name, value: $('#cValue').value } });
  $('#cName').value = '';
  $('#cValue').value = '';
});
window.addEventListener('message', function (ev) {
  if (ev.data && ev.data.command === 'refresh') { cookies = ev.data.cookies || []; render(); }
});
render();
</script>
</body>
</html>`;
}
