// Client-side Hash Router & Role-Based Route Guard
// - Root / #splash shows Splash for 2s, then redirects to Login or role dashboard.
// - Unauthenticated users -> allowed on #splash, #login, #forgot-password; others -> #login.
// - "public" users -> #home/#quiz/#history/#profile/#change-password with BottomNav; blocked from #admin/*.
// - "admin" users -> #admin/* and #change-password with AdminSidebar; blocked from public routes.

import { Offcanvas } from 'bootstrap';
import { renderBottomNav } from './components/BottomNav.js';
import { renderAdminSidebar } from './components/AdminSidebar.js';
import { getCurrentSession, logout } from './services/auth.js';

export const ROUTES = {
  splash: {
    path: 'splash',
    access: 'splash',
    title: 'Mr.Brain — Splash',
  },
  login: {
    path: 'login',
    access: 'guest',
    title: 'Mr.Brain — Login',
  },
  register: {
    path: 'register',
    access: 'guest',
    title: 'Mr.Brain — Register',
  },
  'forgot-password': {
    path: 'forgot-password',
    access: 'guest',
    title: 'Mr.Brain — Forgot Password',
  },
  'change-password': {
    path: 'change-password',
    access: 'authenticated',
    title: 'Mr.Brain — Change Password',
  },
  home: {
    path: 'home',
    access: 'public',
    navKey: 'home',
    title: 'Mr.Brain — Home',
  },
  quiz: {
    path: 'quiz',
    access: 'public',
    navKey: 'quiz',
    title: 'Mr.Brain — Quiz',
  },
  'quiz-result': {
    path: 'quiz-result',
    access: 'public',
    navKey: 'quiz',
    title: 'Mr.Brain — Quiz Result',
  },
  history: {
    path: 'history',
    access: 'public',
    navKey: 'history',
    title: 'Mr.Brain — History',
  },
  'history-detail': {
    path: 'history-detail',
    access: 'public',
    navKey: 'history',
    title: 'Mr.Brain — History Detail',
  },
  profile: {
    path: 'profile',
    access: 'public',
    navKey: 'profile',
    title: 'Mr.Brain — Profile',
  },
  'edit-profile': {
    path: 'edit-profile',
    access: 'public',
    navKey: 'profile',
    title: 'Mr.Brain — Edit Profile',
  },
  'admin/dashboard': {
    path: 'admin/dashboard',
    access: 'admin',
    navKey: 'dashboard',
    pageTitle: 'Overall Dashboard',
    title: 'Mr.Brain Admin — Overall Dashboard',
  },
  'admin/downloads': {
    path: 'admin/downloads',
    access: 'admin',
    navKey: 'downloads',
    pageTitle: 'Total Downloads',
    title: 'Mr.Brain Admin — Total Downloads',
  },
  'admin/users': {
    path: 'admin/users',
    access: 'admin',
    navKey: 'users',
    pageTitle: 'Users',
    title: 'Mr.Brain Admin — Users',
  },
  'admin/user-detail': {
    path: 'admin/user-detail',
    access: 'admin',
    navKey: 'users',
    pageTitle: 'User Detail',
    title: 'Mr.Brain Admin — User Detail',
  },
  'admin/settings': {
    path: 'admin/settings',
    access: 'admin',
    navKey: 'settings',
    pageTitle: 'App Settings',
    title: 'Mr.Brain Admin — App Settings',
  },
};

