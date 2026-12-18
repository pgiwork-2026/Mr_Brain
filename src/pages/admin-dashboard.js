import Chart from 'chart.js/auto';
import template from './admin-dashboard.html?raw';
import { getAdminDashboardMetrics } from '../services/downloads.js';

let lineChartInstance = null;
let donutChartInstance = null;

function destroyCharts() {
  if (lineChartInstance) {
    lineChartInstance.destroy();
    lineChartInstance = null;
  }
  if (donutChartInstance) {
    donutChartInstance.destroy();
    donutChartInstance = null;
  }
}

function formatRelativeTime(ms) {
  if (!ms) return '';
  const diffSec = Math.max(0, Math.floor((Date.now() - ms) / 1000));
  if (diffSec < 60) return 'Just now';
  const diffMin = Math.floor(diffSec / 60);
  if (diffMin < 60) return `${diffMin}m ago`;
  const diffHr = Math.floor(diffMin / 60);
  if (diffHr < 24) return `${diffHr}h ago`;
  const diffDay = Math.floor(diffHr / 24);
  return `${diffDay}d ago`;
}

function renderLineChart(canvas, series) {
  if (!canvas) return;
  lineChartInstance = new Chart(canvas, {
    type: 'line',
    data: {
      labels: series.map((p) => p.label),
      datasets: [
        {
          label: 'Quizzes Taken',
          data: series.map((p) => p.count),
          borderColor: '#6A1B9A',
          backgroundColor: 'rgba(30, 167, 253, 0.16)',
          pointBackgroundColor: '#FFC800',
          pointBorderColor: '#6A1B9A',
          borderWidth: 3,
          tension: 0.35,
          fill: true,
        },
      ],
    },
    options: {
      responsive: true,
      maintainAspectRatio: false,
      plugins: {
        legend: { display: false },
      },
      scales: {
        y: {
          beginAtZero: true,
          ticks: { precision: 0 },
          grid: { color: 'rgba(106, 27, 154, 0.08)' },
        },
        x: {
          ticks: { maxTicksLimit: 8 },
          grid: { display: false },
        },
      },
    },
  });
}

function renderDonutChart(canvas, platforms) {
  if (!canvas) return;
  donutChartInstance = new Chart(canvas, {
    type: 'doughnut',
    data: {
      labels: ['Android', 'iOS', 'Web'],
      datasets: [
        {
          data: [platforms.android, platforms.ios, platforms.web],
          backgroundColor: ['#3DB54A', '#1EA7FD', '#FF8FB8'],
          borderWidth: 0,
        },
      ],
    },
    options: {
      responsive: true,
      maintainAspectRatio: false,
      cutout: '66%',
      plugins: {
        legend: {
          position: 'bottom',
          labels: { usePointStyle: true, padding: 14 },
        },
      },
    },
  });
}

export async function render(container) {
  destroyCharts();
  container.innerHTML = template;

  const totalUsersEl = container.querySelector('#stat-total-users');
  const quizzesTakenEl = container.querySelector('#stat-quizzes-taken');
  const activeUsersEl = container.querySelector('#stat-active-users');
  const totalDownloadsEl = container.querySelector('#stat-total-downloads');
  const lineCanvas = container.querySelector('#quizzes-line-chart');
  const donutWrap = container.querySelector('#downloads-chart-wrap');
  const donutCanvas = container.querySelector('#downloads-donut-chart');
  const downloadsEmpty = container.querySelector('#downloads-empty');
  const activityList = container.querySelector('#recent-activity-list');
  const activityEmpty = container.querySelector('#recent-activity-empty');
  const refreshBtn = container.querySelector('#admin-dash-refresh');

  const loadDashboard = async () => {
    destroyCharts();
    try {
      const metrics = await getAdminDashboardMetrics();

      [totalUsersEl, quizzesTakenEl, activeUsersEl, totalDownloadsEl].forEach((el) => {
        el?.classList.remove('placeholder-glow');
      });

      if (totalUsersEl) totalUsersEl.textContent = String(metrics.totalUsers);
      if (quizzesTakenEl) quizzesTakenEl.textContent = String(metrics.quizzesTaken);
      if (activeUsersEl) activeUsersEl.textContent = String(metrics.activeUsers7d);
      if (totalDownloadsEl) totalDownloadsEl.textContent = String(metrics.totalDownloads);

      renderLineChart(lineCanvas, metrics.quizzesPerDay30d);

      if (metrics.totalDownloads === 0) {
        donutWrap?.classList.add('d-none');
        downloadsEmpty?.classList.remove('d-none');
      } else {
        donutWrap?.classList.remove('d-none');
        downloadsEmpty?.classList.add('d-none');
        renderDonutChart(donutCanvas, metrics.downloadsByPlatform);
      }

      if (activityList) {
        if (metrics.recentActivity.length === 0) {
          activityList.innerHTML = '';
          activityEmpty?.classList.remove('d-none');
        } else {
          activityEmpty?.classList.add('d-none');
          activityList.innerHTML = metrics.recentActivity
            .map((item) => {
              const isQuiz = item.type === 'quiz';
              const icon = isQuiz ? 'quiz' : 'person_add';
              const badgeColor = isQuiz ? '#1EA7FD' : '#3DB54A';
              return `
                <li class="list-group-item px-0 d-flex align-items-center justify-content-between gap-3">
                  <div class="d-flex align-items-center gap-3 min-w-0">
                    <span class="rounded-circle d-inline-flex align-items-center justify-content-center flex-shrink-0"
                          style="width: 38px; height: 38px; background: ${badgeColor}20; color: ${badgeColor};">
                      <span class="material-symbols-outlined fs-5" aria-hidden="true">${icon}</span>
                    </span>
                    <div class="min-w-0">
                      <div class="fw-semibold text-truncate">${item.title}</div>
                      <div class="text-muted small text-truncate">${item.subtitle}</div>
                    </div>
                  </div>
                  <span class="text-muted small flex-shrink-0">${formatRelativeTime(item.timestamp)}</span>
                </li>
              `;
            })
            .join('');
        }
      }
    } catch {
      [totalUsersEl, quizzesTakenEl, activeUsersEl, totalDownloadsEl].forEach((el) => {
        if (el) {
          el.classList.remove('placeholder-glow');
          el.textContent = '0';
        }
      });
    }
  };

  refreshBtn?.addEventListener('click', loadDashboard);
  await loadDashboard();
}

export function destroy() {
  destroyCharts();
}
