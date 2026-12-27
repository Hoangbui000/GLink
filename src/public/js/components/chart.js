import { escapeHtml, formatShortDate } from '../api.js';

export function renderDailyBarChart(daily = []) {
  const container = document.createElement('div');
  container.className = 'chart-container';

  const maxClicks = daily.reduce((max, item) => Math.max(max, item.clicks), 0);
  if (daily.length === 0 || maxClicks === 0) {
    container.innerHTML = '<p class="inline-empty">Chưa có lượt truy cập nào trong khoảng thời gian này.</p>';
    return container;
  }

  const width = 760;
  const height = 220;
  const padTop = 18;
  const padRight = 14;
  const padBottom = 34;
  const padLeft = 40;
  const innerWidth = width - padLeft - padRight;
  const innerHeight = height - padTop - padBottom;

  const tickMax = maxClicks <= 4 ? 4 : Math.ceil(maxClicks / 2) * 2;
  const yTicks = [0, Math.round(tickMax / 2), tickMax];

  const slotWidth = innerWidth / daily.length;
  const barWidth = Math.max(4, Math.min(34, slotWidth * 0.62));
  const labelEvery = daily.length <= 10 ? 1 : daily.length <= 31 ? 5 : Math.ceil(daily.length / 8);

  const gridLines = yTicks
    .map((tick) => {
      const y = padTop + innerHeight - (tick / tickMax) * innerHeight;
      return `
        <line class="chart-grid-line" x1="${padLeft}" y1="${y}" x2="${width - padRight}" y2="${y}" />
        <text class="chart-axis-text" x="${padLeft - 8}" y="${y + 4}" text-anchor="end">${tick}</text>
      `;
    })
    .join('');

  const bars = daily
    .map((item, idx) => {
      const xCenter = padLeft + slotWidth * idx + slotWidth / 2;
      const x = xCenter - barWidth / 2;
      const rawH = (item.clicks / tickMax) * innerHeight;
      const barH = item.clicks > 0 ? Math.max(3, rawH) : 2;
      const y = padTop + innerHeight - barH;
      const showLabel = idx === 0 || idx === daily.length - 1 || idx % labelEvery === 0;
      const cls = item.clicks > 0 ? 'chart-bar' : 'chart-bar-empty';
      const label = formatShortDate(item.date);

      return `
        <g>
          <rect
            class="${cls}"
            x="${x.toFixed(1)}"
            y="${y.toFixed(1)}"
            width="${barWidth.toFixed(1)}"
            height="${barH.toFixed(1)}"
            rx="2"
            tabindex="0"
            role="img"
            aria-label="${escapeHtml(item.date)}: ${item.clicks} lượt truy cập"
            data-date="${escapeHtml(item.date)}"
            data-clicks="${item.clicks}"
          />
          ${showLabel ? `<text class="chart-axis-text" x="${xCenter.toFixed(1)}" y="${height - 10}" text-anchor="middle">${escapeHtml(label)}</text>` : ''}
        </g>
      `;
    })
    .join('');

  container.innerHTML = `
    <svg class="chart-svg" viewBox="0 0 ${width} ${height}" role="img" aria-label="Biểu đồ lượt truy cập theo ngày">
      ${gridLines}
      <line class="chart-axis-line" x1="${padLeft}" y1="${padTop + innerHeight}" x2="${width - padRight}" y2="${padTop + innerHeight}" />
      ${bars}
    </svg>
    <div class="chart-tooltip" hidden></div>
  `;

  const tooltip = container.querySelector('.chart-tooltip');
  const barNodes = container.querySelectorAll('rect[data-date]');

  function showTooltip(rect) {
    const rectBounds = rect.getBoundingClientRect();
    const wrapBounds = container.getBoundingClientRect();
    const x = rectBounds.left - wrapBounds.left + rectBounds.width / 2;
    const y = rectBounds.top - wrapBounds.top;
    tooltip.textContent = `${formatShortDate(rect.dataset.date)} — ${rect.dataset.clicks} lượt`;
    tooltip.style.left = `${x}px`;
    tooltip.style.top = `${y}px`;
    tooltip.hidden = false;
  }

  function hideTooltip() {
    tooltip.hidden = true;
  }

  barNodes.forEach((node) => {
    node.addEventListener('mouseenter', () => showTooltip(node));
    node.addEventListener('focus', () => showTooltip(node));
    node.addEventListener('mouseleave', hideTooltip);
    node.addEventListener('blur', hideTooltip);
  });

  return container;
}

export function renderBreakdownList(items = [], total = 0) {
  const wrapper = document.createElement('div');
  if (!items.length || total === 0) {
    wrapper.innerHTML = '<p class="inline-empty">Chưa có dữ liệu.</p>';
    return wrapper;
  }

  const list = document.createElement('ul');
  list.className = 'breakdown-list';
  list.innerHTML = items
    .map((item) => {
      const pct = total > 0 ? Math.round((item.count / total) * 100) : 0;
      return `
        <li>
          <div class="breakdown-item-head">
            <span class="breakdown-label" title="${escapeHtml(item.label)}">${escapeHtml(item.label)}</span>
            <span class="breakdown-value">${item.count} (${pct}%)</span>
          </div>
          <div class="breakdown-track" role="presentation">
            <div class="breakdown-fill" style="width: ${pct}%;"></div>
          </div>
        </li>
      `;
    })
    .join('');

  wrapper.appendChild(list);
  return wrapper;
}
