import { KangposRequest } from '../types';

export interface RequestUiMeta {
  requestId?: string;
  collectionId?: string;
  collectionName?: string;
  saved: boolean;
  envs: { id: string; name: string; type: string }[];
  activeEnvId: string;
  vars?: Record<string, string>;
  collectionBaseUrl?: string;
  collectionHeaders?: { name: string; value: string }[];
  collectionAuthType?: string;
  layout?: string;
  codegenLanguages?: { id: string; label: string }[];
}

export interface RequestUiInit {
  model: KangposRequest;
  meta: RequestUiMeta;
  accent: string;
  autoSend: boolean;
}

const THEME_COLORS: Record<string, string> = {
  blue: '#29b6f6',
  red: '#ef5350',
  green: '#66bb6a',
  purple: '#ab47bc',
  orange: '#ff7043',
  pink: '#ec407a',
  teal: '#26a69a',
  dark: '#90a4ae',
  light: '#1976d2'
};

export function accentColor(theme: string): string {
  return THEME_COLORS[theme] || THEME_COLORS.blue;
}

export function getRequestHtml(init: RequestUiInit): string {
  const json = JSON.stringify(init).replace(/</g, '\\u003c').replace(/\u2028/g, '\\u2028').replace(/\u2029/g, '\\u2029');
  return `<!DOCTYPE html>
<html>
<head>
<meta charset="UTF-8">
<style>
:root { --accent: ${init.accent}; }
* { box-sizing: border-box; }
html, body { height: 100%; margin: 0; padding: 0; overflow: hidden; }
body {
  color: var(--vscode-editor-foreground, #cccccc);
  background: var(--vscode-editor-background, #1e1e1e);
  font-family: var(--vscode-font-family, sans-serif);
  font-size: 13px;
  display: flex;
  flex-direction: column;
}
input, select, textarea {
  background: var(--vscode-input-background, #3c3c3c);
  color: var(--vscode-input-foreground, #cccccc);
  border: 1px solid var(--vscode-input-border, rgba(128,128,128,0.28));
  border-radius: 3px;
  padding: 4px 8px;
  font-size: 12px;
  outline: none;
}
input:focus, select:focus, textarea:focus { border-color: var(--accent); }
textarea { font-family: var(--vscode-editor-font-family, monospace); width: 100%; resize: vertical; line-height: 1.5; }
button {
  background: var(--vscode-button-secondaryBackground, #3a3d41);
  color: var(--vscode-button-secondaryForeground, #ffffff);
  border: none;
  border-radius: 3px;
  height: 25px;
  padding: 0 10px;
  cursor: pointer;
  font-size: 12px;
  display: inline-flex;
  align-items: center;
  gap: 5px;
}
button:hover { background: var(--vscode-button-secondaryHoverBackground, #45494e); }
button.primary { background: var(--accent); color: #fff; }
button.primary:hover { filter: brightness(1.1); background: var(--accent); }
button.danger { background: #c62828; color: #fff; }
button.danger:hover { background: #d32f2f; }
button.sm { height: 22px; font-size: 11px; padding: 0 8px; }
button:disabled { opacity: 0.6; cursor: default; }

.kp-shell { display: flex; flex-direction: column; height: 100%; }
.kp-topbar {
  display: flex; align-items: center; gap: 6px; padding: 6px 12px;
  border-bottom: 1px solid rgba(128,128,128,0.2);
  background: rgba(128,128,128,0.04);
  flex-wrap: wrap;
}
.kp-colbadge {
  font-size: 11px; padding: 2px 8px; border-radius: 10px;
  background: rgba(128,128,128,0.18); color: var(--vscode-descriptionForeground, #aaa);
  cursor: pointer; white-space: nowrap; max-width: 160px; overflow: hidden; text-overflow: ellipsis;
}
.kp-colbadge:hover { background: rgba(128,128,128,0.3); color: var(--vscode-editor-foreground); }
#reqNameInput {
  background: transparent; border: 1px solid transparent; font-weight: 600; font-size: 13px;
  padding: 2px 6px; height: 24px; min-width: 130px; max-width: 260px; color: var(--vscode-editor-foreground);
}
#reqNameInput:hover { border-color: rgba(128,128,128,0.3); }
#reqNameInput:focus { background: var(--vscode-input-background, #3c3c3c); border-color: var(--accent); }
.dirty-dot { width: 7px; height: 7px; border-radius: 50%; background: #f39c12; display: none; flex: none; }
.dirty-dot.show { display: inline-block; }
.saved-toast { font-size: 11px; color: #66bb6a; opacity: 0; transition: opacity 0.25s; }
.saved-toast.show { opacity: 1; }
.kp-spacer { flex: 1; min-width: 8px; }
.iconbtn {
  width: 26px; height: 25px; padding: 0; display: inline-flex; align-items: center; justify-content: center;
  background: transparent; border: none; border-radius: 4px; cursor: pointer;
  color: var(--vscode-editor-foreground, #ccc); opacity: 0.82;
}
.iconbtn:hover { background: rgba(128,128,128,0.22); opacity: 1; }
.iconbtn svg { width: 15px; height: 15px; }
#envSelect { height: 25px; max-width: 150px; }

.kp-reqbar-wrap { padding: 8px 12px 6px; border-bottom: 1px solid rgba(128,128,128,0.18); }
.kp-reqbar { display: flex; gap: 6px; align-items: center; }
.kp-reqbar #urlInput { flex: 1; height: 30px; font-family: var(--vscode-editor-font-family, monospace); font-size: 12.5px; }
#methodSelect {
  width: 106px; height: 30px; font-weight: 700; font-size: 12px; color: #fff; letter-spacing: 0.4px;
  border: none; border-radius: 3px; cursor: pointer;
  -webkit-appearance: none; appearance: none;
  padding: 0 24px 0 12px;
  background-color: #27ae60;
  background-image: url("data:image/svg+xml;charset=utf-8,%3Csvg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 10 6'%3E%3Cpath fill='%23ffffff' d='M0 0l5 6 5-6z'/%3E%3C/svg%3E");
  background-repeat: no-repeat;
  background-position: right 8px center;
  background-size: 10px 6px;
}
#sendBtn { height: 30px; min-width: 82px; font-weight: 600; font-size: 13px; padding: 0 18px; justify-content: center; }
.url-preview {
  font-size: 11px; color: var(--vscode-descriptionForeground, #8e8e8e);
  margin-top: 4px; font-family: var(--vscode-editor-font-family, monospace);
  white-space: nowrap; overflow: hidden; text-overflow: ellipsis;
}
.url-preview .uvar { color: var(--accent); }
.url-preview .umiss { color: #ef5350; }

/* Responsive split workspace */
.kp-split { flex: 1; display: flex; min-height: 0; overflow: hidden; }
.kp-split.horizontal { flex-direction: row; }
.kp-split.vertical { flex-direction: column; }
.kp-pane { display: flex; flex-direction: column; min-width: 240px; min-height: 160px; overflow: hidden; }
.kp-req-pane { flex: 1 1 52%; }
.kp-resp-pane { flex: 1 1 48%; }
.kp-divider {
  flex: none; background: rgba(128,128,128,0.22); position: relative; z-index: 5;
  transition: background 0.15s;
}
.kp-divider:hover, .kp-divider.dragging { background: var(--accent); }
.kp-split.horizontal > .kp-divider { width: 4px; cursor: col-resize; }
.kp-split.vertical > .kp-divider { height: 4px; cursor: row-resize; }
.kp-pane-scroll { flex: 1; overflow-y: auto; padding: 10px 14px 28px; }

.kp-tabs {
  display: flex; gap: 14px; border-bottom: 1px solid rgba(128,128,128,0.22);
  padding: 0 14px; overflow-x: auto; flex: none;
}
.kp-tab {
  padding: 8px 1px; cursor: pointer; font-size: 12.5px; white-space: nowrap;
  color: var(--vscode-descriptionForeground, #999); border-bottom: 2px solid transparent; user-select: none;
}
.kp-tab:hover { color: var(--vscode-editor-foreground); }
.kp-tab.active { border-bottom-color: var(--accent); color: var(--vscode-editor-foreground); font-weight: 500; }
.kp-count { font-size: 10px; color: var(--accent); margin-left: 4px; font-weight: 700; }
.kp-dot { display: inline-block; width: 6px; height: 6px; border-radius: 50%; background: var(--accent); margin-left: 4px; vertical-align: middle; }

.kp-sechead { display: flex; align-items: center; justify-content: space-between; margin: 2px 0 8px; gap: 8px; }
.kp-sectitle { font-size: 12.5px; font-weight: 600; color: var(--vscode-editor-foreground, #ddd); }
.ptable { width: 100%; }
.prow { display: flex; align-items: center; gap: 6px; border-bottom: 1px solid rgba(128,128,128,0.16); padding: 2px 0; }
.prow input.row-name { flex: 2; min-width: 0; background: transparent; border: none; padding: 4px 6px; height: 25px; }
.prow input.row-value { flex: 3; min-width: 0; background: transparent; border: none; padding: 4px 6px; height: 25px; color: var(--vscode-editor-foreground, #ccc); }
.prow input:focus { border: none; background: rgba(128,128,128,0.1); }
.row-check { width: 15px; height: 15px; accent-color: var(--accent); cursor: pointer; flex: none; }
.row-check.ghost { visibility: hidden; }
.prow.off input.row-name, .prow.off input.row-value { opacity: 0.42; text-decoration: line-through; }
.row-del { background: transparent; color: var(--vscode-descriptionForeground, #999); font-size: 15px; padding: 0 5px; width: 22px; height: 22px; opacity: 0; flex: none; justify-content: center; }
.prow:hover .row-del, .row:hover .row-del { opacity: 1; }
.row-del:hover { color: #e74c3c; background: transparent; }
.row { display: flex; gap: 6px; margin-bottom: 6px; align-items: center; flex-wrap: wrap; }
.kp-hint { color: var(--vscode-descriptionForeground, #888); font-size: 12px; margin: 6px 0; line-height: 1.45; }

.auto-hdrs { margin-top: 14px; border-top: 1px dashed rgba(128,128,128,0.25); padding-top: 8px; }
.auto-hdrs summary { cursor: pointer; font-size: 11.5px; color: var(--vscode-descriptionForeground, #999); user-select: none; margin-bottom: 6px; }
.auto-hdr-row { display: flex; gap: 10px; font-size: 11.5px; padding: 3px 6px; color: var(--vscode-descriptionForeground, #999); font-family: var(--vscode-editor-font-family, monospace); }
.auto-hdr-row span:first-child { min-width: 150px; color: var(--vscode-editor-foreground, #bbb); opacity: 0.8; }

.hdr-ac { position: fixed; z-index: 600; min-width: 240px; max-width: 360px; background: var(--vscode-editorWidget-background, #252526); border: 1px solid var(--vscode-editorWidget-border, #454545); border-radius: 3px; box-shadow: 0 2px 10px rgba(0,0,0,0.45); padding: 2px; max-height: 220px; overflow-y: auto; }
.hdr-ac-item { padding: 4px 10px; font-size: 12px; cursor: pointer; display: flex; justify-content: space-between; align-items: baseline; gap: 12px; border-radius: 2px; }
.hdr-ac-item .hn { color: var(--vscode-editor-foreground, #ccc); white-space: nowrap; }
.hdr-ac-item .hd { color: var(--vscode-descriptionForeground, #888); font-size: 11px; text-align: right; white-space: nowrap; overflow: hidden; text-overflow: ellipsis; }
.hdr-ac-item.active { background: var(--vscode-list-activeSelectionBackground, #094771); }
.hdr-ac-item.active .hn, .hdr-ac-item.active .hd { color: var(--vscode-list-activeSelectionForeground, #fff); }

.kp-bodytabs { display: flex; flex-wrap: wrap; gap: 14px; border-bottom: 1px solid rgba(128,128,128,0.18); margin: 0 0 10px; }
.kp-bodytab { padding: 5px 1px; font-size: 12px; color: var(--vscode-descriptionForeground, #999); cursor: pointer; border-bottom: 2px solid transparent; user-select: none; }
.kp-bodytab:hover { color: var(--vscode-editor-foreground, #ccc); }
.kp-bodytab.active { color: var(--vscode-editor-foreground, #fff); border-bottom-color: var(--accent); font-weight: 500; }

.code-editor { display: flex; border: 1px solid rgba(128,128,128,0.28); border-radius: 4px; height: 290px; overflow: hidden; background: var(--vscode-input-background, #2b2b2b); margin: 4px 0; }
.code-gutter { flex: none; padding: 8px 8px 8px 10px; text-align: right; color: #636d83; font-family: var(--vscode-editor-font-family, monospace); font-size: 12px; line-height: 20px; white-space: pre; overflow: hidden; user-select: none; min-width: 34px; }
.code-main { position: relative; flex: 1; min-width: 0; }
.code-highlight, #bodyRaw { position: absolute; top: 0; left: 0; width: 100%; height: 100%; margin: 0; border: 0; padding: 8px 12px 8px 8px; font-family: var(--vscode-editor-font-family, monospace); font-size: 12px; line-height: 20px; white-space: pre; tab-size: 2; border-radius: 0; }
.code-highlight { overflow: auto; pointer-events: none; color: var(--vscode-editor-foreground, #ccc); }
.code-highlight::-webkit-scrollbar { display: none; }
#bodyRaw { overflow: auto; resize: none; background: transparent; color: transparent; caret-color: var(--vscode-editor-foreground, #d4d4d4); }
#bodyRaw:focus { border: 0; outline: none; }
.code-highlight .tok-key { color: #e5a06b; }
.code-highlight .tok-str { color: #98c379; }
.code-highlight .tok-num, .code-highlight .tok-bool, .code-highlight .tok-null { color: #c678dd; }
.code-highlight .tok-tag { color: #98c379; }
.code-highlight .tok-attr { color: #e5a06b; }
.code-highlight .tok-comment { color: #7f848e; }

.kp-bodybar { display: flex; align-items: center; gap: 8px; margin: 6px 0 2px; min-height: 22px; flex-wrap: wrap; }
.kp-inline-err { color: #ef5350; font-size: 11px; }
.kp-inline-ok { color: #66bb6a; font-size: 11px; }
.kp-btnrow { margin-top: 8px; display: flex; gap: 6px; flex-wrap: wrap; }
.kp-label { font-size: 11px; color: var(--vscode-descriptionForeground, #999); margin: 8px 0 4px; text-transform: uppercase; letter-spacing: 0.4px; }
.kp-grid { display: grid; grid-template-columns: 145px 1fr; gap: 8px; align-items: center; max-width: 680px; }
.pw-wrap { display: flex; gap: 4px; align-items: center; }
.pw-wrap input { flex: 1; min-width: 0; }

.kp-snippets { display: flex; gap: 5px; flex-wrap: wrap; margin: 6px 0 8px; }
.snip-btn { height: 21px; font-size: 11px; padding: 0 8px; background: rgba(128,128,128,0.16); color: var(--vscode-editor-foreground); border-radius: 10px; }
.snip-btn:hover { background: rgba(128,128,128,0.3); }

/* Response Pane */
.kp-resp-head {
  display: flex; gap: 12px; align-items: center; padding: 8px 14px 6px;
  font-size: 12px; flex-wrap: wrap; flex: none;
}
.rlabel { color: var(--vscode-descriptionForeground, #999); }
.rval-ok { color: #27ae60; font-weight: 700; }
.rval-warn { color: #f39c12; font-weight: 700; }
.rval-err { color: #e74c3c; font-weight: 700; }
.rval-size { color: var(--accent, #29b6f6); font-weight: 600; }
.rval-time { color: #f39c12; font-weight: 600; }
.kp-resp-tabs {
  display: flex; gap: 14px; border-bottom: 1px solid rgba(128,128,128,0.22);
  padding: 0 14px; flex: none; overflow-x: auto;
}
.kp-rtab {
  padding: 7px 1px; cursor: pointer; font-size: 12.5px; white-space: nowrap;
  color: var(--vscode-descriptionForeground, #999); border-bottom: 2px solid transparent; user-select: none;
}
.kp-rtab:hover { color: var(--vscode-editor-foreground); }
.kp-rtab.active { color: var(--vscode-editor-foreground); border-bottom-color: var(--accent); font-weight: 500; }
.resp-toolbar {
  display: flex; align-items: center; gap: 6px; padding: 6px 14px;
  border-bottom: 1px solid rgba(128,128,128,0.14); flex: none; flex-wrap: wrap;
}
.seg-group { display: inline-flex; border: 1px solid rgba(128,128,128,0.3); border-radius: 3px; overflow: hidden; }
.seg-btn { height: 22px; font-size: 11px; padding: 0 9px; border-radius: 0; background: transparent; color: var(--vscode-descriptionForeground); }
.seg-btn.active { background: var(--accent); color: #fff; }
.resp-filter-input { width: 170px; border-radius: 12px; padding: 2px 10px; font-size: 11.5px; height: 22px; }

.kp-resp-body-wrap { flex: 1; overflow: auto; padding: 8px 14px 20px; min-height: 0; }
.resp-code { font-family: var(--vscode-editor-font-family, monospace); font-size: 12px; line-height: 1.55; }
.resp-code.nowrap .cl .lc { white-space: pre; word-break: normal; }
.cl { display: flex; }
.cl .ln { flex: none; width: 40px; padding-right: 12px; text-align: right; color: #636d83; user-select: none; }
.cl .lc { flex: 1; min-width: 0; white-space: pre-wrap; word-break: break-word; }

.tok-key { color: #e06c75; }
.tok-str { color: #98c379; }
.tok-num { color: #d19a66; }
.tok-bool, .tok-null { color: #569cd6; }
.tok-tag { color: #569cd6; }
.tok-attr { color: #9cdcfe; }
.tok-comment { color: #6a9955; }
.muted { color: var(--vscode-descriptionForeground, #888); }

.resp-headers { width: 100%; border-collapse: collapse; font-size: 12px; }
.resp-headers th { text-align: left; padding: 5px 8px; border-bottom: 1px solid rgba(128,128,128,0.28); font-size: 11px; color: var(--vscode-descriptionForeground); text-transform: uppercase; }
.resp-headers td { padding: 4px 8px; border-bottom: 1px solid rgba(128,128,128,0.14); vertical-align: top; word-break: break-word; font-family: var(--vscode-editor-font-family, monospace); }
.resp-headers td:first-child { color: var(--vscode-descriptionForeground, #aaa); white-space: nowrap; max-width: 220px; }
.resp-empty {
  height: 100%; display: flex; flex-direction: column; align-items: center; justify-content: center;
  color: var(--vscode-descriptionForeground, #888); gap: 8px; padding: 24px; text-align: center;
}
.resp-empty .kbd {
  display: inline-block; padding: 2px 6px; border: 1px solid rgba(128,128,128,0.35);
  border-radius: 3px; font-size: 11px; font-family: var(--vscode-editor-font-family, monospace);
}
.kp-error { background: rgba(198,40,40,0.2); border: 1px solid #e74c3c; color: #f5c6cb; padding: 10px 14px; border-radius: 4px; margin: 12px; white-space: pre-wrap; font-size: 12px; }
.test-summary { display: flex; gap: 10px; margin-bottom: 10px; font-size: 12px; font-weight: 600; }
.test-line { display: flex; gap: 8px; align-items: baseline; padding: 5px 2px; font-size: 12px; border-bottom: 1px solid rgba(128,128,128,0.14); }
.test-icon { font-weight: 700; }
.test-pass { color: #27ae60; }
.test-fail { color: #e74c3c; }
.test-name { font-weight: 600; }
.test-msg { color: var(--vscode-descriptionForeground, #999); }
.resp-img { max-width: 100%; max-height: 70vh; border-radius: 3px; }
.resp-iframe { width: 100%; height: 65vh; border: 1px solid rgba(128,128,128,0.28); border-radius: 4px; background: #fff; }
.md-preview { padding: 10px 14px; border: 1px solid rgba(128,128,128,0.22); border-radius: 4px; line-height: 1.6; }
.md-preview h1, .md-preview h2, .md-preview h3 { margin-top: 8px; margin-bottom: 6px; }
.md-preview code { background: rgba(128,128,128,0.2); padding: 1px 5px; border-radius: 3px; font-family: var(--vscode-editor-font-family, monospace); }
.md-preview pre { background: rgba(128,128,128,0.15); padding: 8px 10px; border-radius: 4px; overflow: auto; }

/* Codegen Modal */
.modal-backdrop { position: fixed; inset: 0; background: rgba(0,0,0,0.55); z-index: 800; display: flex; align-items: center; justify-content: center; padding: 20px; }
.modal { background: var(--vscode-editor-background, #1e1e1e); border: 1px solid var(--vscode-panel-border, #454545); border-radius: 6px; width: min(760px, 95vw); max-height: 85vh; display: flex; flex-direction: column; box-shadow: 0 8px 32px rgba(0,0,0,0.55); }
.modal-head { display: flex; align-items: center; gap: 8px; padding: 10px 14px; border-bottom: 1px solid rgba(128,128,128,0.22); }
.modal-body { flex: 1; overflow: auto; padding: 12px 14px; }
.modal-pre { margin: 0; font-family: var(--vscode-editor-font-family, monospace); font-size: 12px; line-height: 1.5; white-space: pre-wrap; word-break: break-word; background: var(--vscode-input-background, #252526); padding: 12px; border-radius: 4px; }
.kp-chk { display: inline-flex; gap: 6px; align-items: center; font-size: 12px; cursor: pointer; }
</style>
</head>
<body>
<div id="app" class="kp-shell"></div>
<script>
var INIT = ${json};
var vscode = acquireVsCodeApi();
var savedState = vscode.getState();
var model = INIT.model;
var meta = INIT.meta;
var activeTab = (savedState && savedState.activeTab) || 'params';
var respTab = (savedState && savedState.respTab) || 'body';
var respViewMode = (savedState && savedState.respViewMode) || 'pretty';
var wordWrap = savedState && savedState.wordWrap !== undefined ? savedState.wordWrap : true;
var layout = (savedState && savedState.layout) || meta.layout || 'horizontal';
var bulkModes = { params: false, headers: false, form: false };
var docsPreview = false;
var response = null;
var testsResult = null;
var sending = false;
var dirty = false;
var filterText = '';
var headerFilter = '';
var errorText = '';
var syncTimer = null;
var codegenOpen = false;
var codegenLang = 'curl';
var codegenResolve = true;
var codegenText = '';

var METHOD_COLORS = { GET: '#27ae60', POST: '#f39c12', PUT: '#2980b9', PATCH: '#8e44ad', DELETE: '#e74c3c', HEAD: '#7f8c8d', OPTIONS: '#16a085' };
var METHODS = ['GET', 'POST', 'PUT', 'DELETE', 'PATCH', 'HEAD', 'OPTIONS'];

var ICONS = {
  save: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M19 21H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h11l5 5v11a2 2 0 0 1-2 2z"/><path d="M17 21v-8H7v8M7 3v5h8"/></svg>',
  code: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><polyline points="16 18 22 12 16 6"/><polyline points="8 6 2 12 8 18"/></svg>',
  splitH: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><rect x="3" y="3" width="18" height="18" rx="2"/><line x1="12" y1="3" x2="12" y2="21"/></svg>',
  splitV: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><rect x="3" y="3" width="18" height="18" rx="2"/><line x1="3" y1="12" x2="21" y2="12"/></svg>',
  cookie: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8"><path d="M12 2a10 10 0 1 0 10 10 4 4 0 0 1-5-5 4 4 0 0 1-5-5"/><circle cx="8.5" cy="8.5" r="1"/><circle cx="10.5" cy="15.5" r="1"/><circle cx="15.5" cy="13.5" r="1"/></svg>'
};

function $(sel) { return document.querySelector(sel); }
function $all(sel) { return Array.prototype.slice.call(document.querySelectorAll(sel)); }
function esc(s) {
  return String(s === null || s === undefined ? '' : s)
    .replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
}
function safeDecode(s) { try { return decodeURIComponent(String(s).replace(/\\+/g, ' ')); } catch (e) { return s; } }
function escPlain(l) { return esc(l); }

function saveUiState() {
  vscode.setState({ activeTab: activeTab, respTab: respTab, respViewMode: respViewMode, wordWrap: wordWrap, layout: layout });
}

function markDirty() {
  dirty = true;
  var dot = $('#dirtyDot');
  if (dot) dot.classList.add('show');
  if (syncTimer) clearTimeout(syncTimer);
  syncTimer = setTimeout(function () {
    vscode.postMessage({ command: 'model-change', model: model });
  }, 180);
}

function ensureModel() {
  if (!model.body) model.body = { type: 'none', raw: '', form: [], formdata: [], graphql: { query: '', variables: '' }, binaryName: '', binaryData: '', binaryPath: '' };
  if (!Array.isArray(model.body.form)) model.body.form = [];
  if (!Array.isArray(model.body.formdata)) model.body.formdata = [];
  if (!model.body.graphql) model.body.graphql = { query: '', variables: '' };
  if (!Array.isArray(model.headers)) model.headers = [];
  if (!model.auth) model.auth = { type: 'none', basic: { username: '', password: '' }, bearer: { token: '', prefix: 'Bearer' }, apikey: { key: '', value: '', in: 'header' }, oauth2: { grantType: 'client_credentials', tokenUrl: '', clientId: '', clientSecret: '', scope: '', username: '', password: '', accessToken: '', refreshToken: '' }, digest: { username: '', password: '' } };
  if (!model.auth.basic) model.auth.basic = { username: '', password: '' };
  if (!model.auth.bearer) model.auth.bearer = { token: '', prefix: 'Bearer' };
  if (model.auth.bearer.prefix === undefined) model.auth.bearer.prefix = 'Bearer';
  if (!model.auth.apikey) model.auth.apikey = { key: '', value: '', in: 'header' };
  if (!model.auth.oauth2) model.auth.oauth2 = { grantType: 'client_credentials', tokenUrl: '', clientId: '', clientSecret: '', scope: '', username: '', password: '', accessToken: '', refreshToken: '' };
  if (!model.auth.digest) model.auth.digest = { username: '', password: '' };
  if (!Array.isArray(model.tests)) model.tests = [];
  if (typeof model.preRequestScript !== 'string') model.preRequestScript = '';
  if (typeof model.script !== 'string') model.script = '';
  if (typeof model.docs !== 'string') model.docs = '';
  if (!model.settings) model.settings = {};
  if (typeof model.name !== 'string') model.name = 'New Request';
  if (!model.method) model.method = 'GET';
  if (typeof model.url !== 'string') model.url = '';
  if (!Array.isArray(model.params) || (model.params.length === 0 && model.url.indexOf('?') > -1)) {
    model.params = parseUrlQuery(model.url);
  }
  if (!Array.isArray(model.pathParams)) model.pathParams = [];
  syncPathParamsFromUrl();
}

function parseUrlQuery(url) {
  var out = [];
  var qIdx = (url || '').indexOf('?');
  if (qIdx === -1) return out;
  var query = url.slice(qIdx + 1);
  var hashIdx = query.indexOf('#');
  if (hashIdx > -1) query = query.slice(0, hashIdx);
  if (!query) return out;
  query.split('&').forEach(function (pair) {
    if (pair === '') return;
    var eq = pair.indexOf('=');
    var name = eq > -1 ? pair.slice(0, eq) : pair;
    var value = eq > -1 ? pair.slice(eq + 1) : '';
    out.push({ name: safeDecode(name), value: safeDecode(value), disabled: false });
  });
  return out;
}

function serializeUrl(base, rows) {
  var hashIdx = (base || '').indexOf('#');
  var basePart = hashIdx > -1 ? base.slice(0, hashIdx) : (base || '');
  var hash = hashIdx > -1 ? base.slice(hashIdx) : '';
  var qIdx = basePart.indexOf('?');
  if (qIdx > -1) basePart = basePart.slice(0, qIdx);
  var pairs = [];
  (rows || []).forEach(function (p) {
    if (p.disabled) return;
    if (p.name === '' && p.value === '') return;
    pairs.push(encodeURIComponent(p.name) + '=' + encodeURIComponent(p.value));
  });
  return basePart + (pairs.length ? '?' + pairs.join('&') : '') + hash;
}

function extractPathNames(url) {
  var clean = (url || '').split('?')[0].split('#')[0];
  var protoIdx = clean.indexOf('://');
  var slashIdx = protoIdx > -1 ? clean.indexOf('/', protoIdx + 3) : clean.indexOf('/');
  if (slashIdx === -1) return [];
  var pathPart = clean.slice(slashIdx);
  var names = [];
  var re = /\\/:([A-Za-z_][A-Za-z0-9_]*)/g;
  var m;
  while ((m = re.exec(pathPart)) !== null) {
    if (names.indexOf(m[1]) === -1) names.push(m[1]);
  }
  return names;
}

function syncPathParamsFromUrl() {
  var names = extractPathNames(model.url);
  var existing = {};
  (model.pathParams || []).forEach(function (p) { existing[p.name] = p.value; });
  model.pathParams = names.map(function (n) {
    return { name: n, value: existing[n] !== undefined ? existing[n] : '', disabled: false };
  });
}

function syncParamsFromUrlInput(url) {
  var parsed = parseUrlQuery(url);
  var disabledOnes = (model.params || []).filter(function (p) { return p.disabled; });
  model.params = parsed.concat(disabledOnes);
  syncPathParamsFromUrl();
}

function resolveVarsPreview(str) {
  var vars = meta.vars || {};
  var url = str || '';
  if (meta.collectionBaseUrl && url && !/^https?:\\/\\//i.test(url) && url.indexOf('{{') !== 0) {
    url = meta.collectionBaseUrl.replace(/\\/+$/, '') + (url.charAt(0) === '/' ? url : '/' + url);
  }
  (model.pathParams || []).forEach(function (p) {
    if (p.name && p.value) {
      url = url.replace(new RegExp('/:' + p.name + '(?=/|\\?|#|$)', 'g'), '/' + encodeURIComponent(p.value));
    }
  });
  var hasVar = url.indexOf('{{') > -1 || (model.pathParams && model.pathParams.length > 0) || (meta.collectionBaseUrl && str && !/^https?:\\/\\//i.test(str));
  if (!hasVar) return '';
  var html = esc(url).replace(/\\{\\{\\s*([^}]+?)\\s*\\}\\}/g, function (m, k) {
    var key = k.trim();
    if (key.charAt(0) === '$') return '<span class="uvar">&lt;' + esc(key) + '&gt;</span>';
    if (Object.prototype.hasOwnProperty.call(vars, key)) return '<span class="uvar">' + esc(vars[key]) + '</span>';
    return '<span class="umiss" title="Variable not defined">' + esc(m) + '</span>';
  });
  return 'Resolved: ' + html;
}

function updateUrlPreview() {
  var el = $('#urlPreview');
  if (!el) return;
  var html = resolveVarsPreview(model.url);
  el.innerHTML = html;
  el.style.display = html ? 'block' : 'none';
}

function activeHeaders() {
  return (model.headers || []).filter(function (h) { return !h.disabled && h.name; });
}

function activeParamsCount() {
  return (model.params || []).filter(function (p) { return !p.disabled && (p.name || p.value); }).length + (model.pathParams || []).length;
}

function bodyBadge() {
  var b = model.body;
  if (!b || b.type === 'none') return '';
  if (b.type === 'form') return String((b.form || []).filter(function (f) { return !f.disabled && f.name; }).length || '•');
  if (b.type === 'formdata') return String((b.formdata || []).filter(function (f) { return !f.disabled && f.name; }).length || '•');
  if (b.type === 'graphql') return (b.graphql && b.graphql.query && b.graphql.query.trim()) ? '•' : '';
  if (b.type === 'binary') return (b.binaryName || b.binaryPath) ? '•' : '';
  return (b.raw && b.raw.trim()) ? '•' : '';
}

function buildSkeleton() {
  var effectiveLayout = window.innerWidth < 720 ? 'vertical' : layout;
  $('#app').innerHTML =
    '<div class="kp-topbar">' +
      '<span id="colBadge" class="kp-colbadge" style="display:none" title="Open Collection Settings"></span>' +
      '<input id="reqNameInput" placeholder="Request Name">' +
      '<span id="dirtyDot" class="dirty-dot" title="Unsaved changes"></span>' +
      '<span id="savedToast" class="saved-toast">Saved ✓</span>' +
      '<span class="kp-spacer"></span>' +
      '<select id="envSelect" title="Active Environment"></select>' +
      '<button id="cookiesBtn" class="iconbtn" title="Manage Cookies">' + ICONS.cookie + '</button>' +
      '<button id="layoutBtn" class="iconbtn" title="Toggle Split Layout">' + (layout === 'horizontal' ? ICONS.splitV : ICONS.splitH) + '</button>' +
      '<button id="codeBtn" class="iconbtn" title="Code Snippet">' + ICONS.code + '</button>' +
      '<button id="saveBtn" title="Save (Ctrl+S)">' + ICONS.save + '<span>Save</span></button>' +
      '<select id="actionSelect" title="More Actions" style="width:94px">' +
        '<option value="">More ▾</option>' +
        '<option value="save-as">Save As...</option>' +
        '<option value="curl">Copy as cURL</option>' +
        '<option value="codegen">Open Codegen</option>' +
        '<option value="save-resp">Save Response</option>' +
      '</select>' +
    '</div>' +
    '<div class="kp-reqbar-wrap">' +
      '<div class="kp-reqbar">' +
        '<select id="methodSelect"></select>' +
        '<input id="urlInput" placeholder="Enter URL or paste cURL command (e.g. https://api.example.com/v1/users)">' +
        '<button id="sendBtn" class="primary">Send</button>' +
      '</div>' +
      '<div id="urlPreview" class="url-preview" style="display:none"></div>' +
    '</div>' +
    '<div id="splitRoot" class="kp-split ' + effectiveLayout + '">' +
      '<div id="reqPane" class="kp-pane kp-req-pane">' +
        '<div class="kp-tabs" id="tabBar"></div>' +
        '<div class="kp-pane-scroll" id="tabPanel"></div>' +
      '</div>' +
      '<div id="splitDivider" class="kp-divider" title="Drag to resize"></div>' +
      '<div id="respPane" class="kp-pane kp-resp-pane">' +
        '<div id="errorBox" class="kp-error" style="display:none"></div>' +
        '<div id="respSection" style="display:flex;flex-direction:column;flex:1;min-height:0"></div>' +
      '</div>' +
    '</div>' +
    '<div id="modalRoot"></div>';
}

function bindDivider() {
  var divider = $('#splitDivider');
  var root = $('#splitRoot');
  var reqPane = $('#reqPane');
  var respPane = $('#respPane');
  if (!divider || !root) return;
  divider.addEventListener('mousedown', function (e) {
    e.preventDefault();
    var isHoriz = root.classList.contains('horizontal');
    divider.classList.add('dragging');
    var rect = root.getBoundingClientRect();
    function onMove(ev) {
      var ratio = isHoriz
        ? (ev.clientX - rect.left) / rect.width
        : (ev.clientY - rect.top) / rect.height;
      ratio = Math.max(0.22, Math.min(0.78, ratio));
      reqPane.style.flex = '0 0 ' + (ratio * 100).toFixed(2) + '%';
      respPane.style.flex = '1 1 0%';
    }
    function onUp() {
      divider.classList.remove('dragging');
      window.removeEventListener('mousemove', onMove);
      window.removeEventListener('mouseup', onUp);
    }
    window.addEventListener('mousemove', onMove);
    window.addEventListener('mouseup', onUp);
  });
}

function bindSkeleton() {
  bindDivider();
  $('#colBadge').addEventListener('click', function () {
    if (meta.collectionId) vscode.postMessage({ command: 'open-collection-settings' });
  });
  $('#reqNameInput').addEventListener('input', function (e) {
    model.name = e.target.value;
    markDirty();
  });
  $('#urlInput').addEventListener('input', function (e) {
    model.url = e.target.value;
    syncParamsFromUrlInput(model.url);
    updateUrlPreview();
    if (activeTab === 'params') renderTabPanel();
    updateTabCounts();
    markDirty();
  });
  $('#urlInput').addEventListener('paste', function (e) {
    var text = (e.clipboardData || window.clipboardData).getData('text');
    if (text && /^\\s*curl\\s+/i.test(text)) {
      e.preventDefault();
      vscode.postMessage({ command: 'parse-curl', text: text });
    }
  });
  $('#urlInput').addEventListener('keydown', function (e) {
    if (e.key === 'Enter' && !e.shiftKey) {
      e.preventDefault();
      send();
    }
  });
  $('#methodSelect').addEventListener('change', function (e) {
    model.method = e.target.value;
    e.target.style.backgroundColor = METHOD_COLORS[model.method] || '#7f8c8d';
    markDirty();
  });
  $('#sendBtn').addEventListener('click', function () {
    if (sending) {
      vscode.postMessage({ command: 'cancel' });
    } else {
      send();
    }
  });
  $('#saveBtn').addEventListener('click', function () { save(); });
  $('#cookiesBtn').addEventListener('click', function () { vscode.postMessage({ command: 'open-cookies' }); });
  $('#codeBtn').addEventListener('click', function () { openCodegenModal(); });
  $('#layoutBtn').addEventListener('click', function () {
    layout = layout === 'horizontal' ? 'vertical' : 'horizontal';
    saveUiState();
    var root = $('#splitRoot');
    root.classList.remove('horizontal', 'vertical');
    root.classList.add(layout);
    $('#reqPane').style.flex = '';
    $('#respPane').style.flex = '';
    $('#layoutBtn').innerHTML = layout === 'horizontal' ? ICONS.splitV : ICONS.splitH;
    vscode.postMessage({ command: 'set-layout', layout: layout });
  });
  $('#actionSelect').addEventListener('change', function (e) {
    var action = e.target.value;
    e.target.value = '';
    if (action === 'save-as') vscode.postMessage({ command: 'save-as', model: model });
    else if (action === 'curl') vscode.postMessage({ command: 'copy-curl', model: model });
    else if (action === 'codegen') vscode.postMessage({ command: 'codegen', model: model });
    else if (action === 'save-resp') {
      if (!response) { showError('No response to save. Send the request first.'); return; }
      vscode.postMessage({ command: 'save-response', base64: response.base64, name: model.name || 'response' });
    }
  });
  $('#envSelect').addEventListener('change', function (e) {
    if (e.target.value === '__manage') {
      e.target.value = meta.activeEnvId;
      vscode.postMessage({ command: 'manage-envs' });
      return;
    }
    vscode.postMessage({ command: 'set-env', envId: e.target.value });
  });
  document.addEventListener('keydown', function (e) {
    if ((e.ctrlKey || e.metaKey) && e.key === 'Enter') {
      e.preventDefault();
      if (!sending) send();
    }
    if ((e.ctrlKey || e.metaKey) && !e.altKey && (e.key === 's' || e.key === 'S')) {
      e.preventDefault();
      if (e.shiftKey) vscode.postMessage({ command: 'save-as', model: model });
      else save();
    }
    if (e.key === 'Escape' && codegenOpen) {
      closeCodegenModal();
    }
  });
}

function save() {
  if (syncTimer) { clearTimeout(syncTimer); syncTimer = null; }
  if (meta.saved) vscode.postMessage({ command: 'save', model: model });
  else vscode.postMessage({ command: 'save-as', model: model });
}

function renderTopMeta() {
  var badge = $('#colBadge');
  if (badge) {
    if (meta.collectionName) {
      badge.textContent = meta.collectionName;
      badge.style.display = 'inline-block';
    } else {
      badge.style.display = 'none';
    }
  }
  var nameInp = $('#reqNameInput');
  if (nameInp && document.activeElement !== nameInp) nameInp.value = model.name || '';
  var urlInp = $('#urlInput');
  if (urlInp && document.activeElement !== urlInp) urlInp.value = model.url || '';
  updateUrlPreview();
}

function renderMethod() {
  var sel = $('#methodSelect');
  sel.innerHTML = METHODS.map(function (m) { return '<option value="' + m + '">' + m + '</option>'; }).join('');
  sel.value = METHODS.indexOf(model.method) > -1 ? model.method : 'GET';
  sel.style.backgroundColor = METHOD_COLORS[sel.value] || '#7f8c8d';
}

function renderEnvSelect() {
  var sel = $('#envSelect');
  var html = '';
  (meta.envs || []).forEach(function (env) {
    var label = env.type === 'g' ? 'Global' : env.name;
    html += '<option value="' + esc(env.id) + '">' + esc(label) + '</option>';
  });
  html += '<option value="__manage">⚙ Manage Environments...</option>';
  sel.innerHTML = html;
  sel.value = meta.activeEnvId;
  if (sel.value !== meta.activeEnvId) sel.value = 'g';
}

function tabDefs() {
  var authActive = model.auth && model.auth.type && model.auth.type !== 'none';
  var testsCount = (model.tests || []).filter(function (t) { return !t.disabled; }).length + (model.script && model.script.trim() ? 1 : 0);
  var preActive = !!(model.preRequestScript && model.preRequestScript.trim());
  var docsActive = !!(model.docs && model.docs.trim());
  return [
    ['params', 'Params', activeParamsCount() || ''],
    ['auth', 'Auth', authActive ? '•' : ''],
    ['headers', 'Headers', activeHeaders().length || ''],
    ['body', 'Body', bodyBadge()],
    ['prereq', 'Pre-req', preActive ? '•' : ''],
    ['tests', 'Tests', testsCount || ''],
    ['docs', 'Docs', docsActive ? '•' : ''],
    ['settings', 'Settings', '']
  ];
}

function updateTabCounts() {
  var bar = $('#tabBar');
  if (!bar) return;
  bar.innerHTML = tabDefs().map(function (t) {
    var badge = t[2] === '•'
      ? '<span class="kp-dot"></span>'
      : (t[2] ? '<span class="kp-count">' + t[2] + '</span>' : '');
    return '<div class="kp-tab' + (activeTab === t[0] ? ' active' : '') + '" data-tab="' + t[0] + '">' + t[1] + badge + '</div>';
  }).join('');
  $all('.kp-tab').forEach(function (el) {
    el.addEventListener('click', function () {
      activeTab = el.getAttribute('data-tab');
      saveUiState();
      updateTabCounts();
      renderTabPanel();
    });
  });
}

function rowHtml(prefix, i, nameValue, valueHtml, checked, phName) {
  return '<div class="prow' + (checked === false ? ' off' : '') + '" data-i="' + i + '">' +
    (checked === null ? '' : '<input type="checkbox" class="row-check" data-act="check"' + (checked ? ' checked' : '') + '>') +
    '<input class="row-name" data-act="name" value="' + esc(nameValue) + '" placeholder="' + (phName || 'Name') + '">' +
    valueHtml +
    '<button class="row-del" data-act="del" title="Remove">&times;</button>' +
  '</div>';
}

function tplRowHtml(withCheck, phName, phValue, valueHtml) {
  return '<div class="prow tpl">' +
    (withCheck ? '<input type="checkbox" class="row-check ghost" tabindex="-1">' : '') +
    '<input class="row-name" data-tpl="name" placeholder="' + phName + '">' +
    valueHtml +
    '<span class="row-del"></span>' +
  '</div>';
}

function focusAdded(field, idx) {
  var row = $('#tabPanel .prow[data-i="' + idx + '"]');
  if (row) {
    var el = row.querySelector('[data-act="' + field + '"]');
    if (el) { el.focus(); setCaretEnd(el); }
  }
}

function setCaretEnd(inp) {
  try { var len = inp.value.length; inp.setSelectionRange(len, len); } catch (e) {}
}

var HEADER_DEFS = [
  ['Accept', 'Content types the client accepts'],
  ['Accept-Encoding', 'Compression encodings'],
  ['Accept-Language', 'Preferred languages'],
  ['Authorization', 'Credentials (Bearer, Basic)'],
  ['Cache-Control', 'Caching directives'],
  ['Content-Type', 'Media type of the body'],
  ['Cookie', 'Cookies sent to the server'],
  ['If-None-Match', 'Conditional ETag'],
  ['Origin', 'Origin of the request'],
  ['Referer', 'Referrer URL'],
  ['User-Agent', 'Client application'],
  ['X-API-Key', 'API key'],
  ['X-Auth-Token', 'Auth token'],
  ['X-Correlation-Id', 'Correlation id'],
  ['X-CSRF-Token', 'CSRF token'],
  ['X-Forwarded-For', 'Original client IP'],
  ['X-Request-Id', 'Request id'],
  ['X-Requested-With', 'Ajax marker']
];

var HEADER_VALUE_DEFS = {
  'content-type': ['application/json', 'application/x-www-form-urlencoded', 'multipart/form-data', 'application/xml', 'text/plain', 'text/html', 'application/octet-stream'],
  'accept': ['*/*', 'application/json', 'application/xml', 'text/html', 'text/plain'],
  'cache-control': ['no-cache', 'no-store', 'max-age=0', 'must-revalidate'],
  'accept-encoding': ['gzip, deflate, br', 'gzip', 'identity'],
  'connection': ['keep-alive', 'close']
};

var acEl = null;
var acState = null;

function closeAc() {
  if (acEl) { acEl.remove(); acEl = null; }
  acState = null;
}

function openAcList(input, list, apply) {
  var q = String(input.value || '').trim().toLowerCase();
  var starts = [], includes = [];
  list.forEach(function (d) {
    var n = d[0].toLowerCase();
    if (!q) starts.push(d);
    else if (n.indexOf(q) === 0) starts.push(d);
    else if (n.indexOf(q) > -1) includes.push(d);
  });
  var items = starts.concat(includes).slice(0, 8);
  if (items.length === 0) { closeAc(); return; }
  acState = { input: input, apply: apply, items: items, sel: 0 };
  if (!acEl || !document.body.contains(acEl)) {
    if (acEl) acEl.remove();
    acEl = document.createElement('div');
    acEl.className = 'hdr-ac';
    document.body.appendChild(acEl);
  }
  acEl.innerHTML = items.map(function (d, i) {
    return '<div class="hdr-ac-item' + (i === 0 ? ' active' : '') + '" data-i="' + i + '">' +
      '<span class="hn">' + esc(d[0]) + '</span>' + (d[1] ? '<span class="hd">' + esc(d[1]) + '</span>' : '') + '</div>';
  }).join('');
  var r = input.getBoundingClientRect();
  var left = r.left;
  if (left + 320 > window.innerWidth - 8) left = Math.max(8, window.innerWidth - 328);
  acEl.style.left = left + 'px';
  acEl.style.top = (r.bottom + 2) + 'px';
  Array.prototype.slice.call(acEl.querySelectorAll('.hdr-ac-item')).forEach(function (el) {
    el.addEventListener('mousedown', function (e) {
      e.preventDefault();
      chooseAc(parseInt(el.getAttribute('data-i'), 10));
    });
  });
}

function chooseAc(i) {
  if (!acState) { closeAc(); return; }
  var d = acState.items[i];
  var apply = acState.apply;
  if (d && apply) apply(d[0]);
  closeAc();
}

function moveAc(dir) {
  if (!acState || !acEl) return;
  acState.sel = (acState.sel + dir + acState.items.length) % acState.items.length;
  Array.prototype.slice.call(acEl.querySelectorAll('.hdr-ac-item')).forEach(function (el, i) {
    el.classList.toggle('active', i === acState.sel);
    if (i === acState.sel && el.scrollIntoView) el.scrollIntoView({ block: 'nearest' });
  });
}

function acKeydown(e) {
  if (!acState || !acEl) return false;
  if (e.key === 'ArrowDown') { e.preventDefault(); moveAc(1); return true; }
  if (e.key === 'ArrowUp') { e.preventDefault(); moveAc(-1); return true; }
  if (e.key === 'Enter') { e.preventDefault(); chooseAc(acState.sel); return true; }
  if (e.key === 'Escape') { e.preventDefault(); closeAc(); return true; }
  return false;
}

function attachHeaderAc(input, idx) {
  function apply(name) {
    model.headers[idx].name = name;
    input.value = name;
    setCaretEnd(input);
    updateTabCounts();
    markDirty();
  }
  input.addEventListener('focus', function () { openAcList(input, HEADER_DEFS, apply); });
  input.addEventListener('input', function () {
    model.headers[idx].name = input.value;
    updateTabCounts();
    markDirty();
    openAcList(input, HEADER_DEFS, apply);
  });
  input.addEventListener('keydown', function (e) { if (acKeydown(e)) e.stopPropagation(); });
  input.addEventListener('blur', function () { setTimeout(closeAc, 130); });
}

function attachHeaderValAc(input, idx) {
  function getVals() {
    var key = (model.headers[idx].name || '').trim().toLowerCase();
    var arr = HEADER_VALUE_DEFS[key];
    return arr ? arr.map(function (v) { return [v, '']; }) : [];
  }
  function apply(val) {
    model.headers[idx].value = val;
    input.value = val;
    setCaretEnd(input);
    markDirty();
  }
  input.addEventListener('focus', function () {
    var list = getVals();
    if (list.length) openAcList(input, list, apply);
  });
  input.addEventListener('input', function () {
    model.headers[idx].value = input.value;
    markDirty();
    var list = getVals();
    if (list.length) openAcList(input, list, apply);
  });
  input.addEventListener('keydown', function (e) { if (acKeydown(e)) e.stopPropagation(); });
  input.addEventListener('blur', function () { setTimeout(closeAc, 130); });
}

function attachHeaderAcTpl(input) {
  function tplApply(name) {
    model.headers.push({ name: name, value: '', disabled: false });
    updateTabCounts();
    markDirty();
    renderTabPanel();
    focusAdded('value', model.headers.length - 1);
  }
  input.addEventListener('focus', function () { openAcList(input, HEADER_DEFS, tplApply); });
  input.addEventListener('keydown', function (e) { if (acKeydown(e)) e.stopPropagation(); });
  input.addEventListener('blur', function () { setTimeout(closeAc, 130); });
}

function kvToBulk(rows) {
  return (rows || []).map(function (r) {
    return (r.disabled ? '// ' : '') + (r.name || '') + ': ' + (r.value || '');
  }).join('\\n');
}

function bulkToKv(text) {
  var out = [];
  String(text || '').split(/\\r?\\n/).forEach(function (line) {
    var trimmed = line.trim();
    if (!trimmed) return;
    var disabled = false;
    if (trimmed.indexOf('//') === 0) {
      disabled = true;
      trimmed = trimmed.slice(2).trim();
    }
    var idx = trimmed.indexOf(':');
    if (idx === -1) idx = trimmed.indexOf('=');
    if (idx > -1) {
      out.push({ name: trimmed.slice(0, idx).trim(), value: trimmed.slice(idx + 1).trim(), disabled: disabled });
    } else {
      out.push({ name: trimmed, value: '', disabled: disabled });
    }
  });
  return out;
}

function renderTabPanel() {
  var panel = $('#tabPanel');
  if (activeTab === 'params') {
    var html = '<div class="kp-sechead"><span class="kp-sectitle">Query Parameters</span>' +
      '<button class="sm" id="toggleBulkParams">' + (bulkModes.params ? 'Key-Value Edit' : 'Bulk Edit') + '</button></div>';
    if (bulkModes.params) {
      html += '<div class="kp-hint">One parameter per line as <code>key: value</code>. Prefix with <code>//</code> to disable.</div>' +
        '<textarea id="bulkParamsArea" rows="8" spellcheck="false"></textarea>';
    } else {
      html += '<div class="ptable">';
      model.params.forEach(function (p, i) {
        html += rowHtml('param', i, p.name, '<input class="row-value" data-act="value" value="' + esc(p.value) + '" placeholder="Value">', !p.disabled, 'name');
      });
      html += tplRowHtml(true, 'parameter', 'value', '<input class="row-value" data-tpl="value" placeholder="value">');
      html += '</div>';
    }

    if (model.pathParams && model.pathParams.length > 0) {
      html += '<div class="kp-sechead" style="margin-top:16px"><span class="kp-sectitle">Path Variables</span></div><div class="ptable">';
      model.pathParams.forEach(function (p, i) {
        html += '<div class="prow" data-path-i="' + i + '">' +
          '<input class="row-name" value="' + esc(':' + p.name) + '" disabled style="opacity:0.85;font-weight:600">' +
          '<input class="row-value" data-path-val="' + i + '" value="' + esc(p.value) + '" placeholder="Enter path value">' +
        '</div>';
      });
      html += '</div>';
    } else {
      html += '<div class="kp-hint" style="margin-top:12px">Tip: Use <code>:id</code> in the URL path (e.g. <code>/users/:id</code>) to define Path Variables.</div>';
    }

    panel.innerHTML = html;
    $('#toggleBulkParams').addEventListener('click', function () {
      bulkModes.params = !bulkModes.params;
      renderTabPanel();
    });
    if (bulkModes.params) {
      var ba = $('#bulkParamsArea');
      ba.value = kvToBulk(model.params);
      ba.addEventListener('input', function () {
        model.params = bulkToKv(ba.value);
        model.url = serializeUrl(model.url, model.params);
        $('#urlInput').value = model.url;
        updateUrlPreview();
        updateTabCounts();
        markDirty();
      });
    } else {
      $all('#tabPanel .prow[data-i]').forEach(function (row) {
        var i = parseInt(row.getAttribute('data-i'), 10);
        row.querySelector('[data-act="check"]').addEventListener('change', function (e) {
          model.params[i].disabled = !e.target.checked;
          row.classList.toggle('off', !e.target.checked);
          model.url = serializeUrl(model.url, model.params);
          $('#urlInput').value = model.url;
          updateUrlPreview();
          updateTabCounts();
          markDirty();
        });
        row.querySelectorAll('[data-act="name"], [data-act="value"]').forEach(function (inp) {
          inp.addEventListener('input', function () {
            model.params[i].name = row.querySelector('[data-act="name"]').value;
            model.params[i].value = row.querySelector('[data-act="value"]').value;
            model.url = serializeUrl(model.url, model.params);
            $('#urlInput').value = model.url;
            updateUrlPreview();
            updateTabCounts();
            markDirty();
          });
        });
        row.querySelector('[data-act="del"]').addEventListener('click', function () {
          model.params.splice(i, 1);
          model.url = serializeUrl(model.url, model.params);
          $('#urlInput').value = model.url;
          updateUrlPreview();
          updateTabCounts();
          markDirty();
          renderTabPanel();
        });
      });
      var tpl = $('#tabPanel .prow.tpl');
      if (tpl) {
        tpl.querySelector('[data-tpl="name"]').addEventListener('input', function (e) {
          var v = e.target.value;
          if (v === '') return;
          model.params.push({ name: v, value: '', disabled: false });
          var idx = model.params.length - 1;
          model.url = serializeUrl(model.url, model.params);
          $('#urlInput').value = model.url;
          updateUrlPreview();
          updateTabCounts();
          markDirty();
          renderTabPanel();
          focusAdded('name', idx);
        });
        tpl.querySelector('[data-tpl="value"]').addEventListener('input', function (e) {
          var v = e.target.value;
          if (v === '') return;
          model.params.push({ name: '', value: v, disabled: false });
          var idx = model.params.length - 1;
          model.url = serializeUrl(model.url, model.params);
          $('#urlInput').value = model.url;
          updateUrlPreview();
          updateTabCounts();
          markDirty();
          renderTabPanel();
          focusAdded('value', idx);
        });
      }
    }
    $all('[data-path-val]').forEach(function (inp) {
      inp.addEventListener('input', function (e) {
        var idx = parseInt(inp.getAttribute('data-path-val'), 10);
        model.pathParams[idx].value = e.target.value;
        updateUrlPreview();
        markDirty();
      });
    });
    return;
  }

  if (activeTab === 'body') {
    var body = model.body;
    var bodyTabs = [['none', 'None'], ['json', 'JSON'], ['xml', 'XML'], ['html', 'HTML'], ['raw', 'Text'], ['form', 'Form-encode'], ['formdata', 'Form-data'], ['graphql', 'GraphQL'], ['binary', 'Binary']];
    var html = '<div class="kp-bodytabs">' + bodyTabs.map(function (t) {
      return '<div class="kp-bodytab' + (body.type === t[0] ? ' active' : '') + '" data-btype="' + t[0] + '">' + t[1] + '</div>';
    }).join('') + '</div><div id="bodyEditor"></div>';
    panel.innerHTML = html;
    $all('.kp-bodytab').forEach(function (el) {
      el.addEventListener('click', function () {
        body.type = el.getAttribute('data-btype');
        updateTabCounts();
        markDirty();
        renderTabPanel();
      });
    });
    renderBodyEditor($('#bodyEditor'));
    return;
  }

  if (activeTab === 'auth') {
    var auth = model.auth;
    var typesA = [
      ['none', 'No Auth'],
      ['inherit', 'Inherit from Collection' + (meta.collectionAuthType && meta.collectionAuthType !== 'none' ? ' (' + meta.collectionAuthType + ')' : '')],
      ['bearer', 'Bearer Token'],
      ['basic', 'Basic Auth'],
      ['apikey', 'API Key'],
      ['oauth2', 'OAuth 2.0'],
      ['digest', 'Digest Auth']
    ];
    var html = '<div class="row"><select id="authType" style="min-width:220px">';
    typesA.forEach(function (t) { html += '<option value="' + t[0] + '"' + (auth.type === t[0] ? ' selected' : '') + '>' + esc(t[1]) + '</option>'; });
    html += '</select></div><div id="authEditor"></div>';
    panel.innerHTML = html;
    $('#authType').addEventListener('change', function (e) {
      auth.type = e.target.value;
      updateTabCounts();
      markDirty();
      renderTabPanel();
    });
    renderAuthEditor($('#authEditor'));
    return;
  }

  if (activeTab === 'headers') {
    var html = '<div class="kp-sechead"><span class="kp-sectitle">HTTP Headers</span>' +
      '<button class="sm" id="toggleBulkHeaders">' + (bulkModes.headers ? 'Key-Value Edit' : 'Bulk Edit') + '</button></div>';
    if (bulkModes.headers) {
      html += '<div class="kp-hint">One header per line as <code>Header-Name: value</code>. Prefix with <code>//</code> to disable.</div>' +
        '<textarea id="bulkHeadersArea" rows="9" spellcheck="false"></textarea>';
    } else {
      html += '<div class="ptable">';
      model.headers.forEach(function (h, i) {
        html += rowHtml('header', i, h.name, '<input class="row-value" data-act="value" value="' + esc(h.value) + '" placeholder="Value">', !h.disabled, 'Header name');
      });
      html += tplRowHtml(true, 'Header name', 'value', '<input class="row-value" data-tpl="value" placeholder="value">');
      html += '</div>';
    }

    // Auto-generated & Collection inherited headers preview
    var autoList = [];
    var existing = {};
    (model.headers || []).forEach(function (h) { if (!h.disabled && h.name) existing[h.name.toLowerCase()] = true; });
    (meta.collectionHeaders || []).forEach(function (ch) {
      if (!existing[ch.name.toLowerCase()]) autoList.push([ch.name, ch.value + ' (from collection)']);
    });
    if (!existing['accept']) autoList.push(['Accept', '*/*']);
    if (!existing['accept-encoding']) autoList.push(['Accept-Encoding', 'gzip, deflate, br']);
    if (!existing['user-agent']) autoList.push(['User-Agent', 'KangPOS(@kangpos)']);
    if (model.body && model.body.type !== 'none' && !existing['content-type']) {
      var ctMap = { json: 'application/json', xml: 'application/xml', html: 'text/html', raw: 'text/plain', form: 'application/x-www-form-urlencoded', formdata: 'multipart/form-data; boundary=...', graphql: 'application/json', binary: 'application/octet-stream' };
      if (ctMap[model.body.type]) autoList.push(['Content-Type', ctMap[model.body.type]]);
    }
    if (model.auth && model.auth.type !== 'none' && !existing['authorization']) {
      autoList.push(['Authorization', '<auto from ' + model.auth.type + ' auth>']);
    }
    html += '<details class="auto-hdrs"><summary>Auto-generated & Inherited Headers (' + autoList.length + ')</summary>' +
      autoList.map(function (a) { return '<div class="auto-hdr-row"><span>' + esc(a[0]) + '</span><span>' + esc(a[1]) + '</span></div>'; }).join('') +
      '</details>';

    panel.innerHTML = html;
    $('#toggleBulkHeaders').addEventListener('click', function () {
      bulkModes.headers = !bulkModes.headers;
      renderTabPanel();
    });
    if (bulkModes.headers) {
      var bh = $('#bulkHeadersArea');
      bh.value = kvToBulk(model.headers);
      bh.addEventListener('input', function () {
        model.headers = bulkToKv(bh.value);
        updateTabCounts();
        markDirty();
      });
    } else {
      $all('#tabPanel .prow[data-i]').forEach(function (row) {
        var i = parseInt(row.getAttribute('data-i'), 10);
        row.querySelector('[data-act="check"]').addEventListener('change', function (e) {
          model.headers[i].disabled = !e.target.checked;
          row.classList.toggle('off', !e.target.checked);
          updateTabCounts();
          markDirty();
        });
        attachHeaderAc(row.querySelector('[data-act="name"]'), i);
        attachHeaderValAc(row.querySelector('[data-act="value"]'), i);
        row.querySelector('[data-act="del"]').addEventListener('click', function () {
          model.headers.splice(i, 1);
          updateTabCounts();
          markDirty();
          renderTabPanel();
        });
      });
      var tpl = $('#tabPanel .prow.tpl');
      if (tpl) {
        var tplName = tpl.querySelector('[data-tpl="name"]');
        var tplValue = tpl.querySelector('[data-tpl="value"]');
        attachHeaderAcTpl(tplName);
        tplName.addEventListener('input', function (e) {
          var v = e.target.value;
          if (v === '') return;
          model.headers.push({ name: v, value: '', disabled: false });
          updateTabCounts();
          markDirty();
          renderTabPanel();
          focusAdded('name', model.headers.length - 1);
        });
        tplValue.addEventListener('input', function (e) {
          var v = e.target.value;
          if (v === '') return;
          model.headers.push({ name: '', value: v, disabled: false });
          updateTabCounts();
          markDirty();
          renderTabPanel();
          focusAdded('value', model.headers.length - 1);
        });
      }
    }
    return;
  }

  if (activeTab === 'prereq') {
    panel.innerHTML =
      '<div class="kp-sectitle">Pre-request Script (JavaScript)</div>' +
      '<div class="kp-hint">Runs before sending the request. Available: <code>pm.environment.set/get</code>, <code>kangpos.setEnvVar</code>, <code>request.headers.upsert</code>, <code>crypto</code>, <code>btoa</code>, <code>console.log</code>.</div>' +
      '<div class="kp-snippets">' +
        '<button class="snip-btn" data-pre-snip="ts">+ Set Timestamp</button>' +
        '<button class="snip-btn" data-pre-snip="hdr">+ Add Dynamic Header</button>' +
        '<button class="snip-btn" data-pre-snip="hmac">+ HMAC-SHA256 Sign</button>' +
      '</div>' +
      '<textarea id="preScriptArea" rows="13" spellcheck="false" placeholder="// Example:\\npm.environment.set(\\'timestamp\\', Date.now());"></textarea>';
    var pa = $('#preScriptArea');
    pa.value = model.preRequestScript || '';
    pa.addEventListener('input', function (e) {
      model.preRequestScript = e.target.value;
      updateTabCounts();
      markDirty();
    });
    $all('[data-pre-snip]').forEach(function (btn) {
      btn.addEventListener('click', function () {
        var kind = btn.getAttribute('data-pre-snip');
        var snippet = '';
        if (kind === 'ts') snippet = "pm.environment.set('timestamp', Math.floor(Date.now() / 1000));";
        else if (kind === 'hdr') snippet = "request.headers.upsert('X-Request-Time', new Date().toISOString());";
        else if (kind === 'hmac') snippet = "const sig = crypto.createHmac('sha256', pm.environment.get('secret') || 'key').update(request.url).digest('hex');\\npm.environment.set('signature', sig);";
        model.preRequestScript = (model.preRequestScript ? model.preRequestScript + '\\n' : '') + snippet;
        pa.value = model.preRequestScript;
        updateTabCounts();
        markDirty();
      });
    });
    return;
  }

  if (activeTab === 'tests') {
    var html = '<div class="kp-sechead"><span class="kp-sectitle">Scriptless Assertions</span>' +
      '<div class="kp-snippets" style="margin:0">' +
        '<button class="snip-btn" data-qassert="200">+ Status 200</button>' +
        '<button class="snip-btn" data-qassert="time">+ Time &lt; 500ms</button>' +
        '<button class="snip-btn" data-qassert="json">+ JSON Field</button>' +
        '<button class="snip-btn" data-qassert="env">+ Save Token to Env</button>' +
      '</div></div>';
    if (model.tests.length === 0) {
      html += '<div class="kp-hint">No assertions yet. Click a quick button above or "+ Add Assert".</div>';
    }
    model.tests.forEach(function (rule, i) {
      html += '<div class="row" data-i="' + i + '">' +
        '<input type="checkbox" class="row-check" data-act="check"' + (!rule.disabled ? ' checked' : '') + '>' +
        '<select data-act="target" style="flex:2;min-width:110px">' + assertTargetOptions(rule.type) + '</select>' +
        '<span class="assert-fields" style="display:contents"></span>' +
        '<button class="row-del" data-act="del" style="opacity:0.8">&times;</button>' +
      '</div>';
    });
    html += '<div class="kp-btnrow"><button id="addAssert">+ Add Assert</button></div>';
    html += '<div style="margin-top:16px;border-top:1px dashed rgba(128,128,128,0.28);padding-top:10px">' +
      '<div class="kp-sechead"><span class="kp-sectitle">Post-response Test Script (JavaScript)</span></div>' +
      '<div class="kp-hint">Supports Postman (<code>pm.test</code>, <code>pm.expect</code>, <code>pm.response.json()</code>, <code>pm.environment.set</code>), Thunder Client (<code>tc.*</code>), and <code>kangpos.*</code> APIs.</div>' +
      '<div class="kp-snippets">' +
        '<button class="snip-btn" data-tsnip="status">+ Status 200</button>' +
        '<button class="snip-btn" data-tsnip="json">+ Check JSON</button>' +
        '<button class="snip-btn" data-tsnip="setenv">+ Set Env Var</button>' +
        '<button class="snip-btn" data-tsnip="time">+ Response Time</button>' +
      '</div>' +
      '<textarea id="scriptArea" rows="10" spellcheck="false" placeholder="// Example:\\npm.test(\\'Status is 200\\', () => {\\n  pm.response.to.have.status(200);\\n});"></textarea>' +
    '</div>';
    panel.innerHTML = html;

    var sa = $('#scriptArea');
    sa.value = model.script || '';
    sa.addEventListener('input', function (e) {
      model.script = e.target.value;
      updateTabCounts();
      markDirty();
    });
    $all('[data-tsnip]').forEach(function (btn) {
      btn.addEventListener('click', function () {
        var k = btn.getAttribute('data-tsnip');
        var code = '';
        if (k === 'status') code = "pm.test('Status code is 200', function () {\\n  pm.response.to.have.status(200);\\n});";
        else if (k === 'json') code = "pm.test('Response has expected property', function () {\\n  const data = pm.response.json();\\n  pm.expect(data).to.have.property('id');\\n});";
        else if (k === 'setenv') code = "const data = pm.response.json();\\nif (data.token) pm.environment.set('token', data.token);";
        else if (k === 'time') code = "pm.test('Response time is under 500ms', function () {\\n  pm.expect(pm.response.responseTime).to.be.below(500);\\n});";
        model.script = (model.script ? model.script + '\\n\\n' : '') + code;
        sa.value = model.script;
        updateTabCounts();
        markDirty();
      });
    });
    $all('[data-qassert]').forEach(function (btn) {
      btn.addEventListener('click', function () {
        var k = btn.getAttribute('data-qassert');
        var id = String(Date.now()) + Math.random().toString(36).slice(2);
        if (k === '200') model.tests.push({ id: id, type: 'status', action: 'equals', path: '', value: '200', varName: '' });
        else if (k === 'time') model.tests.push({ id: id, type: 'time', action: 'less', path: '', value: '500', varName: '' });
        else if (k === 'json') model.tests.push({ id: id, type: 'body', action: 'equals', path: 'data.id', value: '1', varName: '' });
        else if (k === 'env') model.tests.push({ id: id, type: 'env', action: 'set', path: 'token', value: '', varName: 'token' });
        updateTabCounts();
        markDirty();
        renderTabPanel();
      });
    });
    $all('#tabPanel .row[data-i]').forEach(function (row) {
      var i = parseInt(row.getAttribute('data-i'), 10);
      var rule = model.tests[i];
      row.querySelector('[data-act="check"]').addEventListener('change', function (e) {
        rule.disabled = !e.target.checked;
        updateTabCounts();
        markDirty();
      });
      var targetSel = row.querySelector('[data-act="target"]');
      targetSel.value = rule.type;
      targetSel.addEventListener('change', function (e) {
        rule.type = e.target.value;
        rule.action = defaultActionFor(rule.type);
        markDirty();
        renderTabPanel();
      });
      row.querySelector('[data-act="del"]').addEventListener('click', function () {
        model.tests.splice(i, 1);
        updateTabCounts();
        markDirty();
        renderTabPanel();
      });
      renderAssertFields(row, rule);
    });
    $('#addAssert').addEventListener('click', function () {
      model.tests.push({ id: String(Date.now()) + Math.random().toString(36).slice(2), type: 'status', action: 'equals', path: '', value: '200', varName: '' });
      updateTabCounts();
      markDirty();
      renderTabPanel();
    });
    return;
  }

  if (activeTab === 'docs') {
    panel.innerHTML =
      '<div class="kp-sechead"><span class="kp-sectitle">Documentation (Markdown)</span>' +
      '<button class="sm" id="toggleDocsPreview">' + (docsPreview ? 'Edit' : 'Preview') + '</button></div>' +
      (docsPreview
        ? '<div class="md-preview">' + renderSimpleMarkdown(model.docs || '*No documentation yet.*') + '</div>'
        : '<textarea id="docsArea" rows="12" spellcheck="false" placeholder="# Endpoint Documentation\\nDescribe parameters, auth, and expected responses..."></textarea>');
    $('#toggleDocsPreview').addEventListener('click', function () {
      docsPreview = !docsPreview;
      renderTabPanel();
    });
    var da = $('#docsArea');
    if (da) {
      da.value = model.docs || '';
      da.addEventListener('input', function (e) {
        model.docs = e.target.value;
        updateTabCounts();
        markDirty();
      });
    }
    return;
  }

  if (activeTab === 'settings') {
    var s = model.settings || {};
    var triSelect = function (id, val) {
      var cur = val === undefined ? 'default' : (val ? 'true' : 'false');
      return '<select id="' + id + '">' +
        '<option value="default"' + (cur === 'default' ? ' selected' : '') + '>Use Global Setting</option>' +
        '<option value="true"' + (cur === 'true' ? ' selected' : '') + '>Enabled</option>' +
        '<option value="false"' + (cur === 'false' ? ' selected' : '') + '>Disabled</option>' +
      '</select>';
    };
    panel.innerHTML =
      '<div class="kp-sectitle" style="margin-bottom:10px">Request Settings (Overrides)</div>' +
      '<div class="kp-grid">' +
        '<div class="kp-label">Timeout (ms)</div><input id="setTimeout" type="number" min="0" value="' + (s.timeout !== undefined ? esc(s.timeout) : '') + '" placeholder="Use global default">' +
        '<div class="kp-label">Follow Redirects</div>' + triSelect('setRedirects', s.followRedirects) +
        '<div class="kp-label">Verify SSL Certs</div>' + triSelect('setSsl', s.verifySsl) +
        '<div class="kp-label">Use Cookie Jar</div>' + triSelect('setCookies', s.useCookies) +
      '</div>';
    $('#setTimeout').addEventListener('input', function (e) {
      var v = e.target.value.trim();
      model.settings.timeout = v === '' ? undefined : Math.max(0, parseInt(v, 10) || 0);
      markDirty();
    });
    [['setRedirects', 'followRedirects'], ['setSsl', 'verifySsl'], ['setCookies', 'useCookies']].forEach(function (pair) {
      $('#' + pair[0]).addEventListener('change', function (e) {
        var v = e.target.value;
        model.settings[pair[1]] = v === 'default' ? undefined : v === 'true';
        markDirty();
      });
    });
    return;
  }
}

function renderSimpleMarkdown(md) {
  var html = esc(md);
  html = html.replace(/\`\`\`[\\w]*\\n([\\s\\S]*?)\`\`\`/g, '<pre><code>$1</code></pre>');
  html = html.replace(/\`([^\`]+)\`/g, '<code>$1</code>');
  html = html.replace(/^### (.+)$/gm, '<h3>$1</h3>');
  html = html.replace(/^## (.+)$/gm, '<h2>$1</h2>');
  html = html.replace(/^# (.+)$/gm, '<h1>$1</h1>');
  html = html.replace(/\\*\\*(.+?)\\*\\*/g, '<strong>$1</strong>');
  html = html.replace(/\\*(.+?)\\*/g, '<em>$1</em>');
  html = html.replace(/\\n/g, '<br>');
  return html;
}

function assertTargetOptions(current) {
  var opts = [['status', 'Status Code'], ['header', 'Header'], ['body', 'Body (JSON Path)'], ['text', 'Body Text'], ['time', 'Response Time'], ['env', 'Set Env Var']];
  return opts.map(function (o) { return '<option value="' + o[0] + '"' + (current === o[0] ? ' selected' : '') + '>' + o[1] + '</option>'; }).join('');
}

function defaultActionFor(type) {
  var map = { status: 'equals', header: 'exists', body: 'equals', text: 'contains', time: 'less', env: 'set' };
  return map[type] || 'equals';
}

function actionOptionsFor(type, current) {
  var map = {
    status: [['equals', 'Equals'], ['not_equals', 'Not Equals'], ['less', 'Less Than'], ['greater', 'Greater Than'], ['less_equals', 'Less or Equal'], ['greater_equals', 'Greater or Equal']],
    header: [['exists', 'Exists'], ['not_exists', 'Not Exists'], ['equals', 'Equals'], ['contains', 'Contains'], ['not_contains', 'Not Contains'], ['starts_with', 'Starts With'], ['matches_regex', 'Matches Regex']],
    body: [['equals', 'Equals'], ['not_equals', 'Not Equals'], ['exists', 'Exists'], ['not_exists', 'Not Exists'], ['not_empty', 'Not Empty'], ['is_type', 'Is Type'], ['contains', 'Contains'], ['not_contains', 'Not Contains'], ['starts_with', 'Starts With'], ['matches_regex', 'Matches Regex'], ['length_equals', 'Length Equals'], ['length_greater', 'Length Greater'], ['length_less', 'Length Less'], ['greater', 'Greater Than'], ['less', 'Less Than']],
    text: [['contains', 'Contains'], ['not_contains', 'Not Contains'], ['equals', 'Equals'], ['starts_with', 'Starts With'], ['ends_with', 'Ends With'], ['matches_regex', 'Matches Regex']],
    time: [['less', 'Less Than (ms)'], ['greater', 'Greater Than (ms)'], ['less_equals', 'Less or Equal (ms)']],
    env: [['set', 'Set From JSON Path']]
  };
  var list = map[type] || [];
  return list.map(function (o) { return '<option value="' + o[0] + '"' + (current === o[0] ? ' selected' : '') + '>' + o[1] + '</option>'; }).join('');
}

function renderAssertFields(row, rule) {
  var container = row.querySelector('.assert-fields');
  var html = '';
  var actionSel = '<select data-act="action" style="flex:2;min-width:105px">' + actionOptionsFor(rule.type, rule.action) + '</select>';
  if (rule.type === 'status' || rule.type === 'time') {
    html = actionSel + '<input data-act="value" value="' + esc(rule.value) + '" placeholder="Value" style="flex:3;min-width:80px;font-family:var(--vscode-editor-font-family,monospace)">';
  } else if (rule.type === 'header') {
    html = actionSel + '<input data-act="path" value="' + esc(rule.path) + '" placeholder="Header Name" style="flex:2;min-width:90px;font-family:var(--vscode-editor-font-family,monospace)">' +
      '<input data-act="value" value="' + esc(rule.value) + '" placeholder="Value" style="flex:2;min-width:80px;font-family:var(--vscode-editor-font-family,monospace)">';
  } else if (rule.type === 'body') {
    html = actionSel + '<input data-act="path" value="' + esc(rule.path) + '" placeholder="Path e.g. data.id" style="flex:2;min-width:95px;font-family:var(--vscode-editor-font-family,monospace)">' +
      '<input data-act="value" value="' + esc(rule.value) + '" placeholder="Expected value" style="flex:2;min-width:80px;font-family:var(--vscode-editor-font-family,monospace)">';
  } else if (rule.type === 'text') {
    html = actionSel + '<input data-act="value" value="' + esc(rule.value) + '" placeholder="Text" style="flex:4;min-width:100px;font-family:var(--vscode-editor-font-family,monospace)">';
  } else if (rule.type === 'env') {
    html = actionSel + '<input data-act="path" value="' + esc(rule.path) + '" placeholder="JSON Path e.g. token" style="flex:2;min-width:95px;font-family:var(--vscode-editor-font-family,monospace)">' +
      '<input data-act="varName" value="' + esc(rule.varName) + '" placeholder="Var Name" style="flex:2;min-width:80px;font-family:var(--vscode-editor-font-family,monospace)">';
  }
  container.innerHTML = html;
  var actionSelEl = container.querySelector('[data-act="action"]');
  if (actionSelEl) actionSelEl.addEventListener('change', function (e) { rule.action = e.target.value; markDirty(); });
  var pathEl = container.querySelector('[data-act="path"]');
  if (pathEl) pathEl.addEventListener('input', function (e) { rule.path = e.target.value; markDirty(); });
  var valueEl = container.querySelector('[data-act="value"]');
  if (valueEl) valueEl.addEventListener('input', function (e) { rule.value = e.target.value; markDirty(); });
  var varEl = container.querySelector('[data-act="varName"]');
  if (varEl) varEl.addEventListener('input', function (e) { rule.varName = e.target.value; markDirty(); });
}

function renderBodyEditor(container) {
  var body = model.body;
  var html = '';
  if (body.type === 'none') {
    html = '<div class="kp-hint">This request does not have a body.</div>';
  } else if (body.type === 'json' || body.type === 'xml' || body.type === 'html' || body.type === 'raw') {
    var isJson = body.type === 'json';
    var isXml = body.type === 'xml' || body.type === 'html';
    var title = body.type === 'json' ? 'JSON Content' : body.type === 'xml' ? 'XML Content' : body.type === 'html' ? 'HTML Content' : 'Plain Text Content';
    html = '<div class="kp-sechead"><span class="kp-sectitle">' + title + '</span>' +
      '<div style="display:flex;gap:6px;align-items:center">' +
        (isJson ? '<button class="sm" id="beautifyBtn">Format</button><button class="sm" id="minifyBtn">Minify</button>' : '') +
        (isXml ? '<button class="sm" id="beautifyXmlBtn">Format</button>' : '') +
      '</div></div>' +
      '<div class="code-editor">' +
        '<div class="code-gutter" id="bodyGutter"></div>' +
        '<div class="code-main">' +
          '<pre class="code-highlight" id="bodyHighlight" aria-hidden="true"></pre>' +
          '<textarea id="bodyRaw" spellcheck="false" autocapitalize="off" autocomplete="off"></textarea>' +
        '</div>' +
      '</div>' +
      '<div class="kp-bodybar"><span id="beautifyMsg"></span></div>' +
      '<div class="kp-hint">Tip: Use <code>{{var}}</code> or dynamic <code>{{$guid}}</code>, <code>{{$timestamp}}</code>, <code>{{$isoTimestamp}}</code>, <code>{{$randomEmail}}</code>, <code>{{$randomInt}}</code>.</div>';
  } else if (body.type === 'graphql') {
    html = '<div class="kp-label">GraphQL Query</div><textarea id="gqlQuery" rows="9" spellcheck="false" placeholder="query {\\n  users { id name }\\n}"></textarea>' +
      '<div class="kp-sechead" style="margin-top:8px"><span class="kp-label" style="margin:0">Variables (JSON)</span><button class="sm" id="fmtGqlVars">Format JSON</button></div>' +
      '<textarea id="gqlVars" rows="5" spellcheck="false" placeholder="{\\n  \\"limit\\": 10\\n}"></textarea>';
  } else if (body.type === 'form') {
    html = '<div class="kp-sechead"><span class="kp-sectitle">Form URL-Encoded Fields</span>' +
      '<button class="sm" id="toggleBulkForm">' + (bulkModes.form ? 'Key-Value Edit' : 'Bulk Edit') + '</button></div>';
    if (bulkModes.form) {
      html += '<textarea id="bulkFormArea" rows="8" spellcheck="false"></textarea>';
    } else {
      html += '<div class="ptable">';
      body.form.forEach(function (f, i) {
        html += rowHtml('form', i, f.name, '<input class="row-value" data-act="value" value="' + esc(f.value) + '" placeholder="Value">', !f.disabled, 'name');
      });
      html += tplRowHtml(true, 'name', 'value', '<input class="row-value" data-tpl="value" placeholder="value">');
      html += '</div>';
    }
  } else if (body.type === 'formdata') {
    html = '<div class="kp-sectitle" style="margin-bottom:6px">Multipart Form Data</div><div class="ptable">';
    body.formdata.forEach(function (f, i) {
      var valueHtml;
      if (f.type === 'file') {
        valueHtml = '<button class="sm" data-act="pickfile" style="flex:3;justify-content:flex-start;overflow:hidden;text-overflow:ellipsis;white-space:nowrap" title="' + esc(f.filePath || f.fileName || '') + '">' + esc(f.fileName || 'Select File...') + '</button>';
      } else {
        valueHtml = '<input class="row-value" data-act="value" value="' + esc(f.value) + '" placeholder="Value">';
      }
      html += '<div class="prow' + (f.disabled ? ' off' : '') + '" data-i="' + i + '">' +
        '<input type="checkbox" class="row-check" data-act="check"' + (!f.disabled ? ' checked' : '') + '>' +
        '<input class="row-name" data-act="name" value="' + esc(f.name) + '" placeholder="name">' +
        '<select data-act="fdtype" style="flex:none;height:24px"><option value="text"' + (f.type !== 'file' ? ' selected' : '') + '>Text</option><option value="file"' + (f.type === 'file' ? ' selected' : '') + '>File</option></select>' +
        valueHtml +
        '<button class="row-del" data-act="del" title="Remove">&times;</button>' +
      '</div>';
    });
    html += tplRowHtml(true, 'name', 'value', '<input class="row-value" data-tpl="value" placeholder="value">');
    html += '</div>';
  } else if (body.type === 'binary') {
    html = '<div class="kp-sectitle" style="margin-bottom:8px">Binary File Body</div>' +
      '<div class="row"><button id="binPick" class="primary">Choose File...</button>' +
      (body.binaryName ? '<button id="binClear">Clear</button>' : '') + '</div>' +
      '<div class="kp-hint">' + (body.binaryPath || body.binaryName ? 'Selected: <code>' + esc(body.binaryPath || body.binaryName) + '</code>' : 'No file selected.') + '</div>';
  }
  container.innerHTML = html;

  var rawEl = container.querySelector('#bodyRaw');
  if (rawEl) {
    rawEl.value = body.raw || '';
    var beautifyMsg = container.querySelector('#beautifyMsg');
    var highlightEl = container.querySelector('#bodyHighlight');
    var gutterEl = container.querySelector('#bodyGutter');
    var sync = function () {
      if (highlightEl) { highlightEl.scrollTop = rawEl.scrollTop; highlightEl.scrollLeft = rawEl.scrollLeft; }
      if (gutterEl) gutterEl.scrollTop = rawEl.scrollTop;
    };
    var validateJson = function () {
      if (body.type !== 'json' || !beautifyMsg) return;
      var t = rawEl.value.trim();
      if (!t) { beautifyMsg.textContent = ''; beautifyMsg.className = ''; return; }
      try {
        JSON.parse(t.replace(/\\{\\{[^}]+\\}\\}/g, '0'));
        beautifyMsg.textContent = '✓ Valid JSON';
        beautifyMsg.className = 'kp-inline-ok';
      } catch (err) {
        beautifyMsg.textContent = 'Invalid JSON: ' + (err && err.message ? err.message : 'parse error');
        beautifyMsg.className = 'kp-inline-err';
      }
    };
    var paint = function () {
      var text = rawEl.value;
      var inner = body.type === 'json' ? highlightJson(text) : (body.type === 'xml' || body.type === 'html') ? highlightXml(text) : esc(text);
      if (highlightEl) highlightEl.innerHTML = inner + '\\n';
      if (gutterEl) {
        var count = text.split('\\n').length;
        var nums = '';
        for (var n = 1; n <= count; n++) nums += n + '\\n';
        gutterEl.textContent = nums;
      }
      validateJson();
      sync();
    };
    rawEl.addEventListener('input', function () {
      body.raw = rawEl.value;
      updateTabCounts();
      markDirty();
      paint();
    });
    rawEl.addEventListener('scroll', sync);
    rawEl.addEventListener('keydown', function (e) {
      if (e.key !== 'Tab') return;
      e.preventDefault();
      var start = rawEl.selectionStart, end = rawEl.selectionEnd;
      rawEl.value = rawEl.value.slice(0, start) + '  ' + rawEl.value.slice(end);
      rawEl.selectionStart = rawEl.selectionEnd = start + 2;
      body.raw = rawEl.value;
      markDirty();
      paint();
    });
    var beautifyBtn = container.querySelector('#beautifyBtn');
    if (beautifyBtn) beautifyBtn.addEventListener('click', function () {
      try {
        body.raw = JSON.stringify(JSON.parse(rawEl.value), null, 2);
        rawEl.value = body.raw;
        markDirty();
        paint();
      } catch (err) {
        if (beautifyMsg) { beautifyMsg.className = 'kp-inline-err'; beautifyMsg.textContent = 'Invalid JSON: ' + err.message; }
      }
    });
    var minifyBtn = container.querySelector('#minifyBtn');
    if (minifyBtn) minifyBtn.addEventListener('click', function () {
      try {
        body.raw = JSON.stringify(JSON.parse(rawEl.value));
        rawEl.value = body.raw;
        markDirty();
        paint();
      } catch (err) {
        if (beautifyMsg) { beautifyMsg.className = 'kp-inline-err'; beautifyMsg.textContent = 'Invalid JSON: ' + err.message; }
      }
    });
    var xmlBtn = container.querySelector('#beautifyXmlBtn');
    if (xmlBtn) xmlBtn.addEventListener('click', function () {
      body.raw = prettyXml(rawEl.value);
      rawEl.value = body.raw;
      markDirty();
      paint();
    });
    paint();
  }

  var gq = container.querySelector('#gqlQuery');
  if (gq) {
    gq.value = body.graphql.query || '';
    gq.addEventListener('input', function (e) { body.graphql.query = e.target.value; updateTabCounts(); markDirty(); });
  }
  var gv = container.querySelector('#gqlVars');
  if (gv) {
    gv.value = body.graphql.variables || '';
    gv.addEventListener('input', function (e) { body.graphql.variables = e.target.value; markDirty(); });
  }
  var fmtGql = container.querySelector('#fmtGqlVars');
  if (fmtGql && gv) fmtGql.addEventListener('click', function () {
    try { body.graphql.variables = JSON.stringify(JSON.parse(gv.value), null, 2); gv.value = body.graphql.variables; markDirty(); } catch (e) {}
  });

  var toggleBulkForm = container.querySelector('#toggleBulkForm');
  if (toggleBulkForm) {
    toggleBulkForm.addEventListener('click', function () { bulkModes.form = !bulkModes.form; renderTabPanel(); });
  }
  var bulkFormArea = container.querySelector('#bulkFormArea');
  if (bulkFormArea) {
    bulkFormArea.value = kvToBulk(body.form);
    bulkFormArea.addEventListener('input', function () { body.form = bulkToKv(bulkFormArea.value); updateTabCounts(); markDirty(); });
  }

  $all('#bodyEditor .prow[data-i]').forEach(function (row) {
    var i = parseInt(row.getAttribute('data-i'), 10);
    var chk = row.querySelector('[data-act="check"]');
    if (chk) chk.addEventListener('change', function (e) {
      if (body.type === 'form') body.form[i].disabled = !e.target.checked;
      else body.formdata[i].disabled = !e.target.checked;
      row.classList.toggle('off', !e.target.checked);
      updateTabCounts();
      markDirty();
    });
    var nameEl = row.querySelector('[data-act="name"]');
    if (nameEl) nameEl.addEventListener('input', function (e) {
      if (body.type === 'form') body.form[i].name = e.target.value;
      else body.formdata[i].name = e.target.value;
      updateTabCounts();
      markDirty();
    });
    var valueEl = row.querySelector('[data-act="value"]');
    if (valueEl) valueEl.addEventListener('input', function (e) {
      if (body.type === 'form') body.form[i].value = e.target.value;
      else body.formdata[i].value = e.target.value;
      markDirty();
    });
    var fdType = row.querySelector('[data-act="fdtype"]');
    if (fdType) fdType.addEventListener('change', function (e) {
      body.formdata[i].type = e.target.value === 'file' ? 'file' : 'text';
      markDirty();
      renderTabPanel();
    });
    var pickBtn = row.querySelector('[data-act="pickfile"]');
    if (pickBtn) pickBtn.addEventListener('click', function () {
      vscode.postMessage({ command: 'pick-file', target: 'formdata', index: i });
    });
    var delBtn = row.querySelector('[data-act="del"]');
    if (delBtn) delBtn.addEventListener('click', function () {
      if (body.type === 'form') body.form.splice(i, 1);
      else body.formdata.splice(i, 1);
      updateTabCounts();
      markDirty();
      renderTabPanel();
    });
  });

  var tpl = container.querySelector('.prow.tpl');
  if (tpl) {
    var tplName = tpl.querySelector('[data-tpl="name"]');
    var tplValue = tpl.querySelector('[data-tpl="value"]');
    if (tplName) tplName.addEventListener('input', function (e) {
      var v = e.target.value;
      if (v === '') return;
      var idx;
      if (body.type === 'form') { body.form.push({ name: v, value: '', disabled: false }); idx = body.form.length - 1; }
      else { body.formdata.push({ name: v, value: '', type: 'text', disabled: false }); idx = body.formdata.length - 1; }
      updateTabCounts();
      markDirty();
      renderTabPanel();
      focusAdded('name', idx);
    });
    if (tplValue) tplValue.addEventListener('input', function (e) {
      var v = e.target.value;
      if (v === '') return;
      var idx;
      if (body.type === 'form') { body.form.push({ name: '', value: v, disabled: false }); idx = body.form.length - 1; }
      else { body.formdata.push({ name: '', value: v, type: 'text', disabled: false }); idx = body.formdata.length - 1; }
      updateTabCounts();
      markDirty();
      renderTabPanel();
      focusAdded('value', idx);
    });
  }

  var binPick = container.querySelector('#binPick');
  if (binPick) binPick.addEventListener('click', function () { vscode.postMessage({ command: 'pick-file', target: 'binary' }); });
  var binClear = container.querySelector('#binClear');
  if (binClear) binClear.addEventListener('click', function () {
    body.binaryName = ''; body.binaryPath = ''; body.binaryData = '';
    updateTabCounts(); markDirty(); renderTabPanel();
  });
}

function pwInputHtml(id, val, ph) {
  return '<div class="pw-wrap"><input id="' + id + '" type="password" value="' + esc(val) + '" placeholder="' + esc(ph || '') + '"><button class="sm" data-toggle-pw="' + id + '">Show</button></div>';
}

function renderAuthEditor(container) {
  var auth = model.auth;
  var html = '';
  if (auth.type === 'none') {
    html = '<div class="kp-hint">No authorization will be sent with this request.</div>';
  } else if (auth.type === 'inherit') {
    html = '<div class="kp-hint">This request inherits authorization from its parent Collection' +
      (meta.collectionAuthType && meta.collectionAuthType !== 'none' ? ' (currently: <strong>' + esc(meta.collectionAuthType) + '</strong>).' : ' (currently No Auth — click the Collection badge above to configure).') + '</div>';
  } else if (auth.type === 'basic') {
    html = '<div class="kp-grid">' +
      '<div class="kp-label">Username</div><input id="auUser" value="' + esc(auth.basic.username) + '" placeholder="Username">' +
      '<div class="kp-label">Password</div>' + pwInputHtml('auPass', auth.basic.password, 'Password') +
    '</div>';
  } else if (auth.type === 'bearer') {
    html = '<div class="kp-grid">' +
      '<div class="kp-label">Token</div>' + pwInputHtml('auToken', auth.bearer.token, 'Paste token or {{token}}') +
      '<div class="kp-label">Prefix</div><input id="auPrefix" value="' + esc(auth.bearer.prefix !== undefined ? auth.bearer.prefix : 'Bearer') + '" placeholder="Bearer">' +
    '</div>';
  } else if (auth.type === 'apikey') {
    html = '<div class="kp-grid">' +
      '<div class="kp-label">Key</div><input id="akKey" value="' + esc(auth.apikey.key) + '" placeholder="e.g. X-API-Key">' +
      '<div class="kp-label">Value</div>' + pwInputHtml('akValue', auth.apikey.value, 'API key value') +
      '<div class="kp-label">Add to</div><select id="akIn"><option value="header"' + (auth.apikey.in === 'header' ? ' selected' : '') + '>Header</option><option value="query"' + (auth.apikey.in === 'query' ? ' selected' : '') + '>Query Param</option></select>' +
    '</div>';
  } else if (auth.type === 'digest') {
    html = '<div class="kp-grid">' +
      '<div class="kp-label">Username</div><input id="dgUser" value="' + esc((auth.digest && auth.digest.username) || '') + '" placeholder="Username">' +
      '<div class="kp-label">Password</div>' + pwInputHtml('dgPass', (auth.digest && auth.digest.password) || '', 'Password') +
    '</div><div class="kp-hint">Automatically responds to 401 Digest WWW-Authenticate challenges.</div>';
  } else if (auth.type === 'oauth2') {
    var grants = [['client_credentials', 'Client Credentials'], ['password', 'Password Credentials'], ['refresh_token', 'Refresh Token'], ['authorization_code', 'Authorization Code']];
    html = '<div class="kp-grid">' +
      '<div class="kp-label">Grant Type</div><select id="o2Grant">' +
      grants.map(function (g) { return '<option value="' + g[0] + '"' + (auth.oauth2.grantType === g[0] ? ' selected' : '') + '>' + g[1] + '</option>'; }).join('') + '</select>' +
      '<div class="kp-label">Token URL</div><input id="o2TokenUrl" value="' + esc(auth.oauth2.tokenUrl) + '" placeholder="https://auth.example.com/oauth/token">' +
      '<div class="kp-label">Client ID</div><input id="o2ClientId" value="' + esc(auth.oauth2.clientId) + '">' +
      '<div class="kp-label">Client Secret</div>' + pwInputHtml('o2ClientSecret', auth.oauth2.clientSecret, '') +
      '<div class="kp-label">Scope</div><input id="o2Scope" value="' + esc(auth.oauth2.scope) + '">' +
      '<div class="kp-label">Username</div><input id="o2User" value="' + esc(auth.oauth2.username) + '">' +
      '<div class="kp-label">Password</div>' + pwInputHtml('o2Pass', auth.oauth2.password, '') +
      '<div class="kp-label">Refresh Token</div><input id="o2RefreshToken" value="' + esc(auth.oauth2.refreshToken) + '">' +
      '<div class="kp-label">Access Token</div><input id="o2AccessToken" value="' + esc(auth.oauth2.accessToken) + '" placeholder="Auto-fetched on Send or click Fetch Token">' +
    '</div>' +
    '<div class="kp-btnrow"><button id="fetchO2Btn" class="primary">Fetch Access Token</button><span id="o2Status" class="kp-hint" style="margin:0"></span></div>';
  }
  container.innerHTML = html;

  $all('[data-toggle-pw]').forEach(function (btn) {
    btn.addEventListener('click', function () {
      var inp = $('#' + btn.getAttribute('data-toggle-pw'));
      if (!inp) return;
      var hidden = inp.type === 'password';
      inp.type = hidden ? 'text' : 'password';
      btn.textContent = hidden ? 'Hide' : 'Show';
    });
  });

  var map = {
    auUser: function (v) { auth.basic.username = v; },
    auPass: function (v) { auth.basic.password = v; },
    auToken: function (v) { auth.bearer.token = v; },
    auPrefix: function (v) { auth.bearer.prefix = v; },
    akKey: function (v) { auth.apikey.key = v; },
    akValue: function (v) { auth.apikey.value = v; },
    dgUser: function (v) { auth.digest.username = v; },
    dgPass: function (v) { auth.digest.password = v; },
    o2TokenUrl: function (v) { auth.oauth2.tokenUrl = v; },
    o2ClientId: function (v) { auth.oauth2.clientId = v; },
    o2ClientSecret: function (v) { auth.oauth2.clientSecret = v; },
    o2Scope: function (v) { auth.oauth2.scope = v; },
    o2User: function (v) { auth.oauth2.username = v; },
    o2Pass: function (v) { auth.oauth2.password = v; },
    o2RefreshToken: function (v) { auth.oauth2.refreshToken = v; },
    o2AccessToken: function (v) { auth.oauth2.accessToken = v; }
  };
  Object.keys(map).forEach(function (id) {
    var el = container.querySelector('#' + id);
    if (el) el.addEventListener('input', function (e) { map[id](e.target.value); markDirty(); });
  });
  var akIn = container.querySelector('#akIn');
  if (akIn) akIn.addEventListener('change', function (e) { auth.apikey.in = e.target.value; markDirty(); });
  var grant = container.querySelector('#o2Grant');
  if (grant) grant.addEventListener('change', function (e) { auth.oauth2.grantType = e.target.value; markDirty(); });
  var fetchBtn = container.querySelector('#fetchO2Btn');
  if (fetchBtn) fetchBtn.addEventListener('click', function () {
    var st = $('#o2Status');
    if (st) st.textContent = 'Fetching token...';
    vscode.postMessage({ command: 'fetch-oauth2', model: model });
  });
}

function looksJson(text) {
  var t = String(text || '').trim();
  if (!(t.charAt(0) === '{' || t.charAt(0) === '[')) return false;
  try { JSON.parse(t); return true; } catch (e) { return false; }
}

function jsonPathGet(obj, path) {
  if (!path) return { found: true, value: obj };
  var p = String(path).trim();
  if (p.charAt(0) === '$') p = p.slice(1);
  if (p.charAt(0) === '.') p = p.slice(1);
  if (!p) return { found: true, value: obj };
  var tokens = [];
  p.split('.').forEach(function (seg) {
    var re = /([^\\[\\]]*)\\[(-?\\d+)\\]/g;
    var m, consumed = 0;
    while ((m = re.exec(seg)) !== null) {
      if (m[1]) tokens.push(m[1]);
      tokens.push(m[2]);
      consumed = m.index + m[0].length;
    }
    if (consumed < seg.length) {
      var rest = seg.slice(consumed);
      if (rest) tokens.push(rest);
    }
  });
  var current = obj;
  for (var i = 0; i < tokens.length; i++) {
    var token = tokens[i];
    if (current === null || current === undefined) return { found: false, value: undefined };
    if (token === 'length' && (current instanceof Array)) { current = current.length; continue; }
    if (current instanceof Array && /^-?\\d+$/.test(token)) {
      var idx = parseInt(token, 10);
      if (idx < 0) idx = current.length + idx;
      if (idx >= current.length || idx < 0) return { found: false, value: undefined };
      current = current[idx];
      continue;
    }
    if (typeof current !== 'object') return { found: false, value: undefined };
    current = current[token];
  }
  return { found: current !== undefined, value: current };
}

function highlightJson(str) {
  var s = esc(str);
  return s.replace(/(&quot;(\\\\u[a-fA-F0-9]{4}|\\\\[^u]|[^\\\\&])*&quot;(\\s*:)?|\\b(true|false|null)\\b|-?\\d+(?:\\.\\d*)?(?:[eE][+-]?\\d+)?)/g, function (m) {
    var cls = 'num';
    if (m.indexOf('&quot;') === 0) cls = /:$/.test(m) ? 'key' : 'str';
    else if (m === 'true' || m === 'false') cls = 'bool';
    else if (m === 'null') cls = 'null';
    return '<span class="tok-' + cls + '">' + m + '</span>';
  });
}

function highlightXml(str) {
  var s = esc(str);
  s = s.replace(/(&lt;!--[\\s\\S]*?--&gt;)/g, '<span class="tok-comment">$1</span>');
  s = s.replace(/(&lt;\\/?)((?:[\\w:.\\-]+))(?:((?:[^&]|&(?!lt;))*?)(\\/?&gt;))?/g, function (m, open, tag, rest, close) {
    var out = open + '<span class="tok-tag">' + tag + '</span>';
    if (rest !== undefined) {
      out += rest.replace(/([\\w:.\\-]+)=(&quot;[\\s\\S]*?&quot;)/g, '<span class="tok-attr">$1</span>=<span class="tok-str">$2</span>');
      if (close) out += close;
    }
    return out;
  });
  return s;
}

function prettyXml(text) {
  var xml = String(text).replace(/(>)\\s*(<)(\\/*)/g, '$1\\n$2$3');
  var formatted = '', pad = 0;
  xml.split('\\n').forEach(function (line) {
    line = line.trim();
    if (!line) return;
    var close = /^<\\//.test(line);
    var selfClose = /\\/>$/.test(line) || /^<\\?/.test(line) || /^<!/.test(line);
    if (close) pad = Math.max(0, pad - 1);
    var indent = '';
    for (var i = 0; i < pad; i++) indent += '  ';
    formatted += indent + line + '\\n';
    if (!close && !selfClose && /^<[\\w:.\\-]/.test(line) && !/<\\/[\\w:.\\-]+>$/.test(line)) pad++;
  });
  return formatted.trim();
}

function statusClass(status) {
  if (status >= 200 && status < 300) return 'ok';
  if (status >= 300 && status < 400) return 'warn';
  return 'err';
}

function showError(message) {
  errorText = message;
  var box = $('#errorBox');
  if (box) {
    box.textContent = message;
    box.style.display = message ? 'block' : 'none';
  }
}

function rtabHtml(id, label, count) {
  return '<div class="kp-rtab' + (respTab === id ? ' active' : '') + '" data-rtab="' + id + '">' + label +
    (count > 0 ? '<span class="kp-count">' + count + '</span>' : '') + '</div>';
}

function formatTime(ms) { return ms < 1000 ? Math.round(ms) + ' ms' : (ms / 1000).toFixed(2) + ' s'; }
function formatSize(bytes) {
  if (bytes < 1024) return bytes + ' B';
  if (bytes < 1048576) return (bytes / 1024).toFixed(2) + ' KB';
  return (bytes / 1048576).toFixed(2) + ' MB';
}

function renderResponse() {
  var section = $('#respSection');
  if (!response && !testsResult) {
    section.innerHTML =
      '<div class="resp-empty">' +
        '<div style="font-size:14px;font-weight:600;color:var(--vscode-editor-foreground)">Ready to Send</div>' +
        '<div>Enter a URL and press <span class="kbd">Send</span> or <span class="kbd">Ctrl/Cmd + Enter</span></div>' +
        '<div style="font-size:11.5px;opacity:0.8">Tip: Paste a <code>curl</code> command directly into the URL bar to import it!</div>' +
      '</div>';
    return;
  }
  var html = '';
  if (response) {
    var cls = statusClass(response.status);
    html += '<div class="kp-resp-head">' +
      '<span><span class="rlabel">Status:</span> <span class="rval-' + cls + '">' + response.status + (response.statusText ? ' ' + esc(response.statusText) : '') + '</span></span>' +
      '<span><span class="rlabel">Size:</span> <span class="rval-size">' + formatSize(response.size) + '</span></span>' +
      '<span><span class="rlabel">Time:</span> <span class="rval-time">' + formatTime(response.timeMs) + '</span></span>' +
      '<span class="kp-spacer"></span>' +
      '<button class="sm" id="copyRespBtn">Copy</button>' +
      '<button class="sm" id="openEditorRespBtn" title="Open formatted response in VS Code editor">Editor</button>' +
      '<button class="sm" id="saveRespBtn">Save</button>' +
    '</div>';
  }
  var cookieCount = response && response.cookies ? response.cookies.length : 0;
  var testCount = testsResult && testsResult.results ? testsResult.results.length : 0;
  html += '<div class="kp-resp-tabs">' +
    rtabHtml('body', 'Response', 0) +
    rtabHtml('headers', 'Headers', response ? response.headers.length : 0) +
    rtabHtml('cookies', 'Cookies', cookieCount) +
    rtabHtml('sent', 'Sent', 0) +
    rtabHtml('tests', 'Tests', testCount) +
  '</div>';

  if (respTab === 'body' && response) {
    html += '<div class="resp-toolbar">' +
      '<div class="seg-group">' +
        '<button class="seg-btn' + (respViewMode === 'pretty' ? ' active' : '') + '" data-vmode="pretty">Pretty</button>' +
        '<button class="seg-btn' + (respViewMode === 'raw' ? ' active' : '') + '" data-vmode="raw">Raw</button>' +
        '<button class="seg-btn' + (respViewMode === 'preview' ? ' active' : '') + '" data-vmode="preview">Preview</button>' +
        '<button class="seg-btn' + (respViewMode === 'table' ? ' active' : '') + '" data-vmode="table">Table</button>' +
      '</div>' +
      '<button class="sm" id="wrapToggleBtn">' + (wordWrap ? 'Wrap: On' : 'Wrap: Off') + '</button>' +
      '<span class="kp-spacer"></span>' +
      '<input id="respFilter" class="resp-filter-input" placeholder="JSONPath / filter..." value="' + esc(filterText) + '">' +
    '</div>';
  } else if (respTab === 'headers' && response) {
    html += '<div class="resp-toolbar"><span class="kp-spacer"></span><input id="hdrFilter" class="resp-filter-input" placeholder="Filter headers..." value="' + esc(headerFilter) + '"></div>';
  }
  html += '<div id="respContent" class="kp-resp-body-wrap"></div>';
  section.innerHTML = html;

  $all('.kp-rtab').forEach(function (el) {
    el.addEventListener('click', function () {
      respTab = el.getAttribute('data-rtab');
      saveUiState();
      renderResponse();
    });
  });
  $all('[data-vmode]').forEach(function (btn) {
    btn.addEventListener('click', function () {
      respViewMode = btn.getAttribute('data-vmode');
      saveUiState();
      renderResponse();
    });
  });
  var wrapBtn = $('#wrapToggleBtn');
  if (wrapBtn) wrapBtn.addEventListener('click', function () {
    wordWrap = !wordWrap;
    saveUiState();
    renderResponse();
  });
  var copyBtn = $('#copyRespBtn');
  if (copyBtn) copyBtn.addEventListener('click', function () {
    navigator.clipboard.writeText(response.body).then(function () {
      copyBtn.textContent = 'Copied ✓';
      setTimeout(function () { copyBtn.textContent = 'Copy'; }, 1200);
    });
  });
  var edBtn = $('#openEditorRespBtn');
  if (edBtn) edBtn.addEventListener('click', function () {
    var content = response.body || '';
    if (looksJson(content)) { try { content = JSON.stringify(JSON.parse(content), null, 2); } catch (e) {} }
    vscode.postMessage({ command: 'open-response-editor', content: content, contentType: response.contentType || '' });
  });
  var saveBtn = $('#saveRespBtn');
  if (saveBtn) saveBtn.addEventListener('click', function () {
    vscode.postMessage({ command: 'save-response', base64: response.base64, name: model.name || 'response' });
  });
  var filterInput = $('#respFilter');
  if (filterInput) filterInput.addEventListener('input', function (e) {
    filterText = e.target.value;
    renderRespContent();
  });
  var hdrFilterInput = $('#hdrFilter');
  if (hdrFilterInput) hdrFilterInput.addEventListener('input', function (e) {
    headerFilter = e.target.value;
    renderRespContent();
  });
  renderRespContent();
}

function numberedHtml(rawText, highlightFn) {
  var lines = String(rawText).split('\\n');
  return lines.map(function (l, i) {
    var content = l === '' ? '&nbsp;' : highlightFn(l);
    return '<div class="cl"><span class="ln">' + (i + 1) + '</span><span class="lc">' + content + '</span></div>';
  }).join('');
}

function renderRespContent() {
  var content = $('#respContent');
  if (!content) return;
  if (respTab === 'body') renderRespBody(content);
  else if (respTab === 'headers') renderRespHeaders(content);
  else if (respTab === 'cookies') renderRespCookies(content);
  else if (respTab === 'sent') renderRespSent(content);
  else renderRespTests(content);
}

function renderRespBody(content) {
  if (!response) { content.innerHTML = ''; return; }
  var bodyText = response.body || '';
  var contentType = response.contentType || '';
  var filter = filterText.trim();
  var wrapCls = wordWrap ? '' : ' nowrap';

  if (respViewMode === 'preview') {
    if (contentType.indexOf('image/') === 0 && response.base64) {
      content.innerHTML = '<img class="resp-img" src="data:' + contentType.split(';')[0] + ';base64,' + response.base64 + '">';
      return;
    }
    if (/html/i.test(contentType) || /^\\s*<(!doctype|html)/i.test(bodyText)) {
      content.innerHTML = '<iframe class="resp-iframe" sandbox="" srcdoc="' + esc(bodyText) + '"></iframe>';
      return;
    }
    if (contentType.indexOf('audio/') === 0 && response.base64) {
      content.innerHTML = '<audio controls src="data:' + contentType.split(';')[0] + ';base64,' + response.base64 + '"></audio>';
      return;
    }
    content.innerHTML = '<div class="kp-hint">Preview works for HTML, Image, and Audio responses. Showing Pretty view instead:</div>';
  }

  if (respViewMode === 'table') {
    if (looksJson(bodyText)) {
      var parsed = JSON.parse(bodyText);
      var rows = Array.isArray(parsed) ? parsed : (parsed && typeof parsed === 'object' ? (Array.isArray(parsed.data) ? parsed.data : Array.isArray(parsed.items) ? parsed.items : Array.isArray(parsed.results) ? parsed.results : [parsed]) : null);
      if (rows && rows.length > 0 && typeof rows[0] === 'object' && rows[0] !== null) {
        var cols = [];
        rows.slice(0, 100).forEach(function (r) {
          if (r && typeof r === 'object') Object.keys(r).forEach(function (k) { if (cols.indexOf(k) === -1) cols.push(k); });
        });
        var tbl = '<table class="resp-headers"><thead><tr>' + cols.map(function (c) { return '<th>' + esc(c) + '</th>'; }).join('') + '</tr></thead><tbody>';
        rows.slice(0, 200).forEach(function (r) {
          tbl += '<tr>' + cols.map(function (c) {
            var v = r && r[c] !== undefined ? r[c] : '';
            if (typeof v === 'object' && v !== null) v = JSON.stringify(v);
            return '<td>' + esc(v) + '</td>';
          }).join('') + '</tr>';
        });
        tbl += '</tbody></table>';
        content.innerHTML = tbl;
        return;
      }
    }
    content.innerHTML = '<div class="kp-hint">Table view requires a JSON object or array of objects.</div>';
    return;
  }

  if (respViewMode === 'raw') {
    if (bodyText.length > 500000) {
      content.innerHTML = '<span class="muted">Response too large (' + formatSize(bodyText.length) + '). Use Editor or Save button.</span>';
      return;
    }
    content.innerHTML = '<div class="resp-code' + wrapCls + '"><pre style="margin:0;white-space:' + (wordWrap ? 'pre-wrap' : 'pre') + '">' + esc(bodyText) + '</pre></div>';
    return;
  }

  // Pretty view
  if (contentType.indexOf('image/') === 0 && response.base64) {
    content.innerHTML = '<img class="resp-img" src="data:' + contentType.split(';')[0] + ';base64,' + response.base64 + '">';
    return;
  }
  var inner = '';
  if (filter) {
    if (looksJson(bodyText)) {
      var parsedJ = JSON.parse(bodyText);
      var r = jsonPathGet(parsedJ, filter);
      if (r.found) inner = numberedHtml(JSON.stringify(r.value, null, 2), highlightJson);
      else inner = '<span class="muted">JSONPath not found: ' + esc(filter) + '</span>';
    } else {
      var lines = bodyText.split('\\n').filter(function (l) { return l.toLowerCase().indexOf(filter.toLowerCase()) > -1; }).slice(0, 500);
      inner = lines.length === 0 ? '<span class="muted">No matches</span>' : numberedHtml(lines.join('\\n'), escPlain);
    }
  } else if (looksJson(bodyText)) {
    inner = numberedHtml(JSON.stringify(JSON.parse(bodyText), null, 2), highlightJson);
  } else if (/xml|html/i.test(contentType)) {
    inner = numberedHtml(prettyXml(bodyText), highlightXml);
  } else if (bodyText.length > 500000) {
    inner = '<span class="muted">Response too large to display (' + formatSize(bodyText.length) + '). Use Editor or Save button.</span>';
  } else {
    inner = numberedHtml(bodyText, escPlain);
  }
  content.innerHTML = '<div class="resp-code' + wrapCls + '">' + inner + '</div>';
}

function renderRespHeaders(content) {
  var q = headerFilter.trim().toLowerCase();
  var list = (response.headers || []).filter(function (h) {
    return !q || h.name.toLowerCase().indexOf(q) > -1 || h.value.toLowerCase().indexOf(q) > -1;
  });
  var rows = list.map(function (h) {
    return '<tr><td>' + esc(h.name) + '</td><td>' + esc(h.value) + '</td></tr>';
  }).join('');
  content.innerHTML = rows ? '<table class="resp-headers"><thead><tr><th>Header</th><th>Value</th></tr></thead><tbody>' + rows + '</tbody></table>' : '<div class="kp-hint">No matching headers.</div>';
}

function renderRespCookies(content) {
  var cookies = (response && response.cookies) || [];
  if (cookies.length === 0) {
    content.innerHTML = '<div class="kp-hint">No cookies returned in this response. <button class="sm" id="openJarBtn" style="margin-left:6px">Open Cookie Jar</button></div>';
    var b = $('#openJarBtn');
    if (b) b.addEventListener('click', function () { vscode.postMessage({ command: 'open-cookies' }); });
    return;
  }
  var rows = cookies.map(function (c) {
    var flags = [c.httpOnly ? 'HttpOnly' : '', c.secure ? 'Secure' : '', c.sameSite ? 'SameSite=' + c.sameSite : ''].filter(Boolean).join(', ');
    return '<tr><td>' + esc(c.name) + '</td><td>' + esc(c.value) + '</td><td>' + esc(c.domain) + '</td><td>' + esc(c.path) + '</td><td>' + esc(c.expires || 'Session') + '</td><td>' + esc(flags) + '</td></tr>';
  }).join('');
  content.innerHTML = '<table class="resp-headers"><thead><tr><th>Name</th><th>Value</th><th>Domain</th><th>Path</th><th>Expires</th><th>Flags</th></tr></thead><tbody>' + rows + '</tbody></table>';
}

function renderRespSent(content) {
  var sent = response && response.sentRequest;
  if (!sent) { content.innerHTML = '<div class="kp-hint">No sent request metadata available.</div>'; return; }
  var html = '<div class="kp-sectitle">Actual Request Sent</div>' +
    '<div style="font-family:var(--vscode-editor-font-family,monospace);font-size:12px;margin:6px 0 12px;word-break:break-all">' +
      '<strong>' + esc(sent.method) + '</strong> ' + esc(sent.url) +
    '</div>';
  if (sent.redirects && sent.redirects.length > 0) {
    html += '<div class="kp-label">Redirects (' + sent.redirects.length + ')</div>' +
      sent.redirects.map(function (r) { return '<div style="font-size:11.5px;font-family:var(--vscode-editor-font-family,monospace);margin-bottom:3px">' + esc(r) + '</div>'; }).join('');
  }
  html += '<div class="kp-label">Sent Headers (' + (sent.headers || []).length + ')</div>' +
    '<table class="resp-headers"><tbody>' +
    (sent.headers || []).map(function (h) { return '<tr><td>' + esc(h.name) + '</td><td>' + esc(h.value) + '</td></tr>'; }).join('') +
    '</tbody></table>';
  if (sent.body) {
    html += '<div class="kp-label" style="margin-top:12px">Sent Body</div><pre class="modal-pre">' + esc(sent.body) + '</pre>';
  }
  content.innerHTML = html;
}

function renderRespTests(content) {
  if (!testsResult || !testsResult.results || testsResult.results.length === 0) {
    content.innerHTML = '<div class="kp-hint">No test results. Add assertions or a script in the Tests tab and send the request.</div>';
    return;
  }
  var summary = '<div class="test-summary"><span class="test-pass">✔ ' + testsResult.passed + ' Passed</span><span class="test-fail">✘ ' + testsResult.failed + ' Failed</span></div>';
  content.innerHTML = summary + testsResult.results.map(function (r) {
    return '<div class="test-line"><span class="test-icon ' + (r.pass ? 'test-pass' : 'test-fail') + '">' + (r.pass ? '&#10004;' : '&#10008;') + '</span>' +
      '<span class="test-name">' + esc(r.name) + '</span><span class="test-msg">' + esc(r.message) + '</span></div>';
  }).join('');
}

function openCodegenModal() {
  codegenOpen = true;
  renderCodegenModal();
  vscode.postMessage({ command: 'codegen-get', model: model, lang: codegenLang, resolveVars: codegenResolve });
}

function closeCodegenModal() {
  codegenOpen = false;
  $('#modalRoot').innerHTML = '';
}

function renderCodegenModal() {
  if (!codegenOpen) return;
  var langs = meta.codegenLanguages || [{ id: 'curl', label: 'cURL' }, { id: 'javascript', label: 'JavaScript (fetch)' }, { id: 'python', label: 'Python (requests)' }];
  $('#modalRoot').innerHTML =
    '<div class="modal-backdrop" id="cgBackdrop">' +
      '<div class="modal">' +
        '<div class="modal-head">' +
          '<strong style="font-size:13px">Code Snippet</strong>' +
          '<select id="cgLangSel">' + langs.map(function (l) { return '<option value="' + esc(l.id) + '"' + (l.id === codegenLang ? ' selected' : '') + '>' + esc(l.label) + '</option>'; }).join('') + '</select>' +
          '<label class="kp-chk"><input type="checkbox" id="cgResolveChk"' + (codegenResolve ? ' checked' : '') + '> Resolve {{vars}}</label>' +
          '<span class="kp-spacer"></span>' +
          '<button class="sm primary" id="cgCopyBtn">Copy</button>' +
          '<button class="sm" id="cgOpenBtn">Open in Editor</button>' +
          '<button class="sm" id="cgCloseBtn">&times;</button>' +
        '</div>' +
        '<div class="modal-body"><pre class="modal-pre" id="cgCodePre">' + esc(codegenText || 'Generating...') + '</pre></div>' +
      '</div>' +
    '</div>';
  $('#cgBackdrop').addEventListener('click', function (e) { if (e.target.id === 'cgBackdrop') closeCodegenModal(); });
  $('#cgCloseBtn').addEventListener('click', closeCodegenModal);
  $('#cgLangSel').addEventListener('change', function (e) {
    codegenLang = e.target.value;
    vscode.postMessage({ command: 'codegen-get', model: model, lang: codegenLang, resolveVars: codegenResolve });
  });
  $('#cgResolveChk').addEventListener('change', function (e) {
    codegenResolve = e.target.checked;
    vscode.postMessage({ command: 'codegen-get', model: model, lang: codegenLang, resolveVars: codegenResolve });
  });
  $('#cgCopyBtn').addEventListener('click', function () {
    navigator.clipboard.writeText(codegenText || '').then(function () {
      $('#cgCopyBtn').textContent = 'Copied ✓';
      setTimeout(function () { var b = $('#cgCopyBtn'); if (b) b.textContent = 'Copy'; }, 1200);
    });
  });
  $('#cgOpenBtn').addEventListener('click', function () {
    vscode.postMessage({ command: 'codegen-open', code: codegenText, lang: codegenLang });
  });
}

function send() {
  if (sending) return;
  sending = true;
  showError('');
  var btn = $('#sendBtn');
  btn.classList.remove('primary');
  btn.classList.add('danger');
  btn.textContent = 'Cancel';
  vscode.postMessage({ command: 'send', model: model });
}

function setSendIdle() {
  sending = false;
  var btn = $('#sendBtn');
  if (btn) {
    btn.classList.remove('danger');
    btn.classList.add('primary');
    btn.textContent = 'Send';
  }
}

function renderAll() {
  ensureModel();
  renderTopMeta();
  renderMethod();
  renderEnvSelect();
  updateTabCounts();
  renderTabPanel();
  renderResponse();
}

function handleMessage(msg) {
  if (msg.command === 'response') {
    setSendIdle();
    response = msg.response;
    testsResult = msg.tests || null;
    renderResponse();
  } else if (msg.command === 'error') {
    setSendIdle();
    response = null;
    testsResult = null;
    renderResponse();
    showError(msg.message || 'Request failed');
  } else if (msg.command === 'saved') {
    meta.requestId = msg.requestId;
    meta.collectionId = msg.collectionId;
    meta.collectionName = msg.collectionName;
    meta.saved = true;
    model._id = msg.requestId;
    model.name = msg.name || model.name;
    dirty = false;
    var dot = $('#dirtyDot');
    if (dot) dot.classList.remove('show');
    var toast = $('#savedToast');
    if (toast) {
      toast.classList.add('show');
      setTimeout(function () { toast.classList.remove('show'); }, 1800);
    }
    renderTopMeta();
  } else if (msg.command === 'load') {
    model = msg.model;
    if (msg.meta) meta = msg.meta;
    dirty = false;
    var dot2 = $('#dirtyDot');
    if (dot2) dot2.classList.remove('show');
    renderAll();
  } else if (msg.command === 'curl-parsed') {
    model = msg.model;
    dirty = true;
    var dot3 = $('#dirtyDot');
    if (dot3) dot3.classList.add('show');
    renderAll();
  } else if (msg.command === 'meta-update') {
    meta = msg.meta;
    renderTopMeta();
    renderEnvSelect();
    if (activeTab === 'headers' || activeTab === 'auth') renderTabPanel();
  } else if (msg.command === 'file-picked') {
    if (msg.target === 'binary') {
      model.body.binaryName = msg.fileName;
      model.body.binaryPath = msg.filePath;
      model.body.binaryData = '';
    } else if (msg.target === 'formdata' && typeof msg.index === 'number' && model.body.formdata[msg.index]) {
      model.body.formdata[msg.index].fileName = msg.fileName;
      model.body.formdata[msg.index].filePath = msg.filePath;
      model.body.formdata[msg.index].base64 = '';
    }
    updateTabCounts();
    markDirty();
    if (activeTab === 'body') renderTabPanel();
  } else if (msg.command === 'oauth2-result') {
    var st = $('#o2Status');
    if (msg.error) {
      if (st) { st.className = 'kp-inline-err'; st.textContent = msg.error; }
    } else {
      model.auth.oauth2.accessToken = msg.token || '';
      if (msg.refreshToken) model.auth.oauth2.refreshToken = msg.refreshToken;
      var atEl = $('#o2AccessToken');
      if (atEl) atEl.value = model.auth.oauth2.accessToken;
      var rtEl = $('#o2RefreshToken');
      if (rtEl && msg.refreshToken) rtEl.value = msg.refreshToken;
      if (st) { st.className = 'kp-inline-ok'; st.textContent = '✓ Token fetched!'; }
      markDirty();
    }
  } else if (msg.command === 'codegen-result') {
    codegenText = msg.code || '';
    var pre = $('#cgCodePre');
    if (pre) pre.textContent = codegenText;
  }
}

window.addEventListener('message', function (event) { handleMessage(event.data); });

ensureModel();
buildSkeleton();
bindSkeleton();
renderAll();
if (INIT.autoSend) { setTimeout(function () { send(); }, 50); }
</script>
</body>
</html>`;
}
