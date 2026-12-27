export function escapeHtml(value) {
  return String(value ?? '').replace(/[&<>"']/g, (ch) => ({
    '&': '&amp;',
    '<': '&lt;',
    '>': '&gt;',
    '"': '&quot;',
    "'": '&#39;',
  }[ch]));
}

export function formatDateTime(sqliteDate) {
  if (!sqliteDate) {
    return '';
  }
  const normalized = sqliteDate.includes('T') ? sqliteDate : `${sqliteDate.replace(' ', 'T')}Z`;
  const date = new Date(normalized);
  if (Number.isNaN(date.getTime())) {
    return sqliteDate;
  }
  return new Intl.DateTimeFormat('vi-VN', {
    day: '2-digit',
    month: '2-digit',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  }).format(date);
}

export function formatShortDate(isoDay) {
  if (!isoDay || !isoDay.includes('-')) {
    return isoDay || '';
  }
  const [, month, day] = isoDay.split('-');
  return `${day}/${month}`;
}

export async function copyToClipboard(text) {
  if (navigator.clipboard?.writeText) {
    await navigator.clipboard.writeText(text);
    return;
  }
  const area = document.createElement('textarea');
  area.value = text;
  area.setAttribute('readonly', '');
  area.style.position = 'fixed';
  area.style.opacity = '0';
  document.body.appendChild(area);
  area.select();
  document.execCommand('copy');
  area.remove();
}

async function requestJson(url, options = {}) {
  let response;
  try {
    response = await fetch(url, {
      headers: {
        ...(options.body ? { 'Content-Type': 'application/json' } : {}),
        ...options.headers,
      },
      ...options,
    });
  } catch {
    throw new Error('Không kết nối được máy chủ GLink. Hãy bấm mở lại GLink App từ Desktop hoặc chạy npm start.');
  }

  let data = null;
  try {
    data = await response.json();
  } catch {
    data = null;
  }

  if (!response.ok) {
    throw new Error(data?.error || 'Không thể kết nối máy chủ, vui lòng thử lại.');
  }
  return data;
}

export function listLinks({ q = '', status = 'all' } = {}) {
  const params = new URLSearchParams();
  if (q) {
    params.set('q', q);
  }
  if (status && status !== 'all') {
    params.set('status', status);
  }
  const query = params.toString();
  return requestJson(`/api/links${query ? `?${query}` : ''}`);
}

export function createLink(payload) {
  return requestJson('/api/links', {
    method: 'POST',
    body: JSON.stringify(payload),
  });
}

export function updateLink(id, payload) {
  return requestJson(`/api/links/${id}`, {
    method: 'PATCH',
    body: JSON.stringify(payload),
  });
}

export function deleteLink(id) {
  return requestJson(`/api/links/${id}`, {
    method: 'DELETE',
  });
}

export function getAnalytics(id, range = '7d') {
  const params = new URLSearchParams({ range });
  return requestJson(`/api/links/${id}/analytics?${params.toString()}`);
}

export function getQrUrl(id, { format = 'png', fg = '#111827', bg = '#ffffff', size = 512, download = false } = {}) {
  const params = new URLSearchParams({
    format,
    fg,
    bg,
    size: String(size),
  });
  if (download) {
    params.set('download', '1');
  }
  return `/api/links/${id}/qr?${params.toString()}`;
}

export function getQrPreviewUrl({ text, fg = '#111827', bg = '#ffffff', size = 320 }) {
  const params = new URLSearchParams({
    text,
    fg,
    bg,
    size: String(size),
  });
  return `/api/qr-preview?${params.toString()}`;
}
