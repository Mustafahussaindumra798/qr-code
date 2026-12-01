/**
 * Analytics Engine & Dedicated Analytics View powered by Chart.js
 * Uses real LocalStorage design records & timestamps.
 */

import { getQrTypeMeta, QR_TYPES } from './qr-types.js';
import { getDesigns, getNotifications, getStorageUsage } from './storage.js';
import { animateCountUp, escapeHtml, formatDate, refreshIcons } from './utils.js';

const chartInstances = new WeakMap();

const TYPE_COLORS = {
  url: '#8B5CF6',
  text: '#3B82F6',
  wifi: '#22D3EE',
  vcard: '#10B981',
  email: '#EC4899',
  phone: '#F59E0B',
  sms: '#A855F7',
};

function destroyExistingChart(canvas) {
  if (!canvas) return;
  const prev = chartInstances.get(canvas);
  if (prev) {
    prev.destroy();
    chartInstances.delete(canvas);
  }
}

function getLast7DaysBuckets(designs) {
  const days = [];
  const counts = [];
  const now = new Date();

  for (let i = 6; i >= 0; i--) {
    const d = new Date(now);
    d.setDate(now.getDate() - i);
    const key = d.toISOString().slice(0, 10);
    const label = new Intl.DateTimeFormat(undefined, { month: 'short', day: 'numeric' }).format(d);
    days.push({ key, label });
    counts.push(0);
  }

  designs.forEach((design) => {
    const dayKey = (design.createdAt || '').slice(0, 10);
    const idx = days.findIndex((d) => d.key === dayKey);
    if (idx !== -1) counts[idx] += 1;
  });

  const isDemo = designs.length === 0;
  return {
    labels: days.map((d) => d.label),
    data: isDemo ? [1, 2, 1, 3, 2, 4, 3] : counts,
    isDemo,
  };
}

/**
 * Render the 3 Chart.js visualizations onto provided canvas elements.
 */
