/**
 * Native Bridge for God's Eye Platform
 * Connects the SPA engine to Tauri native capabilities
 */

export const native = {
  /**
   * Show a system notification
   * @param {string} title - Notification title
   * @param {string} message - Notification body
   */
  notify: async (title, message) => {
    if (window.__TAURI__) {
      try {
        await window.__TAURI__.invoke('notify', { title, message });
        console.log('[GEP Bridge] Notification sent:', title);
        return true;
      } catch (err) {
        console.error('[GEP Bridge] Notification failed:', err);
        return false;
      }
    }
    // Fallback for browser mode
    if ('Notification' in window && Notification.permission === 'granted') {
      new Notification(title, { body: message });
      return true;
    }
    console.warn('[GEP Bridge] Native notifications not available');
    return false;
  },

  /**
   * Store a secret in OS keychain
   * @param {string} key - Secret key name
   * @param {string} value - Secret value
   */
  storeSecret: async (key, value) => {
    if (window.__TAURI__) {
      try {
        await window.__TAURI__.invoke('store_secret', { key, value });
        console.log('[GEP Bridge] Secret stored:', key);
        return true;
      } catch (err) {
        console.error('[GEP Bridge] Secret storage failed:', err);
        return false;
      }
    }
    console.warn('[GEP Bridge] Secure storage not available (browser mode)');
    return false;
  },

  /**
   * Retrieve a secret from OS keychain
   * @param {string} key - Secret key name
   * @returns {Promise<string|null>} Secret value or null
   */
  getSecret: async (key) => {
    if (window.__TAURI__) {
      try {
        const value = await window.__TAURI__.invoke('get_secret', { key });
        console.log('[GEP Bridge] Secret retrieved:', key);
        return value;
      } catch (err) {
        console.error('[GEP Bridge] Secret retrieval failed:', err);
        return null;
      }
    }
    console.warn('[GEP Bridge] Secure storage not available (browser mode)');
    return null;
  },

  /**
   * Check for app updates
   * @returns {Promise<boolean>} True if update available
   */
  checkUpdate: async () => {
    if (window.__TAURI__) {
      try {
        const hasUpdate = await window.__TAURI__.invoke('check_update');
        console.log('[GEP Bridge] Update check:', hasUpdate ? 'available' : 'none');
        return hasUpdate;
      } catch (err) {
        console.error('[GEP Bridge] Update check failed:', err);
        return false;
      }
    }
    return false;
  },

  /**
   * Download and install available update
   */
  installUpdate: async () => {
    if (window.__TAURI__) {
      try {
        await window.__TAURI__.invoke('install_update');
        console.log('[GEP Bridge] Update installation started');
        return true;
      } catch (err) {
        console.error('[GEP Bridge] Update installation failed:', err);
        return false;
      }
    }
    return false;
  },

  /**
   * Restart the application (after update)
   */
  restartApp: async () => {
    if (window.__TAURI__) {
      try {
        await window.__TAURI__.invoke('restart_app');
        return true;
      } catch (err) {
        console.error('[GEP Bridge] Restart failed:', err);
        return false;
      }
    }
    return false;
  },

  /**
   * Check if running in native Tauri shell
   * @returns {boolean}
   */
  isNative: () => {
    return !!window.__TAURI__;
  }
};

// Auto-initialize: request notification permission if in native mode
if (typeof window !== 'undefined' && native.isNative()) {
  console.log('[GEP Bridge] Native mode detected');
  // In Tauri, notifications don't need explicit permission, but we can still check
} else if (typeof window !== 'undefined' && 'Notification' in window) {
  if (Notification.permission === 'default') {
    Notification.requestPermission();
  }
}

export default native;