import * as vscode from 'vscode';
import * as path from 'path';
import { ActivityEntry, KangposRequest } from '../types';
import { store } from '../data/store';
import { applyCollectionDefaults, httpClientConfig, resolveRequest, sendResolvedRequest } from '../data/runCollection';
import { accentColor, getRequestHtml, RequestUiMeta } from '../webview/requestUi';
import { deepClone, normalizeRequest, uid } from '../utils/utils';
import { generateCurl, generateCode, CODEGEN_LANGUAGES } from '../utils/codegen';
import { fetchOauthToken } from '../utils/http';
import { requestFromCurl } from '../data/importer';
import { EnvPanel } from './envPanel';
import { CookiePanel } from './cookiePanel';
import { CollectionPanel } from './collectionPanel';

interface PanelMeta {
  requestId?: string;
  collectionId?: string;
  folderId?: string;
  collectionName?: string;
  saved: boolean;
}

interface PanelEntry {
  key: string;
  panel: vscode.WebviewPanel;
  model: KangposRequest;
  meta: PanelMeta;
  dirty: boolean;
  abortController: AbortController | null;
}

export interface OpenOptions {
  request: KangposRequest;
  requestId?: string;
  collectionId?: string;
  folderId?: string;
  collectionName?: string;
  autoSend?: boolean;
}

export class RequestPanelManager {
  private panels = new Map<string, PanelEntry>();
  lastRequest: { model: KangposRequest; collectionId?: string; requestId?: string } | null = null;

  constructor() {
    store.onDidChange(() => this.broadcastStoreState());
  }

  async open(opts: OpenOptions): Promise<void> {
    const reuse = vscode.workspace.getConfiguration('kangpos').get<boolean>('reuseTab', true);
    const normalized = normalizeRequest(deepClone(opts.request), opts.requestId || opts.request._id);
    if (reuse && opts.requestId) {
      for (const entry of this.panels.values()) {
        if (entry.meta.requestId === opts.requestId) {
          if (opts.collectionId) entry.meta.collectionId = opts.collectionId;
          if (opts.collectionName) entry.meta.collectionName = opts.collectionName;
          entry.panel.reveal(undefined, !opts.autoSend);
          if (!entry.dirty) {
            entry.model = normalized;
            await entry.panel.webview.postMessage({
              command: 'load',
              model: entry.model,
              meta: this.metaForUi(entry)
            });
          }
          entry.panel.title = this.panelTitle(entry);
          if (opts.autoSend) void this.sendFromEntry(entry);
          return;
        }
      }
    }
    const entry = await this.createPanel({ ...opts, request: normalized });
    if (opts.autoSend) void this.sendFromEntry(entry);
  }

  private panelTitle(entry: PanelEntry): string {
    const prefix = entry.dirty ? '● ' : '';
    const name = entry.model.name || 'New Request';
    return prefix + name + (entry.meta.collectionName ? '  ·  ' + entry.meta.collectionName : '');
  }

  private async createPanel(opts: OpenOptions): Promise<PanelEntry> {
    const normalized = normalizeRequest(deepClone(opts.request), opts.requestId || opts.request._id);
    const panel = vscode.window.createWebviewPanel(
      'kangposRequest',
      (normalized.name || 'New Request') + (opts.collectionName ? '  ·  ' + opts.collectionName : ''),
      { viewColumn: vscode.ViewColumn.Active, preserveFocus: !opts.autoSend },
      { enableScripts: true, retainContextWhenHidden: true }
    );
    const key = uid();
    const entry: PanelEntry = {
      key,
      panel,
      model: normalized,
      meta: {
        requestId: opts.requestId,
        collectionId: opts.collectionId,
        folderId: opts.folderId,
        collectionName: opts.collectionName,
        saved: !!opts.requestId
      },
      dirty: false,
      abortController: null
    };
    this.panels.set(key, entry);
    panel.onDidDispose(() => {
      if (entry.abortController) entry.abortController.abort();
      this.panels.delete(key);
    });
    panel.webview.onDidReceiveMessage(msg => void this.onMessage(entry, msg as { command: string; [key: string]: unknown }));
    this.renderPanel(entry, !!opts.autoSend);
    return entry;
  }

