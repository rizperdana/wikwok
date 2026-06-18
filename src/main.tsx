import { render } from 'preact';
import { App } from './app';
import './styles/app.css';

render(<App />, document.getElementById('app')!);

// Register the service worker only for production builds.
if ('serviceWorker' in navigator && import.meta.env.PROD) {
  let swReg: ServiceWorkerRegistration | undefined;
  window.addEventListener('load', () => {
    const base = import.meta.env.BASE_URL;
    navigator.serviceWorker
      .register(`${base}sw.js`, { scope: base })
      .then((reg) => {
        swReg = reg;
        if (reg.waiting) window.dispatchEvent(new Event('wikwok:update'));
        reg.addEventListener('updatefound', () => {
          const installing = reg.installing;
          if (!installing) return;
          installing.addEventListener('statechange', () => {
            if (installing.state === 'installed' && navigator.serviceWorker.controller) {
              window.dispatchEvent(new Event('wikwok:update'));
            }
          });
        });
      })
      .catch(() => {
        // SW is a progressive enhancement
      });
  });
  // App asks to apply an update: tell the *waiting* worker to take over, then reload.
  window.addEventListener('wikwok:apply-update', () => {
    const waiting = swReg?.waiting;
    if (waiting) waiting.postMessage({ type: 'SKIP_WAITING' });
    navigator.serviceWorker.addEventListener('controllerchange', () => window.location.reload(), { once: true });
    if (!waiting) window.location.reload();
  });
}
