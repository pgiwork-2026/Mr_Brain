// Reusable Bootstrap 5 Card Helpers for Mr.Brain

export const CATEGORY_THEME_MAP = {
  red: { cardClass: 'mr-cat-red', badgeClass: 'bg-error-container border-danger' },
  blue: { cardClass: 'mr-cat-blue', badgeClass: 'bg-secondary-container border-secondary' },
  green: { cardClass: 'mr-cat-green', badgeClass: 'bg-success-container border-success' },
  pink: { cardClass: 'mr-cat-pink', badgeClass: 'bg-tertiary-container border-pink' },
  yellow: { cardClass: 'mr-cat-yellow', badgeClass: 'bg-accent-container border-warning' },
  purple: { cardClass: 'mr-cat-purple', badgeClass: 'bg-primary-container border-primary' },
};

/**
 * Render a 2-column Bootstrap grid of colourful quiz category cards.
 *
 * @param {HTMLElement} gridEl
 * @param {Array<object>} categories
 * @param {(categoryId: string) => void} onSelect
 */
export function renderCategoryGrid(gridEl, categories, onSelect) {
  if (!gridEl) return;

  if (!categories.length) {
    gridEl.innerHTML = `
      <div class="col-12">
        <div class="alert alert-info rounded-card mb-0">
          No categories found in Firestore yet. Run <code>npm run seed</code> to populate categories and questions.
        </div>
      </div>
    `;
    return;
  }

  gridEl.innerHTML = categories
    .map((cat) => {
      const theme = CATEGORY_THEME_MAP[cat.theme] || CATEGORY_THEME_MAP.purple;
      return `
        <div class="col-6 d-flex">
          <a
            href="#quiz?category=${encodeURIComponent(cat.id)}"
            data-category-id="${cat.id}"
            class="mr-home-cat-card ${theme.cardClass} card w-100 rounded-card border-2 p-3 shadow-sm d-flex flex-column align-items-start justify-content-between gap-3 text-decoration-none"
          >
            <span class="mr-cat-icon-tile d-inline-flex align-items-center justify-content-center shadow-sm">
              <span class="material-symbols-outlined filled" style="font-size: 24px;" aria-hidden="true">${cat.icon}</span>
            </span>
            <div>
              <h3 class="font-headline fw-bold mb-0" style="font-size: 20px; line-height: 26px;">${cat.name}</h3>
              <p class="small mb-0" style="font-size: 12px;">${cat.quizCountLabel}</p>
            </div>
          </a>
        </div>
      `;
    })
    .join('');

  if (typeof onSelect === 'function') {
    gridEl.querySelectorAll('[data-category-id]').forEach((cardLink) => {
      cardLink.addEventListener('click', (event) => {
        event.preventDefault();
        const catId = cardLink.getAttribute('data-category-id');
        onSelect(catId);
      });
    });
  }
}
