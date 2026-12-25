(() => {
  'use strict';
  const t = (key, values) => window.miniappI18n?.t?.(key, values) ?? key;
  let installEvent = null;
  const toolbar = document.createElement('aside');
  toolbar.className = 'pwa-actions';
  toolbar.setAttribute('aria-label', t('app.pwa.nativeActions'));
  toolbar.innerHTML = '';
  const install = document.createElement('button');
  install.type = 'button';
  install.className = 'pwa-action pwa-action-primary';
  install.textContent = t('app.pwa.install');
  install.setAttribute('aria-label', t('app.pwa.install'));
  const share = document.createElement('button');
  share.type = 'button';
  share.className = 'pwa-action';
  share.textContent = t('app.pwa.share');
  share.setAttribute('aria-label', t('app.pwa.share'));
  const fullscreen = document.createElement('button');
  fullscreen.type = 'button';
  fullscreen.className = 'pwa-action';
  fullscreen.textContent = t('app.pwa.fullscreen');
  fullscreen.setAttribute('aria-label', t('app.pwa.fullscreen'));
  const status = document.createElement('p');
  status.className = 'pwa-status';
  status.setAttribute('role', 'status');
  status.setAttribute('aria-live', 'polite');
  toolbar.append(install, share, fullscreen, status);
  document.addEventListener('DOMContentLoaded', () => document.body.append(toolbar), { once: true });

  const isNativeHost = () => {
    try { return Boolean(window.Capacitor?.isNativePlatform?.() || window.Capacitor?.getPlatform?.() && window.Capacitor.getPlatform() !== 'web'); }
    catch (_) { return false; }
  };
  const isStandalone = () => isNativeHost() || window.matchMedia('(display-mode: standalone)').matches || window.navigator.standalone === true;
  const setStatus = (key) => { status.textContent = t(key); };
  const shareApp = async () => {
    const payload = { title: document.title, text: t('app.pwa.shareText'), url: window.location.href };
    try {
      const nativeShare = window.Capacitor?.Plugins?.Share;
      if (isNativeHost() && nativeShare?.share) {
        await nativeShare.share(payload);
      } else if (navigator.share) {
        await navigator.share(payload);
      } else if (navigator.clipboard?.writeText) {
        await navigator.clipboard.writeText(payload.url);
        setStatus('app.pwa.linkCopied');
        return true;
      } else {
        setStatus('app.pwa.shareUnavailable');
        return false;
      }
      setStatus('app.pwa.shared');
      return true;
    } catch (error) {
      if (error?.name !== 'AbortError') setStatus('app.pwa.shareUnavailable');
      return false;
    }
  };
  const toggleFullscreen = async () => {
    try {
      if (document.fullscreenElement) await document.exitFullscreen();
      else await document.documentElement.requestFullscreen();
      return true;
    } catch (_) {
      setStatus('app.pwa.fullscreenUnavailable');
      return false;
    }
  };
  window.AnyBodyNative = Object.freeze({
    isNative: isNativeHost,
    capabilities: () => ({ nativeShare: Boolean(window.Capacitor?.Plugins?.Share?.share), webShare: Boolean(navigator.share), fullscreen: Boolean(document.documentElement.requestFullscreen), serviceWorker: 'serviceWorker' in navigator }),
    share: shareApp,
    toggleFullscreen,
  });
  window.addEventListener('beforeinstallprompt', (event) => {
    event.preventDefault();
    installEvent = event;
    install.disabled = false;
  });
  window.addEventListener('appinstalled', () => {
    installEvent = null;
    install.textContent = t('app.pwa.installed');
    install.disabled = true;
    setStatus('app.pwa.installSuccess');
  });
  if (isStandalone()) {
    install.textContent = t('app.pwa.installed');
    install.disabled = true;
  }

  install.addEventListener('click', async () => {
    if (!installEvent) {
      setStatus(/iPhone|iPad|iPod/i.test(navigator.userAgent) ? 'app.pwa.iosInstallHelp' : 'app.pwa.installHelp');
      return;
    }
    try {
      installEvent.prompt();
      const choice = await installEvent.userChoice;
      setStatus(choice?.outcome === 'accepted' ? 'app.pwa.installSuccess' : 'app.pwa.installDismissed');
    } catch (_) {
      setStatus('app.pwa.installUnavailable');
    } finally {
      installEvent = null;
    }
  });

  share.addEventListener('click', shareApp);
  fullscreen.addEventListener('click', toggleFullscreen);

  window.addEventListener('online', () => setStatus('app.pwa.online'));
  window.addEventListener('offline', () => setStatus('app.pwa.offline'));
  if ('serviceWorker' in navigator && window.top === window.self && (location.protocol === 'https:' || location.hostname === 'localhost')) {
    navigator.serviceWorker.register(new URL('./sw.js', location.href), { scope: './' })
      .then(() => setStatus(navigator.onLine ? 'app.pwa.ready' : 'app.pwa.offline'))
      .catch(() => setStatus('app.pwa.serviceWorkerUnavailable'));
  } else {
    setStatus('app.pwa.previewNote');
  }
})();