  private metaForUi(entry: PanelEntry): RequestUiMeta {
    const col = entry.meta.collectionId ? store.getCollection(entry.meta.collectionId) : undefined;
    return {
      requestId: entry.meta.requestId,
      collectionId: entry.meta.collectionId,
      collectionName: col ? col.name : entry.meta.collectionName,
      saved: entry.meta.saved,
      envs: store.environments.map(e => ({ id: e._id, name: e.name, type: e.type })),
      activeEnvId: store.activeEnvId,
      vars: store.variablesFor(entry.meta.collectionId),
      collectionBaseUrl: col?.baseUrl || '',
      collectionHeaders: (col?.headers || []).filter(h => !h.disabled && h.name).map(h => ({ name: h.name, value: h.value })),
      collectionAuthType: col?.auth?.type || 'none',
      layout: vscode.workspace.getConfiguration('kangpos').get<string>('layout', 'horizontal'),
      codegenLanguages: CODEGEN_LANGUAGES.map(l => ({ id: l.id, label: l.label }))
    };
  }

  private renderPanel(entry: PanelEntry, autoSend: boolean): void {
    entry.panel.title = this.panelTitle(entry);
    entry.panel.webview.html = getRequestHtml({
      model: entry.model,
      meta: this.metaForUi(entry),
      accent: accentColor(vscode.workspace.getConfiguration('kangpos').get<string>('theme', 'blue')),
      autoSend
    });
  }

  private broadcastStoreState(): void {
    for (const entry of this.panels.values()) {
      const col = entry.meta.collectionId ? store.getCollection(entry.meta.collectionId) : undefined;
      if (col) entry.meta.collectionName = col.name;
      if (entry.meta.saved && entry.meta.requestId && !entry.dirty) {
        const latest = store.getRequest(entry.meta.requestId);
        if (latest && latest.request.name !== entry.model.name) {
          entry.model.name = latest.request.name;
          entry.panel.title = this.panelTitle(entry);
        }
      }
      void entry.panel.webview.postMessage({
        command: 'meta-update',
        meta: this.metaForUi(entry)
      });
    }
  }

