import { copyToClipboard, createLink, escapeHtml, listLinks } from '../api.js';
import { createQrPanel } from '../components/qr-panel.js';
import { showToast } from '../components/toast.js';

export async function renderCreateView(root, { onLinksChanged }) {
  root.innerHTML = `
    <div class="page-header">
      <div>
        <h1 class="page-title">Rút gọn link & tạo mã QR</h1>
        <p class="page-subtitle">Dán URL gốc để tạo link ngắn, tải mã QR tùy chỉnh và theo dõi lượt truy cập.</p>
      </div>
    </div>

    <div class="studio-grid">
      <div class="studio-left">
        <section class="panel" aria-labelledby="create-form-title">
          <h2 id="create-form-title" class="panel-title" style="margin-bottom: 1rem;">Thông tin liên kết</h2>

          <form id="create-link-form" class="form-stack" novalidate>
            <div class="form-field">
              <label class="form-label" for="input-original-url">URL gốc</label>
              <input
                class="input"
                id="input-original-url"
                name="original_url"
                type="url"
                placeholder="https://example.com/bai-viet-dai"
                autocomplete="url"
                required
              >
            </div>

            <div class="form-field">
              <label class="form-label" for="input-custom-code">
                Mã rút gọn tùy chọn <span class="form-label-optional">(để trống để tự sinh)</span>
              </label>
              <div class="input-group">
                <span class="input-prefix" id="domain-prefix"></span>
                <input
                  class="input mono"
                  id="input-custom-code"
                  name="custom_code"
                  type="text"
                  placeholder="khuyen-mai"
                  maxlength="32"
                  autocomplete="off"
                >
              </div>
              <p class="form-hint">Từ 3–32 ký tự: chữ cái, số, dấu gạch ngang (-) hoặc gạch dưới (_).</p>
            </div>

            <div class="form-field">
              <label class="form-label" for="input-title">
                Tiêu đề ghi chú <span class="form-label-optional">(tùy chọn)</span>
              </label>
              <input
                class="input"
                id="input-title"
                name="title"
                type="text"
                placeholder="Ví dụ: Banner chiến dịch Tết"
                maxlength="120"
              >
            </div>

            <p class="form-error" id="create-error" role="alert" hidden></p>

            <div>
              <button type="submit" class="btn btn-primary btn-lg btn-block" id="create-submit-btn">
                Tạo link &amp; QR
              </button>
            </div>
          </form>
        </section>

        <section class="panel" aria-labelledby="recent-links-title">
          <div class="panel-header">
            <h2 id="recent-links-title" class="panel-title">Link tạo gần đây</h2>
            <a class="btn btn-sm" href="#links">Xem tất cả</a>
          </div>
          <div id="recent-links-body">
            <div class="skeleton-block"></div>
            <div class="skeleton-block"></div>
          </div>
        </section>
      </div>

      <aside class="panel" aria-labelledby="qr-stage-title">
        <h2 id="qr-stage-title" class="panel-title" style="margin-bottom: 1rem;">Mã QR &amp; link rút gọn</h2>
        <div id="created-result-banner" class="result-banner" hidden></div>
        <div id="qr-stage-container"></div>
      </aside>
    </div>
  `;

  const domainPrefix = root.querySelector('#domain-prefix');
  domainPrefix.textContent = `${window.location.host}/`;

  const form = root.querySelector('#create-link-form');
  const urlInput = root.querySelector('#input-original-url');
  const codeInput = root.querySelector('#input-custom-code');
  const titleInput = root.querySelector('#input-title');
  const errorBox = root.querySelector('#create-error');
  const submitBtn = root.querySelector('#create-submit-btn');
  const resultBanner = root.querySelector('#created-result-banner');
  const qrContainer = root.querySelector('#qr-stage-container');
  const recentBody = root.querySelector('#recent-links-body');

  const qrPanel = createQrPanel({ showDownloads: true });
  qrContainer.appendChild(qrPanel.element);

  let createdLink = null;
  let previewTimer = null;

  urlInput.addEventListener('input', () => {
    window.clearTimeout(previewTimer);
    if (createdLink) {
      return;
    }
    previewTimer = window.setTimeout(() => {
      const value = urlInput.value.trim();
      if (value.length >= 4 && value.includes('.')) {
        const preview = /^[a-zA-Z][a-zA-Z0-9+.-]*:/.test(value) ? value : `https://${value}`;
        qrPanel.setPreviewText(preview);
      } else {
        qrPanel.setPreviewText('');
      }
    }, 300);
  });

  function showCreatedBanner(link) {
    resultBanner.innerHTML = `
      <p class="result-label">Đã tạo link rút gọn thành công</p>
      <div class="result-url-row">
        <a class="result-url" href="${escapeHtml(link.short_url)}" target="_blank" rel="noopener noreferrer">${escapeHtml(link.short_url)}</a>
      </div>
      <div class="result-actions">
        <button type="button" class="btn btn-primary btn-sm" data-action="copy-created">Sao chép link</button>
        <a class="btn btn-sm" href="#analytics/${link.id}">Xem thống kê</a>
        <button type="button" class="btn btn-sm" data-action="new-link">Tạo link khác</button>
      </div>
    `;
    resultBanner.hidden = false;

    resultBanner.querySelector('[data-action="copy-created"]').addEventListener('click', async () => {
      try {
        await copyToClipboard(link.short_url);
        showToast('Đã sao chép link rút gọn');
      } catch {
        showToast('Không thể sao chép tự động', { variant: 'error' });
      }
    });

    resultBanner.querySelector('[data-action="new-link"]').addEventListener('click', () => {
      createdLink = null;
      resultBanner.hidden = true;
      form.reset();
      qrPanel.setPreviewText('');
      urlInput.focus();
    });
  }

  async function loadRecentLinks() {
    try {
      const data = await listLinks();
      onLinksChanged?.(data.summary.total_links);
      const top = data.links.slice(0, 3);
      if (top.length === 0) {
        recentBody.innerHTML = '<p class="inline-empty">Chưa có link nào. Tạo link đầu tiên của bạn ở phía trên.</p>';
        return;
      }

      recentBody.innerHTML = `
        <ul class="recent-list">
          ${top
            .map(
              (link) => `
              <li class="recent-item">
                <div class="recent-info">
                  <p class="recent-title">${escapeHtml(link.title || link.original_url)}</p>
                  <div class="recent-meta">
                    <span class="mono">/${escapeHtml(link.code)}</span>
                    <span class="tabular">${link.click_count} lượt</span>
                  </div>
                </div>
                <div class="recent-actions">
                  <button type="button" class="btn btn-sm" data-copy-url="${escapeHtml(link.short_url)}">Sao chép</button>
                  <a class="btn btn-sm" href="#analytics/${link.id}">Thống kê</a>
                </div>
              </li>`,
            )
            .join('')}
        </ul>
      `;

      recentBody.querySelectorAll('[data-copy-url]').forEach((btn) => {
        btn.addEventListener('click', async () => {
          try {
            await copyToClipboard(btn.dataset.copyUrl);
            showToast('Đã sao chép link rút gọn');
          } catch {
            showToast('Không thể sao chép tự động', { variant: 'error' });
          }
        });
      });
    } catch (err) {
      recentBody.innerHTML = `<p class="inline-empty">${escapeHtml(err.message)}</p>`;
    }
  }

  form.addEventListener('submit', async (event) => {
    event.preventDefault();
    errorBox.hidden = true;
    submitBtn.disabled = true;
    submitBtn.textContent = 'Đang tạo...';

    try {
      const link = await createLink({
        original_url: urlInput.value,
        custom_code: codeInput.value,
        title: titleInput.value,
      });
      createdLink = link;
      showCreatedBanner(link);
      qrPanel.setLink(link);
      showToast('Đã tạo link rút gọn và mã QR');
      await loadRecentLinks();
    } catch (err) {
      errorBox.textContent = err.message;
      errorBox.hidden = false;
    } finally {
      submitBtn.disabled = false;
      submitBtn.textContent = 'Tạo link & QR';
    }
  });

  await loadRecentLinks();
}
