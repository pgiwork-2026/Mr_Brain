import template from './profile.html?raw';
import { resolveAvatarUrl } from '../assets/avatars.js';
import { refreshUserProfile } from '../services/auth.js';
import { getUserHistory } from '../services/history.js';
import { formatAgeGroupLabel } from '../services/users.js';
import { showToast } from '../components/toasts.js';

export function computeProfileStats(results) {
  const list = Array.isArray(results) ? results : [];
  const played = list.length;
  if (played === 0) {
    return { played: 0, averagePercent: 0, bestLabel: '0/10' };
  }

  let pctSum = 0;
  let bestRatio = -1;
  let bestLabel = '0/10';

  for (const item of list) {
    const score = Number(item.score) || 0;
    const total = Math.max(1, Number(item.total) || 10);
    const ratio = score / total;
    pctSum += ratio * 100;
    if (ratio > bestRatio) {
      bestRatio = ratio;
      bestLabel = `${score}/${total}`;
    }
  }

  return {
    played,
    averagePercent: Math.round(pctSum / played),
    bestLabel,
  };
}

export async function render(container, { session, navigate, logout }) {
  container.innerHTML = template;

  const avatarImg = container.querySelector('#profile-avatar-img');
  const editAvatarBtn = container.querySelector('#profile-edit-avatar-btn');
  const nameEl = container.querySelector('#profile-name');
  const ageBadgeEl = container.querySelector('#profile-age-badge');
  const playedEl = container.querySelector('#stat-quizzes-played');
  const avgEl = container.querySelector('#stat-average-score');
  const bestEl = container.querySelector('#stat-best-score');
  const helpBtn = container.querySelector('#profile-help-btn');
  const logoutBtn = container.querySelector('#public-logout-btn');

  const applyProfile = (profile) => {
    const name = profile?.name || 'Explorer';
    if (nameEl) nameEl.textContent = name;
    if (ageBadgeEl) ageBadgeEl.textContent = formatAgeGroupLabel(profile?.ageGroup);
    if (avatarImg) {
      avatarImg.src = resolveAvatarUrl(profile?.avatar);
      avatarImg.alt = `${name}'s profile avatar`;
    }
  };
  applyProfile(session);

  editAvatarBtn?.addEventListener('click', () => {
    navigate('#edit-profile');
  });

  helpBtn?.addEventListener('click', () => {
    showToast({
      message: 'Pick a topic on Home, answer 10 fun questions, and collect gold stars!',
      variant: 'info',
    });
  });

  logoutBtn?.addEventListener('click', () => {
    logout();
  });

  const [freshProfile, results] = await Promise.all([
    refreshUserProfile().catch(() => session),
    getUserHistory(session?.uid).catch(() => []),
  ]);

  if (freshProfile) {
    applyProfile(freshProfile);
  }

  const stats = computeProfileStats(results);
  if (playedEl) playedEl.textContent = String(stats.played);
  if (avgEl) avgEl.textContent = `${stats.averagePercent}%`;
  if (bestEl) bestEl.textContent = stats.bestLabel;
}