  private async onMessage(entry: PanelEntry, msg: { command: string; [key: string]: unknown }): Promise<void> {
    switch (msg.command) {
      case 'model-change': {
        entry.model = this.mergeModel(entry.model, msg.model as Partial<KangposRequest>, entry.meta.requestId);
        const autoSave = vscode.workspace.getConfiguration('kangpos').get<boolean>('autoSave', false);
        if (autoSave && entry.meta.saved && entry.meta.requestId) {
          entry.model._id = entry.meta.requestId;
          store.updateRequest(entry.model);
          entry.dirty = false;
        } else {
          entry.dirty = true;
        }
        entry.panel.title = this.panelTitle(entry);
        break;
      }
      case 'send': {
        entry.model = this.mergeModel(entry.model, msg.model as Partial<KangposRequest>, entry.meta.requestId);
        entry.panel.title = this.panelTitle(entry);
        await this.sendFromEntry(entry);
        break;
      }
      case 'cancel': {
        if (entry.abortController) {
          entry.abortController.abort();
          entry.abortController = null;
        }
        break;
      }
      case 'save': {
        // CRITICAL FIX: always merge incoming msg.model before persisting!
        entry.model = this.mergeModel(entry.model, msg.model as Partial<KangposRequest>, entry.meta.requestId);
        if (entry.meta.saved && entry.meta.requestId) {
          entry.model._id = entry.meta.requestId;
          const updated = store.updateRequest(entry.model);
          if (updated) {
            entry.dirty = false;
            entry.panel.title = this.panelTitle(entry);
            await entry.panel.webview.postMessage({
              command: 'saved',
              requestId: entry.meta.requestId,
              collectionId: entry.meta.collectionId,
              collectionName: entry.meta.collectionName,
              name: entry.model.name
            });
            vscode.window.setStatusBarMessage('Kangpos: Request saved', 2500);
            break;
          }
        }
        await this.saveAs(entry);
        break;
      }
      case 'save-as': {
        entry.model = this.mergeModel(entry.model, msg.model as Partial<KangposRequest>, entry.meta.requestId);
        await this.saveAs(entry);
        break;
      }
      case 'copy-curl': {
        entry.model = this.mergeModel(entry.model, msg.model as Partial<KangposRequest>, entry.meta.requestId);
        const col = entry.meta.collectionId ? store.getCollection(entry.meta.collectionId) : undefined;
        const resolved = resolveRequest(applyCollectionDefaults(entry.model, col), store.variablesFor(entry.meta.collectionId));
        const curl = generateCurl(resolved);
        await vscode.env.clipboard.writeText(curl);
        void vscode.window.showInformationMessage('Kangpos: cURL copied to clipboard');
        break;
      }
      case 'codegen-get': {
        entry.model = this.mergeModel(entry.model, msg.model as Partial<KangposRequest>, entry.meta.requestId);
        const lang = typeof msg.lang === 'string' ? msg.lang : 'curl';
        const resolveVars = msg.resolveVars !== false;
        const col = entry.meta.collectionId ? store.getCollection(entry.meta.collectionId) : undefined;
        let target = applyCollectionDefaults(entry.model, col);
        if (resolveVars) target = resolveRequest(target, store.variablesFor(entry.meta.collectionId));
        const code = generateCode(lang, target);
        await entry.panel.webview.postMessage({ command: 'codegen-result', lang, code });
        break;
      }
      case 'codegen-open': {
        const code = typeof msg.code === 'string' ? msg.code : '';
        const lang = typeof msg.lang === 'string' ? msg.lang : 'curl';
        const langDef = CODEGEN_LANGUAGES.find(l => l.id === lang);
        const doc = await vscode.workspace.openTextDocument({ content: code, language: langDef?.ext || 'plaintext' });
        await vscode.window.showTextDocument(doc);
        break;
      }
      case 'codegen': {
        entry.model = this.mergeModel(entry.model, msg.model as Partial<KangposRequest>, entry.meta.requestId);
        const lang = await vscode.window.showQuickPick(
          CODEGEN_LANGUAGES.map(l => ({ label: l.label, id: l.id, ext: l.ext })),
          { placeHolder: 'Select language' }
        );
        if (!lang) return;
        const col = entry.meta.collectionId ? store.getCollection(entry.meta.collectionId) : undefined;
        const target = resolveRequest(applyCollectionDefaults(entry.model, col), store.variablesFor(entry.meta.collectionId));
        const code = generateCode(lang.id, target);
        const doc = await vscode.workspace.openTextDocument({ content: code, language: lang.ext });
        await vscode.window.showTextDocument(doc);
        break;
      }
      case 'parse-curl': {
        const text = typeof msg.text === 'string' ? msg.text : '';
        if (!text.trim()) return;
        try {
          const parsed = requestFromCurl(text, entry.model.name || 'New Request');
          parsed._id = entry.meta.requestId || entry.model._id;
          parsed.name = entry.model.name || parsed.name;
          entry.model = parsed;
          entry.dirty = true;
          entry.panel.title = this.panelTitle(entry);
          await entry.panel.webview.postMessage({ command: 'curl-parsed', model: entry.model });
        } catch (e) {
          void vscode.window.showErrorMessage('Kangpos: Failed to parse cURL - ' + (e instanceof Error ? e.message : String(e)));
        }
        break;
      }
      case 'pick-file': {
        const uris = await vscode.window.showOpenDialog({ canSelectMany: false, canSelectFiles: true, canSelectFolders: false });
        if (!uris || uris.length === 0) return;
        const filePath = uris[0].fsPath;
        const fileName = path.basename(filePath);
        await entry.panel.webview.postMessage({
          command: 'file-picked',
          target: msg.target,
          index: msg.index,
          fileName,
          filePath
        });
        break;
      }
      case 'fetch-oauth2': {
        entry.model = this.mergeModel(entry.model, msg.model as Partial<KangposRequest>, entry.meta.requestId);
        const resolved = resolveRequest(entry.model, store.variablesFor(entry.meta.collectionId));
        const result = await fetchOauthToken(resolved.auth, httpClientConfig());
        await entry.panel.webview.postMessage({
          command: 'oauth2-result',
          token: result.token,
          refreshToken: result.refreshToken || '',
          error: result.error || ''
        });
        break;
      }
      case 'save-response': {
        const base64 = typeof msg.base64 === 'string' ? msg.base64 : '';
        const name = typeof msg.name === 'string' && msg.name ? msg.name : 'response';
        if (!base64) {
          void vscode.window.showInformationMessage('Kangpos: No response to save');
          return;
        }
        const uri = await vscode.window.showSaveDialog({ defaultUri: vscode.Uri.file(name.replace(/[^\w.\-]+/g, '_')) });
        if (!uri) return;
        await vscode.workspace.fs.writeFile(uri, Buffer.from(base64, 'base64'));
        void vscode.window.showInformationMessage('Kangpos: Response saved to ' + uri.fsPath);
        break;
      }
      case 'open-response-editor': {
        const content = typeof msg.content === 'string' ? msg.content : '';
        const contentType = typeof msg.contentType === 'string' ? msg.contentType.toLowerCase() : '';
        let language = 'plaintext';
        if (contentType.includes('json')) language = 'json';
        else if (contentType.includes('html')) language = 'html';
        else if (contentType.includes('xml')) language = 'xml';
        else if (contentType.includes('javascript')) language = 'javascript';
        else if (contentType.includes('css')) language = 'css';
        const doc = await vscode.workspace.openTextDocument({ content, language });
        await vscode.window.showTextDocument(doc, { preview: false });
        break;
      }
      case 'manage-envs': {
        EnvPanel.show();
        break;
      }
      case 'open-cookies': {
        CookiePanel.show();
        break;
      }
      case 'open-collection-settings': {
        if (entry.meta.collectionId) CollectionPanel.show(entry.meta.collectionId);
        break;
      }
      case 'set-env': {
        if (typeof msg.envId === 'string') store.setActiveEnv(msg.envId);
        break;
      }
      case 'set-layout': {
        if (msg.layout === 'horizontal' || msg.layout === 'vertical') {
          await vscode.workspace.getConfiguration('kangpos').update('layout', msg.layout, vscode.ConfigurationTarget.Global);
        }
        break;
      }
      default:
        break;
    }
  }

