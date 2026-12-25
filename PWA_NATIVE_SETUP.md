# PWA and native wrapper setup

## Installable web app

Publish the app at an HTTPS origin (GitHub Pages is supported). The root page links `manifest.webmanifest`, `pwa-icon.svg`, and `sw.js`. Open the published URL once while online, then use the browser's Install/Add to Home Screen action. Some browsers show an in-app install prompt; iOS uses the browser Share menu instead.

The service worker caches the app shell and same-origin pages/assets after they are visited. It deliberately bypasses `/api/` and all cross-origin requests. Meshy generation, Hugging Face Spaces, account services, and other network features remain online-only. Cache contents can be cleared from the browser's site settings.

## Native app wrapper

This workspace is a static web app; it does not contain signed Android or iOS binaries or native project files. The root page exposes `window.AnyBodyNative` for native capability checks, sharing, and fullscreen. In a Capacitor host it detects the native runtime and can use an exposed `Capacitor.Plugins.Share.share()` plugin; otherwise it falls back to the browser share sheet or clipboard.

To ship a store app, wrap the published HTTPS app with Capacitor in a separate Node/Android Studio/Xcode project, install and configure the official Share plugin, and complete each store's signing, privacy, and review requirements. Native packaging and store publication are not performed by this browser Miniapp.