export function parseHash(hash = window.location.hash) {
  const raw = String(hash || '').replace(/^#\/?/, '');
  const [pathPart] = raw.split('?');
  return pathPart.replace(/\/+$/, '').toLowerCase();
}

export function parseHashQuery(hash = window.location.hash) {
  const raw = String(hash || '');
  const qIndex = raw.indexOf('?');
  return new URLSearchParams(qIndex === -1 ? '' : raw.slice(qIndex + 1));
}

export function getDefaultRouteForSession(session) {
  if (!session) return 'login';
  if (session.role === 'admin') return 'admin/dashboard';
  if (session.role === 'public') return 'home';
  return 'login';
}

/**
 * Pure route guard evaluation.
 * @param {string} requestedPath
 * @param {{ role?: string } | null} session
 * @returns {{ route: object, redirectedFrom: string|null }}
 */
export function guardRoute(requestedPath, session) {
  const path = parseHash(requestedPath);

  if (path === '' || path === 'splash') {
    return { route: ROUTES.splash, redirectedFrom: null };
  }

  const candidate = ROUTES[path];

  if (!session || (session.role !== 'public' && session.role !== 'admin')) {
    if (candidate && candidate.access === 'guest') {
      return { route: candidate, redirectedFrom: null };
    }
    return { route: ROUTES.login, redirectedFrom: path || null };
  }

  if (candidate && candidate.access === 'authenticated') {
    return { route: candidate, redirectedFrom: null };
  }

  if (session.role === 'public') {
    if (candidate && candidate.access === 'public') {
      return { route: candidate, redirectedFrom: null };
    }
    return { route: ROUTES.home, redirectedFrom: path || 'login' };
  }

  if (session.role === 'admin') {
    if (candidate && candidate.access === 'admin') {
      return { route: candidate, redirectedFrom: null };
    }
    return { route: ROUTES['admin/dashboard'], redirectedFrom: path || 'login' };
  }

  return { route: ROUTES.login, redirectedFrom: path || null };
}

function clearOffcanvasState() {
  const openOffcanvas = document.querySelector('#admin-sidebar-offcanvas.show');
  if (openOffcanvas && Offcanvas) {
    Offcanvas.getInstance(openOffcanvas)?.hide();
  }
  document.querySelectorAll('.offcanvas-backdrop').forEach((el) => el.remove());
  document.body.classList.remove('modal-open');
  document.body.style.removeProperty('overflow');
  document.body.style.removeProperty('padding-right');
}

export function createRouter({ rootEl, pages }) {
  let activeCleanup = null;

  function navigate(target) {
    const raw = String(target || '').replace(/^#\/?/, '');
    const [pathPart, queryPart] = raw.split('?');
    const cleanPath = parseHash(pathPart);
    const nextHash = `#${cleanPath}${queryPart ? `?${queryPart}` : ''}`;
    if (window.location.hash !== nextHash) {
      window.location.hash = nextHash;
    } else {
      handleRouteChange();
    }
  }

  async function handleLogout() {
    await logout();
    navigate('#login');
  }

  async function handleRouteChange() {
    const session = getCurrentSession();
    const requestedPath = parseHash(window.location.hash);
    const query = parseHashQuery(window.location.hash);
    const { route, redirectedFrom } = guardRoute(requestedPath, session);

    if (requestedPath !== route.path) {
      window.history.replaceState(null, '', `#${route.path}`);
    }

    if (typeof activeCleanup === 'function') {
      activeCleanup();
      activeCleanup = null;
    }
    clearOffcanvasState();

    document.title = route.title;

    let pageMount = null;

    if (route.access === 'splash' || route.access === 'guest') {
      rootEl.innerHTML = `<div id="page-content"></div>`;
      pageMount = rootEl.querySelector('#page-content');
    } else if (
      route.access === 'public'
      || (route.access === 'authenticated' && session?.role === 'public')
    ) {
      rootEl.innerHTML = `
        <div class="mr-public-shell">
          <main id="page-content" class="mr-public-main"></main>
          <div id="bottom-nav-root"></div>
        </div>
      `;
      pageMount = rootEl.querySelector('#page-content');
      renderBottomNav(rootEl.querySelector('#bottom-nav-root'), {
        activeKey: route.navKey || 'profile',
        onNavigate: (href) => navigate(href),
      });
    } else if (
      route.access === 'admin'
      || (route.access === 'authenticated' && session?.role === 'admin')
    ) {
      rootEl.innerHTML = `
        <div id="admin-topbar-root"></div>
        <div class="mr-admin-shell d-lg-flex">
          <div id="admin-sidebar-root"></div>
          <main id="page-content" class="flex-grow-1 p-3 p-md-4"></main>
        </div>
      `;
      pageMount = rootEl.querySelector('#page-content');
      renderAdminSidebar({
        topbarContainer: rootEl.querySelector('#admin-topbar-root'),
        sidebarContainer: rootEl.querySelector('#admin-sidebar-root'),
        activeKey: route.navKey || 'settings',
        pageTitle: route.pageTitle || 'Change Password',
        adminEmail: session?.email || '',
        onNavigate: (href) => navigate(href),
        onLogout: handleLogout,
      });
    }

    const pageModule = pages[route.path];
    if (pageModule && pageMount) {
      const cleanup = await pageModule.render(pageMount, {
        session,
        route,
        query,
        redirectedFrom,
        navigate,
        logout: handleLogout,
      });
      if (typeof cleanup === 'function') {
        activeCleanup = cleanup;
      }
    }
  }

  function start() {
    window.addEventListener('hashchange', handleRouteChange);
    return handleRouteChange();
  }

  return {
    start,
    navigate,
    refresh: handleRouteChange,
  };
}