  private mergeModel(
    current: KangposRequest,
    incoming: Partial<KangposRequest> | undefined,
    savedId?: string
  ): KangposRequest {
    if (!incoming) return current;
    return normalizeRequest(
      {
        ...current,
        ...incoming,
        _id: savedId || incoming._id || current._id,
        createdAt: current.createdAt || incoming.createdAt || Date.now()
      },
      savedId || current._id
    );
  }

  private async sendFromEntry(entry: PanelEntry): Promise<void> {
    if (entry.abortController) entry.abortController.abort();
    const ac = new AbortController();
    entry.abortController = ac;
    this.lastRequest = {
      model: deepClone(entry.model),
      collectionId: entry.meta.collectionId,
      requestId: entry.meta.requestId
    };
    const outcome = await sendResolvedRequest(
      entry.model,
      entry.meta.collectionId,
      undefined,
      store.activeEnvId,
      ac.signal
    );
    if (entry.abortController === ac) entry.abortController = null;
    if (outcome.response) {
      const activityEntry: ActivityEntry = {
        _id: uid(),
        name: entry.model.name || 'New Request',
        method: entry.model.method,
        url: entry.model.url,
        request: deepClone(entry.model),
        collectionId: entry.meta.collectionId,
        status: outcome.response.status,
        timeMs: outcome.response.timeMs,
        size: outcome.response.size,
        createdAt: Date.now()
      };
      store.addActivity(activityEntry);
      await entry.panel.webview.postMessage({
        command: 'response',
        response: {
          status: outcome.response.status,
          statusText: outcome.response.statusText,
          headers: outcome.response.headers,
          body: outcome.response.body,
          base64: outcome.response.bodyBase64,
          timeMs: outcome.response.timeMs,
          size: outcome.response.size,
          contentType: outcome.response.contentType,
          cookies: outcome.response.cookies || [],
          sentRequest: outcome.response.sentRequest
        },
        tests: {
          results: outcome.tests,
          passed: outcome.testPassed,
          failed: outcome.testFailed
        }
      });
    } else {
      await entry.panel.webview.postMessage({
        command: 'error',
        message: outcome.error || 'Request failed'
      });
    }
  }

  async rerun(): Promise<void> {
    if (!this.lastRequest) {
      void vscode.window.showInformationMessage('Kangpos: No request to re-run. Send a request first.');
      return;
    }
    const col = this.lastRequest.collectionId ? store.getCollection(this.lastRequest.collectionId) : undefined;
    await this.open({
      request: deepClone(this.lastRequest.model),
      requestId: this.lastRequest.requestId,
      collectionId: this.lastRequest.collectionId,
      collectionName: col?.name,
      autoSend: true
    });
  }

  async openSaved(collectionId: string, requestId: string, autoSend = false): Promise<void> {
    const found = store.getRequest(requestId);
    if (!found) {
      void vscode.window.showInformationMessage('Kangpos: Request not found');
      return;
    }
    await this.open({
      request: found.request,
      requestId,
      collectionId: found.collectionId || collectionId,
      collectionName: found.collectionName,
      autoSend
    });
  }

