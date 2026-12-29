import * as vscode from 'vscode';
import * as fs from 'fs';
import * as path from 'path';
import { KangposEnv, KV } from '../types';
import { store } from '../data/store';
import { importEnvironmentText } from '../data/importer';

export interface EnvUiInit {
  environments: KangposEnv[];
  activeEnvId: string;
}

export class EnvPanel {
  private static panels: vscode.WebviewPanel[] = [];

  static show(): void {
    if (EnvPanel.panels.length > 0) {
      EnvPanel.panels[0].reveal();
      return;
    }
    const panel = vscode.window.createWebviewPanel(
      'kangposEnvs',
      'Kangpos · Environments',
      { viewColumn: vscode.ViewColumn.Active, preserveFocus: false },
      { enableScripts: true, retainContextWhenHidden: true }
    );
    EnvPanel.panels.push(panel);
    let sub: vscode.Disposable | undefined;
    panel.onDidDispose(() => {
      EnvPanel.panels = EnvPanel.panels.filter(p => p !== panel);
      if (sub) sub.dispose();
    });
    panel.webview.onDidReceiveMessage(msg => void EnvPanel.onMessage(panel, msg as { command: string; [key: string]: unknown }));
    // FIXED: use postMessage('refresh') instead of resetting panel.webview.html (which destroyed input focus!)
    sub = store.onDidChange(() => {
      if (!EnvPanel.panels.includes(panel)) return;
      void panel.webview.postMessage({
        command: 'refresh',
        init: { environments: store.environments, activeEnvId: store.activeEnvId }
      });
    });
    panel.webview.html = envHtml({ environments: store.environments, activeEnvId: store.activeEnvId });
  }

  private static async onMessage(panel: vscode.WebviewPanel, msg: { command: string; [key: string]: unknown }): Promise<void> {
    switch (msg.command) {
      case 'env-create': {
        const name = await vscode.window.showInputBox({ prompt: 'Environment name', value: 'New Environment' });
        if (name) store.addEnv(name);
        break;
      }
      case 'env-import': {
        const uris = await vscode.window.showOpenDialog({
          canSelectMany: false,
          filters: { 'Environment Files': ['json', 'env', 'txt'] }
        });
        if (!uris || uris.length === 0) return;
        try {
          const text = fs.readFileSync(uris[0].fsPath, 'utf8');
          const fallback = path.basename(uris[0].fsPath, path.extname(uris[0].fsPath)) || 'Imported Env';
          const parsed = importEnvironmentText(text, fallback);
          if (!parsed) {
            void vscode.window.showErrorMessage('Kangpos: Could not parse environment file');
            return;
          }
          store.addEnv(parsed.name, parsed.variables);
          void vscode.window.showInformationMessage(`Kangpos: Imported environment "${parsed.name}" (${parsed.variables.length} variables)`);
        } catch (e) {
          void vscode.window.showErrorMessage('Kangpos: Import failed - ' + (e instanceof Error ? e.message : String(e)));
        }
        break;
      }
      case 'env-export': {
        const id = String(msg.id || '');
        const env = store.environments.find(e => e._id === id);
        if (!env) return;
        const uri = await vscode.window.showSaveDialog({
          defaultUri: vscode.Uri.file(env.name.replace(/[^\w\-]+/g, '_') + '.env.json')
        });
        if (!uri) return;
        await vscode.workspace.fs.writeFile(uri, Buffer.from(JSON.stringify(env, null, 2), 'utf8'));
        void vscode.window.showInformationMessage('Kangpos: Environment exported to ' + uri.fsPath);
        break;
      }
      case 'env-delete': {
        const id = String(msg.id || '');
        if (!id || id === 'g') break;
        const env = store.environments.find(e => e._id === id);
        const confirm = await vscode.window.showWarningMessage(
          'Delete environment "' + (env ? env.name : id) + '"?',
          { modal: true },
          'Delete'
        );
        if (confirm === 'Delete') store.deleteEnv(id);
        break;
      }
      case 'env-rename': {
        const id = String(msg.id || '');
        const name = typeof msg.name === 'string' ? msg.name : '';
        if (id && name) store.renameEnv(id, name);
        break;
      }
      case 'env-set-active': {
        store.setActiveEnv(String(msg.id || 'g'));
        break;
      }
      case 'env-vars': {
        const id = String(msg.id || '');
        const variables = (msg.variables || []) as KV[];
        if (id) {
          store.updateEnvVars(
            id,
            variables.map(v => ({
              name: String(v.name || ''),
              value: String(v.value || ''),
              disabled: !!v.disabled,
              secret: !!v.secret
            }))
          );
          void panel.webview.postMessage({ command: 'saved', id });
        }
        break;
      }
      default:
        break;
    }
  }
}

