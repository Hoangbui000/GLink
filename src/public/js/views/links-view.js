import { copyToClipboard, escapeHtml, listLinks, updateLink } from '../api.js';
import { openDeleteModal, openEditModal, openQrModal } from '../components/modals.js';
import { showToast } from '../components/toast.js';

export async function renderLinksView(root, { onLinksChanged }) {
  const state = {
    q: '',
    status: 'all',
  };

  root.innerHTML = `
    <div class="page-header">
      <div>
        <h1 class="page-title">Danh sách link</h1>
        <p class="page-subtitle">Quản lý, bật/tắt, mở mã QR và xem thống kê của từng liên kết đã tạo.</p>
      </div>
      <a href="#create" class="btn btn-primary">Tạo link mới</a>
    </div>

    <div class="metrics-grid" id="links-summary">
      <div class="metric-card">
        <p class="metric-label">Tổng số link</p>
        <p class="metric-value" id="metric-total-links">—</p>
      </div>
      <div class="metric-card">
        <p class="metric-label">Đang hoạt động</p>
        <p class="metric-value" id="metric-active-links">—</p>
      </div>
      <div class="metric-card">
        <p class="metric-label">Tổng lượt truy cập</p>
        <p class="metric-value" id="metric-total-clicks">—</p>
      </div>
    </div>

    <div class="toolbar">
      <div class="search-wrap">
        <label for="links-search" class="sr-only">Tìm kiếm link</label>
        <input
          class="input"
          id="links-search"
          type="search"
          placeholder="Tìm theo tiêu đề, mã hoặc URL..."
          autocomplete="off"
        >
      </div>

      <div class="filter-group" role="group" aria-label="Lọc theo trạng thái">
        <button type="button" class="filter-pill" data-status="all" aria-pressed="true">Tất cả</button>
        <button type="button" class="filter-pill" data-status="active" aria-pressed="false">Đang bật</button>
        <button type="button" class="filter-pill" data-status="paused" aria-pressed="false">Đang tắt</button>
      </div>
    </div>

    <div id="links-content">
      <div class="panel">
        <div class="skeleton-block"></div>
        <div class="skeleton-block"></div>
        <div class="skeleton-block"></div>
      </div>
    </div>
  `;

  const totalLinksEl = root.querySelector('#metric-total-links');
  const activeLinksEl = root.querySelector('#metric-active-links');
  const totalClicksEl = root.querySelector('#metric-total-clicks');
  const searchInput = root.querySelector('#links-search');
  const filterButtons = Array.from(root.querySelectorAll('.filter-pill'));
  const content = root.querySelector('#links-content');

  let searchTimer = null;

  function renderTable(links) {
    if (links.length === 0) {
      const hasFilter = Boolean(state.q.trim()) || state.status !== 'all';
      if (hasFilter) {
        content.innerHTML = `
          <div class="empty-state" role="status">
            <h2>Không tìm thấy link phù hợp</h2>
            <p>Thử thay đổi từ khóa tìm kiếm hoặc chuyển bộ lọc sang "Tất cả".</p>
            <button type="button" class="btn" id="clear-filters-btn">Xóa bộ lọc</button>
          </div>
        `;
        content.querySelector('#clear-filters-btn').addEventListener('click', () => {
          state.q = '';
          state.status = 'all';
          searchInput.value = '';
          syncFilterButtons();
          load();
        });
        return;
      }

      content.innerHTML = `
        <div class="empty-state" role="status">
          <h2>Chưa có liên kết nào</h2>
          <p>Tạo link rút gọn đầu tiên để sinh mã QR và bắt đầu thống kê lượt truy cập.</p>
          <a href="#create" class="btn btn-primary">Tạo link ngay</a>
        </div>
      `;
      return;
    }

    const linkMap = new Map(links.map((item) => [String(item.id), item]));

    content.innerHTML = `
      <div class="table-wrap">
        <table class="data-table responsive-table">
          <thead>
            <tr>
              <th>Liên kết</th>
              <th>Link rút gọn</th>
              <th>Lượt truy cập</th>
              <th>Trạng thái</th>
              <th>Thao tác</th>
            </tr>
          </thead>
          <tbody>
            ${links
              .map((link) => {
                const statusClass = link.is_active ? 'status-active' : 'status-paused';
                const statusLabel = link.is_active ? 'Đang bật' : 'Đang tắt';
                const toggleHint = link.is_active
                  ? `Tạm dừng /${link.code}`
                  : `Bật lại /${link.code}`;
                return `
                  <tr>
                    <td data-label="Liên kết">
                      <div class="link-cell-title">${escapeHtml(link.title || 'Không có tiêu đề')}</div>
                      <a class="link-cell-url" href="${escapeHtml(link.original_url)}" target="_blank" rel="noopener noreferrer" title="${escapeHtml(link.original_url)}">${escapeHtml(link.original_url)}</a>
                    </td>
                    <td data-label="Link rút gọn">
                      <div class="short-url-cell">
                        <a class="short-url-link" href="${escapeHtml(link.short_url)}" target="_blank" rel="noopener noreferrer">/${escapeHtml(link.code)}</a>
                        <button type="button" class="btn btn-sm" data-action="copy" data-id="${link.id}">Sao chép</button>
                      </div>
                    </td>
                    <td data-label="Lượt truy cập" class="click-count-cell">${link.click_count}</td>
                    <td data-label="Trạng thái">
                      <button
                        type="button"
                        class="status-badge ${statusClass}"
                        data-action="toggle"
                        data-id="${link.id}"
                        aria-label="${escapeHtml(toggleHint)}"
                      >${statusLabel}</button>
                    </td>
                    <td data-label="Thao tác">
                      <div class="row-actions">
                        <button type="button" class="btn btn-sm" data-action="qr" data-id="${link.id}">QR</button>
                        <a class="btn btn-sm" href="#analytics/${link.id}">Thống kê</a>
                        <button type="button" class="btn btn-sm" data-action="edit" data-id="${link.id}">Sửa</button>
                        <button type="button" class="btn btn-sm btn-danger-ghost" data-action="delete" data-id="${link.id}">Xóa</button>
                      </div>
                    </td>
                  </tr>
                `;
              })
              .join('')}
          </tbody>
        </table>
      </div>
    `;

    content.querySelectorAll('[data-action]').forEach((btn) => {
      const link = linkMap.get(btn.dataset.id);
      if (!link) {
        return;
      }

      btn.addEventListener('click', async () => {
        const action = btn.dataset.action;
        if (action === 'copy') {
          try {
            await copyToClipboard(link.short_url);
            showToast('Đã sao chép link rút gọn');
          } catch {
            showToast('Không thể sao chép tự động', { variant: 'error' });
          }
          return;
        }

        if (action === 'qr') {
          openQrModal(link);
          return;
        }

        if (action === 'edit') {
          openEditModal(link, () => load());
          return;
        }

        if (action === 'delete') {
          openDeleteModal(link, () => load());
          return;
        }

        if (action === 'toggle') {
          btn.disabled = true;
          try {
            await updateLink(link.id, { is_active: !link.is_active });
            showToast(link.is_active ? 'Đã tạm dừng link' : 'Đã bật lại link');
            await load();
          } catch (err) {
            showToast(err.message, { variant: 'error' });
            btn.disabled = false;
          }
        }
      });
    });
  }

  function syncFilterButtons() {
    filterButtons.forEach((btn) => {
      btn.setAttribute('aria-pressed', btn.dataset.status === state.status ? 'true' : 'false');
    });
  }

  async function load() {
    try {
      const data = await listLinks({ q: state.q, status: state.status });
      totalLinksEl.textContent = String(data.summary.total_links);
      activeLinksEl.textContent = String(data.summary.active_links);
      totalClicksEl.textContent = String(data.summary.total_clicks);
      onLinksChanged?.(data.summary.total_links);
      renderTable(data.links);
    } catch (err) {
      content.innerHTML = `
        <div class="empty-state" role="alert">
          <h2>Không tải được danh sách</h2>
          <p>${escapeHtml(err.message)}</p>
          <button type="button" class="btn btn-primary" id="retry-links-btn">Thử lại</button>
        </div>
      `;
      content.querySelector('#retry-links-btn').addEventListener('click', load);
    }
  }

  searchInput.addEventListener('input', () => {
    window.clearTimeout(searchTimer);
    searchTimer = window.setTimeout(() => {
      state.q = searchInput.value.trim();
      load();
    }, 220);
  });

  filterButtons.forEach((btn) => {
    btn.addEventListener('click', () => {
      state.status = btn.dataset.status;
      syncFilterButtons();
      load();
    });
  });

  await load();
}
