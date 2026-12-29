'use strict';
const { contextBridge, ipcRenderer, webUtils } = require('electron');

const api = {
  appInfo: () => ipcRenderer.invoke('app:info'),
  storeGet: () => ipcRenderer.invoke('store:get'),
  storeSet: (state) => ipcRenderer.invoke('store:set', state),

  providerChatOnce: (provider, messages, opts) => ipcRenderer.invoke('provider:chatOnce', { provider, messages, opts }),
  providerChatStream: (provider, messages, opts, onEvent) => {
    const streamId = 's_' + Date.now().toString(36) + '_' + Math.random().toString(36).slice(2);
    const fn = (_e, data) => { if (data && data.streamId === streamId && typeof onEvent === 'function') { try { onEvent(data); } catch {} } };
    ipcRenderer.on('provider:chatStream:event', fn);
    return ipcRenderer.invoke('provider:chatStream', { provider, messages, opts, streamId }).finally(() => { try { ipcRenderer.removeListener('provider:chatStream:event', fn); } catch {} });
  },
  providerTest: (provider) => ipcRenderer.invoke('provider:test', provider),
  providerModels: (provider) => ipcRenderer.invoke('provider:models', provider),
  mcpTest: (server) => ipcRenderer.invoke('mcp:test', server),
  liveTranscribe: (provider, audio, mime, language) => ipcRenderer.invoke('live:transcribe', { provider, audio, mime, language }),
  liveSpeak: (provider, text, voice) => ipcRenderer.invoke('live:speak', { provider, text, voice }),
  listDir: (root, rel, depth) => ipcRenderer.invoke('fs:listDir', { root, rel, depth }),
  shellRun: (root, command, timeout) => ipcRenderer.invoke('shell:run', { root, command, timeout }),
  setAutoStart: (on) => ipcRenderer.invoke('desktop:autoStart', on),
  notify: (title, body, opts) => ipcRenderer.invoke('app:notify', { title, body, opts: opts || {} }),
  captureScreen: () => ipcRenderer.invoke('screen:capture'),

  agentRun: (payload) => ipcRenderer.invoke('agent:run', payload),
  agentAbort: (runId) => ipcRenderer.send('agent:abort', runId),
  onAgentEvent: (cb) => { const fn = (_e, data) => cb(data); ipcRenderer.on('agent:event', fn); return () => ipcRenderer.removeListener('agent:event', fn); },
  onApproval: (cb) => { const fn = (_e, data) => cb(data); ipcRenderer.on('agent:approval', fn); return () => ipcRenderer.removeListener('agent:approval', fn); },
  approvalResult: (approvalId, ok) => ipcRenderer.send('agent:approval-result', { approvalId, ok }),

  pickFolder: (title) => ipcRenderer.invoke('dialog:pickFolder', title),
  pickFiles: () => ipcRenderer.invoke('dialog:pickFiles'),
  importLibrary: () => ipcRenderer.invoke('library:import'),
  addLibraryPaths: (paths) => ipcRenderer.invoke('library:addPaths', paths),
  deleteLibraryFile: (file) => ipcRenderer.invoke('library:deleteFile', file),
  readLibraryFile: (file) => ipcRenderer.invoke('library:readFile', file),
  libraryUrl: (file) => 'zuzo-local://lib/' + encodeURIComponent(file),
  readAttachment: (path) => ipcRenderer.invoke('fs:readAttachment', path),
  getPathForFile: (file) => { try { return webUtils.getPathForFile(file); } catch { return ''; } },

  readMemory: (name) => ipcRenderer.invoke('memory:read', name),
  writeMemory: (name, content) => ipcRenderer.invoke('memory:write', { name, content }),
  listMemory: () => ipcRenderer.invoke('memory:all'),

  exportState: (json) => ipcRenderer.invoke('state:export', json),
  importState: () => ipcRenderer.invoke('state:import'),
  openExternal: (url) => ipcRenderer.invoke('shell:openExternal', url),
  openDataDir: () => ipcRenderer.invoke('shell:openDataDir'),
  openPath: (p) => ipcRenderer.invoke('shell:openPath', p),
  openTerminal: (cwd) => ipcRenderer.invoke('shell:openTerminal', cwd),
  showItemInFolder: (p) => ipcRenderer.invoke('shell:showItemInFolder', p),
  systemInfo: () => ipcRenderer.invoke('system:info'),
  backgroundsList: () => ipcRenderer.invoke('backgrounds:list'),
  showLibraryFile: (file) => ipcRenderer.invoke('library:showFile', file),
  dbStats: () => ipcRenderer.invoke('data:stats'),
  clearLibrary: () => ipcRenderer.invoke('library:clear'),
  clearAll: () => ipcRenderer.invoke('library:clearAll'),

  /* Mouse agent (DeskDive) */
  mouseStatus: () => ipcRenderer.invoke('mouse:status'),
  mouseMark: (accent) => ipcRenderer.invoke('mouse:mark', accent),
  mouseStart: (opts) => ipcRenderer.invoke('mouse:start', opts),
  mouseStop: () => ipcRenderer.invoke('mouse:stop'),
  mouseTask: (opts) => ipcRenderer.invoke('mouse:task', opts),
  mouseContinue: () => ipcRenderer.invoke('mouse:continue'),
  mousePause: () => ipcRenderer.invoke('mouse:pause'),
  onMouseEvent: (cb) => { const fn = (_e, data) => cb(data); ipcRenderer.on('mouse:event', fn); return () => ipcRenderer.removeListener('mouse:event', fn); },

  /* Desktop cursor feed (global mouse position for characters) */
  onCursor: (cb) => { const fn = (_e, data) => cb(data); ipcRenderer.on('cursor:pos', fn); return () => ipcRenderer.removeListener('cursor:pos', fn); },

  /* Zuzo Server connection */
  serverGet: () => ipcRenderer.invoke('server:get'),
  serverSet: (patch) => ipcRenderer.invoke('server:set', patch),
  serverDiscover: () => ipcRenderer.invoke('server:discover'),
  serverTest: (cfg) => ipcRenderer.invoke('server:test', cfg),
  serverConnect: (cfg) => ipcRenderer.invoke('server:connect', cfg),
  serverDisconnect: () => ipcRenderer.invoke('server:disconnect'),
  serverStatus: (cfg) => ipcRenderer.invoke('server:status', cfg),
  serverProviders: (cfg) => ipcRenderer.invoke('server:providers', cfg),
  serverLocal: (cfg) => ipcRenderer.invoke('server:local', cfg),
  serverHardware: (cfg) => ipcRenderer.invoke('server:hardware', cfg),
  serverCommands: (cfg) => ipcRenderer.invoke('server:commands', cfg),
  serverTelegramStatus: (cfg) => ipcRenderer.invoke('server:telegramStatus', cfg),
  serverTelegramSetup: (body) => ipcRenderer.invoke('server:telegramSetup', body),
  serverTelegramStart: () => ipcRenderer.invoke('server:telegramStart'),
  serverTelegramStop: () => ipcRenderer.invoke('server:telegramStop'),
  serverTelegramTest: (body) => ipcRenderer.invoke('server:telegramTest', body),
  serverTelegramDetect: (body) => ipcRenderer.invoke('server:telegramDetect', body),
  serverLocalPull: (payload) => ipcRenderer.invoke('server:localPull', payload),
  onServerLocalEvent: (cb) => { const fn = (_e, data) => cb(data); ipcRenderer.on('server:local-event', fn); return () => ipcRenderer.removeListener('server:local-event', fn); },
  serverChat: (payload) => ipcRenderer.invoke('server:chat', payload),

  /* Local models */
  localModelsDetect: (opts) => ipcRenderer.invoke('localmodels:detect', opts),
  localModelsInstallOllama: () => ipcRenderer.invoke('localmodels:installOllama'),
  localModelsPull: (opts) => ipcRenderer.invoke('localmodels:pull', opts),
  localModelsCancelPull: () => ipcRenderer.invoke('localmodels:cancelPull'),
  onLocalModelsEvent: (cb) => { const fn = (_e, data) => cb(data); ipcRenderer.on('localmodels:event', fn); return () => ipcRenderer.removeListener('localmodels:event', fn); },

  /* Offline Live models */
  liveModelsStatus: () => ipcRenderer.invoke('live:modelsStatus'),
  liveModelsDownload: (id) => ipcRenderer.invoke('live:modelsDownload', id),
  liveModelsCancel: () => ipcRenderer.invoke('live:modelsCancel'),
  liveModelsDelete: (id) => ipcRenderer.invoke('live:modelsDelete', id),
  liveLlmPrepare: () => ipcRenderer.invoke('live:llmPrepare'),
  onLiveModelsEvent: (cb) => { const fn = (_e, data) => cb(data); ipcRenderer.on('live:models:event', fn); return () => ipcRenderer.removeListener('live:models:event', fn); },
};

contextBridge.exposeInMainWorld('zuzo', api);
