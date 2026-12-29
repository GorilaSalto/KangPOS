import * as vscode from 'vscode';
import { CollectionRunReport, runCollection } from '../data/runCollection';
import { store } from '../data/store';

export class RunnerPanel {
  private static panels = new Map<string, vscode.WebviewPanel>();
  private static controllers = new Map<string, AbortController>();
  private static lastReports = new Map<string, CollectionRunReport>();

  static show(collectionId: string): void {
    const col = store.getCollection(collectionId);
    if (!col) {
      void vscode.window.showInformationMessage('Kangpos: Collection not found');
      return;
    }
    const existing = RunnerPanel.panels.get(collectionId);
    if (existing) {
      existing.reveal();
      return;
    }
    const panel = vscode.window.createWebviewPanel(
      'kangposRunner',
      'Runner · ' + col.name,
      { viewColumn: vscode.ViewColumn.Active, preserveFocus: false },
      { enableScripts: true, retainContextWhenHidden: true }
    );
    RunnerPanel.panels.set(collectionId, panel);
    panel.onDidDispose(() => {
      RunnerPanel.controllers.get(collectionId)?.abort();
      RunnerPanel.controllers.delete(collectionId);
      RunnerPanel.panels.delete(collectionId);
    });

    panel.webview.onDidReceiveMessage(async msg => {
      const m = msg as { command: string; [key: string]: unknown };
      if (m.command === 'run') {
        RunnerPanel.controllers.get(collectionId)?.abort();
        const ac = new AbortController();
        RunnerPanel.controllers.set(collectionId, ac);
        const report = await runCollection(collectionId, {
          requestIds: Array.isArray(m.requestIds) ? (m.requestIds as string[]) : undefined,
          envId: typeof m.envId === 'string' ? m.envId : store.activeEnvId,
          iterations: typeof m.iterations === 'number' ? m.iterations : 1,
          delayMs: typeof m.delayMs === 'number' ? m.delayMs : 0,
          parallel: !!m.parallel,
          stopOnError: !!m.stopOnError,
          signal: ac.signal,
          onProgress: (completed, total, latest) => {
            void panel.webview.postMessage({ command: 'progress', completed, total, latest });
          }
        });
        if (RunnerPanel.controllers.get(collectionId) === ac) RunnerPanel.controllers.delete(collectionId);
        if (report) {
          RunnerPanel.lastReports.set(collectionId, report);
          void panel.webview.postMessage({ command: 'done', report });
        }
      } else if (m.command === 'cancel') {
        RunnerPanel.controllers.get(collectionId)?.abort();
      } else if (m.command === 'export-report') {
        const report = RunnerPanel.lastReports.get(collectionId);
        if (!report) return;
        const uri = await vscode.window.showSaveDialog({
          defaultUri: vscode.Uri.file(report.collectionName.replace(/[^\w\-]+/g, '_') + '-report.json')
        });
        if (uri) {
          await vscode.workspace.fs.writeFile(uri, Buffer.from(JSON.stringify(report, null, 2), 'utf8'));
          void vscode.window.showInformationMessage('Kangpos: Report saved to ' + uri.fsPath);
        }
      }
    });

    const requests = store.listRequests(collectionId).map(r => ({
      id: r.request._id,
      name: r.request.name,
      method: r.request.method,
      url: r.request.url,
      folder: r.folderName
    }));
    const envs = store.environments.map(e => ({ id: e._id, name: e.name, type: e.type }));
    panel.webview.html = runnerHtml({
      collectionId,
      collectionName: col.name,
      requests,
      envs,
      activeEnvId: store.activeEnvId
    });
  }
}