export function envHtml(init: EnvUiInit): string {
  const json = JSON.stringify(init).replace(/</g, '\\u003c');
  return `<!DOCTYPE html>
<html>
<head>
<meta charset="UTF-8">
<style>
* { box-sizing: border-box; }
body {
  margin: 0; padding: 14px 18px 60px;
  color: var(--vscode-editor-foreground, #ccc);
  background: var(--vscode-editor-background, #1e1e1e);
  font-family: var(--vscode-font-family, sans-serif); font-size: 13px;
}
input, textarea {
  background: var(--vscode-input-background, #3c3c3c);
  color: var(--vscode-input-foreground, #ccc);
  border: 1px solid var(--vscode-input-border, rgba(128,128,128,0.3));
  border-radius: 3px; padding: 4px 8px; font-size: 12px; outline: none;
}
input:focus, textarea:focus { border-color: #29b6f6; }
textarea { width: 100%; font-family: var(--vscode-editor-font-family, monospace); line-height: 1.5; }
button {
  background: var(--vscode-button-secondaryBackground, #3a3d41);
  color: var(--vscode-button-secondaryForeground, #fff);
  border: none; border-radius: 3px; height: 25px; padding: 0 10px; cursor: pointer; font-size: 12px;
}
button.primary { background: #29b6f6; color: #fff; font-weight: 600; }
button.ghost { background: transparent; color: var(--vscode-editor-foreground, #ccc); font-size: 15px; padding: 0 7px; }
button.ghost:hover { color: #ef5350; }
.top { display: flex; gap: 8px; align-items: center; margin-bottom: 12px; flex-wrap: wrap; }
.env-block { border: 1px solid var(--vscode-panel-border, rgba(128,128,128,0.28)); border-radius: 4px; margin-bottom: 14px; }
.env-head { display: flex; gap: 8px; align-items: center; padding: 8px 10px; background: rgba(128,128,128,0.08); flex-wrap: wrap; }
.env-head input { font-weight: 700; }
.env-name { width: 200px; }
.active-badge { background: #2e7d32; color: #fff; border-radius: 10px; padding: 2px 10px; font-size: 10px; font-weight: 700; }
.spacer { flex: 1; }
.vars { padding: 8px 10px 10px; }
.var-row { display: flex; gap: 6px; margin: 5px 0; align-items: center; }
.var-row.off input { opacity: 0.45; text-decoration: line-through; }
.var-row input.vname { flex: 2; }
.var-row input.vvalue { flex: 5; font-family: var(--vscode-editor-font-family, monospace); }
.var-del { background: transparent; color: var(--vscode-editor-foreground, #ccc); font-size: 15px; padding: 0 6px; }
.var-del:hover { color: #e74c3c; }
.hint { color: var(--vscode-descriptionForeground, #888); font-size: 12px; margin: 4px 0 10px; line-height: 1.45; }
.saved-badge { font-size: 11px; color: #66bb6a; }
</style>
</head>
<body>
<div id="app"></div>
<script>
var INIT = ${json};
var vscode = acquireVsCodeApi();
var bulkEnv = {};
var editingInside = false;

function $(sel) { return document.querySelector(sel); }
function $all(sel) { return Array.prototype.slice.call(document.querySelectorAll(sel)); }
function esc(s) {
  return String(s === null || s === undefined ? '' : s)
    .replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
}

function render() {
  var app = $('#app');
  var html = '<div class="hint">Use variables in requests with <code>{{variable}}</code>. Dynamic variables: <code>{{$guid}}</code>, <code>{{$timestamp}}</code>, <code>{{$isoTimestamp}}</code>, <code>{{$randomInt}}</code>, <code>{{$randomEmail}}</code>, <code>{{$randomFullName}}</code>.</div>';
  html += '<div class="top"><button id="addEnv" class="primary">+ New Environment</button><button id="importEnv">Import (.env / Postman / JSON)</button></div>';
  INIT.environments.forEach(function (env) {
    var isGlobal = env.type === 'g';
    var isActive = env._id === INIT.activeEnvId;
    var isBulk = !!bulkEnv[env._id];
    html += '<div class="env-block" data-id="' + esc(env._id) + '">' +
      '<div class="env-head">' +
        '<input class="env-name" data-act="rename" value="' + esc(env.name) + '"' + (isGlobal ? ' disabled' : '') + '>' +
        (isActive ? '<span class="active-badge">ACTIVE</span>' : '<button data-act="setactive">Set Active</button>') +
        '<span class="saved-badge" data-saved="' + esc(env._id) + '"></span>' +
        '<div class="spacer"></div>' +
        '<button data-act="bulk">' + (isBulk ? 'Table View' : 'Bulk .env Edit') + '</button>' +
        '<button data-act="export">Export</button>' +
        (isGlobal ? '' : '<button class="ghost" data-act="delete" title="Delete">&times;</button>') +
      '</div>' +
      '<div class="vars">';
    if (isBulk) {
      var lines = (env.variables || []).map(function (v) { return (v.disabled ? '# ' : '') + (v.name || '') + '=' + (v.value || ''); }).join('\\n');
      html += '<textarea rows="7" data-act="bulkarea" spellcheck="false" placeholder="KEY=VALUE">' + esc(lines) + '</textarea>' +
        '<div style="margin-top:6px"><button class="primary" data-act="savebulk">Apply Bulk Changes</button></div>';
    } else {
      (env.variables || []).forEach(function (v, i) {
        html += '<div class="var-row' + (v.disabled ? ' off' : '') + '" data-i="' + i + '">' +
          '<input type="checkbox" data-act="vchk"' + (!v.disabled ? ' checked' : '') + '>' +
          '<input class="vname" data-act="vname" value="' + esc(v.name) + '" placeholder="Variable Name">' +
          '<input class="vvalue" type="' + (v.secret ? 'password' : 'text') + '" data-act="vvalue" value="' + esc(v.value) + '" placeholder="Value">' +
          '<label style="font-size:11px;display:flex;gap:3px;align-items:center"><input type="checkbox" data-act="vsec"' + (v.secret ? ' checked' : '') + '>Secret</label>' +
          '<button class="var-del" data-act="vdel">&times;</button>' +
        '</div>';
      });
      html += '<div style="margin-top:8px"><button data-act="addvar">+ Add Variable</button></div>';
    }
    html += '</div></div>';
  });
  app.innerHTML = html;

  $('#addEnv').addEventListener('click', function () { vscode.postMessage({ command: 'env-create' }); });
  $('#importEnv').addEventListener('click', function () { vscode.postMessage({ command: 'env-import' }); });

  $all('.env-block').forEach(function (block) {
    var id = block.getAttribute('data-id');
    var envObj = INIT.environments.find(function (e) { return e._id === id; });
    var renameEl = block.querySelector('[data-act="rename"]');
    if (renameEl) renameEl.addEventListener('change', function (e) {
      vscode.postMessage({ command: 'env-rename', id: id, name: e.target.value });
    });
    var setActive = block.querySelector('[data-act="setactive"]');
    if (setActive) setActive.addEventListener('click', function () { vscode.postMessage({ command: 'env-set-active', id: id }); });
    var del = block.querySelector('[data-act="delete"]');
    if (del) del.addEventListener('click', function () { vscode.postMessage({ command: 'env-delete', id: id }); });
    var exp = block.querySelector('[data-act="export"]');
    if (exp) exp.addEventListener('click', function () { vscode.postMessage({ command: 'env-export', id: id }); });
    var bulkBtn = block.querySelector('[data-act="bulk"]');
    if (bulkBtn) bulkBtn.addEventListener('click', function () { bulkEnv[id] = !bulkEnv[id]; render(); });

    var saveBulk = block.querySelector('[data-act="savebulk"]');
    if (saveBulk) saveBulk.addEventListener('click', function () {
      var text = block.querySelector('[data-act="bulkarea"]').value;
      var vars = [];
      text.split(/\\r?\\n/).forEach(function (line) {
        var l = line.trim();
        if (!l) return;
        var disabled = false;
        if (l.charAt(0) === '#') { disabled = true; l = l.slice(1).trim(); }
        var eq = l.indexOf('=');
        if (eq > 0) vars.push({ name: l.slice(0, eq).trim(), value: l.slice(eq + 1).trim(), disabled: disabled, secret: false });
      });
      if (envObj) envObj.variables = vars;
      bulkEnv[id] = false;
      vscode.postMessage({ command: 'env-vars', id: id, variables: vars });
      render();
    });

    var addVar = block.querySelector('[data-act="addvar"]');
    if (addVar) addVar.addEventListener('click', function () {
      var vars = collectVars(block);
      vars.push({ name: '', value: '', disabled: false, secret: false });
      if (envObj) envObj.variables = vars;
      editingInside = true;
      vscode.postMessage({ command: 'env-vars', id: id, variables: vars });
      render();
      var rows = document.querySelectorAll('.env-block[data-id="' + id + '"] .var-row');
      if (rows.length) { var inp = rows[rows.length - 1].querySelector('[data-act="vname"]'); if (inp) inp.focus(); }
      setTimeout(function () { editingInside = false; }, 150);
    });

    var timer = null;
    function pushVars() {
      var vars = collectVars(block);
      if (envObj) envObj.variables = vars;
      editingInside = true;
      if (timer) clearTimeout(timer);
      timer = setTimeout(function () {
        vscode.postMessage({ command: 'env-vars', id: id, variables: vars });
        setTimeout(function () { editingInside = false; }, 150);
      }, 220);
    }

    block.querySelectorAll('.var-row').forEach(function (row) {
      var i = parseInt(row.getAttribute('data-i'), 10);
      row.querySelector('[data-act="vchk"]').addEventListener('change', function (e) {
        row.classList.toggle('off', !e.target.checked);
        pushVars();
      });
      row.querySelector('[data-act="vname"]').addEventListener('input', pushVars);
      row.querySelector('[data-act="vvalue"]').addEventListener('input', pushVars);
      row.querySelector('[data-act="vsec"]').addEventListener('change', function (e) {
        row.querySelector('[data-act="vvalue"]').type = e.target.checked ? 'password' : 'text';
        pushVars();
      });
      row.querySelector('[data-act="vdel"]').addEventListener('click', function () {
        var vars = collectVars(block);
        vars.splice(i, 1);
        if (envObj) envObj.variables = vars;
        vscode.postMessage({ command: 'env-vars', id: id, variables: vars });
        render();
      });
    });
  });
}

function collectVars(block) {
  var rows = block.querySelectorAll('.var-row');
  var vars = [];
  rows.forEach(function (row) {
    vars.push({
      name: row.querySelector('[data-act="vname"]').value,
      value: row.querySelector('[data-act="vvalue"]').value,
      disabled: !row.querySelector('[data-act="vchk"]').checked,
      secret: row.querySelector('[data-act="vsec"]').checked
    });
  });
  return vars;
}

window.addEventListener('message', function (event) {
  var msg = event.data;
  if (msg && msg.command === 'refresh') {
    INIT = msg.init;
    if (!editingInside) render();
  } else if (msg && msg.command === 'saved') {
    var badge = document.querySelector('[data-saved="' + msg.id + '"]');
    if (badge) {
      badge.textContent = 'Saved ✓';
      setTimeout(function () { badge.textContent = ''; }, 1400);
    }
  }
});

render();
</script>
</body>
</html>`;
}