export function renderAnalyticsCharts({ lineCanvas, doughnutCanvas, barCanvas, centerTotalEl }) {
  if (typeof window.Chart !== 'function') return { isDemo: true };

  const designs = getDesigns();
  const isLight = document.documentElement.classList.contains('light');
  const tickColor = isLight ? '#64748B' : '#A1AAB9';
  const gridColor = isLight ? 'rgba(15, 23, 42, 0.07)' : 'rgba(255, 255, 255, 0.06)';

  // 1. QR Creation Activity (Area Line Chart)
  const activity = getLast7DaysBuckets(designs);
  if (lineCanvas) {
    destroyExistingChart(lineCanvas);
    const ctx = lineCanvas.getContext('2d');
    const grad = ctx.createLinearGradient(0, 0, 0, 220);
    grad.addColorStop(0, activity.isDemo ? 'rgba(139, 92, 246, 0.22)' : 'rgba(139, 92, 246, 0.42)');
    grad.addColorStop(1, 'rgba(59, 130, 246, 0.02)');

    const lineChart = new window.Chart(ctx, {
      type: 'line',
      data: {
        labels: activity.labels,
        datasets: [
          {
            label: activity.isDemo ? 'Demo Preview' : 'QR Designs Created',
            data: activity.data,
            borderColor: activity.isDemo ? 'rgba(139, 92, 246, 0.55)' : '#8B5CF6',
            borderDash: activity.isDemo ? [5, 5] : [],
            backgroundColor: grad,
            fill: true,
            tension: 0.4,
            pointRadius: 3.5,
            pointHoverRadius: 6,
            pointBackgroundColor: '#22D3EE',
            borderWidth: 2.5,
          },
        ],
      },
      options: {
        responsive: true,
        maintainAspectRatio: false,
        plugins: {
          legend: { display: false },
          tooltip: {
            backgroundColor: '#0E1220',
            borderColor: '#283449',
            borderWidth: 1,
            padding: 10,
          },
        },
        scales: {
          x: {
            grid: { display: false },
            ticks: { color: tickColor, font: { size: 11 } },
          },
          y: {
            beginAtZero: true,
            ticks: { color: tickColor, stepSize: 1, font: { size: 11 } },
            grid: { color: gridColor },
          },
        },
      },
    });
    chartInstances.set(lineCanvas, lineChart);
  }

  // 2. QR Type Distribution (Doughnut Chart)
  const countsByType = QR_TYPES.map((t) => ({
    id: t.id,
    label: t.label,
    count: designs.filter((d) => d.type === t.id).length,
    color: TYPE_COLORS[t.id] || '#8B5CF6',
  }));

  if (centerTotalEl) {
    centerTotalEl.textContent = String(designs.length);
  }

  if (doughnutCanvas) {
    destroyExistingChart(doughnutCanvas);
    const hasAny = designs.length > 0;
    const doughnutChart = new window.Chart(doughnutCanvas.getContext('2d'), {
      type: 'doughnut',
      data: {
        labels: hasAny ? countsByType.map((c) => c.label) : ['No Saved Designs'],
        datasets: [
          {
            data: hasAny ? countsByType.map((c) => c.count) : [1],
            backgroundColor: hasAny ? countsByType.map((c) => c.color) : ['rgba(100, 116, 139, 0.22)'],
            borderWidth: 0,
            hoverOffset: 5,
          },
        ],
      },
      options: {
        responsive: true,
        maintainAspectRatio: false,
        cutout: '72%',
        plugins: {
          legend: {
            position: 'bottom',
            labels: {
              color: tickColor,
              boxWidth: 10,
              boxHeight: 10,
              padding: 12,
              font: { size: 11 },
            },
          },
        },
      },
    });
    chartInstances.set(doughnutCanvas, doughnutChart);
  }

  // 3. Design Activity by Format (Compact Bar Chart)
  if (barCanvas) {
    destroyExistingChart(barCanvas);
    const barChart = new window.Chart(barCanvas.getContext('2d'), {
      type: 'bar',
      data: {
        labels: countsByType.map((c) => c.label),
        datasets: [
          {
            label: 'Saved Designs',
            data: countsByType.map((c) => c.count),
            backgroundColor: countsByType.map((c) => c.color),
            borderRadius: 6,
            maxBarThickness: 28,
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
          x: {
            grid: { display: false },
            ticks: { color: tickColor, font: { size: 11 } },
          },
          y: {
            beginAtZero: true,
            ticks: { color: tickColor, stepSize: 1, font: { size: 11 } },
            grid: { color: gridColor },
          },
        },
      },
    });
    chartInstances.set(barCanvas, barChart);
  }

  return { isDemo: activity.isDemo };
}

/**
 * Dedicated Analytics View (#analytics)
 */
export function renderAnalyticsView(container, { onCreateNew }) {
  if (!container) return;

  const designs = getDesigns();
  const notifications = getNotifications();
  const storage = getStorageUsage();

  const typeCounts = {};
  designs.forEach((d) => {
    typeCounts[d.type] = (typeCounts[d.type] || 0) + 1;
  });
  const topEntry = Object.entries(typeCounts).sort((a, b) => b[1] - a[1])[0];
  const topLabel = topEntry ? getQrTypeMeta(topEntry[0]).label : 'None';

  container.innerHTML = `
    <div class="page-section-header">
      <div>
        <h2>Workspace Analytics</h2>
        <p>Client-side insights derived from your LocalStorage designs. Remote scan tracking is not active in offline mode.</p>
      </div>
      <button type="button" class="btn btn-primary btn-sm" id="analytics-create-btn">
        <i data-lucide="plus"></i>
        <span>Create QR</span>
      </button>
    </div>

    <div class="stats-grid">
      <div class="stat-card grad-purple-blue stagger-item">
        <div>
          <div class="stat-label">Total Saved Designs</div>
          <div class="stat-value" data-count-up="${designs.length}">0</div>
          <div class="stat-sub">Real LocalStorage records</div>
        </div>
        <div class="stat-icon-grad grad-pb"><i data-lucide="folders"></i></div>
      </div>

      <div class="stat-card grad-blue-cyan stagger-item">
        <div>
          <div class="stat-label">Formats Used</div>
          <div class="stat-value" data-count-up="${Object.keys(typeCounts).length}">0</div>
          <div class="stat-sub">Of ${QR_TYPES.length} supported types</div>
        </div>
        <div class="stat-icon-grad grad-bc"><i data-lucide="layers"></i></div>
      </div>

      <div class="stat-card grad-pink-purple stagger-item">
        <div>
          <div class="stat-label">Top Format</div>
          <div class="stat-value" style="font-size:21px;">${escapeHtml(topLabel)}</div>
          <div class="stat-sub">${topEntry ? `${topEntry[1]} saved design(s)` : 'Save a QR to see top format'}</div>
        </div>
        <div class="stat-icon-grad grad-pp"><i data-lucide="sparkles"></i></div>
      </div>

      <div class="stat-card grad-emerald-cyan stagger-item">
        <div>
          <div class="stat-label">Storage Footprint</div>
          <div class="stat-value">${storage.kb} KB</div>
          <div class="stat-sub">${storage.percent}% of 5 MB quota</div>
        </div>
        <div class="stat-icon-grad grad-ec"><i data-lucide="hard-drive"></i></div>
      </div>
    </div>

    <div class="analytics-charts-grid">
      <div class="card chart-card chart-span-2">
        <div class="card-header">
          <div>
            <h3 class="card-title">QR Creation Activity</h3>
            <p class="card-desc">7-day design creation timeline</p>
          </div>
          <span class="badge ${designs.length === 0 ? 'badge-purple' : 'badge-cyan'}" id="analytics-line-badge">
            ${designs.length === 0 ? 'Demo Preview' : 'Live Local Data'}
          </span>
        </div>
        <div class="card-body">
          <div class="chart-wrap">
            <canvas id="analytics-line-chart"></canvas>
          </div>
        </div>
      </div>

      <div class="card chart-card">
        <div class="card-header">
          <div>
            <h3 class="card-title">QR Type Distribution</h3>
            <p class="card-desc">Share across formats</p>
          </div>
        </div>
        <div class="card-body">
          <div class="chart-wrap doughnut-wrap">
            <canvas id="analytics-doughnut-chart"></canvas>
            <div class="doughnut-center">
              <strong id="analytics-doughnut-total">${designs.length}</strong>
              <span>Total</span>
            </div>
          </div>
        </div>
      </div>
    </div>

    <div class="dashboard-split" style="margin-top: 20px;">
      <div class="card chart-card">
        <div class="card-header">
          <div>
            <h3 class="card-title">Design Activity by Category</h3>
            <p class="card-desc">Saved QR count per payload type</p>
          </div>
        </div>
        <div class="card-body">
          <div class="chart-wrap" style="height:220px;">
            <canvas id="analytics-bar-chart"></canvas>
          </div>
        </div>
      </div>

      <div class="card">
        <div class="card-header">
          <div>
            <h3 class="card-title">Recent Activity</h3>
            <p class="card-desc">Latest workspace events</p>
          </div>
        </div>
        <div class="card-body">
          ${notifications.length === 0 ? `
            <div class="empty-state" style="padding: 28px 12px;">
              <div class="empty-icon"><i data-lucide="activity"></i></div>
              <h4 class="empty-title">No activity recorded yet</h4>
              <p class="empty-desc">Save or export a QR code to populate your local event timeline.</p>
            </div>
          ` : `
            <div class="activity-timeline">
              ${notifications.slice(0, 6).map((n) => `
                <div class="timeline-item">
                  <span class="timeline-dot"></span>
                  <div>
                    <div class="timeline-text">${escapeHtml(n.message)}</div>
                    <div class="timeline-time">${formatDate(n.time)}</div>
                  </div>
                </div>
              `).join('')}
            </div>
          `}
        </div>
      </div>
    </div>
  `;

  refreshIcons(container);
  container.querySelectorAll('[data-count-up]').forEach((el) => animateCountUp(el, el.dataset.countUp));
  container.querySelector('#analytics-create-btn')?.addEventListener('click', onCreateNew);

  renderAnalyticsCharts({
    lineCanvas: container.querySelector('#analytics-line-chart'),
    doughnutCanvas: container.querySelector('#analytics-doughnut-chart'),
    barCanvas: container.querySelector('#analytics-bar-chart'),
    centerTotalEl: container.querySelector('#analytics-doughnut-total'),
  });
}
