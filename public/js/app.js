import { DASHBOARD_REGISTRY } from './registry.js';

const navEl = document.getElementById('sidebar-nav');
const rootEl = document.getElementById('dashboard-root');
const titleEl = document.getElementById('page-title');
const subEl = document.getElementById('page-subtitle');
const ownerEl = document.getElementById('owner-badge');
const refreshBtn = document.getElementById('btn-refresh');
const sseEl = document.getElementById('sse-indicator');
const modalBackdrop = document.getElementById('modal-backdrop');
const modalTitle = document.getElementById('modal-title');
const modalBody = document.getElementById('modal-body');
const modalClose = document.getElementById('modal-close');
const toastContainer = document.getElementById('toast-container');

let activeDashboardId = null;
let activeRefresh = null;
let sseListeners = new Set();

export function showToast(message, type = 'success') {
  const t = document.createElement('div');
  t.className = `toast ${type}`;
  t.textContent = message;
  toastContainer.appendChild(t);
  setTimeout(() => t.remove(), 3800);
}

export function openModal(title, html, onBind) {
  modalTitle.textContent = title;
  modalBody.innerHTML = html;
  modalBackdrop.classList.remove('hidden');
  if (typeof onBind === 'function') onBind(modalBody, closeModal);
}

export function closeModal() {
  modalBackdrop.classList.add('hidden');
  modalBody.innerHTML = '';
}

modalClose.addEventListener('click', closeModal);
modalBackdrop.addEventListener('click', (e) => { if (e.target === modalBackdrop) closeModal(); });

const appContext = {
  toast: showToast,
  openModal,
  closeModal,
  onEvent(handler) {
    sseListeners.add(handler);
    return () => sseListeners.delete(handler);
  },
  recentEvents: []
};

function renderSidebar() {
  navEl.innerHTML = DASHBOARD_REGISTRY.map((d) => `
    <button class="nav-item ${d.id === activeDashboardId ? 'active' : ''}" data-id="${d.id}" style="--accent:${d.accent}">
      <span class="nav-icon">${d.icon}</span>
      <span>
        <span class="nav-title">${d.shortTitle}</span>
        <span class="nav-owner">${d.owner}</span>
      </span>
    </button>
  `).join('');
  navEl.querySelectorAll('.nav-item').forEach((btn) => {
    btn.addEventListener('click', () => navigate(btn.dataset.id));
  });
}

async function navigate(id) {
  const meta = DASHBOARD_REGISTRY.find((d) => d.id === id) || DASHBOARD_REGISTRY[0];
  activeDashboardId = meta.id;
  window.location.hash = meta.id;
  renderSidebar();

  titleEl.textContent = `${meta.icon} ${meta.title}`;
  subEl.textContent = meta.subtitle;
  ownerEl.textContent = `Owner: ${meta.owner}`;
  ownerEl.style.borderColor = meta.accent;
  rootEl.innerHTML = `<div class="card"><div class="empty-state">Loading ${meta.title}...</div></div>`;

  try {
    const mod = await meta.loader();
    sseListeners.clear();
    activeRefresh = await mod.mount(rootEl, appContext);
  } catch (err) {
    console.error(err);
    rootEl.innerHTML = `<div class="card"><div class="empty-state">Failed to load dashboard: ${err.message}</div></div>`;
  }
}

refreshBtn.addEventListener('click', () => {
  if (typeof activeRefresh === 'function') {
    activeRefresh();
    showToast('Dashboard refreshed', 'info');
  }
});

function connectSse() {
  try {
    const es = new EventSource('/api/events');
    es.addEventListener('connected', (e) => {
      sseEl.classList.remove('offline');
      sseEl.innerHTML = `<span class="dot"></span><span>Live Stream: Connected</span>`;
      try {
        const data = JSON.parse(e.data);
        appContext.recentEvents = data.recent || [];
      } catch (_err) {}
    });
    es.addEventListener('csms', (e) => {
      try {
        const evt = JSON.parse(e.data);
        appContext.recentEvents.unshift(evt);
        if (appContext.recentEvents.length > 50) appContext.recentEvents.length = 50;
        sseListeners.forEach((fn) => fn(evt));
      } catch (_err) {}
    });
    es.onerror = () => {
      sseEl.classList.add('offline');
      sseEl.innerHTML = `<span class="dot"></span><span>Live Stream: Reconnecting...</span>`;
    };
  } catch (_err) {
    sseEl.classList.add('offline');
  }
}

window.addEventListener('hashchange', () => {
  const hashId = window.location.hash.replace('#', '');
  if (hashId && hashId !== activeDashboardId) navigate(hashId);
});

connectSse();
const initial = window.location.hash.replace('#', '') || 'operations';
navigate(initial);
