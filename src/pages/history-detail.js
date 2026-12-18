import template from './history-detail.html?raw';
import { CATEGORY_THEME_MAP } from '../components/cards.js';
import { getCategories } from '../services/quiz.js';
import { computeStars, formatDurationMMSS, getResultById } from '../services/history.js';

function escapeHtml(text) {
  return String(text ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

function formatDate(value) {
  if (!value) return 'Completed';
  const ms = typeof value === 'number'
    ? value
    : typeof value?.toMillis === 'function'
      ? value.toMillis()
      : Date.parse(value);
  if (!ms || Number.isNaN(ms)) return 'Completed';
  return new Date(ms).toLocaleString(undefined, {
    day: 'numeric',
    month: 'short',
    year: 'numeric',
    hour: 'numeric',
    minute: '2-digit',
  });
}

export async function render(container, { session, query, navigate }) {
  container.innerHTML = template;

  const backBtn = container.querySelector('#history-detail-back-btn');
  backBtn?.addEventListener('click', () => {
    navigate('#history');
  });

  const resultId = query?.get('id') || '';
  const [result, categories] = await Promise.all([
    getResultById(session?.uid, resultId).catch(() => null),
    getCategories().catch(() => []),
  ]);

  const missingEl = container.querySelector('#detail-missing');
  const contentEl = container.querySelector('#detail-content');

  if (!result) {
    missingEl?.classList.remove('d-none');
    contentEl?.classList.add('d-none');
    return;
  }

  const catId = result.category || result.categoryId || 'general-knowledge';
  const category = categories.find((c) => c.id === catId) || {
    id: catId,
    name: result.categoryName || catId,
    icon: 'quiz',
    theme: 'purple',
  };
  const theme = CATEGORY_THEME_MAP[category.theme] || CATEGORY_THEME_MAP.purple;

  const score = Number(result.score) || 0;
  const total = Number(result.total) || 10;
  const wrong = Math.max(0, total - score);
  const timeTaken = Number(result.timeTaken ?? result.elapsedSeconds) || 0;
  const stars = typeof result.stars === 'number' ? result.stars : computeStars(score);
  const answers = Array.isArray(result.answers) ? result.answers : [];

  const titleEl = container.querySelector('#detail-title');
  const tileEl = container.querySelector('#detail-category-tile');
  const iconEl = container.querySelector('#detail-category-icon');
  const dateEl = container.querySelector('#detail-date');
  const scoreEl = container.querySelector('#detail-score');
  const starsEl = container.querySelector('#detail-stars');
  const correctEl = container.querySelector('#detail-correct');
  const wrongEl = container.querySelector('#detail-wrong');
  const timeEl = container.querySelector('#detail-time');
  const qCountEl = container.querySelector('#detail-q-count');
  const accordionEl = container.querySelector('#detail-accordion');
  const playAgainBtn = container.querySelector('#detail-play-again-btn');

  if (titleEl) titleEl.textContent = `${category.name} Quiz`;
  if (tileEl) tileEl.className = `mr-list-icon-tile border ${theme.badgeClass} d-inline-flex align-items-center justify-content-center flex-shrink-0`;
  if (iconEl) iconEl.textContent = category.icon || 'quiz';
  if (dateEl) dateEl.textContent = formatDate(result.createdAt || result.completedAt);
  if (scoreEl) scoreEl.textContent = `${score}/${total}`;
  if (correctEl) correctEl.textContent = `${score} Correct`;
  if (wrongEl) wrongEl.textContent = `${wrong} Wrong`;
  if (timeEl) timeEl.textContent = formatDurationMMSS(timeTaken);
  if (qCountEl) qCountEl.textContent = `${answers.length} Questions`;

  if (starsEl) {
    starsEl.setAttribute('aria-label', `${stars} gold ${stars === 1 ? 'star' : 'stars'} earned`);
    starsEl.innerHTML = [0, 1, 2]
      .map((idx) => {
        const cls = idx < stars ? 'material-symbols-outlined filled text-warning' : 'material-symbols-outlined mr-star-empty';
        return `<span class="${cls}" style="font-size: 20px;" aria-hidden="true">star</span>`;
      })
      .join('');
  }

  if (accordionEl) {
    accordionEl.innerHTML = answers
      .map((ans, idx) => {
        const isCorrect = Boolean(ans.isCorrect);
        const collapseId = `detail-q-${idx}`;
        const statusIcon = isCorrect ? 'check_circle' : 'cancel';
        const statusColor = isCorrect ? 'text-success' : 'text-danger';
        const chosenText = ans.chosenOption ?? ans.selectedOption ?? 'No answer (time out)';
        const chosenClass = isCorrect ? 'bg-success-container' : 'bg-error-container';

        return `
          <div class="accordion-item rounded-card border border-outline-variant shadow-sm overflow-hidden">
            <h3 class="accordion-header">
              <button
                class="accordion-button collapsed fw-semibold small py-3"
                type="button"
                data-bs-toggle="collapse"
                data-bs-target="#${collapseId}"
                aria-expanded="false"
                aria-controls="${collapseId}"
              >
                <span class="d-flex align-items-center gap-2 min-w-0 pe-2">
                  <span class="material-symbols-outlined filled ${statusColor} flex-shrink-0" style="font-size: 20px;" aria-hidden="true">${statusIcon}</span>
                  <span class="text-truncate">${idx + 1}. ${escapeHtml(ans.questionText || `Question ${idx + 1}`)}</span>
                </span>
              </button>
            </h3>
            <div id="${collapseId}" class="accordion-collapse collapse" data-bs-parent="#detail-accordion">
              <div class="accordion-body pt-2 pb-3 d-flex flex-column gap-2">
                <div class="${chosenClass} rounded-3 px-3 py-2 small fw-semibold">
                  Your answer: ${escapeHtml(chosenText)}
                </div>
                <div class="small text-on-surface-variant fw-semibold px-1">
                  Correct answer: ${escapeHtml(ans.correctOption || '')}
                </div>
              </div>
            </div>
          </div>
        `;
      })
      .join('');
  }

  playAgainBtn?.addEventListener('click', () => {
    navigate(`#quiz?category=${encodeURIComponent(catId)}`);
  });
}
