import { copyToClipboard, deleteLink, escapeHtml, updateLink } from '../api.js';
import { createQrPanel } from './qr-panel.js';
import { showToast } from './toast.js';

let lastFocusedEl = null;

function getDialog() {
  return document.getElementById('app-modal');
}

function openDialog({ title, body, footer = null }) {
  const dialog = getDialog();
  if (!dialog) {
    return;
  }
  lastFocusedEl = document.activeElement;
  dialog.innerHTML = '';

  const header = document.createElement('div');
  header.className = 'modal-header';
  header.innerHTML = `
    <h2 class="modal-title">${escapeHtml(title)}</h2>
    <button type="button" class="btn btn-sm" data-modal-close aria-label="Đóng hộp thoại">Đóng</button>
  `;

  const bodyWrap = document.createElement('div');
  bodyWrap.className = 'modal-body';
  if (typeof body === 'string') {
    bodyWrap.innerHTML = body;
  } else {
    bodyWrap.appendChild(body);
  }

  dialog.appendChild(header);
  dialog.appendChild(bodyWrap);

  if (footer) {
    const footerWrap = document.createElement('div');
    footerWrap.className = 'modal-footer';
    footerWrap.appendChild(footer);
    dialog.appendChild(footerWrap);
  }

  const close = () => {
    if (dialog.open) {
      dialog.close();
    }
  };

  header.querySelector('[data-modal-close]').addEventListener('click', close);

  dialog.oncancel = (event) => {
    event.preventDefault();
    close();
  };

  dialog.onclick = (event) => {
    if (event.target === dialog) {
      close();
    }
  };

  dialog.onclose = () => {
    dialog.innerHTML = '';
    if (lastFocusedEl && typeof lastFocusedEl.focus === 'function') {
      lastFocusedEl.focus();
    }
    lastFocusedEl = null;
  };

  dialog.showModal();
  return { dialog, close };
}

export function openQrModal(link) {
  const content = document.createElement('div');

  const top = document.createElement('div');
  top.className = 'result-url-row';
  top.style.marginBottom = '1rem';
  top.innerHTML = `
    <span class="result-url">${escapeHtml(link.short_url)}</span>
    <button type="button" class="btn btn-sm" data-action="copy">Sao chép link</button>
  `;

  top.querySelector('[data-action="copy"]').addEventListener('click', async () => {
    try {
      await copyToClipboard(link.short_url);
      showToast('Đã sao chép link rút gọn');
    } catch {
      showToast('Không thể sao chép tự động', { variant: 'error' });
    }
  });

  const qrPanel = createQrPanel({ link, showDownloads: true });
  content.appendChild(top);
  content.appendChild(qrPanel.element);

  openDialog({
    title: link.title || `Mã QR: /${link.code}`,
    body: content,
  });
}

export function openEditModal(link, onSaved) {
  const form = document.createElement('form');
  form.className = 'form-stack';
  form.noValidate = true;
  form.innerHTML = `
    <div class="form-field">
      <label class="form-label" for="edit-url">URL đích</label>
      <input class="input" id="edit-url" name="original_url" type="url" required value="${escapeHtml(link.original_url)}">
    </div>
    <div class="form-field">
      <label class="form-label" for="edit-title">Tiêu đề <span class="form-label-optional">(tùy chọn)</span></label>
      <input class="input" id="edit-title" name="title" type="text" maxlength="120" value="${escapeHtml(link.title)}">
    </div>
    <p class="form-error" data-role="error" hidden></p>
  `;

  const footer = document.createElement('div');
  footer.style.display = 'flex';
  footer.style.gap = '0.5rem';
  footer.innerHTML = `
    <button type="button" class="btn" data-role="cancel">Hủy</button>
    <button type="submit" class="btn btn-primary" data-role="save">Lưu thay đổi</button>
  `;

  const errorBox = form.querySelector('[data-role="error"]');
  const saveBtn = footer.querySelector('[data-role="save"]');
  const modal = openDialog({
    title: `Chỉnh sửa /${link.code}`,
    body: form,
    footer,
  });

  footer.querySelector('[data-role="cancel"]').addEventListener('click', () => modal.close());

  saveBtn.addEventListener('click', async () => {
    errorBox.hidden = true;
    saveBtn.disabled = true;
    saveBtn.textContent = 'Đang lưu...';

    try {
      const updated = await updateLink(link.id, {
        original_url: form.elements.original_url.value,
        title: form.elements.title.value,
      });
      modal.close();
      showToast('Đã lưu thay đổi');
      onSaved?.(updated);
    } catch (err) {
      errorBox.textContent = err.message;
      errorBox.hidden = false;
      saveBtn.disabled = false;
      saveBtn.textContent = 'Lưu thay đổi';
    }
  });

  form.addEventListener('submit', (event) => {
    event.preventDefault();
    saveBtn.click();
  });
}

export function openDeleteModal(link, onDeleted) {
  const body = document.createElement('div');
  body.innerHTML = `
    <p style="margin: 0 0 0.75rem;">
      Bạn có chắc chắn muốn xóa link <strong class="mono">/${escapeHtml(link.code)}</strong>?
    </p>
    <p style="margin: 0; font-size: 0.875rem; color: var(--text-secondary);">
      Toàn bộ <strong>${link.click_count}</strong> lượt truy cập đã thống kê cũng sẽ bị xóa và không thể khôi phục.
    </p>
    <p class="form-error" data-role="error" style="margin-top: 0.75rem;" hidden></p>
  `;

  const footer = document.createElement('div');
  footer.style.display = 'flex';
  footer.style.gap = '0.5rem';
  footer.innerHTML = `
    <button type="button" class="btn" data-role="cancel">Hủy</button>
    <button type="button" class="btn btn-danger" data-role="confirm">Xóa link</button>
  `;

  const errorBox = body.querySelector('[data-role="error"]');
  const confirmBtn = footer.querySelector('[data-role="confirm"]');
  const modal = openDialog({
    title: 'Xác nhận xóa link',
    body,
    footer,
  });

  footer.querySelector('[data-role="cancel"]').addEventListener('click', () => modal.close());

  confirmBtn.addEventListener('click', async () => {
    errorBox.hidden = true;
    confirmBtn.disabled = true;
    confirmBtn.textContent = 'Đang xóa...';

    try {
      await deleteLink(link.id);
      modal.close();
      showToast('Đã xóa link');
      onDeleted?.(link.id);
    } catch (err) {
      errorBox.textContent = err.message;
      errorBox.hidden = false;
      confirmBtn.disabled = false;
      confirmBtn.textContent = 'Xóa link';
    }
  });
}
