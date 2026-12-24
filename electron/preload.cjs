const { contextBridge, ipcRenderer } = require('electron');

contextBridge.exposeInMainWorld('peakDesktop', {
  isElectron: true,
  syncShieldConfig: (config) => {
    if (config && typeof config === 'object') {
      ipcRenderer.send('peak:sync-shield-config', {
        enabled: Boolean(config.enabled),
        youtubeSkipEnabled: Boolean(config.youtubeSkipEnabled),
        dohEnabled: Boolean(config.dohEnabled),
        customRules: Array.isArray(config.customRules) ? config.customRules : [],
      });
    }
  },
  getBlockedCount: (partition) => {
    return ipcRenderer.invoke('peak:get-blocked-count', partition);
  },
  onBlockedCountUpdated: (callback) => {
    const handler = (_event, payload) => {
      if (
        payload &&
        typeof payload.partition === 'string' &&
        typeof payload.count === 'number'
      ) {
        callback(payload);
      }
    };
    ipcRenderer.on('peak:blocked-count-updated', handler);
    return () => ipcRenderer.removeListener('peak:blocked-count-updated', handler);
  },
  clearPrivateSession: () => {
    return ipcRenderer.invoke('peak:clear-private-session');
  },
  openExternal: (url) => {
    ipcRenderer.send('peak:open-external', url);
  },
  onOpenNewTab: (callback) => {
    const handler = (_event, url, options) => {
      if (typeof url === 'string' && /^https?:\/\//i.test(url)) {
        callback(url, options);
      }
    };
    ipcRenderer.on('peak:open-new-tab', handler);
    return () => ipcRenderer.removeListener('peak:open-new-tab', handler);
  },
  syncSitePermissions: (partition, rules) => {
    if (partition !== 'persist:standard' && partition !== 'persist:work') return;
    ipcRenderer.send('peak:sync-site-permissions', {
      partition,
      rules: Array.isArray(rules) ? rules : [],
    });
  },
  onPermissionRequest: (callback) => {
    const handler = (_event, payload) => {
      if (
        payload &&
        typeof payload.requestId === 'string' &&
        typeof payload.partition === 'string' &&
        typeof payload.origin === 'string' &&
        typeof payload.permission === 'string'
      ) {
        callback(payload);
      }
    };
    ipcRenderer.on('peak:permission-request', handler);
    return () => ipcRenderer.removeListener('peak:permission-request', handler);
  },
  onPermissionExpired: (callback) => {
    const handler = (_event, requestId) => {
      if (typeof requestId === 'string') {
        callback(requestId);
      }
    };
    ipcRenderer.on('peak:permission-expired', handler);
    return () => ipcRenderer.removeListener('peak:permission-expired', handler);
  },
  respondToPermission: (requestId, decision) => {
    if (typeof requestId === 'string' && typeof decision === 'string') {
      ipcRenderer.send('peak:permission-response', { requestId, decision });
    }
  },
  getMemoryMetrics: () => {
    return ipcRenderer.invoke('peak:get-memory-metrics');
  },
  getCacheSize: (partition) => {
    return ipcRenderer.invoke('peak:get-cache-size', partition);
  },
  clearCacheOnly: (partition) => {
    return ipcRenderer.invoke('peak:clear-cache-only', partition);
  },
  clearSiteData: (partition, origin) => {
    return ipcRenderer.invoke('peak:clear-site-data', { partition, origin });
  },
  clearAllSiteData: (partition) => {
    return ipcRenderer.invoke('peak:clear-all-site-data', partition);
  },
  onDownloadUpdated: (callback) => {
    const handler = (_event, payload) => {
      if (payload && typeof payload.id === 'string' && typeof payload.filename === 'string') {
        callback(payload);
      }
    };
    ipcRenderer.on('peak:download-updated', handler);
    return () => ipcRenderer.removeListener('peak:download-updated', handler);
  },
  cancelDownload: (id) => {
    if (typeof id === 'string') ipcRenderer.send('peak:cancel-download', id);
  },
  showDownloadInFolder: (id) => {
    if (typeof id === 'string') ipcRenderer.send('peak:show-download-in-folder', id);
  },
  openDownload: (id) => {
    if (typeof id === 'string') ipcRenderer.send('peak:open-download', id);
  },
  onOpenInternalPage: (callback) => {
  const handler = (_event, url) => {
    if (typeof url === 'string' && /^peak:\/\/[a-z0-9-]+$/i.test(url)) callback(url);
  };
  ipcRenderer.on('peak:open-internal-page', handler);
  return () => ipcRenderer.removeListener('peak:open-internal-page', handler);
},
  onPageContextMenu: (callback) => {
    const handler = (_event, payload) => {
      if (payload && typeof payload.webContentsId === 'number') callback(payload);
    };
    ipcRenderer.on('peak:page-context-menu', handler);
    return () => ipcRenderer.removeListener('peak:page-context-menu', handler);
  },
  contextEditAction: (webContentsId, action) => {
    if (typeof webContentsId === 'number' && ['cut','copy','paste','selectAll'].includes(action)) {
      ipcRenderer.send('peak:context-edit-action', { webContentsId, action });
    }
  },
  contextDownloadUrl: (webContentsId, url) => {
    if (typeof webContentsId === 'number' && typeof url === 'string' && /^https?:\/\//i.test(url)) {
      ipcRenderer.send('peak:context-download-url', { webContentsId, url });
    }
  },
  contextInspect: (webContentsId, x, y) => {
    if (typeof webContentsId === 'number') {
      ipcRenderer.send('peak:context-inspect', { webContentsId, x: Number(x) || 0, y: Number(y) || 0 });
    }
  },
  contextSavePage: (webContentsId) => {
    if (typeof webContentsId === 'number') {
      ipcRenderer.send('peak:context-save-page', { webContentsId });
    }
  },
  contextPrint: (webContentsId) => {
    if (typeof webContentsId === 'number') {
      ipcRenderer.send('peak:context-print', { webContentsId });
    }
  },
  capturePage: (options) => {
    const safeOpts = options && typeof options === 'object' ? {
      mode: options.mode === 'copy' ? 'copy' : 'save',
      webContentsId: typeof options.webContentsId === 'number' ? options.webContentsId : undefined,
    } : { mode: 'save' };
    return ipcRenderer.invoke('peak:capture-page', safeOpts);
  },
  contextViewSource: (webContentsId, url) => {
    if (typeof webContentsId === 'number' && typeof url === 'string' && /^https?:\/\//i.test(url)) {
      ipcRenderer.send('peak:context-view-source', { webContentsId, url });
    }
  },
  contextCopyImage: (webContentsId, x, y) => {
    if (typeof webContentsId === 'number') {
      ipcRenderer.send('peak:context-copy-image', { webContentsId, x: Number(x) || 0, y: Number(y) || 0 });
    }
  },
  contextReplaceMisspelling: (webContentsId, word) => {
    if (typeof webContentsId === 'number' && typeof word === 'string') {
      ipcRenderer.send('peak:context-replace-misspelling', { webContentsId, word: word.slice(0, 80) });
    }
  },
  contextAddToDictionary: (webContentsId, word) => {
    if (typeof webContentsId === 'number' && typeof word === 'string') {
      ipcRenderer.send('peak:context-add-dictionary', { webContentsId, word: word.slice(0, 80) });
    }
  },
  contextMediaAction: (webContentsId, action, x, y) => {
    if (typeof webContentsId === 'number' && (action === 'pip' || action === 'loop')) {
      ipcRenderer.send('peak:context-media-action', { webContentsId, action, x: Number(x) || 0, y: Number(y) || 0 });
    }
  },
  getGpuSettings: () => ipcRenderer.invoke('peak:get-gpu-settings'),
  clickGoogleVoiceMic: (webContentsId) => ipcRenderer.invoke('peak:google-voice-click-mic', webContentsId),
  setGpuSettings: (highPerformanceGpu) => ipcRenderer.invoke('peak:set-gpu-settings', Boolean(highPerformanceGpu)),
  getDownloadSettings: () => ipcRenderer.invoke('peak:get-download-settings'),
  setDownloadSettings: (patch) => ipcRenderer.invoke('peak:set-download-settings', patch && typeof patch === 'object' ? { defaultDir: typeof patch.defaultDir === 'string' ? patch.defaultDir : undefined, askEveryTime: typeof patch.askEveryTime === 'boolean' ? patch.askEveryTime : undefined } : {}),
  pickDownloadFolder: () => ipcRenderer.invoke('peak:pick-download-folder'),
  openDownloadFolder: () => ipcRenderer.invoke('peak:open-download-folder'),
  onZoomWheel: (callback) => {
    const handler = (_event, delta) => {
      if (delta === 1 || delta === -1) callback(delta);
    };
    ipcRenderer.on('peak:zoom-wheel', handler);
    return () => ipcRenderer.removeListener('peak:zoom-wheel', handler);
  },
  openNewWindow: (options) => {
    const safeOpts = options && typeof options === 'object' ? {
      profile: options.profile === 'work' || options.profile === 'standard' ? options.profile : undefined,
      initialUrl: typeof options.initialUrl === 'string' ? options.initialUrl : undefined,
      isPrivate: Boolean(options.isPrivate),
      detached: Boolean(options.detached),
    } : {};
    return ipcRenderer.invoke('peak:open-new-window', safeOpts);
  },
  getWindowCount: () => {
    return ipcRenderer.invoke('peak:get-window-count');
  },
  isDefaultBrowser: () => {
    return ipcRenderer.invoke('peak:is-default-browser');
  },
  openDefaultAppsSettings: () => {
    return ipcRenderer.invoke('peak:open-default-apps-settings');
  },
  detectBrowserBookmarks: () => {
    return ipcRenderer.invoke('peak:detect-browser-bookmarks');
  },
  readBrowserBookmarks: (browserId) => {
    if (browserId !== 'edge' && browserId !== 'chrome' && browserId !== 'brave') {
      return Promise.resolve(null);
    }
    return ipcRenderer.invoke('peak:read-browser-bookmarks', browserId);
  },
  detectBrowserPasswords: () => {
    return ipcRenderer.invoke('peak:detect-browser-passwords');
  },
  readBrowserPasswords: (browserId) => {
    if (browserId !== 'edge' && browserId !== 'chrome' && browserId !== 'brave') {
      return Promise.resolve(null);
    }
    return ipcRenderer.invoke('peak:read-browser-passwords', browserId);
  },
  onUpdateStatus: (callback) => {
    const handler = (_event, status) => {
      if (status && typeof status.state === 'string') callback(status);
    };
    ipcRenderer.on('peak:update-status', handler);
    return () => ipcRenderer.removeListener('peak:update-status', handler);
  },
  getUpdateStatus: () => ipcRenderer.invoke('peak:get-update-status'),
  checkForUpdates: () => ipcRenderer.invoke('peak:check-for-updates'),
  installUpdate: () => ipcRenderer.invoke('peak:install-update'),
  getReminders: () => ipcRenderer.invoke('peak:reminders-get'),
  syncReminders: (list) => ipcRenderer.invoke('peak:reminders-sync', Array.isArray(list) ? list : []),
  onRemindersUpdated: (callback) => {
    const handler = (_event, list) => {
      if (Array.isArray(list)) callback(list);
    };
    ipcRenderer.on('peak:reminders-updated', handler);
    return () => ipcRenderer.removeListener('peak:reminders-updated', handler);
  },
});

// Shortcuts pressed while a web page has focus are forwarded here by the main process
ipcRenderer.on('peak:shortcut', (_event, shortcut) => {
  if (!shortcut || typeof shortcut.key !== 'string' || shortcut.key.length > 2) return;
  document.dispatchEvent(
    new KeyboardEvent('keydown', {
      key: shortcut.key,
      ctrlKey: true,
      shiftKey: Boolean(shortcut.shift),
      bubbles: true,
      cancelable: true,
    })
  );
});