function runnerHtml(init: {
  collectionId: string;
  collectionName: string;
  requests: { id: string; name: string; method: string; url: string; folder: string }[];
  envs: { id: string; name: string; type: string }[];
  activeEnvId: string;
}): string {
  const json = JSON.stringify(init).replace(/</g, '\\u003c');
  return `<!DOCTYPE html>
<html>
<head>
<meta charset="UTF-8">
<style>
* { box-sizing: border-box; }
body { margin: 0; padding: 14px 18px 50px; color: var(--vscode-editor-foreground, #ccc); background: var(--vscode-editor-background, #1e1e1e); font-family: var(--vscode-font-family, sans-serif); font-size: 13px; }
input, select { background: var(--vscode-input-background, #3c3c3c); color: var(--vscode-input-foreground, #ccc); border: 1px solid var(--vscode-input-border, rgba(128,128,128,0.3)); border-radius: 3px; padding: 4px 8px; font-size: 12px; }
button { background: var(--vscode-button-secondaryBackground, #3a3d41); color: #fff; border: none; border-radius: 3px; height: 26px; padding: 0 12px; cursor: pointer; font-size: 12px; }
button.primary { background: #29b6f6; font-weight: 600; }
button.danger { background: #c62828; font-weight: 600; }
.top { display: flex; gap: 10px; align-items: center; flex-wrap: wrap; margin-bottom: 12px; }
.top h2 { margin: 0; font-size: 15px; }
.spacer { flex: 1; }
.opts { display: flex; gap: 12px; flex-wrap: wrap; align-items: center; padding: 10px; border: 1px solid rgba(128,128,128,0.22); border-radius: 4px; margin-bottom: 12px; background: rgba(128,128,128,0.05); }
.opt { display: flex; gap: 5px; align-items: center; font-size: 12px; }
.grid { display: grid; grid-template-columns: 320px 1fr; gap: 14px; }
@media (max-width: 780px) { .grid { grid-template-columns: 1fr; } }
.card { border: 1px solid rgba(128,128,128,0.22); border-radius: 4px; padding: 10px; }
.req-item { display: flex; gap: 7px; align-items: center; padding: 5px 4px; border-bottom: 1px solid rgba(128,128,128,0.12); font-size: 12px; }
.pill { display: inline-block; padding: 1px 6px; border-radius: 3px; font-size: 10px; font-weight: 700; color: #fff; }
.progress { height: 6px; background: rgba(128,128,128,0.2); border-radius: 3px; overflow: hidden; margin-bottom: 10px; }
.progress-bar { height: 100%; background: #29b6f6; width: 0%; transition: width 0.15s; }
.summary { display: flex; gap: 12px; align-items: center; margin-bottom: 10px; flex-wrap: wrap; font-size: 12.5px; }
.pass { color: #66bb6a; font-weight: 700; }
.fail { color: #ef5350; font-weight: 700; }
.res-row { border: 1px solid rgba(128,128,128,0.18); border-radius: 4px; margin-bottom: 8px; overflow: hidden; }
.res-head { display: flex; gap: 8px; align-items: center; padding: 7px 10px; cursor: pointer; background: rgba(128,128,128,0.05); font-size: 12px; }
.res-head:hover { background: rgba(128,128,128,0.12); }
.res-body { padding: 8px 12px; border-top: 1px solid rgba(128,128,128,0.16); display: none; font-size: 12px; }
.res-row.open .res-body { display: block; }
pre { background: var(--vscode-input-background, #252526); padding: 8px; border-radius: 3px; max-height: 220px; overflow: auto; font-size: 11.5px; margin: 6px 0 0; }
.filter-btn { height: 22px; font-size: 11px; padding: 0 9px; }
.filter-btn.active { background: #29b6f6; }
</style>
</head>
<body>
<div class="top">
  <h2>Collection Runner · <span id="colTitle"></span></h2>
  <span class="spacer"></span>
  <button id="exportBtn" style="display:none">Export Report</button>
  <button id="runBtn" class="primary">▶ Run Collection</button>
</div>
<div class="opts">
  <div class="opt"><span>Env:</span><select id="envSel"></select></div>
  <div class="opt"><span>Iterations:</span><input id="iterInp" type="number" min="1" max="50" value="1" style="width:60px"></div>
  <div class="opt"><span>Delay (ms):</span><input id="delayInp" type="number" min="0" value="0" style="width:70px"></div>
  <label class="opt"><input id="parChk" type="checkbox"> Parallel</label>
  <label class="opt"><input id="stopChk" type="checkbox"> Stop on error</label>
</div>
<div class="grid">
  <div class="card">
    <div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:8px">
      <strong style="font-size:12px">Requests (<span id="selCount">0</span>)</strong>
      <div><button id="selAll" style="height:20px;font-size:11px;padding:0 6px">All</button> <button id="selNone" style="height:20px;font-size:11px;padding:0 6px">None</button></div>
    </div>
    <div id="reqList"></div>
  </div>
  <div class="card">
    <div class="progress"><div id="pbar" class="progress-bar"></div></div>
    <div class="summary" id="summary">Select requests and click <strong>Run Collection</strong>.</div>
    <div id="results"></div>
  </div>
</div>
<script>
var vscode = acquireVsCodeApi();
var INIT = ${json};
var METHOD_COLORS = { GET: '#27ae60', POST: '#f39c12', PUT: '#2980b9', PATCH: '#8e44ad', DELETE: '#e74c3c', HEAD: '#7f8c8d', OPTIONS: '#16a085' };
var selected = {};
INIT.requests.forEach(function (r) { selected[r.id] = true; });
var running = false;
var liveResults = [];
var filterMode = 'all';

function $(s) { return document.querySelector(s); }
function $all(s) { return Array.prototype.slice.call(document.querySelectorAll(s)); }
function esc(s) { return String(s === null || s === undefined ? '' : s).replace(/&/g,'&amp;').replace(/</g,'&lt;').replace(/>/g,'&gt;').replace(/"/g,'&quot;'); }

$('#colTitle').textContent = INIT.collectionName;
$('#envSel').innerHTML = INIT.envs.map(function (e) { return '<option value="' + esc(e.id) + '"' + (e.id === INIT.activeEnvId ? ' selected' : '') + '>' + esc(e.name) + '</option>'; }).join('');

function renderReqList() {
  var cnt = 0;
  $('#reqList').innerHTML = INIT.requests.map(function (r) {
    if (selected[r.id]) cnt++;
    return '<label class="req-item"><input type="checkbox" data-rid="' + esc(r.id) + '"' + (selected[r.id] ? ' checked' : '') + '>' +
      '<span class="pill" style="background:' + (METHOD_COLORS[r.method] || '#7f8c8d') + '">' + esc(r.method) + '</span>' +
      '<span style="overflow:hidden;text-overflow:ellipsis;white-space:nowrap">' + esc(r.folder ? r.folder + ' / ' + r.name : r.name) + '</span></label>';
  }).join('') || '<div style="color:#888;font-size:12px">No requests in collection.</div>';
  $('#selCount').textContent = cnt + '/' + INIT.requests.length;
  $all('[data-rid]').forEach(function (cb) {
    cb.addEventListener('change', function () { selected[cb.getAttribute('data-rid')] = cb.checked; renderReqList(); });
  });
}

function renderResults(doneReport) {
  var passed = liveResults.filter(function (r) { return r.ok; }).length;
  var failed = liveResults.length - passed;
  var dur = doneReport ? ' · ' + Math.round(doneReport.finishedAt - doneReport.startedAt) + ' ms' : '';
  $('#summary').innerHTML =
    '<span class="pass">✔ ' + passed + ' Passed</span>' +
    '<span class="fail">✘ ' + failed + ' Failed</span>' +
    '<span style="color:#888">' + liveResults.length + ' ran' + dur + '</span>' +
    '<span class="spacer"></span>' +
    '<button class="filter-btn' + (filterMode === 'all' ? ' active' : '') + '" data-fm="all">All</button>' +
    '<button class="filter-btn' + (filterMode === 'pass' ? ' active' : '') + '" data-fm="pass">Passed</button>' +
    '<button class="filter-btn' + (filterMode === 'fail' ? ' active' : '') + '" data-fm="fail">Failed</button>';
  $all('[data-fm]').forEach(function (b) {
    b.addEventListener('click', function () { filterMode = b.getAttribute('data-fm'); renderResults(doneReport); });
  });

  var list = liveResults.filter(function (r) {
    if (filterMode === 'pass') return r.ok;
    if (filterMode === 'fail') return !r.ok;
    return true;
  });
  $('#results').innerHTML = list.map(function (r, idx) {
    var stColor = r.error ? '#c62828' : r.status >= 200 && r.status < 300 ? '#2e7d32' : r.status >= 300 && r.status < 400 ? '#ef6c00' : '#c62828';
    var assertsHtml = (r.asserts || []).map(function (a) {
      return '<div class="' + (a.pass ? 'pass' : 'fail') + '">' + (a.pass ? '✔' : '✘') + ' ' + esc(a.name) + ' — ' + esc(a.message) + '</div>';
    }).join('');
    return '<div class="res-row" data-ridx="' + idx + '">' +
      '<div class="res-head">' +
        '<span class="' + (r.ok ? 'pass' : 'fail') + '">' + (r.ok ? '✔' : '✘') + '</span>' +
        '<span class="pill" style="background:' + (METHOD_COLORS[r.method] || '#7f8c8d') + '">' + esc(r.method) + '</span>' +
        '<strong style="flex:1;overflow:hidden;text-overflow:ellipsis;white-space:nowrap">' + esc(r.name) + '</strong>' +
        '<span class="pill" style="background:' + stColor + '">' + (r.error ? 'ERR' : r.status) + '</span>' +
        '<span style="color:#999">' + Math.round(r.timeMs) + ' ms</span>' +
      '</div>' +
      '<div class="res-body">' +
        (r.url ? '<div style="color:#999;margin-bottom:4px;word-break:break-all">' + esc(r.url) + '</div>' : '') +
        (r.error ? '<div class="fail">' + esc(r.error) + '</div>' : '') +
        assertsHtml +
        (r.responseBody ? '<pre>' + esc(r.responseBody.slice(0, 4000)) + '</pre>' : '') +
      '</div>' +
    '</div>';
  }).join('');
  $all('.res-head').forEach(function (h) {
    h.addEventListener('click', function () { h.parentElement.classList.toggle('open'); });
  });
}

$('#selAll').addEventListener('click', function () { INIT.requests.forEach(function (r) { selected[r.id] = true; }); renderReqList(); });
$('#selNone').addEventListener('click', function () { INIT.requests.forEach(function (r) { selected[r.id] = false; }); renderReqList(); });
$('#exportBtn').addEventListener('click', function () { vscode.postMessage({ command: 'export-report' }); });

$('#runBtn').addEventListener('click', function () {
  if (running) {
    vscode.postMessage({ command: 'cancel' });
    return;
  }
  var ids = Object.keys(selected).filter(function (id) { return selected[id]; });
  if (ids.length === 0) return;
  running = true;
  liveResults = [];
  $('#pbar').style.width = '0%';
  $('#exportBtn').style.display = 'none';
  $('#runBtn').textContent = '■ Stop';
  $('#runBtn').classList.remove('primary');
  $('#runBtn').classList.add('danger');
  renderResults(null);
  vscode.postMessage({
    command: 'run',
    requestIds: ids,
    envId: $('#envSel').value,
    iterations: parseInt($('#iterInp').value, 10) || 1,
    delayMs: parseInt($('#delayInp').value, 10) || 0,
    parallel: $('#parChk').checked,
    stopOnError: $('#stopChk').checked
  });
});

window.addEventListener('message', function (ev) {
  var msg = ev.data;
  if (msg.command === 'progress') {
    liveResults.push(msg.latest);
    $('#pbar').style.width = Math.round((msg.completed / Math.max(1, msg.total)) * 100) + '%';
    renderResults(null);
  } else if (msg.command === 'done') {
    running = false;
    liveResults = msg.report.results || liveResults;
    $('#pbar').style.width = '100%';
    $('#runBtn').textContent = '▶ Run Collection';
    $('#runBtn').classList.remove('danger');
    $('#runBtn').classList.add('primary');
    $('#exportBtn').style.display = 'inline-block';
    renderResults(msg.report);
  }
});

renderReqList();
</script>
</body>
</html>`;
}
