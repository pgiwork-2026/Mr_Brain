// BottomNav — Reusable Bootstrap 5 fixed bottom navigation bar for public (child) users.
// Source of truth: /design/child_home/code.html (4 items: Home, Quiz, History, Profile).

export const PUBLIC_NAV_ITEMS = [
  { key: 'home', label: 'Home', href: '#home', icon: 'home' },
  { key: 'quiz', label: 'Quiz', href: '#quiz', icon: 'quiz' },
  { key: 'history', label: 'History', href: '#history', icon: 'history' },
  { key: 'profile', label: 'Profile', href: '#profile', icon: 'person' },
];

/**
 * Render the public fixed-bottom Bootstrap 5 navigation bar.
 * Identical markup across web and mobile (Capacitor).
 *
 * @param {HTMLElement} container - Target mount element.
 * @param {object} [options]
 * @param {string} [options.activeKey='home'] - Active item key ('home' | 'quiz' | 'history' | 'profile').
 * @param {(routeHash: string, key: string) => void} [options.onNavigate] - Optional navigation callback.
 * @returns {HTMLElement} The rendered <nav> element.
 */
export function renderBottomNav(container, { activeKey = 'home', onNavigate } = {}) {
  if (!container) {
    throw new Error('renderBottomNav requires a valid container element.');
  }

  const itemsHtml = PUBLIC_NAV_ITEMS.map((item) => {
    const isActive = item.key === activeKey;
    const indicatorHtml = isActive
      ? '<span class="mr-bottom-nav__indicator" aria-hidden="true"></span>'
      : '';
    const iconClass = isActive
      ? 'material-symbols-outlined filled'
      : 'material-symbols-outlined';

    return `
      <div class="col-3">
        <a
          href="${item.href}"
          data-nav-key="${item.key}"
          ${isActive ? 'aria-current="page"' : ''}
          class="mr-bottom-nav__item nav-link w-100 d-flex flex-column align-items-center justify-content-center gap-1 text-decoration-none ${isActive ? 'is-active' : ''}"
        >
          ${indicatorHtml}
          <span class="${iconClass}" aria-hidden="true">${item.icon}</span>
          <span>${item.label}</span>
        </a>
      </div>
    `;
  }).join('');

  container.innerHTML = `
    <nav aria-label="Primary navigation" class="navbar fixed-bottom mr-bottom-nav">
      <div class="container-fluid px-0 mx-auto mr-bottom-nav__inner">
        <div class="row g-1 w-100 mx-0 align-items-stretch">
          ${itemsHtml}
        </div>
      </div>
    </nav>
  `;

  if (typeof onNavigate === 'function') {
    container.querySelectorAll('[data-nav-key]').forEach((link) => {
      link.addEventListener('click', (event) => {
        event.preventDefault();
        const key = link.getAttribute('data-nav-key');
        const href = link.getAttribute('href');
        onNavigate(href, key);
      });
    });
  }

  return container.querySelector('nav');
}

export const BottomNav = {
  items: PUBLIC_NAV_ITEMS,
  render: renderBottomNav,
};

export default BottomNav;
