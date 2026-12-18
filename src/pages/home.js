import template from './home.html?raw';
import logoUrl from '../assets/logo.png';
import { resolveAvatarUrl } from '../assets/avatars.js';
import { renderCategoryGrid } from '../components/cards.js';
import { refreshUserProfile } from '../services/auth.js';
import { getCategories, getUnfinishedQuiz } from '../services/quiz.js';
import { computeStars, getLatestResult, getScoreEncouragement } from '../services/history.js';

function renderStars(starsEl, earnedCount) {
  if (!starsEl) return;
  starsEl.setAttribute('aria-label', `${earnedCount} gold ${earnedCount === 1 ? 'star' : 'stars'} earned`);
  starsEl.innerHTML = [0, 1, 2]
    .map((idx) => {
      const isEarned = idx < earnedCount;
      const cls = isEarned ? 'material-symbols-outlined filled text-warning' : 'material-symbols-outlined mr-star-empty';
      return `<span class="${cls}" style="font-size: 22px;" aria-hidden="true">star</span>`;
    })
    .join('');
}

export async function render(container, { session, redirectedFrom, navigate }) {
  container.innerHTML = template;

  const logoImg = container.querySelector('#home-logo-img');
  const heroMascotImg = container.querySelector('#home-hero-mascot-img');
  const avatarImg = container.querySelector('#home-avatar-img');
  const greetingEl = container.querySelector('#home-greeting');
  const noticeEl = container.querySelector('#guard-notice');
  const startQuizBtn = container.querySelector('#home-start-quiz-btn');
  const continueSection = container.querySelector('#continue-quiz-section');
  const continueLink = container.querySelector('#continue-quiz-link');
  const continueCount = container.querySelector('#continue-quiz-count');
  const continueProgressbar = container.querySelector('#continue-quiz-progressbar');
  const continueFill = container.querySelector('#continue-quiz-progress-fill');
  const topicsCountEl = container.querySelector('#home-topics-count');
  const categoriesGrid = container.querySelector('#home-categories-grid');
  const latestScoreValue = container.querySelector('#latest-score-value');
  const latestScoreSubtitle = container.querySelector('#latest-score-subtitle');
  const latestScoreStars = container.querySelector('#latest-score-stars');

  if (logoImg) logoImg.src = logoUrl;
  if (heroMascotImg) heroMascotImg.src = logoUrl;

  if (noticeEl && redirectedFrom && redirectedFrom.startsWith('admin')) {
    noticeEl.textContent = `Access blocked: public accounts cannot open #${redirectedFrom}.`;
    noticeEl.classList.remove('d-none');
  }

  const applyProfile = (profile) => {
    const childName = profile?.name || 'Explorer';
    if (greetingEl) greetingEl.textContent = `Hi, ${childName}!`;
    if (avatarImg) {
      avatarImg.src = resolveAvatarUrl(profile?.avatar);
      avatarImg.alt = `${childName}'s avatar`;
    }
  };
  applyProfile(session);

  const unfinished = getUnfinishedQuiz(session?.uid);
  if (unfinished && continueSection) {
    const pct = Math.round((unfinished.answeredCount / unfinished.totalQuestions) * 100);
    continueSection.classList.remove('d-none');
    if (continueCount) {
      continueCount.textContent = `${unfinished.answeredCount}/${unfinished.totalQuestions}`;
    }
    if (continueProgressbar) {
      continueProgressbar.setAttribute('aria-valuenow', String(pct));
    }
    if (continueFill) {
      continueFill.style.width = `${pct}%`;
    }
    const resumeHref = `#quiz?category=${encodeURIComponent(unfinished.categoryId)}&resume=1`;
    if (continueLink) {
      continueLink.setAttribute('href', resumeHref);
      continueLink.addEventListener('click', (event) => {
        event.preventDefault();
        navigate(resumeHref);
      });
    }
  }

  let categories = [];
  if (categoriesGrid) {
    categoriesGrid.innerHTML = `
      <div class="col-12">
        <div class="text-center py-3 small text-on-surface-variant">Loading quiz topics...</div>
      </div>
    `;
  }

  const [freshProfile, loadedCategories, latestResult] = await Promise.all([
    refreshUserProfile().catch(() => session),
    getCategories().catch(() => []),
    getLatestResult(session?.uid).catch(() => null),
  ]);

  if (freshProfile) {
    applyProfile(freshProfile);
  }

  categories = loadedCategories;
  if (topicsCountEl) {
    topicsCountEl.textContent = `${categories.length} ${categories.length === 1 ? 'Topic' : 'Topics'}`;
  }
  if (categoriesGrid) {
    renderCategoryGrid(categoriesGrid, categories, (catId) => {
      navigate(`#quiz?category=${encodeURIComponent(catId)}`);
    });
  }

  startQuizBtn?.addEventListener('click', () => {
    const targetCategory = unfinished?.categoryId || categories[0]?.id || 'animals';
    const resumeFlag = unfinished ? '&resume=1' : '';
    navigate(`#quiz?category=${encodeURIComponent(targetCategory)}${resumeFlag}`);
  });

  if (latestResult) {
    const score = Number(latestResult.score) || 0;
    const total = Number(latestResult.total) || 10;
    const stars = typeof latestResult.stars === 'number'
      ? latestResult.stars
      : computeStars(score, total);
    const label = latestResult.categoryName || 'Quiz';
    const encouragement = getScoreEncouragement(score, total);

    if (latestScoreValue) latestScoreValue.textContent = `${score}/${total}`;
    if (latestScoreSubtitle) latestScoreSubtitle.textContent = `${label} • ${encouragement}`;
    renderStars(latestScoreStars, stars);
  } else {
    if (latestScoreValue) latestScoreValue.textContent = '--/10';
    if (latestScoreSubtitle) latestScoreSubtitle.textContent = 'No quizzes yet • Pick a topic to start!';
    renderStars(latestScoreStars, 0);
  }
}
