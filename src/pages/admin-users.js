import template from './admin-users.html?raw';
import { getAvatarUrl } from '../utils/avatars.js';
import { formatAgeGroupLabel, listPublicUsersWithStats, setUserDisabled } from '../services/users.js';

const PAGE_SIZE = 10;

export async function render(container, { navigate }) {
  container.innerHTML = template;

  const countBadge = container.querySelector('#users-count-badge');
  const searchInput = container.querySelector('#users-search');
  const statusFilter = container.querySelector('#users-status-filter');
  const dateFilter = container.querySelector('#users-date-filter');
  const tableBody = container.querySelector('#users-table-body');
  const mobileList = container.querySelector('#users-mobile-list');
  const pageInfo = container.querySelector('#users-page-info');
  const paginationEl = container.querySelector('#users-pagination');

  let allUsers = await listPublicUsersWithStats();
  let currentPage = 1;

  const getFiltered = () => {
    const q = String(searchInput?.value || '').trim().toLowerCase();
    const status = statusFilter?.value || 'all';
    const dateVal = dateFilter?.value || '';

    return allUsers.filter((u) => {
      if (q && !u.name.toLowerCase().includes(q) && !u.email.toLowerCase().includes(q)) return false;
      if (status === 'active' && u.disabled) return false;
      if (status === 'disabled' && !u.disabled) return false;
      if (dateVal && u.joinedDate !== dateVal) return false;
      return true;
    });
  };

  const renderList = () => {
    const filtered = getFiltered();
    const totalPages = Math.max(1, Math.ceil(filtered.length / PAGE_SIZE));
    if (currentPage > totalPages) currentPage = totalPages;

    const start = (currentPage - 1) * PAGE_SIZE;
    const pageRows = filtered.slice(start, start + PAGE_SIZE);

    if (countBadge) countBadge.textContent = `${filtered.length} user${filtered.length === 1 ? '' : 's'}`;
    if (pageInfo) {
      pageInfo.textContent = filtered.length
        ? `Showing ${start + 1}–${Math.min(start + PAGE_SIZE, filtered.length)} of ${filtered.length}`
        : 'No matching users';
    }

    if (tableBody) {
      tableBody.innerHTML = pageRows.length
        ? pageRows
            .map(
              (u) => `
            <tr>
              <td>
                <div class="d-flex align-items-center gap-2">
                  <img src="${getAvatarUrl(u.avatar)}" alt="" class="rounded-circle" width="36" height="36" style="object-fit: cover;" />
                  <span class="fw-semibold">${u.name}</span>
                </div>
              </td>
              <td class="text-muted small">${u.email}</td>
              <td>${formatAgeGroupLabel(u.ageGroup)}</td>
              <td class="small">${u.joinedDate}</td>
              <td><span class="badge rounded-pill text-bg-light">${u.quizzesPlayed}</span></td>
              <td>
                <span class="badge rounded-pill ${u.disabled ? 'text-bg-danger' : 'text-bg-success'}">
                  ${u.disabled ? 'Disabled' : 'Active'}
                </span>
              </td>
              <td class="text-end">
                <div class="d-inline-flex align-items-center gap-2">
                  <div class="form-check form-switch mb-0">
                    <input class="form-check-input user-toggle" type="checkbox" role="switch" data-uid="${u.uid}" ${u.disabled ? '' : 'checked'} aria-label="Enable or disable ${u.name}" />
                  </div>
                  <button type="button" class="btn btn-sm btn-outline-primary rounded-pill view-user-btn" data-uid="${u.uid}">View</button>
                </div>
              </td>
            </tr>`,
            )
            .join('')
        : '<tr><td colspan="7" class="text-center text-muted py-4">No users found.</td></tr>';
    }

    if (mobileList) {
      mobileList.innerHTML = pageRows.length
        ? pageRows
            .map(
              (u) => `
            <div class="card border-0 shadow-sm rounded-4">
              <div class="card-body">
                <div class="d-flex align-items-center justify-content-between mb-2">
                  <div class="d-flex align-items-center gap-2">
                    <img src="${getAvatarUrl(u.avatar)}" alt="" class="rounded-circle" width="40" height="40" style="object-fit: cover;" />
                    <div>
                      <div class="fw-bold">${u.name}</div>
                      <div class="text-muted small">${u.email}</div>
                    </div>
                  </div>
                  <span class="badge rounded-pill ${u.disabled ? 'text-bg-danger' : 'text-bg-success'}">${u.disabled ? 'Disabled' : 'Active'}</span>
                </div>
                <div class="d-flex justify-content-between align-items-center small text-muted mb-2">
                  <span>${formatAgeGroupLabel(u.ageGroup)} • Joined ${u.joinedDate}</span>
                  <span>${u.quizzesPlayed} quizzes</span>
                </div>
                <div class="d-flex justify-content-between align-items-center">
                  <div class="form-check form-switch mb-0">
                    <input class="form-check-input user-toggle" type="checkbox" role="switch" data-uid="${u.uid}" ${u.disabled ? '' : 'checked'} />
                    <label class="form-check-label small">${u.disabled ? 'Disabled' : 'Enabled'}</label>
                  </div>
                  <button type="button" class="btn btn-sm btn-outline-primary rounded-pill view-user-btn" data-uid="${u.uid}">View Detail</button>
                </div>
              </div>
            </div>`,
            )
            .join('')
        : '<div class="text-center text-muted py-4">No users found.</div>';
    }

    if (paginationEl) {
      let html = '';
      for (let p = 1; p <= totalPages; p += 1) {
        html += `<li class="page-item ${p === currentPage ? 'active' : ''}"><button class="page-link" type="button" data-page="${p}">${p}</button></li>`;
      }
      paginationEl.innerHTML = html;
      paginationEl.querySelectorAll('[data-page]').forEach((btn) => {
        btn.addEventListener('click', () => {
          currentPage = Number(btn.getAttribute('data-page')) || 1;
          renderList();
        });
      });
    }

    container.querySelectorAll('.user-toggle').forEach((sw) => {
      sw.addEventListener('change', async () => {
        const uid = sw.getAttribute('data-uid');
        const nextDisabled = !sw.checked;
        await setUserDisabled(uid, nextDisabled);
        allUsers = allUsers.map((u) => (u.uid === uid ? { ...u, disabled: nextDisabled } : u));
        renderList();
      });
    });

    container.querySelectorAll('.view-user-btn').forEach((btn) => {
      btn.addEventListener('click', () => {
        const uid = btn.getAttribute('data-uid');
        navigate(`#admin/user-detail?uid=${encodeURIComponent(uid)}`);
      });
    });
  };

  [searchInput, statusFilter, dateFilter].forEach((el) => {
    el?.addEventListener('input', () => {
      currentPage = 1;
      renderList();
    });
    el?.addEventListener('change', () => {
      currentPage = 1;
      renderList();
    });
  });

  renderList();
}
