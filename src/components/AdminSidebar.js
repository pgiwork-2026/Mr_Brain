// AdminSidebar — Reusable Bootstrap 5 admin sidebar + responsive offcanvas navigation.
// Visible as a persistent left sidebar at >= lg; collapses to a Bootstrap Offcanvas
// opened by a hamburger button in a top bar below the lg breakpoint.

import { Offcanvas } from 'bootstrap';
import logoUrl from '../assets/logo.png';

export const ADMIN_NAV_ITEMS = [
  { key: 'dashboard', label: 'Overall Dashboard', href: '#admin/dashboard', icon: 'dashboard' },
  { key: 'downloads', label: 'Total Downloads', href: '#admin/downloads', icon: 'download' },
  { key: 'users', label: 'Users', href: '#admin/users', icon: 'group' },
  { key: 'settings', label: 'App Settings', href: '#admin/settings', icon: 'settings' },
];

/**
 * Render the Admin top bar (mobile/tablet < lg) and responsive Bootstrap 5 Offcanvas/Sidebar.
 *
 * @param {object} params
 * @param {HTMLElement} params.topbarContainer - Mount point for the < lg hamburger top bar.
 * @param {HTMLElement} params.sidebarContainer - Mount point for the left sidebar / offcanvas.
 * @param {string} [params.activeKey='dashboard'] - Active admin nav key.
 * @param {string} [params.pageTitle] - Optional title shown in the mobile top bar.
 * @param {string} [params.adminEmail] - Optional signed-in admin identifier displayed in footer/header.
 * @param {(routeHash: string, key: string) => void} [params.onNavigate] - Navigation handler.
 * @param {() => void} [params.onLogout] - Logout click handler.
 */
