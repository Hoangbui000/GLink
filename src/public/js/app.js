import { renderAnalyticsView } from './views/analytics-view.js';
import { renderCreateView } from './views/create-view.js';
import { renderLinksView } from './views/links-view.js';

const mainEl = document.getElementById('app-main');
const countBadge = document.getElementById('nav-link-count');
const navLinks = Array.from(document.querySelectorAll('[data-nav]'));

function setLinkCount(count) {
  if (countBadge) {
    countBadge.textContent = String(count);
  }
}

function setActiveNav(routeName) {
  navLinks.forEach((link) => {
    const isCurrent = link.dataset.nav === routeName;
    if (isCurrent) {
      link.setAttribute('aria-current', 'page');
    } else {
      link.removeAttribute('aria-current');
    }
  });
}

function parseRoute() {
  const hash = window.location.hash.replace(/^#/, '');
  if (!hash || hash === 'create') {
    return { name: 'create' };
  }
  if (hash === 'links') {
    return { name: 'links' };
  }
  const analyticsMatch = hash.match(/^analytics\/(\d+)$/);
  if (analyticsMatch) {
    return { name: 'analytics', id: Number.parseInt(analyticsMatch[1], 10) };
  }
  return { name: 'create' };
}

async function renderCurrentRoute() {
  const route = parseRoute();

  if (route.name === 'links') {
    setActiveNav('links');
    await renderLinksView(mainEl, { onLinksChanged: setLinkCount });
    return;
  }

  if (route.name === 'analytics') {
    setActiveNav('links');
    await renderAnalyticsView(mainEl, route.id);
    return;
  }

  setActiveNav('create');
  await renderCreateView(mainEl, { onLinksChanged: setLinkCount });
}

window.addEventListener('hashchange', renderCurrentRoute);
renderCurrentRoute();