  async openActivity(activityId: string): Promise<void> {
    const entry = store.getActivityEntry(activityId);
    if (!entry) {
      void vscode.window.showInformationMessage('Kangpos: Activity entry not found');
      return;
    }
    await this.open({ request: entry.request });
  }

  private async saveAs(entry: PanelEntry): Promise<void> {
    const name = await vscode.window.showInputBox({
      prompt: 'Request name',
      value: entry.model.name || 'New Request'
    });
    if (name === undefined) return;
    entry.model.name = name || 'New Request';
    const collections = store.collections;
    let target: { label: string; description?: string; id: string } | undefined;
    if (collections.length > 0) {
      const picks: { label: string; description?: string; id: string }[] = collections.map(c => ({
        label: c.name,
        description: store.listRequests(c._id).length + ' requests',
        id: c._id
      }));
      picks.push({ label: '$(add) Create New Collection...', id: '__new' });
      target = await vscode.window.showQuickPick(picks, { placeHolder: 'Select collection to save request' });
    } else {
      target = { label: '$(add) Create New Collection...', id: '__new' };
    }
    if (!target) return;
    let collectionId = target.id;
    let collectionName = '';
    if (collectionId === '__new') {
      const newName = await vscode.window.showInputBox({ prompt: 'Collection name', value: 'My Collection' });
      if (!newName) return;
      const col = store.newCollection(newName);
      collectionId = col._id;
      collectionName = col.name;
    } else {
      collectionName = (collections.find(c => c._id === collectionId) || { name: '' }).name;
    }
    const folders = store.listFolders(collectionId);
    const folderPicks: { label: string; id: string | null }[] = [{ label: 'Collection Root', id: null }];
    for (const f of folders) folderPicks.push({ label: f.label, id: f.id });
    const folderPick = await vscode.window.showQuickPick(folderPicks, { placeHolder: 'Select folder' });
    if (!folderPick) return;

    entry.model = normalizeRequest({ ...deepClone(entry.model), _id: uid() });
    store.addRequest(collectionId, folderPick.id, entry.model);
    entry.meta = {
      requestId: entry.model._id,
      collectionId,
      folderId: folderPick.id || undefined,
      collectionName,
      saved: true
    };
    entry.dirty = false;
    await entry.panel.webview.postMessage({
      command: 'saved',
      requestId: entry.model._id,
      collectionId,
      collectionName,
      name: entry.model.name
    });
    entry.panel.title = this.panelTitle(entry);
    vscode.window.setStatusBarMessage('Kangpos: Saved to ' + collectionName, 2500);
  }
}

export async function importCurlFlow(panelManager?: RequestPanelManager): Promise<void> {
  const text = await vscode.window.showInputBox({
    prompt: 'Paste cURL command',
    placeHolder: 'curl -X GET https://api.example.com -H "Authorization: Bearer token"'
  });
  if (!text) return;
  try {
    const req = requestFromCurl(text);
    const collections = store.collections;
    let collectionId: string;
    let collectionName = '';
    if (collections.length > 0) {
      const picks: { label: string; description?: string; id: string; name: string }[] = collections.map(c => ({
        label: c.name,
        id: c._id,
        name: c.name
      }));
      picks.push({ label: '$(add) Create New Collection...', id: '__new', name: '' });
      const pick = await vscode.window.showQuickPick(picks, { placeHolder: 'Save cURL request to collection' });
      if (!pick) return;
      if (pick.id === '__new') {
        const newName = await vscode.window.showInputBox({ prompt: 'Collection name', value: 'Imported cURL' });
        if (!newName) return;
        const col = store.newCollection(newName);
        collectionId = col._id;
        collectionName = col.name;
      } else {
        collectionId = pick.id;
        collectionName = pick.name;
      }
    } else {
      const col = store.newCollection('Imported cURL');
      collectionId = col._id;
      collectionName = col.name;
    }
    store.addRequest(collectionId, null, req);
    if (panelManager) {
      await panelManager.openSaved(collectionId, req._id, false);
    }
    void vscode.window.showInformationMessage('Kangpos: cURL imported to ' + collectionName);
  } catch (e) {
    void vscode.window.showErrorMessage('Kangpos: Failed to parse cURL - ' + (e instanceof Error ? e.message : String(e)));
  }
}
