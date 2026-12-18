import template from './admin-user-detail.html?raw';
import { getAvatarUrl } from '../utils/avatars.js';
import { formatAgeGroupLabel, getUserDetailWithHistory, setUserDisabled } from '../services/users.js';

export async function render(container, { query, navigate }) {
  container.innerHTML = template;

  const backBtn = container.querySelector('#user-detail-back');
  backBtn?.addEventListener('click', () => navigate('#admin/users'));

  const uid = query?.get?.('uid');
  if (!uid) {
    navigate('#admin/users');
    return;
  }

  const detail = await getUserDetailWithHistory(uid);
  if (!detail) {
    navigate('#admin/users');
    return;
  }

  const { user, stats, history } = detail;

  const avatarEl = container.querySelector('#ud-avatar');
  const nameEl = container.querySelector('#ud-name');
  const emailEl = container.querySelector('#ud-email');
  const ageEl = container.querySelector('#ud-age');
  const statusEl = container.querySelector('#ud-status');
  const switchEl = container.querySelector('#ud-enable-switch');
  const switchLabel = container.querySelector('#ud-switch-label');

  if (avatarEl) avatarEl.src = getAvatarUrl(user.avatar);
  if (nameEl) nameEl.textContent = user.name;
  if (emailEl) emailEl.textContent = user.email;
  if (ageEl) ageEl.textContent = formatAgeGroupLabel(user.ageGroup);

  const syncStatusUI = (disabled) => {
    if (statusEl) {
      statusEl.textContent = disabled ? 'Disabled' : 'Active';
      statusEl.className = `badge rounded-pill ms-1 ${disabled ? 'text-bg-danger' : 'text-bg-success'}`;
    }
    if (switchEl) switchEl.checked = !disabled;
    if (switchLabel) switchLabel.textContent = disabled ? 'Disabled' : 'Enabled';
  };

  syncStatusUI(user.disabled);

  switchEl?.addEventListener('change', async () => {
    const nextDisabled = !switchEl.checked;
    await setUserDisabled(user.uid, nextDisabled);
    syncStatusUI(nextDisabled);
  });

  const playedEl = container.querySelector('#ud-stat-played');
  const avgEl = container.querySelector('#ud-stat-avg');
  const bestEl = container.querySelector('#ud-stat-best');
  if (playedEl) playedEl.textContent = String(stats.quizzesPlayed);
  if (avgEl) avgEl.textContent = `${stats.avgScore}%`;
  if (bestEl) bestEl.textContent = `${stats.bestScore}%`;

  const historyBody = container.querySelector('#ud-history-body');
  if (historyBody) {
    if (history.length === 0) {
      historyBody.innerHTML = '<tr><td colspan="4" class="text-center text-muted py-4">No quizzes completed yet.</td></tr>';
    } else {
      historyBody.innerHTML = history
        .map((r) => {
          const score = r.score ?? 0;
          const total = r.total ?? 10;
          const time = r.time_taken ?? r.timeTaken ?? 0;
          const dateVal = r.created_at || r.createdAt;
          const dateStr = dateVal ? new Date(dateVal).toLocaleDateString() : '—';
          return `
            <tr>
              <td class="fw-semibold">${r.category || 'Quiz'}</td>
              <td><span class="badge rounded-pill text-bg-light">${score}/${total}</span></td>
              <td>${time}s</td>
              <td class="text-muted small">${dateStr}</td>
            </tr>`;
        })
        .join('');
    }
  }
}
