import { copyToClipboard, escapeHtml, formatDateTime, getAnalytics } from '../api.js';
import { renderBreakdownList, renderDailyBarChart } from '../components/chart.js';
import { openQrModal } from '../components/modals.js';
import { showToast } from '../components/toast.js';

export async function renderAnalyticsView(root, linkId) {
  let currentRange = '7d';

  root.innerHTML = `
    <div class="page-header">
      <a class="btn btn-sm" href="#links">← Quay lại danh sách</a>
    </div>
    <div id="analytics-body">
      <div class="panel">
        <div class="skeleton-block"></div>
        <div class="skeleton-block"></div>
        <div class="skeleton-block"></div>
      </div>
    </div>
  `;

  const body = root.querySelector('#analytics-body');

  async function load(range) {
    currentRange = range;
    try {
      const data = await getAnalytics(linkId, range);
      const { link, summary, daily, referrers, devices, browsers, recent_clicks: recentClicks } = data;
      const statusClass = link.is_active ? 'status-active' : 'status-paused';
      const statusLabel = link.is_active ? 'Đang bật' : 'Đang tắt';

      body.innerHTML = `
        <section class="panel analytics-header-card">
          <div class="analytics-meta">
            <div class="analytics-title-row">
              <h1 class="page-title">${escapeHtml(link.title || `/${link.code}`)}</h1>
              <span class="status-badge status-badge-static ${statusClass}">${statusLabel}</span>
            </div>
            <div class="short-url-cell">
              <a class="short-url-link" href="${escapeHtml(link.short_url)}" target="_blank" rel="noopener noreferrer">${escapeHtml(link.short_url)}</a>
            </div>
            <a class="link-cell-url" style="max-width: 100%;" href="${escapeHtml(link.original_url)}" target="_blank" rel="noopener noreferrer">${escapeHtml(link.original_url)}</a>
          </div>

          <div class="analytics-actions">
            <button type="button" class="btn" id="analytics-copy-btn">Sao chép link</button>
            <button type="button" class="btn btn-primary" id="analytics-qr-btn">Mã QR</button>
            <button type="button" class="btn" id="analytics-refresh-btn">Làm mới</button>
          </div>
        </section>

        <div class="metrics-grid metrics-grid-4">
          <div class="metric-card">
            <p class="metric-label">Lượt trong kỳ</p>
            <p class="metric-value">${summary.clicks_in_range}</p>
          </div>
          <div class="metric-card">
            <p class="metric-label">Tổng toàn thời gian</p>
            <p class="metric-value">${summary.total_clicks_all_time}</p>
          </div>
          <div class="metric-card">
            <p class="metric-label">Hôm nay</p>
            <p class="metric-value">${summary.clicks_today}</p>
          </div>
          <div class="metric-card">
            <p class="metric-label">Thiết bị chính</p>
            <p class="metric-value metric-value-sm">${escapeHtml(summary.top_device)}</p>
          </div>
        </div>

        <section class="panel">
          <div class="range-row">
            <h2 class="panel-title">Lượt truy cập theo ngày</h2>
            <div class="filter-group" role="group" aria-label="Chọn khoảng thời gian">
              <button type="button" class="filter-pill" data-range="7d" aria-pressed="${currentRange === '7d'}">7 ngày</button>
              <button type="button" class="filter-pill" data-range="30d" aria-pressed="${currentRange === '30d'}">30 ngày</button>
              <button type="button" class="filter-pill" data-range="all" aria-pressed="${currentRange === 'all'}">Toàn bộ</button>
            </div>
          </div>
          <div id="daily-chart-slot"></div>
        </section>

        <div class="breakdown-grid">
          <section class="panel">
            <h2 class="panel-title" style="margin-bottom: 1rem;">Nguồn truy cập</h2>
            <div id="referrer-slot"></div>
          </section>
          <section class="panel">
            <h2 class="panel-title" style="margin-bottom: 1rem;">Thiết bị</h2>
            <div id="device-slot"></div>
          </section>
          <section class="panel">
            <h2 class="panel-title" style="margin-bottom: 1rem;">Trình duyệt</h2>
            <div id="browser-slot"></div>
          </section>
        </div>

        <section class="panel">
          <h2 class="panel-title" style="margin-bottom: 1rem;">20 lượt truy cập gần nhất</h2>
          <div id="recent-clicks-slot"></div>
        </section>
      `;

      body.querySelector('#daily-chart-slot').appendChild(renderDailyBarChart(daily));
      body.querySelector('#referrer-slot').appendChild(renderBreakdownList(referrers, summary.clicks_in_range));
      body.querySelector('#device-slot').appendChild(renderBreakdownList(devices, summary.clicks_in_range));
      body.querySelector('#browser-slot').appendChild(renderBreakdownList(browsers, summary.clicks_in_range));

      const recentSlot = body.querySelector('#recent-clicks-slot');
      if (recentClicks.length === 0) {
        recentSlot.innerHTML = '<p class="inline-empty">Chưa có lượt truy cập nào được ghi nhận.</p>';
      } else {
        recentSlot.innerHTML = `
          <div class="table-wrap" style="border: 0;">
            <table class="data-table responsive-table">
              <thead>
                <tr>
                  <th>Thời gian</th>
                  <th>Nguồn</th>
                  <th>Thiết bị</th>
                  <th>Trình duyệt</th>
                  <th>Hệ điều hành</th>
                </tr>
              </thead>
              <tbody>
                ${recentClicks
                  .map(
                    (item) => `
                    <tr>
                      <td data-label="Thời gian" class="tabular">${escapeHtml(formatDateTime(item.clicked_at))}</td>
                      <td data-label="Nguồn">${escapeHtml(item.referrer)}</td>
                      <td data-label="Thiết bị">${escapeHtml(item.device_label)}</td>
                      <td data-label="Trình duyệt">${escapeHtml(item.browser)}</td>
                      <td data-label="Hệ điều hành">${escapeHtml(item.os)}</td>
                    </tr>`,
                  )
                  .join('')}
              </tbody>
            </table>
          </div>
        `;
      }

      body.querySelector('#analytics-copy-btn').addEventListener('click', async () => {
        try {
          await copyToClipboard(link.short_url);
          showToast('Đã sao chép link rút gọn');
        } catch {
          showToast('Không thể sao chép tự động', { variant: 'error' });
        }
      });

      body.querySelector('#analytics-qr-btn').addEventListener('click', () => openQrModal(link));
      body.querySelector('#analytics-refresh-btn').addEventListener('click', () => load(currentRange));

      body.querySelectorAll('[data-range]').forEach((btn) => {
        btn.addEventListener('click', () => {
          if (btn.dataset.range !== currentRange) {
            load(btn.dataset.range);
          }
        });
      });
    } catch (err) {
      body.innerHTML = `
        <div class="empty-state" role="alert">
          <h2>Không tải được thống kê</h2>
          <p>${escapeHtml(err.message)}</p>
          <a class="btn btn-primary" href="#links">Quay lại danh sách</a>
        </div>
      `;
    }
  }

  await load(currentRange);
}
