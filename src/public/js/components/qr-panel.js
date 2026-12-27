import { escapeHtml, getQrPreviewUrl, getQrUrl } from '../api.js';

const COLOR_PRESETS = [
  { name: 'Mực đen', fg: '#111827', bg: '#ffffff' },
  { name: 'Xanh Cobalt', fg: '#0f52ba', bg: '#ffffff' },
  { name: 'Xanh lục đậm', fg: '#065f46', bg: '#ffffff' },
  { name: 'Đỏ đô', fg: '#881337', bg: '#ffffff' },
  { name: 'Tối đảo ngược', fg: '#ffffff', bg: '#111827' },
];

export function createQrPanel({ link = null, previewText = '', showDownloads = true } = {}) {
  const state = {
    fg: '#111827',
    bg: '#ffffff',
    size: 512,
    link,
    previewText,
  };

  const root = document.createElement('div');
  root.className = 'qr-panel';

  const frame = document.createElement('div');
  frame.className = 'qr-frame';

  const caption = document.createElement('p');
  caption.className = 'qr-caption';

  const controls = document.createElement('div');
  controls.className = 'qr-controls';

  const presetsHtml = COLOR_PRESETS.map(
    (preset, idx) => `
      <button
        type="button"
        class="preset-swatch"
        data-preset-idx="${idx}"
        title="${escapeHtml(preset.name)}"
        aria-label="Màu ${escapeHtml(preset.name)}"
        aria-pressed="${preset.fg === state.fg && preset.bg === state.bg ? 'true' : 'false'}"
        style="background: linear-gradient(135deg, ${preset.fg} 50%, ${preset.bg} 50%);"
      ></button>`,
  ).join('');

  controls.innerHTML = `
    <div class="qr-control-row">
      <span class="qr-control-label">Màu nhanh</span>
      <div class="preset-row">${presetsHtml}</div>
    </div>

    <div class="color-inputs-row">
      <div class="qr-control-row">
        <label class="qr-control-label">Màu mã QR</label>
        <div class="color-picker-wrap">
          <input type="color" data-role="fg" value="${state.fg}" aria-label="Chọn màu mã QR">
          <span class="color-hex" data-role="fg-hex">${state.fg}</span>
        </div>
      </div>

      <div class="qr-control-row">
        <label class="qr-control-label">Màu nền</label>
        <div class="color-picker-wrap">
          <input type="color" data-role="bg" value="${state.bg}" aria-label="Chọn màu nền QR">
          <span class="color-hex" data-role="bg-hex">${state.bg}</span>
        </div>
      </div>
    </div>

    <div class="qr-control-row">
      <label class="qr-control-label">Kích thước xuất</label>
      <select class="select" data-role="size" aria-label="Kích thước xuất mã QR">
        <option value="256">256 × 256 px</option>
        <option value="512" selected>512 × 512 px</option>
        <option value="1024">1024 × 1024 px</option>
      </select>
    </div>
  `;

  const downloadRow = document.createElement('div');
  downloadRow.className = 'qr-download-row';
  downloadRow.innerHTML = `
    <a class="btn btn-primary" data-role="dl-png" download>Tải PNG</a>
    <a class="btn" data-role="dl-svg" download>Tải SVG</a>
  `;

  const fgInput = controls.querySelector('[data-role="fg"]');
  const bgInput = controls.querySelector('[data-role="bg"]');
  const fgHex = controls.querySelector('[data-role="fg-hex"]');
  const bgHex = controls.querySelector('[data-role="bg-hex"]');
  const sizeSelect = controls.querySelector('[data-role="size"]');
  const dlPng = downloadRow.querySelector('[data-role="dl-png"]');
  const dlSvg = downloadRow.querySelector('[data-role="dl-svg"]');
  const presetBtns = Array.from(controls.querySelectorAll('.preset-swatch'));

  function syncPresetButtons() {
    presetBtns.forEach((btn) => {
      const preset = COLOR_PRESETS[Number(btn.dataset.presetIdx)];
      const active = preset.fg === state.fg && preset.bg === state.bg;
      btn.setAttribute('aria-pressed', active ? 'true' : 'false');
    });
  }

  function renderQr() {
    fgHex.textContent = state.fg;
    bgHex.textContent = state.bg;
    syncPresetButtons();

    if (state.link) {
      const src = getQrUrl(state.link.id, {
        format: 'svg',
        fg: state.fg,
        bg: state.bg,
        size: 320,
      });
      frame.innerHTML = `<img src="${escapeHtml(src)}" alt="Mã QR cho ${escapeHtml(state.link.short_url)}" width="224" height="224">`;
      caption.textContent = `Quét QR sẽ mở ${state.link.short_url} và được tính lượt truy cập`;
      caption.hidden = false;

      if (showDownloads) {
        dlPng.href = getQrUrl(state.link.id, {
          format: 'png',
          fg: state.fg,
          bg: state.bg,
          size: state.size,
          download: true,
        });
        dlSvg.href = getQrUrl(state.link.id, {
          format: 'svg',
          fg: state.fg,
          bg: state.bg,
          size: state.size,
          download: true,
        });
        downloadRow.hidden = false;
      } else {
        downloadRow.hidden = true;
      }
      return;
    }

    downloadRow.hidden = true;
    if (state.previewText) {
      const src = getQrPreviewUrl({
        text: state.previewText,
        fg: state.fg,
        bg: state.bg,
        size: 320,
      });
      frame.innerHTML = `<img src="${escapeHtml(src)}" alt="Bản xem trước mã QR" width="224" height="224">`;
      caption.textContent = 'Bản xem trước — bấm "Tạo link & QR" để gắn link rút gọn có thống kê';
      caption.hidden = false;
      return;
    }

    frame.innerHTML = '<p class="qr-placeholder">Nhập URL ở bên trái để xem trước mã QR hoặc bấm tạo link để tải PNG / SVG.</p>';
    caption.textContent = '';
    caption.hidden = true;
  }

  presetBtns.forEach((btn) => {
    btn.addEventListener('click', () => {
      const preset = COLOR_PRESETS[Number(btn.dataset.presetIdx)];
      state.fg = preset.fg;
      state.bg = preset.bg;
      fgInput.value = state.fg;
      bgInput.value = state.bg;
      renderQr();
    });
  });

  fgInput.addEventListener('input', () => {
    state.fg = fgInput.value.toLowerCase();
    renderQr();
  });

  bgInput.addEventListener('input', () => {
    state.bg = bgInput.value.toLowerCase();
    renderQr();
  });

  sizeSelect.addEventListener('change', () => {
    state.size = Number.parseInt(sizeSelect.value, 10) || 512;
    renderQr();
  });

  root.appendChild(frame);
  root.appendChild(caption);
  root.appendChild(controls);
  if (showDownloads) {
    root.appendChild(downloadRow);
  }

  renderQr();

  return {
    element: root,
    setLink(nextLink) {
      state.link = nextLink;
      state.previewText = '';
      renderQr();
    },
    setPreviewText(text) {
      state.link = null;
      state.previewText = text;
      renderQr();
    },
  };
}
