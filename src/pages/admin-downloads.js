import Chart from 'chart.js/auto';
import template from './admin-downloads.html?raw';
import { getDownloadsAnalytics } from '../services/downloads.js';

let barChart = null;
let donutChart = null;

function destroyCharts() {
  if (barChart) {
    barChart.destroy();
    barChart = null;
  }
  if (donutChart) {
    donutChart.destroy();
    donutChart = null;
  }
}

function renderBarChart(canvas, series) {
  if (!canvas) return;
  if (barChart) {
    barChart.destroy();
    barChart = null;
  }
  barChart = new Chart(canvas, {
    type: 'bar',
    data: {
      labels: series.map((s) => s.label),
      datasets: [
        {
          label: 'Downloads',
          data: series.map((s) => s.count),
          backgroundColor: '#6A1B9A',
          borderRadius: 8,
        },
      ],
    },
    options: {
      responsive: true,
      maintainAspectRatio: false,
      plugins: { legend: { display: false } },
      scales: {
        y: { beginAtZero: true, ticks: { precision: 0 } },
        x: { grid: { display: false } },
      },
    },
  });
}

function renderDonutChart(canvas, byPlatform) {
  if (!canvas) return;
  if (donutChart) {
    donutChart.destroy();
    donutChart = null;
  }
  donutChart = new Chart(canvas, {
    type: 'doughnut',
    data: {
      labels: ['Android', 'iOS', 'Web'],
      datasets: [
        {
          data: [byPlatform.android, byPlatform.ios, byPlatform.web],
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
        legend: { position: 'bottom', labels: { usePointStyle: true, padding: 14 } },
      },
    },
  });
}

function exportCsv(rows) {
  const header = ['Date', 'Android', 'iOS', 'Web', 'Total'];
  const lines = [
    header.join(','),
    ...rows.map((r) => [r.date, r.android, r.ios, r.web, r.total].join(',')),
  ];
  const blob = new Blob([lines.join('\n')], { type: 'text/csv;charset=utf-8;' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = 'mrbrain-downloads.csv';
  document.body.appendChild(a);
  a.click();
  a.remove();
  URL.revokeObjectURL(url);
}

export async function render(container) {
  destroyCharts();
  container.innerHTML = template;

  const totalEl = container.querySelector('#dl-stat-total');
  const monthEl = container.querySelector('#dl-stat-month');
  const todayEl = container.querySelector('#dl-stat-today');
  const barCanvas = container.querySelector('#dl-bar-chart');
  const donutCanvas = container.querySelector('#dl-donut-chart');
  const tableBody = container.querySelector('#dl-table-body');
  const exportBtn = container.querySelector('#downloads-export-btn');
  const rangeBtns = container.querySelectorAll('[data-range]');

  const analytics = await getDownloadsAnalytics();

  [totalEl, monthEl, todayEl].forEach((el) => el?.classList.remove('placeholder-glow'));
  if (totalEl) totalEl.textContent = String(analytics.total);
  if (monthEl) monthEl.textContent = String(analytics.thisMonth);
  if (todayEl) todayEl.textContent = String(analytics.today);

  renderBarChart(barCanvas, analytics.series.daily);
  renderDonutChart(donutCanvas, analytics.byPlatform);

  if (tableBody) {
    if (analytics.dailyRows.length === 0) {
      tableBody.innerHTML = '<tr><td colspan="5" class="text-center text-muted py-4">No downloads recorded yet.</td></tr>';
    } else {
      tableBody.innerHTML = analytics.dailyRows
        .map(
          (r) => `
          <tr>
            <td class="fw-semibold">${r.date}</td>
            <td>${r.android}</td>
            <td>${r.ios}</td>
            <td>${r.web}</td>
            <td class="fw-bold">${r.total}</td>
          </tr>`,
        )
        .join('');
    }
  }

  rangeBtns.forEach((btn) => {
    btn.addEventListener('click', () => {
      const range = btn.getAttribute('data-range');
      rangeBtns.forEach((b) => {
        const active = b.getAttribute('data-range') === range;
        b.classList.toggle('btn-primary', active);
        b.classList.toggle('btn-outline-primary', !active);
      });
      renderBarChart(barCanvas, analytics.series[range] || analytics.series.daily);
    });
  });

  exportBtn?.addEventListener('click', () => exportCsv(analytics.dailyRows));
}

export function destroy() {
  destroyCharts();
}