export function renderAdminSidebar({
  topbarContainer,
  sidebarContainer,
  activeKey = 'dashboard',
  pageTitle,
  adminEmail = '',
  onNavigate,
  onLogout,
}) {
  if (!sidebarContainer) {
    throw new Error('renderAdminSidebar requires a sidebarContainer element.');
  }

  const activeItem = ADMIN_NAV_ITEMS.find((item) => item.key === activeKey) || ADMIN_NAV_ITEMS[0];
  const mobileTitle = pageTitle || activeItem.label;
  const offcanvasId = 'admin-sidebar-offcanvas';

  if (topbarContainer) {
    topbarContainer.innerHTML = `
      <header class="navbar navbar-light mr-admin-topbar sticky-top d-lg-none px-3 py-2">
        <div class="container-fluid px-0 d-flex align-items-center justify-content-between gap-2">
          <div class="d-flex align-items-center gap-2 min-w-0">
            <button
              type="button"
              class="btn btn-outline-primary d-inline-flex align-items-center justify-content-center mr-touch-target rounded-control"
              data-bs-toggle="offcanvas"
              data-bs-target="#${offcanvasId}"
              aria-controls="${offcanvasId}"
              aria-label="Open admin menu"
            >
              <span class="material-symbols-outlined" aria-hidden="true">menu</span>
            </button>
            <img
              src="${logoUrl}"
              alt="Mr.Brain logo"
              width="34"
              height="34"
              class="rounded-3 object-fit-contain flex-shrink-0"
            />
            <span class="font-headline fw-bold fs-5 text-primary text-truncate">${mobileTitle}</span>
          </div>
          <span class="badge rounded-pill bg-primary-container px-3 py-2 flex-shrink-0">Admin</span>
        </div>
      </header>
    `;
  }

  const navItemsHtml = ADMIN_NAV_ITEMS.map((item) => {
    const isActive = item.key === activeKey;
    const iconClass = isActive
      ? 'material-symbols-outlined filled'
      : 'material-symbols-outlined';

    return `
      <a
        href="${item.href}"
        data-admin-nav-key="${item.key}"
        ${isActive ? 'aria-current="page"' : ''}
        class="mr-admin-nav__item nav-link d-flex align-items-center justify-content-between gap-2 text-decoration-none ${isActive ? 'is-active' : ''}"
      >
        <span class="d-flex align-items-center gap-3 min-w-0">
          <span class="${iconClass}" aria-hidden="true">${item.icon}</span>
          <span class="text-truncate">${item.label}</span>
        </span>
        ${isActive ? '<span class="mr-admin-nav__indicator" aria-hidden="true"></span>' : ''}
      </a>
    `;
  }).join('');

  sidebarContainer.innerHTML = `
    <aside
      id="${offcanvasId}"
      class="offcanvas-lg offcanvas-start mr-admin-sidebar d-flex flex-column"
      tabindex="-1"
      aria-labelledby="admin-sidebar-brand"
    >
      <div class="offcanvas-header d-flex border-bottom border-outline-variant px-3 py-3 align-items-center justify-content-between">
        <div class="d-flex align-items-center gap-2 min-w-0">
          <img
            src="${logoUrl}"
            alt="Mr.Brain logo"
            width="44"
            height="44"
            class="rounded-3 object-fit-contain flex-shrink-0"
          />
          <div class="min-w-0">
            <div id="admin-sidebar-brand" class="font-headline fw-bold fs-4 text-primary lh-1">Mr.Brain</div>
            <span class="badge rounded-pill bg-primary-container mt-1">Admin Console</span>
          </div>
        </div>
        <button
          type="button"
          class="btn-close d-lg-none mr-touch-target"
          data-bs-dismiss="offcanvas"
          data-bs-target="#${offcanvasId}"
          aria-label="Close admin menu"
        ></button>
      </div>

      <div class="offcanvas-body p-0 d-flex flex-column flex-grow-1">
        <div class="d-flex flex-column flex-grow-1 w-100 p-3">
          ${
            adminEmail
              ? `<div class="px-3 py-2 mb-3 rounded-control bg-primary-container small fw-semibold text-truncate" title="${adminEmail}">
                   Signed in: ${adminEmail}
                 </div>`
              : ''
          }

          <nav aria-label="Admin navigation" class="nav nav-pills flex-column gap-2">
            ${navItemsHtml}
          </nav>

          <div class="mt-auto pt-3 border-top border-outline-variant">
            <button
              type="button"
              id="admin-sidebar-logout-btn"
              class="btn mr-logout-btn w-100 d-flex align-items-center justify-content-between px-3 py-2"
            >
              <span class="d-flex align-items-center gap-3">
                <span class="mr-logout-btn__icon d-inline-flex align-items-center justify-content-center">
                  <span class="material-symbols-outlined filled" aria-hidden="true">logout</span>
                </span>
                <span>Logout</span>
              </span>
              <span class="material-symbols-outlined" aria-hidden="true">chevron_right</span>
            </button>
          </div>
        </div>
      </div>
    </aside>
  `;

  const offcanvasEl = sidebarContainer.querySelector(`#${offcanvasId}`);
  const closeOffcanvasIfOpen = () => {
    if (!offcanvasEl || !Offcanvas) return;
    const instance = Offcanvas.getInstance(offcanvasEl);
    if (instance) {
      instance.hide();
    }
  };

  sidebarContainer.querySelectorAll('[data-admin-nav-key]').forEach((link) => {
    link.addEventListener('click', (event) => {
      event.preventDefault();
      const key = link.getAttribute('data-admin-nav-key');
      const href = link.getAttribute('href');
      closeOffcanvasIfOpen();
      if (typeof onNavigate === 'function') {
        onNavigate(href, key);
      }
    });
  });

  const logoutBtn = sidebarContainer.querySelector('#admin-sidebar-logout-btn');
  if (logoutBtn && typeof onLogout === 'function') {
    logoutBtn.addEventListener('click', () => {
      closeOffcanvasIfOpen();
      onLogout();
    });
  }

  return offcanvasEl;
}

export const AdminSidebar = {
  items: ADMIN_NAV_ITEMS,
  render: renderAdminSidebar,
};

export default AdminSidebar;
