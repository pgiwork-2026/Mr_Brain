import template from './splash.html?raw';
import logoUrl from '../assets/logo.png';
import { getCurrentSession, waitForAuthReady } from '../services/auth.js';
import { getDefaultRouteForSession } from '../router.js';

const SPLASH_DURATION_MS = 2000;

export function render(container, { navigate }) {
  container.innerHTML = template;

  const logoImg = container.querySelector('#splash-logo-img');
  if (logoImg) logoImg.src = logoUrl;

  const progressHost = container.querySelector('[role="progressbar"]');
  let cancelled = false;
  let timerId = null;

  const delayPromise = new Promise((resolve) => {
    timerId = window.setTimeout(resolve, SPLASH_DURATION_MS);
  });

  Promise.all([delayPromise, waitForAuthReady()]).then(() => {
    if (cancelled) return;
    if (progressHost) {
      progressHost.setAttribute('aria-valuenow', '100');
    }
    const session = getCurrentSession();
    const targetRoute = getDefaultRouteForSession(session);
    navigate(`#${targetRoute}`);
  });

  return () => {
    cancelled = true;
    if (timerId !== null) {
      window.clearTimeout(timerId);
    }
  };
}
