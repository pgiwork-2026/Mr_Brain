import template from './quiz-result.html?raw';
import resultMascotUrl from '../assets/result-mascot.png';
import { computeStars, formatDurationMMSS, getLatestResult } from '../services/history.js';

export async function render(container, { session, query, navigate }) {
  container.innerHTML = template;

  const mascotImg = container.querySelector('#result-mascot-img');
  if (mascotImg) mascotImg.src = resultMascotUrl;

  let result = null;
  try {
    const raw = sessionStorage.getItem('mrbrain_last_result');
    if (raw) result = JSON.parse(raw);
  } catch {
    result = null;
  }

  if (!result && session?.uid) {
    result = await getLatestResult(session.uid).catch(() => null);
  }

  const categoryId = query?.get('category') || result?.category || result?.categoryId || 'animals';
  const categoryName = result?.categoryName || categoryId;
  const score = Number(result?.score) || 0;
  const total = Number(result?.total) || 10;
  const wrong = Math.max(0, total - score);
  const timeTaken = Number(result?.timeTaken ?? result?.elapsedSeconds) || 0;
  const stars = computeStars(score);
  const childName = session?.name || 'Explorer';

  const badgeText = container.querySelector('#result-badge-text');
  const scoreEl = container.querySelector('#result-score');
  const starsEl = container.querySelector('#result-stars');
  const headingEl = container.querySelector('#result-heading');
  const subtitleEl = container.querySelector('#result-subtitle');
  const correctEl = container.querySelector('#result-correct-count');
  const wrongEl = container.querySelector('#result-wrong-count');
  const timeEl = container.querySelector('#result-time-taken');
  const playAgainBtn = container.querySelector('#result-play-again-btn');
  const reviewBtn = container.querySelector('#result-review-btn');

  if (badgeText) badgeText.textContent = `${categoryName} Quiz Complete`;
  if (scoreEl) scoreEl.textContent = `${score} / ${total}`;
  if (correctEl) correctEl.textContent = String(score);
  if (wrongEl) wrongEl.textContent = String(wrong);
  if (timeEl) timeEl.textContent = formatDurationMMSS(timeTaken);

  if (starsEl) {
    starsEl.setAttribute('aria-label', `${stars} gold ${stars === 1 ? 'star' : 'stars'} earned`);
    starsEl.innerHTML = [0, 1, 2]
      .map((idx) => {
        const earned = idx < stars;
        const cls = earned ? 'material-symbols-outlined filled text-warning' : 'material-symbols-outlined mr-star-empty';
        return `<span class="${cls}" style="font-size: 32px;" aria-hidden="true">star</span>`;
      })
      .join('');
  }

  if (headingEl) {
    const titlePrefix = stars === 3 ? 'Great job' : stars === 2 ? 'Nice try' : 'Keep going';
    headingEl.textContent = `${titlePrefix}, ${childName}!`;
  }
  if (subtitleEl) {
    subtitleEl.textContent = stars > 0
      ? `You earned ${stars} gold ${stars === 1 ? 'star' : 'stars'} in ${categoryName}!`
      : `Finish with 3 or more correct in ${categoryName} to earn a gold star!`;
  }

  playAgainBtn?.addEventListener('click', () => {
    navigate(`#quiz?category=${encodeURIComponent(categoryId)}`);
  });

  reviewBtn?.addEventListener('click', () => {
    if (result?.id) {
      navigate(`#history-detail?id=${encodeURIComponent(result.id)}`);
    } else {
      navigate('#history');
    }
  });
}
