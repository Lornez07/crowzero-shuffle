import { store } from './core/store.js';
import { renderRosterView } from './views/roster.js';
import { renderArenaView } from './views/arena.js';
import { renderWheelView } from './views/wheel.js';
import { renderMatchupView } from './views/matchup.js';
import { renderSettingsView } from './views/settings.js';

const NAV_ITEMS = [
  {
    id: 'roster',
    label: 'Roster',
    icon: `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M16 21v-2a4 4 0 0 0-4-4H6a4 4 0 0 0-4 4v2"/><circle cx="9" cy="7" r="4"/><path d="M22 21v-2a4 4 0 0 0-3-3.87"/><path d="M16 3.13a4 4 0 0 1 0 7.75"/></svg>`,
    render: renderRosterView,
  },
  {
    id: 'arena',
    label: 'Arena',
    icon: `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><polyline points="16 3 21 3 21 8"/><line x1="4" y1="20" x2="21" y2="3"/><polyline points="21 16 21 21 16 21"/><line x1="15" y1="15" x2="21" y2="21"/><line x1="4" y1="4" x2="9" y2="9"/></svg>`,
    render: renderArenaView,
  },
  {
    id: 'wheel',
    label: 'Wheel',
    icon: `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><circle cx="12" cy="12" r="9"/><path d="M12 3v9l6.36 6.36"/><path d="M12 12L5.64 18.36"/><path d="M12 12H3"/></svg>`,
    render: renderWheelView,
  },
  {
    id: 'matchup',
    label: 'Match Up',
    icon: `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M6 9H4.5a2.5 2.5 0 0 1 0-5H6"/><path d="M18 9h1.5a2.5 2.5 0 0 0 0-5H18"/><path d="M4 22h16"/><path d="M10 14.66V17c0 .55-.47.98-.97 1.21C7.85 18.75 7 20.24 7 22"/><path d="M14 14.66V17c0 .55.47.98.97 1.21C16.15 18.75 17 20.24 17 22"/><path d="M18 2H6v7a6 6 0 0 0 12 0V2Z"/></svg>`,
    render: renderMatchupView,
  },
  {
    id: 'settings',
    label: 'Settings',
    icon: `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><circle cx="12" cy="12" r="3"/><path d="M19.4 15a1.65 1.65 0 0 0 .33 1.82l.06.06a2 2 0 1 1-2.83 2.83l-.06-.06a1.65 1.65 0 0 0-1.82-.33 1.65 1.65 0 0 0-1 1.51V21a2 2 0 1 1-4 0v-.09A1.65 1.65 0 0 0 9 19.4a1.65 1.65 0 0 0-1.82.33l-.06.06a2 2 0 1 1-2.83-2.83l.06-.06a1.65 1.65 0 0 0 .33-1.82 1.65 1.65 0 0 0-1.51-1H3a2 2 0 1 1 0-4h.09A1.65 1.65 0 0 0 4.6 9a1.65 1.65 0 0 0-.33-1.82l-.06-.06a2 2 0 1 1 2.83-2.83l.06.06a1.65 1.65 0 0 0 1.82.33H9a1.65 1.65 0 0 0 1-1.51V3a2 2 0 1 1 4 0v.09a1.65 1.65 0 0 0 1 1.51 1.65 1.65 0 0 0 1.82-.33l.06-.06a2 2 0 1 1 2.83 2.83l-.06.06a1.65 1.65 0 0 0-.33 1.82V9c.26.6.85 1 1.51 1H21a2 2 0 1 1 0 4h-.09a1.65 1.65 0 0 0-1.51 1z"/></svg>`,
    render: renderSettingsView,
  },
];

let activeRoute = 'roster';
let cleanupView = null;

function resolveRouteFromHash() {
  const hash = window.location.hash.replace(/^#\/?/, '').trim();
  if (NAV_ITEMS.some((item) => item.id === hash)) return hash;
  // First visit: land on Roster when empty, Arena when squads/roster exist
  return store.getState().roster.length > 0 ? 'arena' : 'roster';
}

function renderNav() {
  const topNav = document.getElementById('top-nav');
  const bottomNav = document.getElementById('bottom-nav');

  topNav.innerHTML = NAV_ITEMS.map(
    (item) => `
      <button type="button" class="nav-btn ${activeRoute === item.id ? 'active' : ''}" data-route="${item.id}" id="nav-${item.id}">
        ${item.icon}
        <span>${item.label}</span>
      </button>
    `
  ).join('');

  bottomNav.innerHTML = NAV_ITEMS.map(
    (item) => `
      <button type="button" class="bottom-nav-btn ${activeRoute === item.id ? 'active' : ''}" data-route="${item.id}" id="mnav-${item.id}">
        ${item.icon}
        <span>${item.label}</span>
      </button>
    `
  ).join('');

  for (const btn of document.querySelectorAll('[data-route]')) {
    btn.addEventListener('click', () => navigate(btn.dataset.route));
  }
}

export function navigate(route) {
  if (!NAV_ITEMS.some((item) => item.id === route)) return;
  activeRoute = route;
  if (window.location.hash !== `#${route}`) {
    window.history.replaceState(null, '', `#${route}`);
  }
  mountView();
}

function mountView() {
  renderNav();
  if (typeof cleanupView === 'function') {
    cleanupView();
    cleanupView = null;
  }

  const root = document.getElementById('app-root');
  root.innerHTML = '';
  const container = document.createElement('div');
  container.className = 'view-enter';
  root.appendChild(container);

  const item = NAV_ITEMS.find((n) => n.id === activeRoute) || NAV_ITEMS[0];
  const maybeCleanup = item.render(container, { navigate });
  if (typeof maybeCleanup === 'function') {
    cleanupView = maybeCleanup;
  }
}

const SPLASH_DURATION_MS = 2500;
const SPLASH_FADE_MS = 500;

function initSplash() {
  const splash = document.getElementById('splash-screen');
  if (!splash) return;

  document.body.classList.add('splash-active');
  let removed = false;
  const removeSplash = () => {
    if (removed) return;
    removed = true;
    splash.remove();
  };

  window.setTimeout(() => {
    splash.classList.add('is-leaving');
    document.body.classList.remove('splash-active');
    splash.addEventListener('transitionend', removeSplash, { once: true });
    window.setTimeout(removeSplash, SPLASH_FADE_MS);
  }, SPLASH_DURATION_MS);
}

function initSaveIndicator() {
  const el = document.getElementById('save-indicator');
  const label = el.querySelector('.save-label');
  store.onSaveStatus((status) => {
    if (status === 'saving') {
      el.classList.add('saving');
      label.textContent = 'Saving…';
    } else {
      el.classList.remove('saving');
      label.textContent = 'Saved locally';
    }
  });
}

document.addEventListener('DOMContentLoaded', () => {
  initSplash();
  initSaveIndicator();
  activeRoute = resolveRouteFromHash();
  mountView();

  document.getElementById('brand-home')?.addEventListener('click', (e) => {
    e.preventDefault();
    navigate('arena');
  });

  window.addEventListener('hashchange', () => {
    const next = window.location.hash.replace(/^#\/?/, '').trim();
    if (NAV_ITEMS.some((item) => item.id === next) && next !== activeRoute) {
      activeRoute = next;
      mountView();
    }
  });
});
