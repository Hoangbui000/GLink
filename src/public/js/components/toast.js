export function showToast(message, { variant = 'default', duration = 2600 } = {}) {
  const region = document.getElementById('toast-region');
  if (!region) {
    return;
  }

  const toast = document.createElement('div');
  toast.className = variant === 'error' ? 'toast toast-error' : 'toast';
  toast.textContent = message;
  region.appendChild(toast);

  window.setTimeout(() => {
    toast.remove();
  }, duration);
}
