import template from './history.html?raw';
import emptyMascotUrl from '../assets/history-empty-mascot.png';
import { CATEGORY_THEME_MAP } from '../components/cards.js';
import { getCategories } from '../services/quiz.js';
import { computeStars, getUserHistory } from '../services/history.js';

const PAGE_SIZE = 20;

export function getScoreBadgeClass(score) {
  const n = Number(score) || 0;
  if (n >= 8) return 'bg-success-container border-success';
  if (n >= 5) return 'bg-accent-container border-warning';
  return 'bg-error-container border-danger';
}

function formatResultDate(value) {
  if (!value) return 'Just now';
  const ms = typeof value === 'number'
    ? value
    : typeof value?.toMillis === 'function'
      ? value.toMillis()
      : Date.parse(value);
  if (!ms || Number.isNaN(ms)) return 'Just now';
  return new Date(ms).toLocaleString(undefined, {
    day: 'numeric',
    month: 'short',
    hour: 'numeric',
    minute: '2-digit',
  });
}

export async function render(container, { session, navigate }) {
  container.innerHTML = template;

  const emptyImg = container.querySelector('#history-empty-img');
  if (emptyImg) emptyImg.src = emptyMascotUrl;

  const totalStarsEl = container.querySelector('#history-total-stars');
  const filterChipsEl = container.querySelector('#history-filter-chips');
  const loadingEl = container.querySelector('#history-loading');
  const listSection = container.querySelector('#history-list-section');
  const listEl = container.querySelector('#history-list');
  const paginationWrap = container.querySelector('#history-pagination-wrap');
  const loadMoreBtn = container.querySelector('#history-load-more-btn');
  const remainingCountEl = container.querySelector('#history-remaining-count');
  const emptyStateEl = container.querySelector('#history-empty-state');

  const [allResults, categories] = await Promise.all([
    getUserHistory(session?.uid).catch(() => []),
    getCategories().catch(() => []),
  ]);

  loadingEl?.classList.add('d-none');

  const categoryMap = new Map(categories.map((c) => [c.id, c]));
  const totalStars = allResults.reduce(
    (sum, item) => sum + (typeof item.stars === 'number' ? item.stars : computeStars(item.score)),
    0,
  );
  if (totalStarsEl) totalStarsEl.textContent = String(totalStars);

  let activeFilter = 'all';
  let visibleLimit = PAGE_SIZE;

  const renderChips = () => {
    if (!filterChipsEl) return;
    const chips = [{ id: 'all', name: 'All' }, ...categories.map((c) => ({ id: c.id, name: c.name }))];
    filterChipsEl.innerHTML = chips
      .map((chip) => {
        const isActive = chip.id === activeFilter;
        const cls = isActive
          ? 'btn-primary text-white shadow-sm'
          : 'btn-light border border-outline-variant text-on-surface-variant';
        return `
          <button
            type="button"
            data-filter-id="${chip.id}"
            class="btn btn-sm rounded-pill px-3 py-2 fw-semibold ${cls}"
          >
            ${chip.name}
          </button>
        `;
      })
      .join('');

    filterChipsEl.querySelectorAll('[data-filter-id]').forEach((btn) => {
      btn.addEventListener('click', () => {
        activeFilter = btn.getAttribute('data-filter-id') || 'all';
        visibleLimit = PAGE_SIZE;
        renderChips();
        renderList();
      });
    });
  };

  const renderList = () => {
    const filtered = activeFilter === 'all'
      ? allResults
      : allResults.filter((r) => (r.category || r.categoryId) === activeFilter);

    if (!filtered.length) {
      listSection?.classList.add('d-none');
      emptyStateEl?.classList.remove('d-none');
      return;
    }

    emptyStateEl?.classList.add('d-none');
    listSection?.classList.remove('d-none');

    const slice = filtered.slice(0, visibleLimit);
    if (listEl) {
      listEl.innerHTML = slice
        .map((item) => {
          const catId = item.category || item.categoryId || 'general-knowledge';
          const cat = categoryMap.get(catId) || {
            name: item.categoryName || catId,
            icon: 'quiz',
            theme: 'purple',
          };
          const theme = CATEGORY_THEME_MAP[cat.theme] || CATEGORY_THEME_MAP.purple;
          const score = Number(item.score) || 0;
          const total = Number(item.total) || 10;
          const badgeClass = getScoreBadgeClass(score);
          const dateText = formatResultDate(item.createdAt || item.completedAt);

          return `
            <a
              href="#history-detail?id=${encodeURIComponent(item.id)}"
              data-result-id="${item.id}"
              class="card rounded-card border border-outline-variant shadow-sm p-3 text-decoration-none d-flex flex-row align-items-center justify-content-between gap-3"
            >
              <div class="d-flex align-items-center gap-3 min-w-0">
                <span class="mr-continue-icon border ${theme.badgeClass} d-inline-flex align-items-center justify-content-center flex-shrink-0">
                  <span class="material-symbols-outlined filled" style="font-size: 22px;" aria-hidden="true">${cat.icon || 'quiz'}</span>
                </span>
                <div class="min-w-0">
                  <h2 class="font-headline fw-bold fs-6 text-body mb-0 text-truncate">${cat.name}</h2>
                  <p class="small text-on-surface-variant mb-0 text-truncate" style="font-size: 12px;">${dateText}</p>
                </div>
              </div>
              <span class="badge rounded-pill border ${badgeClass} px-3 py-2 fw-semibold font-monospace flex-shrink-0">
                ${score}/${total}
              </span>
            </a>
          `;
        })
        .join('');

      listEl.querySelectorAll('[data-result-id]').forEach((rowLink) => {
        rowLink.addEventListener('click', (event) => {
          event.preventDefault();
          const id = rowLink.getAttribute('data-result-id');
          navigate(`#history-detail?id=${encodeURIComponent(id)}`);
        });
      });
    }

    const remaining = filtered.length - slice.length;
    if (remaining > 0) {
      paginationWrap?.classList.remove('d-none');
      if (remainingCountEl) remainingCountEl.textContent = String(remaining);
    } else {
      paginationWrap?.classList.add('d-none');
    }
  };

  loadMoreBtn?.addEventListener('click', () => {
    visibleLimit += PAGE_SIZE;
    renderList();
  });

  renderChips();
  renderList();
}
