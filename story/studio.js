// SwishFish Adventures — Live Supabase-Backed Book Studio & Storyboard Manager
// Hosted at https://www.swishfish.com/story/ (GitHub Pages + Supabase DB & Storage + Offline Sync)

import { SUPABASE_CONFIG } from './config.js?v=4';

const SESSION_LS_KEY = 'swishfish_admin_session_v1';
const SESSION_SS_KEY = 'swishfish_admin_session_tmp_v1';
const CACHE_LS_KEY = 'swishfish_story_cache_v1';
const QUEUE_LS_KEY = 'swishfish_story_queue_v1';
const MEDIA_CACHE_NAME = 'swishstory-media-v1';
const STORAGE_BUCKET = 'story-assets';
const STORAGE_PUBLIC_PREFIX = `${SUPABASE_CONFIG.url}/storage/v1/object/public/${STORAGE_BUCKET}/`;
const CARD_DND_MIME = 'application/x-swishfish-card';

const STATUS_LABELS = {
  needs_art: 'Needs Art',
  rough_draft: 'Rough Draft',
  refining: 'Refining',
  locked: 'Locked',
};

const state = {
  pages: [],
  books: [],
  slotMeta: { books: {}, chapters: {} },
  refs: [],
  byStatus: {},
  notesCount: 0,
  view: 'grid', // 'grid' | 'scroll' | 'spread' | 'focus'
  gridScope: 'all', // Default view: ALL 147 pages! ('all' | 'book' | 'chapter')
  book: 1,
  chapter: 1,
  statusFilter: 'all', // 'all' | 'has_notes' | 'needs_art' | 'rough_draft' | 'refining' | 'locked'
  search: '',
  focusPageId: 'b01_c01_p01',
  spreadIndex: 0,
  expandedBooks: new Set([1]),
  cacheBust: Date.now(),
  uploadTargetPageId: null,
  moveTargetPageId: null,
  draggingPageId: null,
  isReordering: false,
  isSyncingQueue: false,
  isPreloadingOffline: false,
  adminToken: '',
  isAdmin: false,
  dataSource: 'supabase',
};

const saveTimers = new Map();

const $ = (sel) => document.querySelector(sel);
const isMobileLayout = () => window.matchMedia('(max-width: 900px)').matches;
const isOffline = () => typeof navigator !== 'undefined' && navigator.onLine === false;
const escapeHtml = (str) =>
  String(str ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');

let toastTimer = null;
function showToast(msg) {
  const el = $('#toast');
  el.textContent = msg;
  el.classList.add('visible');
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => el.classList.remove('visible'), 3200);
}

function setSaveIndicator(mode, text) {
  const el = $('#save-indicator');
  if (!el) return;
  el.className = `save-indicator ${mode || ''}`;
  el.textContent = text;
}

// =========================================================================
// Offline Cache, Edit Queue & Service Worker
// =========================================================================
function registerStoryServiceWorker() {
  if (!('serviceWorker' in navigator)) return;
  navigator.serviceWorker.register('./sw.js', { scope: './' }).catch(() => {});
}

function loadLocalManuscriptCache() {
  try {
    const raw = localStorage.getItem(CACHE_LS_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) && parsed.length > 0 ? parsed : null;
  } catch {
    return null;
  }
}

function saveLocalManuscriptCache(pages) {
  try {
    localStorage.setItem(CACHE_LS_KEY, JSON.stringify(pages));
  } catch {}
}

function loadOfflineQueue() {
  try {
    const raw = localStorage.getItem(QUEUE_LS_KEY);
    if (!raw) return { patches: {}, orderedIds: null };
    const q = JSON.parse(raw);
    return {
      patches: q && typeof q.patches === 'object' && q.patches ? q.patches : {},
      orderedIds: Array.isArray(q?.orderedIds) ? q.orderedIds : null,
    };
  } catch {
    return { patches: {}, orderedIds: null };
  }
}

function saveOfflineQueue(queue) {
  try {
    const patchKeys = Object.keys(queue.patches || {});
    if (patchKeys.length === 0 && !queue.orderedIds) {
      localStorage.removeItem(QUEUE_LS_KEY);
    } else {
      localStorage.setItem(QUEUE_LS_KEY, JSON.stringify({ ...queue, updatedAt: Date.now() }));
    }
  } catch {}
  updateOfflinePill();
}

function pendingSyncCount(queue = loadOfflineQueue()) {
  return Object.keys(queue.patches || {}).length + (queue.orderedIds ? 1 : 0);
}

function queuePagePatch(pageId, patch) {
  const q = loadOfflineQueue();
  q.patches[pageId] = { ...(q.patches[pageId] || {}), ...patch };
  saveOfflineQueue(q);
}

function queueReorder(orderedIds) {
  const q = loadOfflineQueue();
  q.orderedIds = orderedIds;
  saveOfflineQueue(q);
}

function applyOfflineQueueToPages(pages) {
  const q = loadOfflineQueue();
  let result = pages.map((p) => {
    const pending = q.patches[p.id];
    return pending ? { ...p, ...pending } : { ...p };
  });

  if (q.orderedIds && q.orderedIds.length === result.length) {
    const byId = new Map(result.map((p) => [p.id, p]));
    const reordered = [];
    for (const id of q.orderedIds) {
      if (byId.has(id)) reordered.push(byId.get(id));
    }
    if (reordered.length === result.length) {
      const books = {};
      const chapters = {};
      for (const p of result) {
        if (!books[p.book]) books[p.book] = p.book_title;
        if (!chapters[p.series_chapter]) chapters[p.series_chapter] = p.chapter_title;
      }
      reordered.forEach((p, idx) => {
        const book = Math.floor(idx / 21) + 1;
        const chapter = Math.floor((idx % 21) / 7) + 1;
        const seriesChap = Math.floor(idx / 7) + 1;
        p.global_page = idx + 1;
        p.book = book;
        p.book_title = books[book] || p.book_title;
        p.chapter = chapter;
        p.series_chapter = seriesChap;
        p.chapter_title = chapters[seriesChap] || p.chapter_title;
        p.page = (idx % 7) + 1;
      });
      result = reordered;
    }
  }
  return result;
}

function updateOfflinePill() {
  const btn = $('#btn-sync-offline');
  if (!btn) return;
  const count = pendingSyncCount();
  const offline = isOffline();

  if (state.isSyncingQueue) {
    btn.className = 'icon-btn sync-pill syncing';
    btn.textContent = '↻ Syncing…';
    return;
  }

  if (count > 0) {
    btn.className = 'icon-btn sync-pill pending';
    if (offline) {
      btn.textContent = `✈ ${count} offline`;
      btn.title = `${count} change(s) saved on this device — will upload automatically when Wi-Fi returns`;
    } else {
      btn.textContent = `↑ Sync (${count})`;
      btn.title = `Click to upload ${count} offline change(s) to Supabase now`;
    }
    return;
  }

  if (offline) {
    btn.className = 'icon-btn sync-pill offline';
    btn.textContent = '✈ Offline';
    btn.title = 'Offline Mode — notes and edits save locally and upload when back online';
    return;
  }

  btn.className = 'icon-btn sync-pill hidden';
}

async function flushOfflineQueue(manualTrigger = false) {
  const q = loadOfflineQueue();
  const total = pendingSyncCount(q);
  if (total === 0) {
    if (manualTrigger) showToast('All edits are already synced to Supabase ✓');
    updateOfflinePill();
    return;
  }
  if (isOffline()) {
    if (manualTrigger) showToast(`${total} change(s) saved locally — will upload as soon as Wi-Fi returns.`);
    updateOfflinePill();
    return;
  }
  if (!state.isAdmin || !state.adminToken) {
    if (manualTrigger) {
      openAuthModal(`Sign in to upload your ${total} offline change(s) to Supabase.`);
    }
    updateOfflinePill();
    return;
  }
  if (state.isSyncingQueue) return;

  state.isSyncingQueue = true;
  updateOfflinePill();
  setSaveIndicator('saving', `Syncing ${total}…`);

  let synced = 0;
  let authFailed = false;

  try {
    // 1. Flush page patches
    for (const pid of Object.keys(q.patches)) {
      const patch = q.patches[pid];
      const res = await callRpc('sf_story_update_page', {
        p_session_token: state.adminToken,
        p_page_id: pid,
        p_patch: patch,
      });
      if (res && res.ok) {
        delete q.patches[pid];
        if (res.page) {
          const idx = state.pages.findIndex((p) => p.id === pid);
          if (idx >= 0) state.pages[idx] = res.page;
        }
        synced++;
        saveOfflineQueue(q);
      } else if ((res?.error || '').toLowerCase().includes('sign-in')) {
        authFailed = true;
        break;
      }
    }

    // 2. Flush pending reorder
    if (!authFailed && q.orderedIds) {
      const res = await callRpc('sf_story_reorder_pages', {
        p_session_token: state.adminToken,
        p_ordered_ids: q.orderedIds,
      });
      if (res && res.ok) {
        q.orderedIds = null;
        synced++;
        saveOfflineQueue(q);
      } else if ((res?.error || '').toLowerCase().includes('sign-in')) {
        authFailed = true;
      }
    }

    if (authFailed) {
      state.isAdmin = false;
      updateAuthUi();
      openAuthModal('Your admin session expired — sign in to upload your offline edits.');
    } else if (synced > 0) {
      saveLocalManuscriptCache(state.pages);
      setSaveIndicator('saved', 'Cloud Synced ✓');
      showToast(`Uploaded ${synced} offline edit${synced === 1 ? '' : 's'} to Supabase ✓`);
    }
  } catch {
    setSaveIndicator('', 'Offline Queue');
    if (manualTrigger) showToast('Still offline — edits remain safely queued on this device.');
  } finally {
    state.isSyncingQueue = false;
    updateOfflinePill();
  }
}

async function preloadAllOffline() {
  if (state.isPreloadingOffline) return;
  if (isOffline()) {
    showToast('Connect to Wi-Fi first to download all 147 illustrations.');
    return;
  }
  if (!('caches' in window)) {
    showToast('Offline cache storage is not available in this browser.');
    return;
  }

  const btn = $('#btn-cache-offline');
  state.isPreloadingOffline = true;
  if (btn) btn.disabled = true;

  try {
    saveLocalManuscriptCache(state.pages);
    const cache = await caches.open(MEDIA_CACHE_NAME);
    const urls = [];
    for (const p of state.pages) {
      if (hasRenderableImage(p)) {
        const clean = isRemoteUrl(p.image_path)
          ? p.image_path.split('?')[0]
          : new URL(`./${p.image_path.replace(/^\/+/, '')}`, window.location.href).href;
        urls.push(clean);
      }
    }

    let done = 0;
    const total = urls.length;
    const BATCH = 6;
    for (let i = 0; i < total; i += BATCH) {
      const slice = urls.slice(i, i + BATCH);
      await Promise.all(
        slice.map(async (u) => {
          try {
            const existing = await cache.match(u);
            if (!existing) {
              const res = await fetch(u);
              if (res && (res.status === 200 || res.type === 'opaque')) {
                await cache.put(u, res);
              }
            }
          } catch {}
          done++;
        })
      );
      if (btn) btn.textContent = `✈ Caching ${done}/${total}…`;
    }

    if (btn) btn.textContent = `✓ All ${total} Ready Offline`;
    showToast(`All ${total} illustrations cached for Airplane Mode!`);
  } catch (err) {
    if (btn) btn.textContent = '✈ Save All 147 Offline';
    showToast(`Offline download interrupted: ${err.message}`);
  } finally {
    state.isPreloadingOffline = false;
    if (btn) btn.disabled = false;
  }
}

// =========================================================================
// Mobile Drawer & Scroll Helpers
// =========================================================================
function openDrawer() {
  $('#studio-sidebar').classList.add('drawer-open');
  $('#drawer-backdrop').classList.add('open');
  document.body.style.overflow = 'hidden';
}

function closeDrawer() {
  $('#studio-sidebar').classList.remove('drawer-open');
  $('#drawer-backdrop').classList.remove('open');
  document.body.style.overflow = '';
}

function scrollToTop() {
  if (isMobileLayout()) {
    window.scrollTo({ top: 0, behavior: 'smooth' });
  } else {
    $('#workspace')?.scrollTo({ top: 0, behavior: 'smooth' });
  }
}

function scrollToElement(id) {
  const el = document.getElementById(id);
  if (el) el.scrollIntoView({ behavior: 'smooth', block: 'start' });
}

// =========================================================================
// Supabase Helpers (Zero-dependency REST + RPC + Storage)
// =========================================================================
function sbHeaders(extra = {}) {
  return {
    apikey: SUPABASE_CONFIG.anonKey,
    Authorization: `Bearer ${SUPABASE_CONFIG.anonKey}`,
    'Content-Type': 'application/json',
    ...extra,
  };
}

async function callRpc(fnName, params = {}) {
  const res = await fetch(`${SUPABASE_CONFIG.url}/rest/v1/rpc/${fnName}`, {
    method: 'POST',
    headers: sbHeaders(),
    body: JSON.stringify(params),
  });
  const text = await res.text();
  let json = {};
  try {
    json = text ? JSON.parse(text) : {};
  } catch {
    json = { ok: false, error: text || `HTTP ${res.status}` };
  }
  if (!res.ok) {
    throw new Error(json.message || json.error || `RPC ${fnName} failed (HTTP ${res.status})`);
  }
  return json;
}

function loadSavedToken() {
  try {
    return localStorage.getItem(SESSION_LS_KEY) || sessionStorage.getItem(SESSION_SS_KEY) || '';
  } catch {
    return '';
  }
}

function saveToken(token, remember) {
  state.adminToken = token || '';
  try {
    localStorage.removeItem(SESSION_LS_KEY);
    sessionStorage.removeItem(SESSION_SS_KEY);
    if (token) {
      if (remember) localStorage.setItem(SESSION_LS_KEY, token);
      else sessionStorage.setItem(SESSION_SS_KEY, token);
    }
  } catch {}
}

async function verifyExistingSession() {
  const tok = loadSavedToken();
  if (!tok) {
    state.adminToken = '';
    state.isAdmin = false;
    updateAuthUi();
    return;
  }
  // If offline, trust the saved 30-day session token so offline editing stays unlocked!
  if (isOffline()) {
    state.adminToken = tok;
    state.isAdmin = true;
    updateAuthUi();
    return;
  }
  try {
    const res = await callRpc('sf_story_verify_session', { p_session_token: tok });
    if (res && res.ok) {
      state.adminToken = tok;
      state.isAdmin = true;
    } else {
      saveToken('', false);
      state.isAdmin = false;
    }
  } catch {
    // Network error while verifying -> keep session active for offline queue
    state.adminToken = tok;
    state.isAdmin = true;
  }
  updateAuthUi();
}

function updateAuthUi() {
  const btn = $('#btn-auth-toggle');
  const logoutBtn = $('#btn-auth-logout');
  if (state.isAdmin) {
    btn.classList.add('unlocked');
    btn.textContent = isMobileLayout() ? '🔓 Edit' : '🔓 Admin Live Edit';
    btn.title = 'Signed in — edits, notes & page order auto-save (online & offline)';
    if (logoutBtn) logoutBtn.style.display = 'inline-flex';
  } else {
    btn.classList.remove('unlocked');
    btn.textContent = isMobileLayout() ? '🔒 Edit' : '🔒 Sign In to Edit';
    btn.title = 'Sign in with your SwishFish Admin password to unlock live editing';
    if (logoutBtn) logoutBtn.style.display = 'none';
  }
}

function openAuthModal(hintMsg = '') {
  const errEl = $('#auth-error');
  if (hintMsg) {
    errEl.className = 'regen-banner show error';
    errEl.textContent = hintMsg;
  } else {
    errEl.className = 'regen-banner';
    errEl.textContent = '';
  }
  $('#auth-modal').classList.add('open');
  setTimeout(() => $('#auth-password')?.focus(), 50);
}

function requireAdmin(actionLabel = 'save changes', allowOffline = false) {
  if (state.isAdmin && state.adminToken) return true;
  if (allowOffline && isOffline()) return true;
  openAuthModal(`Please sign in with your SwishFish Admin password to ${actionLabel}.`);
  return false;
}

// =========================================================================
// Asset Path & Version Helpers
// =========================================================================
function isRemoteUrl(val) {
  return typeof val === 'string' && /^https?:\/\//i.test(val);
}

function versionValueToImagePath(ver) {
  if (!ver) return '';
  if (isRemoteUrl(ver)) return ver;
  if (ver.startsWith('assets/')) return ver;
  return `assets/pages/${ver}`;
}

function versionLabel(ver, pageId) {
  if (!ver) return 'No art yet';
  const base = ver.split('/').pop().split('?')[0];
  if (base === `${pageId}.webp` || base === `${pageId}.png`) return 'v1 (Watercolor)';
  if (base === `${pageId}_v0_draft.webp` || base === `${pageId}_v0_draft.png`) return 'v0 (PDF Draft)';
  const m = base.match(/_v(\d+)\.(png|webp|jpe?g)$/i);
  if (m) return `v${m[1]}${isRemoteUrl(ver) ? ' (Cloud)' : ''}`;
  return base;
}

function activeVersionKey(page) {
  const ip = page.image_path || '';
  if (isRemoteUrl(ip)) return ip;
  return ip.split('/').pop();
}

function hasRenderableImage(page) {
  const versions = Array.isArray(page.versions) ? page.versions : [];
  if (!versions.length) return false;
  const active = activeVersionKey(page);
  return versions.includes(active) || versions.includes(page.image_path);
}

function resolveAssetUrl(path) {
  if (!path) return '';
  if (isRemoteUrl(path)) {
    const sep = path.includes('?') ? '&' : '?';
    return `${path}${sep}t=${state.cacheBust}`;
  }
  const clean = path.replace(/^\/+/, '');
  return `./${clean}?t=${state.cacheBust}`;
}

function nextUploadFilename(page, ext = 'webp') {
  const pid = page.id;
  const versions = Array.isArray(page.versions) ? page.versions : [];
  let maxV = 1;
  for (const v of versions) {
    const base = String(v).split('/').pop().split('?')[0];
    const m = base.match(new RegExp(`^${pid}_v(\\d+)\\.`, 'i'));
    if (m) maxV = Math.max(maxV, parseInt(m[1], 10));
  }
  return `${pid}_v${maxV + 1}.${ext}`;
}

// =========================================================================
// Data Loading, Live Editing & Atomic Reordering
// =========================================================================
function captureSlotMeta(pages) {
  const books = {};
  const chapters = {};
  for (const p of pages) {
    if (!books[p.book]) books[p.book] = p.book_title || `Book ${p.book}`;
    if (!chapters[p.series_chapter]) chapters[p.series_chapter] = p.chapter_title || `Chapter ${p.series_chapter}`;
  }
  state.slotMeta = { books, chapters };
}

function buildBooksTree(pages) {
  const books = new Map();
  for (const p of pages) {
    if (!books.has(p.book)) {
      books.set(p.book, { book: p.book, title: p.book_title || `Book ${p.book}`, chapters: new Map() });
    }
    const bk = books.get(p.book);
    if (!bk.chapters.has(p.chapter)) {
      bk.chapters.set(p.chapter, {
        chapter: p.chapter,
        series_chapter: p.series_chapter || (p.book - 1) * 3 + p.chapter,
        title: p.chapter_title || `Chapter ${p.chapter}`,
      });
    }
  }
  return Array.from(books.values())
    .sort((a, b) => a.book - b.book)
    .map((bk) => ({
      ...bk,
      chapters: Array.from(bk.chapters.values()).sort((a, b) => a.chapter - b.chapter),
    }));
}

function slotDescription(pos1Based) {
  const idx = Math.max(0, Math.min(146, pos1Based - 1));
  const book = Math.floor(idx / 21) + 1;
  const chap = Math.floor((idx % 21) / 7) + 1;
  const seriesChap = Math.floor(idx / 7) + 1;
  const pageInChap = (idx % 7) + 1;
  const bkTitle = state.slotMeta.books[book] || `Book ${book}`;
  const chTitle = state.slotMeta.chapters[seriesChap] || `Chapter ${seriesChap}`;
  return `Book ${book} (${bkTitle}) · Ch ${seriesChap}: ${chTitle} · Page ${pageInChap} of 7`;
}

function isNetworkError(err) {
  if (isOffline()) return true;
  if (!err) return false;
  if (err.name === 'TypeError') return true;
  const msg = String(err.message || '').toLowerCase();
  return (
    msg.includes('failed to fetch') ||
    msg.includes('networkerror') ||
    msg.includes('load failed') ||
    msg.includes('network request failed')
  );
}

async function loadStudioData() {
  setSaveIndicator('saving', 'Loading…');
  try {
    const [refsRes, sbRes] = await Promise.all([
      fetch('./assets/refs/refs_manifest.json?v=4').catch(() => null),
      isOffline()
        ? Promise.resolve(null)
        : fetch(`${SUPABASE_CONFIG.url}/rest/v1/swishfish_story_pages?select=*&order=global_page.asc`, {
            headers: sbHeaders(),
          }).catch(() => null),
    ]);

    if (refsRes && refsRes.ok) {
      state.refs = await refsRes.json();
    }

    let pages = null;
    if (sbRes && sbRes.ok) {
      const rows = await sbRes.json();
      if (Array.isArray(rows) && rows.length > 0) {
        pages = rows;
        state.dataSource = 'supabase';
        saveLocalManuscriptCache(rows);
      }
    }

    if (!pages) {
      const cached = loadLocalManuscriptCache();
      if (cached && cached.length > 0) {
        pages = cached;
        state.dataSource = 'offline_cache';
      }
    }

    if (!pages) {
      const fallbackRes = await fetch('./data/manuscript.json?v=4');
      if (!fallbackRes.ok) throw new Error('Could not load manuscript data');
      pages = await fallbackRes.json();
      state.dataSource = 'static';
      saveLocalManuscriptCache(pages);
    }

    pages.sort((a, b) => a.global_page - b.global_page);
    captureSlotMeta(pages);
    pages = applyOfflineQueueToPages(pages);
    state.pages = pages;
    state.books = buildBooksTree(pages);
    recomputeStatusCounts();
    if (!state.pages.some((p) => p.id === state.focusPageId) && state.pages.length) {
      state.focusPageId = state.pages[0].id;
    }

    await verifyExistingSession();
    updateOfflinePill();

    const queued = pendingSyncCount();
    if (queued > 0) {
      setSaveIndicator('', isOffline() ? `Offline (${queued})` : `Pending Sync (${queued})`);
    } else if (isOffline() || state.dataSource === 'offline_cache') {
      setSaveIndicator('saved', 'Offline Ready ✈');
    } else if (state.dataSource === 'supabase') {
      setSaveIndicator('saved', 'Cloud Synced ✓');
    } else {
      setSaveIndicator('saved', 'Local Copy');
    }

    renderAll();

    if (!isOffline() && queued > 0 && state.isAdmin) {
      flushOfflineQueue(false);
    }
  } catch (err) {
    setSaveIndicator('', 'Load error');
    $('#workspace').innerHTML = `<div style="padding:40px; color:#b5473c;">Failed to load SwishFish Book Studio: ${escapeHtml(err.message)}</div>`;
  }
}

async function patchPage(pageId, patch, immediateToast = false) {
  if (!requireAdmin('save changes', true)) return null;

  const localIdx = state.pages.findIndex((p) => p.id === pageId);
  if (localIdx >= 0) {
    state.pages[localIdx] = { ...state.pages[localIdx], ...patch };
    saveLocalManuscriptCache(state.pages);
    recomputeStatusCounts();
    renderSidebarProgress();
    renderFilterPillCounts();
  }

  // Offline (or signed-out while offline): queue locally for automatic upload later
  if (isOffline() || !state.adminToken) {
    queuePagePatch(pageId, patch);
    setSaveIndicator('saved', 'Saved Offline ✈');
    if (immediateToast) showToast('Saved locally — will upload when Wi-Fi returns ✈');
    return localIdx >= 0 ? state.pages[localIdx] : null;
  }

  setSaveIndicator('saving', 'Saving…');
  try {
    const res = await callRpc('sf_story_update_page', {
      p_session_token: state.adminToken,
      p_page_id: pageId,
      p_patch: patch,
    });
    if (!res || !res.ok) {
      if ((res?.error || '').toLowerCase().includes('sign-in')) {
        state.isAdmin = false;
        updateAuthUi();
        openAuthModal(res.error);
      }
      throw new Error(res?.error || 'Save failed');
    }

    const idx = state.pages.findIndex((p) => p.id === pageId);
    if (idx >= 0 && res.page) state.pages[idx] = res.page;
    saveLocalManuscriptCache(state.pages);
    recomputeStatusCounts();
    setSaveIndicator('saved', 'Saved ✓');
    if (immediateToast) showToast(`Saved ${pageId} to Supabase`);
    renderSidebarProgress();
    renderFilterPillCounts();
    return res.page;
  } catch (err) {
    if (isNetworkError(err)) {
      queuePagePatch(pageId, patch);
      setSaveIndicator('saved', 'Saved Offline ✈');
      showToast('No connection — edit saved offline & queued to sync ✈');
      return localIdx >= 0 ? state.pages[localIdx] : null;
    }
    setSaveIndicator('', 'Save error');
    showToast(`Save error (${pageId}): ${err.message}`);
    return null;
  }
}

function schedulePatch(pageId, field, value) {
  if (!state.isAdmin && !isOffline()) {
    requireAdmin(field === 'notes' ? 'save revision notes' : 'edit manuscript text');
    return;
  }
  const key = `${pageId}:${field}`;
  clearTimeout(saveTimers.get(key));

  const p = state.pages.find((x) => x.id === pageId);
  if (p) {
    p[field] = value;
    saveLocalManuscriptCache(state.pages);
  }
  if (field === 'notes') {
    recomputeStatusCounts();
    renderFilterPillCounts();
  }

  if (isOffline() || !state.adminToken) {
    queuePagePatch(pageId, { [field]: value });
    setSaveIndicator('saved', 'Saved Offline ✈');
    return;
  }

  setSaveIndicator('saving', 'Editing…');
  saveTimers.set(
    key,
    setTimeout(() => {
      patchPage(pageId, { [field]: value });
    }, 500)
  );
}

async function movePageToIndex(pageId, targetIndex) {
  if (!requireAdmin('reorder pages', true)) return;
  if (state.isReordering) return;

  const fromIdx = state.pages.findIndex((p) => p.id === pageId);
  if (fromIdx < 0) return;

  const clampedTarget = Math.max(0, Math.min(state.pages.length - 1, targetIndex));
  if (fromIdx === clampedTarget) return;

  const previousSnapshot = state.pages.map((p) => ({ ...p }));
  const nextPages = [...state.pages];
  const [moved] = nextPages.splice(fromIdx, 1);
  nextPages.splice(clampedTarget, 0, moved);

  // Recalculate global_page, book, chapter, series_chapter, page locally
  nextPages.forEach((p, idx) => {
    const gp = idx + 1;
    const book = Math.floor(idx / 21) + 1;
    const chapter = Math.floor((idx % 21) / 7) + 1;
    const seriesChap = Math.floor(idx / 7) + 1;
    const pageInChap = (idx % 7) + 1;
    p.global_page = gp;
    p.book = book;
    p.book_title = state.slotMeta.books[book] || p.book_title;
    p.chapter = chapter;
    p.series_chapter = seriesChap;
    p.chapter_title = state.slotMeta.chapters[seriesChap] || p.chapter_title;
    p.page = pageInChap;
  });

  state.pages = nextPages;
  state.books = buildBooksTree(nextPages);
  saveLocalManuscriptCache(nextPages);
  const orderedIds = nextPages.map((p) => p.id);

  if (isOffline() || !state.adminToken) {
    queueReorder(orderedIds);
    setSaveIndicator('saved', 'Order Queued ✈');
    showToast(`Moved to Page ${clampedTarget + 1} (saved offline ✈)`);
    renderAll();
    return;
  }

  state.isReordering = true;
  setSaveIndicator('saving', 'Saving order…');
  renderAll();

  try {
    const res = await callRpc('sf_story_reorder_pages', {
      p_session_token: state.adminToken,
      p_ordered_ids: orderedIds,
    });
    if (!res || !res.ok) {
      throw new Error(res?.error || 'Could not save new page order');
    }
    setSaveIndicator('saved', 'Order Saved ✓');
    showToast(`Moved to Page ${clampedTarget + 1} (Book ${moved.book} · Ch ${moved.series_chapter}) ✓`);
  } catch (err) {
    if (isNetworkError(err)) {
      queueReorder(orderedIds);
      setSaveIndicator('saved', 'Order Queued ✈');
      showToast(`No connection — moved to Page ${clampedTarget + 1} & queued offline ✈`);
    } else {
      // Roll back cleanly if Supabase explicitly rejected
      state.pages = previousSnapshot;
      state.books = buildBooksTree(previousSnapshot);
      saveLocalManuscriptCache(previousSnapshot);
      setSaveIndicator('', 'Reorder error');
      showToast(`Reorder failed: ${err.message}`);
      renderAll();
    }
  } finally {
    state.isReordering = false;
  }
}

async function uploadImageForPage(pageId, file) {
  if (isOffline()) {
    showToast('Image uploads require Wi-Fi — notes & page reorders work offline!');
    return;
  }
  if (!requireAdmin('upload new artwork versions')) return;
  if (!file || !file.type.startsWith('image/')) {
    showToast('Please select a PNG, JPG, or WebP image file.');
    return;
  }

  const page = state.pages.find((p) => p.id === pageId);
  if (!page) return;

  const ext = file.type === 'image/png' ? 'png' : file.type === 'image/webp' ? 'webp' : 'jpg';
  const filename = nextUploadFilename(page, ext);
  const objectPath = `pages/${filename}`;

  setSaveIndicator('saving', 'Uploading…');
  showToast(`Uploading ${filename} to Supabase Storage…`);

  try {
    const uploadRes = await fetch(
      `${SUPABASE_CONFIG.url}/storage/v1/object/${STORAGE_BUCKET}/${objectPath}`,
      {
        method: 'POST',
        headers: {
          apikey: SUPABASE_CONFIG.anonKey,
          Authorization: `Bearer ${SUPABASE_CONFIG.anonKey}`,
          'x-admin-token': state.adminToken,
          'x-upsert': 'true',
          'Content-Type': file.type,
        },
        body: file,
      }
    );

    if (!uploadRes.ok) {
      const errBody = await uploadRes.text();
      throw new Error(`Storage upload failed (HTTP ${uploadRes.status}): ${errBody.slice(0, 180)}`);
    }

    const publicUrl = `${STORAGE_PUBLIC_PREFIX}${objectPath}`;
    const newVersions = Array.from(new Set([...(page.versions || []), publicUrl]));
    const patch = { versions: newVersions, image_path: publicUrl };
    if (page.status === 'needs_art') patch.status = 'rough_draft';

    const updated = await patchPage(pageId, patch);
    if (updated) {
      state.cacheBust = Date.now();
      showToast(`Uploaded ${filename} & set active!`);
      renderAll();
    }
  } catch (err) {
    setSaveIndicator('', 'Upload error');
    showToast(`Upload failed: ${err.message}`);
  }
}

function recomputeStatusCounts() {
  const counts = { needs_art: 0, rough_draft: 0, refining: 0, locked: 0 };
  let notesCount = 0;
  for (const p of state.pages) {
    counts[p.status] = (counts[p.status] || 0) + 1;
    if ((p.notes || '').trim()) notesCount++;
  }
  state.byStatus = counts;
  state.notesCount = notesCount;
}

// =========================================================================
// Move Page Modal Helpers
// =========================================================================
function openMoveModal(pageId) {
  if (!requireAdmin('reorder pages', true)) return;
  const p = state.pages.find((x) => x.id === pageId);
  if (!p) return;

  state.moveTargetPageId = pageId;
  $('#move-modal-desc').innerHTML = `Currently at <strong>Page ${p.global_page}</strong> (<code>${p.id}</code> — Book ${p.book}, Ch ${p.series_chapter}). Enter the new position (1–147):`;
  const input = $('#move-target-page');
  input.value = String(p.global_page);
  $('#move-slot-preview').textContent = slotDescription(p.global_page);
  $('#move-modal').classList.add('open');
  setTimeout(() => {
    input.focus();
    input.select();
  }, 50);
}

// =========================================================================
// Touch Swipe Helper (Spread & Focus Views)
// =========================================================================
function attachSwipeHandler(el, onSwipeLeft, onSwipeRight) {
  let startX = 0;
  let startY = 0;
  el.addEventListener(
    'touchstart',
    (e) => {
      if (e.touches.length !== 1) return;
      startX = e.touches[0].clientX;
      startY = e.touches[0].clientY;
    },
    { passive: true }
  );
  el.addEventListener(
    'touchend',
    (e) => {
      if (!startX && !startY) return;
      const t = e.changedTouches[0];
      const dx = t.clientX - startX;
      const dy = t.clientY - startY;
      startX = 0;
      startY = 0;
      if (Math.abs(dx) > 52 && Math.abs(dx) > Math.abs(dy) * 1.4) {
        if (dx < 0) onSwipeLeft();
        else onSwipeRight();
      }
    },
    { passive: true }
  );
}

// =========================================================================
// Filtering & View Rendering
// =========================================================================
function getVisiblePages() {
  const q = state.search.trim().toLowerCase();
  const isFilteringGlobally = state.statusFilter !== 'all' || q.length > 0;

  return state.pages.filter((p) => {
    if (!isFilteringGlobally) {
      if (state.view === 'grid') {
        if (state.gridScope === 'chapter') return p.book === state.book && p.chapter === state.chapter;
        if (state.gridScope === 'book') return p.book === state.book;
        return true; // 'all' (147)
      }
      if (state.view === 'scroll' || state.view === 'spread') {
        return p.book === state.book;
      }
    }
    if (state.statusFilter === 'has_notes') {
      if (!(p.notes || '').trim()) return false;
    } else if (state.statusFilter !== 'all' && p.status !== state.statusFilter) {
      return false;
    }
    if (q) {
      const hay = `${p.id} ${p.narrative_text} ${p.visual_prompt} ${p.notes} ${p.chapter_title} ${p.book_title} page ${p.global_page}`.toLowerCase();
      if (!hay.includes(q)) return false;
    }
    return true;
  });
}

function renderAll() {
  updateAuthUi();
  renderSidebarProgress();
  renderBookTree();
  renderMobileBookSelect();
  renderHeaderAndFilters();
  renderWorkspace();
}

function renderSidebarProgress() {
  const total = state.pages.length || 147;
  const locked = state.byStatus.locked || 0;
  const refining = state.byStatus.refining || 0;
  const rough = state.byStatus.rough_draft || 0;
  const withArt = locked + refining + rough;

  $('#progress-label').textContent = `${withArt}/${total} illustrated · ${locked} locked`;
  $('#progress-pct').textContent = `${Math.round((withArt / total) * 100)}%`;
  $('#seg-locked').style.width = `${(locked / total) * 100}%`;
  $('#seg-refining').style.width = `${(refining / total) * 100}%`;
  $('#seg-rough').style.width = `${(rough / total) * 100}%`;
}

function renderMobileBookSelect() {
  const sel = $('#mobile-book-select');
  if (!sel) return;
  sel.innerHTML = state.books
    .map(
      (bk) =>
        `<option value="${bk.book}" ${bk.book === state.book ? 'selected' : ''}>Book ${bk.book}: ${escapeHtml(bk.title)}</option>`
    )
    .join('');
}

function renderBookTree() {
  const nav = $('#book-tree');
  nav.innerHTML = state.books
    .map((bk) => {
      const expanded = state.expandedBooks.has(bk.book);
      const isCurrentBook = bk.book === state.book;
      const bkPages = state.pages.filter((p) => p.book === bk.book);
      const artDone = bkPages.filter((p) => hasRenderableImage(p)).length;

      const chaptersHtml = bk.chapters
        .map((ch) => {
          const active = isCurrentBook && ch.chapter === state.chapter;
          return `
            <li>
              <button class="chapter-btn ${active ? 'active' : ''}" data-book="${bk.book}" data-chapter="${ch.chapter}" type="button">
                <span><span class="chap-num">C${ch.series_chapter}</span>${escapeHtml(ch.title)}</span>
              </button>
            </li>`;
        })
        .join('');

      return `
        <div class="book-group ${expanded ? 'expanded' : ''}">
          <button class="book-btn ${isCurrentBook ? 'active' : ''}" data-toggle-book="${bk.book}" type="button">
            <span>Book ${bk.book}: ${escapeHtml(bk.title)}</span>
            <span class="book-meta">${artDone}/21</span>
          </button>
          <ul class="chapter-list">${chaptersHtml}</ul>
        </div>`;
    })
    .join('');

  nav.querySelectorAll('[data-toggle-book]').forEach((btn) => {
    btn.addEventListener('click', () => {
      const b = Number(btn.dataset.toggleBook);
      if (state.expandedBooks.has(b) && state.book === b) {
        state.expandedBooks.delete(b);
        renderBookTree();
      } else {
        selectBook(b, 1, true);
      }
    });
  });

  nav.querySelectorAll('[data-chapter]').forEach((btn) => {
    btn.addEventListener('click', () => {
      selectBook(Number(btn.dataset.book), Number(btn.dataset.chapter), true);
      if (isMobileLayout()) closeDrawer();
    });
  });
}

function selectBook(bookNum, chapterNum = 1, scrollAfter = true) {
  state.book = bookNum;
  state.chapter = chapterNum;
  state.expandedBooks.add(bookNum);
  state.statusFilter = 'all';
  state.search = '';
  $('#search-input').value = '';
  const first = state.pages.find((p) => p.book === bookNum && p.chapter === chapterNum);
  if (first) {
    state.focusPageId = first.id;
    const bkPages = state.pages.filter((p) => p.book === bookNum);
    state.spreadIndex = Math.max(0, Math.floor(bkPages.findIndex((p) => p.id === first.id) / 2));
  }
  renderAll();
  if (!scrollAfter) return;

  if (state.view === 'grid' && state.gridScope === 'all') {
    scrollToElement(`grid-ch-${bookNum}-${chapterNum}`);
  } else if (state.view === 'grid' && state.gridScope === 'book' && chapterNum > 1) {
    scrollToElement(`grid-ch-${bookNum}-${chapterNum}`);
  } else if (state.view === 'scroll' && chapterNum > 1) {
    scrollToElement(`scroll-ch-${bookNum}-${chapterNum}`);
  } else {
    scrollToTop();
  }
}

function renderFilterPillCounts() {
  const total = state.pages.length;
  $('#status-filter-pills')
    .querySelectorAll('.filter-pill')
    .forEach((pill) => {
      const st = pill.dataset.status;
      pill.classList.toggle('active', state.statusFilter === st);
      if (st === 'all') pill.textContent = `All (${total})`;
      else if (st === 'has_notes') pill.textContent = `Has Notes (${state.notesCount})`;
      else pill.textContent = `${STATUS_LABELS[st]} (${state.byStatus[st] || 0})`;
    });
}

function renderHeaderAndFilters() {
  document.querySelectorAll('.view-tab').forEach((t) => {
    t.classList.toggle('active', t.dataset.view === state.view);
  });

  const scopeWrap = $('#grid-scope-switcher');
  if (scopeWrap) {
    const showScope = state.view === 'grid' && state.statusFilter === 'all' && !state.search.trim();
    scopeWrap.classList.toggle('hidden', !showScope);
    scopeWrap.querySelectorAll('.scope-btn').forEach((btn) => {
      btn.classList.toggle('active', btn.dataset.scope === state.gridScope);
    });
  }

  renderFilterPillCounts();

  const q = state.search.trim();
  if (state.statusFilter !== 'all' || q) {
    const visible = getVisiblePages();
    const lbl = state.statusFilter === 'has_notes' ? 'Pages With Notes' : STATUS_LABELS[state.statusFilter];
    $('#location-heading').textContent = q ? `Search: "${q}"` : `Filtered: ${lbl}`;
    $('#location-sub').textContent = `${visible.length} matching page${visible.length === 1 ? '' : 's'} across series`;
    return;
  }

  const bk = state.books.find((b) => b.book === state.book);
  const ch = bk?.chapters.find((c) => c.chapter === state.chapter);
  if (state.view === 'scroll') {
    $('#location-heading').textContent = `Book ${state.book}: ${bk?.title || ''}`;
    $('#location-sub').textContent = `Full-Book Scroll · Pages ${(state.book - 1) * 21 + 1}–${state.book * 21}`;
  } else if (state.view === 'spread') {
    $('#location-heading').textContent = `Book ${state.book}: ${bk?.title || ''}`;
    $('#location-sub').textContent = `Two-Page Spread · Pages ${(state.book - 1) * 21 + 1}–${state.book * 21}`;
  } else if (state.view === 'focus') {
    const p = state.pages.find((x) => x.id === state.focusPageId);
    $('#location-heading').textContent = p ? `Page ${p.global_page} · ${p.id}` : 'Single Page Focus';
    $('#location-sub').textContent = p ? `Book ${p.book}, Ch ${p.chapter}: ${p.chapter_title}` : 'Focus Studio';
  } else if (state.gridScope === 'book') {
    $('#location-heading').textContent = `Book ${state.book}: ${bk?.title || ''}`;
    $('#location-sub').textContent = `All 21 Pages · Drag ⠿ or use ← / → / Move to reorder`;
  } else if (state.gridScope === 'all') {
    $('#location-heading').textContent = 'Complete Series · All 147 Pages';
    $('#location-sub').textContent = 'Type notes directly below each page · Drag ⠿ or use ← / → / Move to reorder';
  } else {
    const startPg = (state.book - 1) * 21 + (state.chapter - 1) * 7 + 1;
    $('#location-heading').textContent = `Book ${state.book} · Ch ${ch?.series_chapter || state.chapter}: ${ch?.title || ''}`;
    $('#location-sub').textContent = `Pages ${startPg}–${startPg + 6}`;
  }
}

function renderWorkspace() {
  const ws = $('#workspace');
  if (state.view === 'grid') renderGridView(ws);
  else if (state.view === 'scroll') renderScrollView(ws);
  else if (state.view === 'spread') renderSpreadView(ws);
  else renderFocusView(ws);
}

function isCardDragEvent(e) {
  return Boolean(state.draggingPageId) || Array.from(e.dataTransfer?.types || []).includes(CARD_DND_MIME);
}

function attachCardDropAndReorderHandlers(card, pid) {
  const handle = card.querySelector('.drag-handle');

  // Enable card drag only when initiated from the drag handle so text selection in textareas stays natural
  if (handle) {
    handle.addEventListener('mousedown', () => card.setAttribute('draggable', 'true'));
    handle.addEventListener('mouseup', () => card.removeAttribute('draggable'));
  }

  card.addEventListener('dragstart', (e) => {
    if (!card.getAttribute('draggable')) {
      e.preventDefault();
      return;
    }
    state.draggingPageId = pid;
    e.dataTransfer.effectAllowed = 'move';
    e.dataTransfer.setData(CARD_DND_MIME, pid);
    e.dataTransfer.setData('text/plain', pid);
    requestAnimationFrame(() => card.classList.add('is-dragging'));
  });

  card.addEventListener('dragend', () => {
    state.draggingPageId = null;
    card.removeAttribute('draggable');
    card.classList.remove('is-dragging');
    document.querySelectorAll('.reorder-drop-target').forEach((el) => el.classList.remove('reorder-drop-target'));
  });

  card.addEventListener('dragover', (e) => {
    e.preventDefault();
    if (isCardDragEvent(e)) {
      if (state.draggingPageId && state.draggingPageId !== pid) {
        e.dataTransfer.dropEffect = 'move';
        card.classList.add('reorder-drop-target');
      }
    } else {
      card.classList.add('drag-over');
    }
  });

  card.addEventListener('dragleave', (e) => {
    if (!card.contains(e.relatedTarget)) {
      card.classList.remove('drag-over');
      card.classList.remove('reorder-drop-target');
    }
  });

  card.addEventListener('drop', (e) => {
    e.preventDefault();
    card.classList.remove('drag-over');
    card.classList.remove('reorder-drop-target');

    if (isCardDragEvent(e)) {
      const draggedId = state.draggingPageId || e.dataTransfer.getData(CARD_DND_MIME);
      if (draggedId && draggedId !== pid) {
        const targetIdx = state.pages.findIndex((p) => p.id === pid);
        if (targetIdx >= 0) movePageToIndex(draggedId, targetIdx);
      }
      state.draggingPageId = null;
      return;
    }

    const file = e.dataTransfer?.files?.[0];
    if (file) uploadImageForPage(pid, file);
  });
}

function attachImageOnlyDropHandlers(el, pageId) {
  el.addEventListener('dragover', (e) => {
    e.preventDefault();
    el.classList.add('drag-over');
  });
  el.addEventListener('dragleave', () => el.classList.remove('drag-over'));
  el.addEventListener('drop', (e) => {
    e.preventDefault();
    el.classList.remove('drag-over');
    const file = e.dataTransfer?.files?.[0];
    if (file) uploadImageForPage(pageId, file);
  });
}

// =========================================================================
// 1. GRID VIEW (Default: All 147 Pages with Inline Notes & Reordering)
// =========================================================================
function renderGridView(container) {
  const pages = getVisiblePages();
  if (!pages.length) {
    container.innerHTML = `<div style="text-align:center; padding:64px 20px; color:var(--ink-secondary);">No pages match the current filter.</div>`;
    return;
  }

  const isMultiChapter =
    state.statusFilter === 'all' && !state.search.trim() && state.gridScope !== 'chapter';

  if (isMultiChapter) {
    const groups = new Map();
    for (const p of pages) {
      const k = `${p.book}-${p.chapter}`;
      if (!groups.has(k)) groups.set(k, { meta: p, pages: [] });
      groups.get(k).pages.push(p);
    }
    container.innerHTML = Array.from(groups.values())
      .map(
        ({ meta, pages: grp }) => `
        <section id="grid-ch-${meta.book}-${meta.chapter}" class="grid-section-wrap">
          <div class="grid-chapter-banner">
            <h3>Book ${meta.book} · Chapter ${meta.series_chapter}: ${escapeHtml(meta.chapter_title)}</h3>
            <span>Pages ${grp[0].global_page}–${grp[grp.length - 1].global_page}</span>
          </div>
          <div class="chapter-grid">${grp.map(renderPageCardHtml).join('')}</div>
        </section>`
      )
      .join('');
  } else {
    container.innerHTML = `<div class="chapter-grid">${pages.map(renderPageCardHtml).join('')}</div>`;
  }

  container.querySelectorAll('.page-card').forEach((card) => {
    const pid = card.dataset.pageId;
    attachCardDropAndReorderHandlers(card, pid);

    card.querySelector('.art-frame').addEventListener('click', () => {
      state.focusPageId = pid;
      const p = state.pages.find((x) => x.id === pid);
      if (p) {
        state.book = p.book;
        state.chapter = p.chapter;
      }
      state.view = 'focus';
      renderAll();
      scrollToTop();
    });

    card.querySelector('.status-select').addEventListener('change', async (e) => {
      const prev = state.pages.find((x) => x.id === pid)?.status || 'rough_draft';
      const val = e.target.value;
      const saved = await patchPage(pid, { status: val }, true);
      if (saved) e.target.className = `status-select ${val}`;
      else e.target.value = prev;
    });

    card.querySelector("[data-action='move-earlier']")?.addEventListener('click', () => {
      const idx = state.pages.findIndex((x) => x.id === pid);
      if (idx > 0) movePageToIndex(pid, idx - 1);
    });

    card.querySelector("[data-action='move-later']")?.addEventListener('click', () => {
      const idx = state.pages.findIndex((x) => x.id === pid);
      if (idx >= 0 && idx < state.pages.length - 1) movePageToIndex(pid, idx + 1);
    });

    card.querySelector("[data-action='move-to']")?.addEventListener('click', () => {
      openMoveModal(pid);
    });

    const verSel = card.querySelector('.version-select');
    if (verSel) {
      verSel.addEventListener('change', async (e) => {
        const nextPath = versionValueToImagePath(e.target.value);
        if (state.isAdmin) {
          await patchPage(pid, { image_path: nextPath });
        } else {
          const p = state.pages.find((x) => x.id === pid);
          if (p) p.image_path = nextPath;
          showToast('Previewing version locally (sign in to save default)');
        }
        state.cacheBust = Date.now();
        renderWorkspace();
      });
    }

    card.querySelector("[data-action='upload']").addEventListener('click', () => {
      if (!requireAdmin('upload a new image version')) return;
      state.uploadTargetPageId = pid;
      $('#hidden-file-input').click();
    });

    card.querySelector("[data-action='copy']").addEventListener('click', () => {
      const p = state.pages.find((x) => x.id === pid);
      if (!p) return;
      navigator.clipboard?.writeText(p.visual_prompt).then(() => showToast(`Copied prompt for ${pid}`));
    });

    card.querySelector('.inline-narrative').addEventListener('input', (e) => {
      schedulePatch(pid, 'narrative_text', e.target.value);
    });

    const notesEl = card.querySelector('.inline-notes');
    const dotEl = card.querySelector('.note-dot');
    notesEl.addEventListener('input', (e) => {
      const hasVal = e.target.value.trim().length > 0;
      e.target.classList.toggle('has-content', hasVal);
      if (dotEl) dotEl.style.display = hasVal ? 'inline-block' : 'none';
      schedulePatch(pid, 'notes', e.target.value);
    });
  });
}

function renderPageCardHtml(p) {
  const activeKey = activeVersionKey(p);
  const hasImg = hasRenderableImage(p);
  const versions = Array.isArray(p.versions) ? p.versions : [];
  const hasNotes = Boolean((p.notes || '').trim());

  const versionOptions = versions.length
    ? versions
        .map((v) => {
          const selected = v === activeKey || v === p.image_path;
          return `<option value="${escapeHtml(v)}" ${selected ? 'selected' : ''}>${escapeHtml(versionLabel(v, p.id))}</option>`;
        })
        .join('')
    : `<option value="">Pending art</option>`;

  const statusOptions = Object.entries(STATUS_LABELS)
    .map(([k, lbl]) => `<option value="${k}" ${p.status === k ? 'selected' : ''}>${lbl}</option>`)
    .join('');

  const refChips = (p.refs || [])
    .map((r) => `<span class="ref-chip">${escapeHtml(r.split('/').pop().replace(/\.(png|webp)$/i, ''))}</span>`)
    .join('');

  return `
    <article class="page-card" data-page-id="${p.id}">
      <div class="card-header">
        <div class="card-header-left">
          <span class="drag-handle" title="Drag card to reorder">⠿</span>
          <div>
            <span class="page-id-tag">Pg ${p.global_page}</span>
            <span class="page-num-sub">${p.id} · B${p.book}C${p.chapter}</span>
          </div>
        </div>
        <select class="status-select ${p.status}" aria-label="Status for ${p.id}">
          ${statusOptions}
        </select>
      </div>

      <div class="reorder-bar">
        <div class="reorder-btns">
          <button class="reorder-btn" data-action="move-earlier" type="button" ${p.global_page <= 1 ? 'disabled' : ''} title="Move 1 page earlier">←</button>
          <button class="reorder-btn" data-action="move-later" type="button" ${p.global_page >= state.pages.length ? 'disabled' : ''} title="Move 1 page later">→</button>
          <button class="reorder-btn" data-action="move-to" type="button" title="Jump page to any position 1–147">⇅ Move…</button>
        </div>
        <div class="ref-chips">${refChips || `<span class="ref-chip">env</span>`}</div>
      </div>

      <div class="art-frame" title="Tap to open Single Page Focus · Drop image file to upload">
        ${
          hasImg
            ? `<img src="${resolveAssetUrl(p.image_path)}" alt="Illustration for ${p.id}" loading="lazy" />`
            : `<div class="art-placeholder"><strong>Queued for Next Art Batch</strong><span>Tap Swap or drop an image to upload</span></div>`
        }
        <div class="drop-hint">Drop image to upload to Supabase Storage</div>
      </div>

      <div class="card-controls">
        <select class="version-select" aria-label="Version for ${p.id}" ${versions.length ? '' : 'disabled'}>
          ${versionOptions}
        </select>
        <div class="card-mini-actions">
          <button class="mini-btn" data-action="upload" type="button" title="Upload new version to Supabase">Swap</button>
          <button class="mini-btn" data-action="copy" type="button" title="Copy visual prompt">Prompt</button>
        </div>
      </div>

      <div class="card-body">
        <textarea class="inline-narrative" aria-label="Narrative text for ${p.id}" placeholder="Read-aloud story text…">${escapeHtml(p.narrative_text)}</textarea>

        <div class="inline-notes-wrap">
          <label class="inline-notes-label" for="notes-${p.id}">
            <span><span class="note-dot" style="display:${hasNotes ? 'inline-block' : 'none'}"></span>Revision Notes</span>
            <span style="font-weight:400; text-transform:none;">Auto-saves</span>
          </label>
          <textarea id="notes-${p.id}" class="inline-notes ${hasNotes ? 'has-content' : ''}" rows="2" placeholder="Type notes for art/text updates…">${escapeHtml(p.notes)}</textarea>
        </div>
      </div>
    </article>`;
}

// =========================================================================
// 2. FULL-BOOK CONTINUOUS SCROLL VIEW (All 21 Pages Vertically!)
// =========================================================================
function renderScrollView(container) {
  const pages = getVisiblePages();
  if (!pages.length) {
    container.innerHTML = `<div style="text-align:center; padding:64px 20px; color:var(--ink-secondary);">No pages match the current filter.</div>`;
    return;
  }

  const isFiltered = state.statusFilter !== 'all' || state.search.trim().length > 0;
  const bk = state.books.find((b) => b.book === state.book);

  let html = `<div class="book-scroll-wrap">`;

  if (!isFiltered && bk) {
    const jumpPills = bk.chapters
      .map(
        (ch) =>
          `<button class="mini-btn" data-jump-ch="scroll-ch-${bk.book}-${ch.chapter}" type="button">Ch ${ch.series_chapter}: ${escapeHtml(ch.title)}</button>`
      )
      .join('');
    html += `
      <div class="book-scroll-cover">
        <div class="book-scroll-eyebrow">SwishFish Adventures · Book ${bk.book} of 7</div>
        <h2>${escapeHtml(bk.title)}</h2>
        <p>Pages ${(bk.book - 1) * 21 + 1}–${bk.book * 21} · Scroll smoothly through the entire book</p>
        <div class="chapter-jump-pills">${jumpPills}</div>
      </div>`;
  }

  let lastChapterKey = '';
  for (const p of pages) {
    const chKey = `${p.book}-${p.chapter}`;
    if (chKey !== lastChapterKey) {
      lastChapterKey = chKey;
      html += `
        <div id="scroll-ch-${p.book}-${p.chapter}" class="scroll-chapter-divider">
          <span>Chapter ${p.series_chapter}: ${escapeHtml(p.chapter_title)}</span>
        </div>`;
    }

    const hasImg = hasRenderableImage(p);
    html += `
      <article class="scroll-page-block">
        <div class="scroll-page-art" data-open-focus="${p.id}" title="Tap to edit or swap art">
          ${
            hasImg
              ? `<img src="${resolveAssetUrl(p.image_path)}" alt="Page ${p.global_page}" loading="lazy" />`
              : `<div class="art-placeholder"><strong>Queued for Next Watercolor Batch</strong><span>${p.id} · Page ${p.global_page}</span></div>`
          }
        </div>
        <div class="scroll-page-body">
          <p class="scroll-page-narrative">${escapeHtml(p.narrative_text)}</p>
          <div class="scroll-page-footer">
            <span>Page ${p.global_page} · <span class="page-id-tag">${p.id}</span></span>
            <button class="mini-btn" data-open-focus="${p.id}" type="button">Edit Page</button>
          </div>
        </div>
      </article>`;
  }

  if (!isFiltered) {
    const prevBook = state.book > 1 ? state.book - 1 : null;
    const nextBook = state.book < 7 ? state.book + 1 : null;
    html += `
      <div class="book-scroll-end-nav">
        <button id="scroll-prev-book" class="icon-btn" type="button" ${prevBook ? '' : 'disabled'}>
          ${prevBook ? `← Book ${prevBook}` : 'Start of Series'}
        </button>
        <button id="scroll-top-btn" class="icon-btn" type="button">↑ Top</button>
        <button id="scroll-next-book" class="icon-btn primary" type="button" ${nextBook ? '' : 'disabled'}>
          ${nextBook ? `Read Book ${nextBook} →` : 'End of Series'}
        </button>
      </div>`;
  }

  html += `</div>`;
  container.innerHTML = html;

  container.querySelectorAll('[data-jump-ch]').forEach((btn) => {
    btn.addEventListener('click', () => scrollToElement(btn.dataset.jumpCh));
  });

  container.querySelectorAll('[data-open-focus]').forEach((el) => {
    el.addEventListener('click', () => {
      const pid = el.dataset.openFocus;
      const p = state.pages.find((x) => x.id === pid);
      if (p) {
        state.focusPageId = pid;
        state.book = p.book;
        state.chapter = p.chapter;
      }
      state.view = 'focus';
      renderAll();
      scrollToTop();
    });
  });

  $('#scroll-prev-book')?.addEventListener('click', () => state.book > 1 && selectBook(state.book - 1, 1, true));
  $('#scroll-next-book')?.addEventListener('click', () => state.book < 7 && selectBook(state.book + 1, 1, true));
  $('#scroll-top-btn')?.addEventListener('click', scrollToTop);
}

// =========================================================================
// 3. TWO-PAGE SPREAD READER (with Swipe Support!)
// =========================================================================
function renderSpreadView(container) {
  const pages = getVisiblePages();
  if (!pages.length) {
    container.innerHTML = `<div style="text-align:center; padding:64px 20px;">No pages to display.</div>`;
    return;
  }

  const totalSpreads = Math.ceil(pages.length / 2);
  state.spreadIndex = Math.max(0, Math.min(state.spreadIndex, totalSpreads - 1));
  const leftPage = pages[state.spreadIndex * 2];
  const rightPage = pages[state.spreadIndex * 2 + 1] || null;

  const leafHtml = (p, side) => {
    if (!p) {
      return `<div class="spread-leaf empty-leaf"><div><p style="font-family:var(--font-serif); font-size:20px; margin:0 0 6px;">End of Book ${state.book}</p><p style="margin:0; font-size:13px;">Choose the next book to continue reading.</p></div></div>`;
    }
    const hasImg = hasRenderableImage(p);
    return `
      <div class="spread-leaf" data-side="${side}">
        <div class="spread-leaf-top">
          <span>Book ${p.book} · Ch ${p.series_chapter}: ${escapeHtml(p.chapter_title)}</span>
          <span class="page-id-tag">${p.id}</span>
        </div>
        <div class="spread-art" data-open-focus="${p.id}" title="Tap to inspect & edit this page">
          ${
            hasImg
              ? `<img src="${resolveAssetUrl(p.image_path)}" alt="Page ${p.global_page}" />`
              : `<div class="art-placeholder">Queued for next watercolor batch (${p.id})</div>`
          }
        </div>
        <div class="spread-text">${escapeHtml(p.narrative_text)}</div>
        <div class="spread-leaf-footer">
          <span>${STATUS_LABELS[p.status]}</span>
          <span>Page ${p.global_page}</span>
        </div>
      </div>`;
  };

  container.innerHTML = `
    <div class="spread-container">
      <div id="book-spread-card" class="book-spread">
        ${leafHtml(leftPage, 'left')}
        ${leafHtml(rightPage, 'right')}
      </div>
      <div class="spread-nav">
        <button id="btn-spread-prev" class="icon-btn" type="button" ${state.spreadIndex === 0 ? 'disabled' : ''}>← Prev</button>
        <span class="spread-nav-info">Spread ${state.spreadIndex + 1}/${totalSpreads} · Pg ${leftPage.global_page}${rightPage ? `–${rightPage.global_page}` : ''}</span>
        <button id="btn-spread-next" class="icon-btn" type="button" ${state.spreadIndex >= totalSpreads - 1 ? 'disabled' : ''}>Next →</button>
      </div>
    </div>`;

  const goPrev = () => {
    if (state.spreadIndex > 0) {
      state.spreadIndex--;
      renderWorkspace();
      scrollToTop();
    }
  };
  const goNext = () => {
    if (state.spreadIndex < totalSpreads - 1) {
      state.spreadIndex++;
      renderWorkspace();
      scrollToTop();
    }
  };

  $('#btn-spread-prev').addEventListener('click', goPrev);
  $('#btn-spread-next').addEventListener('click', goNext);
  attachSwipeHandler($('#book-spread-card'), goNext, goPrev);

  container.querySelectorAll('[data-open-focus]').forEach((el) => {
    el.addEventListener('click', () => {
      state.focusPageId = el.dataset.openFocus;
      state.view = 'focus';
      renderAll();
      scrollToTop();
    });
  });
}

// =========================================================================
// 4. SINGLE PAGE FOCUS VIEW (with Swipe Support!)
// =========================================================================
function renderFocusView(container) {
  const idx = state.pages.findIndex((p) => p.id === state.focusPageId);
  const p = state.pages[idx >= 0 ? idx : 0];
  if (!p) return;

  const prevPage = state.pages[idx - 1] || null;
  const nextPage = state.pages[idx + 1] || null;
  const activeKey = activeVersionKey(p);
  const hasImg = hasRenderableImage(p);
  const versions = Array.isArray(p.versions) ? p.versions : [];

  const versionOptions = versions
    .map((v) => {
      const sel = v === activeKey || v === p.image_path;
      return `<option value="${escapeHtml(v)}" ${sel ? 'selected' : ''}>${escapeHtml(versionLabel(v, p.id))}</option>`;
    })
    .join('');

  const versionStrip = versions
    .map((v) => {
      const sel = v === activeKey || v === p.image_path;
      return `
        <button class="version-thumb ${sel ? 'active' : ''}" data-switch-ver="${escapeHtml(v)}" type="button">
          <img src="${resolveAssetUrl(versionValueToImagePath(v))}" alt="${escapeHtml(versionLabel(v, p.id))}" />
          <span>${escapeHtml(versionLabel(v, p.id))}</span>
        </button>`;
    })
    .join('');

  const refToggles = state.refs
    .map((r) => {
      const selected = (p.refs || []).includes(r.file);
      return `
        <button class="ref-toggle ${selected ? 'selected' : ''}" data-toggle-ref="${escapeHtml(r.file)}" type="button" title="${escapeHtml(r.character)}">
          <img src="${resolveAssetUrl(r.file)}" alt="${escapeHtml(r.id)}" />
          <span>${escapeHtml(r.id)} · ${escapeHtml(r.character.split('(')[0].trim())}</span>
        </button>`;
    })
    .join('');

  const statusOptions = Object.entries(STATUS_LABELS)
    .map(([k, lbl]) => `<option value="${k}" ${p.status === k ? 'selected' : ''}>${lbl}</option>`)
    .join('');

  container.innerHTML = `
    <div class="focus-layout">
      <div class="focus-art-panel">
        <div id="focus-dropzone" class="focus-art-stage">
          ${
            hasImg
              ? `<img src="${resolveAssetUrl(p.image_path)}" alt="Illustration for ${p.id}" />`
              : `<div class="art-placeholder"><strong>Queued for Next Art Batch</strong><span>Tap Upload or drop an image here</span></div>`
          }
          <div class="drop-hint">Drop image to upload as next version in Supabase</div>
        </div>

        <div class="focus-art-toolbar">
          <div style="display:flex; gap:8px; align-items:center; flex-wrap:wrap;">
            <select id="focus-version-select" class="version-select" style="max-width:210px;" ${versions.length ? '' : 'disabled'}>
              ${versionOptions || `<option value="">No versions yet</option>`}
            </select>
            <button id="focus-upload-btn" class="icon-btn primary" type="button">↑ Upload / Swap</button>
          </div>
          <div style="display:flex; gap:6px; align-items:center;">
            <button id="focus-move-btn" class="icon-btn" type="button">⇅ Move Page</button>
            <button id="focus-copy-prompt" class="icon-btn" type="button">Copy Prompt</button>
          </div>
        </div>

        ${versions.length > 1 ? `<div class="version-strip">${versionStrip}</div>` : ''}
      </div>

      <div class="focus-editor-panel">
        <div class="focus-header-row">
          <div>
            <span class="page-id-tag" style="font-size:13px;">Page ${p.global_page}</span>
            <span class="page-num-sub">${p.id} · 147 total</span>
          </div>
          <div style="display:flex; gap:6px; align-items:center;">
            <select id="focus-status" class="status-select ${p.status}">${statusOptions}</select>
            <button id="focus-prev" class="icon-btn" type="button" ${prevPage ? '' : 'disabled'} title="Previous page">←</button>
            <button id="focus-next" class="icon-btn" type="button" ${nextPage ? '' : 'disabled'} title="Next page">→</button>
          </div>
        </div>

        <div class="field-group">
          <label class="field-label" for="edit-narrative">
            <span>Read-Aloud Narrative Text</span>
            <span style="font-weight:400; text-transform:none;">${state.isAdmin ? 'Auto-saves' : 'Sign in to save'}</span>
          </label>
          <textarea id="edit-narrative" class="field-textarea serif" rows="3">${escapeHtml(p.narrative_text)}</textarea>
        </div>

        <div class="field-group">
          <label class="field-label" for="edit-notes">Revision Notes</label>
          <textarea id="edit-notes" class="field-textarea" rows="3" placeholder="Add art direction feedback, pacing tweaks, or character fixes…">${escapeHtml(p.notes)}</textarea>
        </div>

        <div class="field-group">
          <label class="field-label" for="edit-prompt"><span>Visual Generation Prompt</span></label>
          <textarea id="edit-prompt" class="field-textarea" rows="5">${escapeHtml(p.visual_prompt)}</textarea>
        </div>

        <div class="field-group">
          <span class="field-label">Locked Character References (max 3)</span>
          <div class="refs-picker">${refToggles}</div>
        </div>
      </div>
    </div>`;

  const stage = $('#focus-dropzone');
  attachImageOnlyDropHandlers(stage, p.id);
  attachSwipeHandler(
    stage,
    () => nextPage && navigateToFocusPage(nextPage),
    () => prevPage && navigateToFocusPage(prevPage)
  );

  $('#focus-status').addEventListener('change', async (e) => {
    const prev = p.status;
    const saved = await patchPage(p.id, { status: e.target.value }, true);
    if (saved) e.target.className = `status-select ${e.target.value}`;
    else e.target.value = prev;
  });

  $('#edit-narrative').addEventListener('input', (e) => schedulePatch(p.id, 'narrative_text', e.target.value));
  $('#edit-prompt').addEventListener('input', (e) => schedulePatch(p.id, 'visual_prompt', e.target.value));
  $('#edit-notes').addEventListener('input', (e) => schedulePatch(p.id, 'notes', e.target.value));

  const switchVer = async (ver) => {
    const nextPath = versionValueToImagePath(ver);
    if (state.isAdmin) {
      await patchPage(p.id, { image_path: nextPath });
    } else {
      p.image_path = nextPath;
      showToast('Previewing version locally (sign in to save default)');
    }
    state.cacheBust = Date.now();
    renderWorkspace();
  };

  $('#focus-version-select').addEventListener('change', (e) => switchVer(e.target.value));
  container.querySelectorAll('[data-switch-ver]').forEach((btn) => {
    btn.addEventListener('click', () => switchVer(btn.dataset.switchVer));
  });

  container.querySelectorAll('[data-toggle-ref]').forEach((btn) => {
    btn.addEventListener('click', async () => {
      if (!requireAdmin('change attached character refs')) return;
      const refFile = btn.dataset.toggleRef;
      const curr = new Set(p.refs || []);
      if (curr.has(refFile)) curr.delete(refFile);
      else {
        if (curr.size >= 3) {
          showToast('Max 3 character reference sheets per page.');
          return;
        }
        curr.add(refFile);
      }
      await patchPage(p.id, { refs: Array.from(curr).sort() });
      renderWorkspace();
    });
  });

  $('#focus-upload-btn').addEventListener('click', () => {
    if (!requireAdmin('upload a new image version')) return;
    state.uploadTargetPageId = p.id;
    $('#hidden-file-input').click();
  });

  $('#focus-move-btn').addEventListener('click', () => openMoveModal(p.id));

  $('#focus-copy-prompt').addEventListener('click', () => {
    navigator.clipboard?.writeText(p.visual_prompt).then(() => showToast(`Copied prompt for ${p.id}`));
  });

  $('#focus-prev').addEventListener('click', () => prevPage && navigateToFocusPage(prevPage));
  $('#focus-next').addEventListener('click', () => nextPage && navigateToFocusPage(nextPage));
}

function navigateToFocusPage(targetPage) {
  state.focusPageId = targetPage.id;
  state.book = targetPage.book;
  state.chapter = targetPage.chapter;
  state.expandedBooks.add(targetPage.book);
  renderAll();
  scrollToTop();
}

function stepChapter(delta) {
  if (state.view === 'scroll' || (state.view === 'grid' && state.gridScope !== 'chapter')) {
    const nextBook = Math.max(1, Math.min(7, state.book + delta));
    selectBook(nextBook, 1, true);
    return;
  }
  const currentSeriesCh = (state.book - 1) * 3 + state.chapter;
  const nextSeriesCh = Math.max(1, Math.min(21, currentSeriesCh + delta));
  const nb = Math.floor((nextSeriesCh - 1) / 3) + 1;
  const nc = ((nextSeriesCh - 1) % 3) + 1;
  selectBook(nb, nc, true);
}

function openRefsModal() {
  if (isMobileLayout()) closeDrawer();
  const body = $('#refs-modal-body');
  body.innerHTML = state.refs
    .map(
      (r) => `
      <div class="ref-card">
        <img src="${resolveAssetUrl(r.file)}" alt="${escapeHtml(r.character)}" />
        <div class="ref-card-info">
          <h4>${escapeHtml(r.id)} — ${escapeHtml(r.character)}</h4>
          <p>${escapeHtml(r.visual_rules)}</p>
        </div>
      </div>`
    )
    .join('');
  $('#refs-modal').classList.add('open');
}

function exportManuscriptJson() {
  if (isMobileLayout()) closeDrawer();
  const blob = new Blob([JSON.stringify(state.pages, null, 2)], { type: 'application/json' });
  const a = document.createElement('a');
  a.href = URL.createObjectURL(blob);
  a.download = 'swishfish_manuscript.json';
  a.click();
  URL.revokeObjectURL(a.href);
  showToast('Downloaded swishfish_manuscript.json');
}

function triggerPrint(scope) {
  if (isMobileLayout()) closeDrawer();
  const printRoot = $('#print-root');
  const pages = scope === 'book' ? state.pages.filter((p) => p.book === state.book) : state.pages;
  const bk = state.books.find((b) => b.book === state.book);
  const title =
    scope === 'book'
      ? `SwishFish Adventures — Book ${state.book}: ${bk?.title || ''}`
      : 'SwishFish Adventures — Complete 147-Page Series';

  let html = `
    <div class="print-cover">
      <h1>${escapeHtml(title)}</h1>
      <p style="font-size:14pt; color:#53606c;">${pages.length} Illustrated Pages · Storyboard Export</p>
    </div>`;

  for (let i = 0; i < pages.length; i += 2) {
    const pair = [pages[i], pages[i + 1]];
    html += `<div class="print-spread">`;
    for (const p of pair) {
      if (!p) {
        html += `<div class="print-page" style="border-style:dashed; opacity:0.35;"></div>`;
        continue;
      }
      html += `
        <div class="print-page">
          ${
            hasRenderableImage(p)
              ? `<img src="${resolveAssetUrl(p.image_path)}" alt="${p.id}" />`
              : `<div style="aspect-ratio:4/3; background:#f0eadc; display:flex; align-items:center; justify-content:center;">Pending Art</div>`
          }
          <div class="print-text">${escapeHtml(p.narrative_text)}</div>
          <div class="print-meta">
            <span>Book ${p.book} · Ch ${p.series_chapter}: ${escapeHtml(p.chapter_title)}</span>
            <span>Page ${p.global_page} (${p.id})</span>
          </div>
        </div>`;
    }
    html += `</div>`;
  }

  printRoot.innerHTML = html;
  showToast(`Prepared ${pages.length} pages for PDF export…`);
  setTimeout(() => window.print(), 300);
}

// =========================================================================
// Global Events & Scroll Tracking
// =========================================================================
function bindGlobalEvents() {
  $('#btn-toggle-sidebar').addEventListener('click', () => {
    if (isMobileLayout()) {
      if ($('#studio-sidebar').classList.contains('drawer-open')) closeDrawer();
      else openDrawer();
    } else {
      $('#studio-shell').classList.toggle('sidebar-collapsed');
    }
  });

  $('#btn-close-sidebar')?.addEventListener('click', closeDrawer);
  $('#drawer-backdrop')?.addEventListener('click', closeDrawer);

  $('#mobile-book-select')?.addEventListener('change', (e) => {
    selectBook(Number(e.target.value), 1, true);
  });

  document.querySelectorAll('.view-tab').forEach((tab) => {
    tab.addEventListener('click', () => {
      state.view = tab.dataset.view;
      renderAll();
      scrollToTop();
    });
  });

  $('#grid-scope-switcher')?.addEventListener('click', (e) => {
    const btn = e.target.closest('.scope-btn');
    if (!btn) return;
    state.gridScope = btn.dataset.scope;
    renderHeaderAndFilters();
    renderWorkspace();
    scrollToTop();
  });

  $('#status-filter-pills').addEventListener('click', (e) => {
    const btn = e.target.closest('.filter-pill');
    if (!btn) return;
    state.statusFilter = btn.dataset.status;
    state.spreadIndex = 0;
    renderAll();
  });

  $('#search-input').addEventListener('input', (e) => {
    state.search = e.target.value;
    state.spreadIndex = 0;
    renderHeaderAndFilters();
    renderWorkspace();
  });

  $('#btn-prev-chapter').addEventListener('click', () => stepChapter(-1));
  $('#btn-next-chapter').addEventListener('click', () => stepChapter(1));

  // Move Page Modal
  const closeMoveModal = () => $('#move-modal').classList.remove('open');
  $('#btn-close-move')?.addEventListener('click', closeMoveModal);
  $('#btn-cancel-move')?.addEventListener('click', closeMoveModal);
  $('#move-modal')?.addEventListener('click', (e) => {
    if (e.target.id === 'move-modal') closeMoveModal();
  });
  $('#move-target-page')?.addEventListener('input', (e) => {
    const n = parseInt(e.target.value, 10);
    if (n >= 1 && n <= state.pages.length) {
      $('#move-slot-preview').textContent = slotDescription(n);
    } else {
      $('#move-slot-preview').textContent = `Enter a number between 1 and ${state.pages.length}`;
    }
  });
  $('#move-form')?.addEventListener('submit', async (e) => {
    e.preventDefault();
    const targetNum = parseInt($('#move-target-page').value, 10);
    if (!state.moveTargetPageId || !(targetNum >= 1 && targetNum <= state.pages.length)) return;
    const pid = state.moveTargetPageId;
    closeMoveModal();
    await movePageToIndex(pid, targetNum - 1);
  });

  $('#btn-open-refs').addEventListener('click', openRefsModal);
  $('#btn-close-refs').addEventListener('click', () => $('#refs-modal').classList.remove('open'));
  $('#refs-modal').addEventListener('click', (e) => {
    if (e.target.id === 'refs-modal') $('#refs-modal').classList.remove('open');
  });

  $('#btn-auth-toggle').addEventListener('click', () => openAuthModal());
  $('#btn-close-auth').addEventListener('click', () => $('#auth-modal').classList.remove('open'));
  $('#auth-modal').addEventListener('click', (e) => {
    if (e.target.id === 'auth-modal') $('#auth-modal').classList.remove('open');
  });

  $('#auth-form').addEventListener('submit', async (e) => {
    e.preventDefault();
    const pw = $('#auth-password').value;
    const remember = $('#auth-remember').checked;
    const errEl = $('#auth-error');
    const submitBtn = $('#btn-auth-submit');
    submitBtn.disabled = true;
    submitBtn.textContent = 'Signing in…';
    errEl.className = 'regen-banner';

    try {
      const res = await callRpc('sf_admin_login', { p_password: pw });
      if (!res || !res.ok || !res.session_token) {
        throw new Error(res?.error || 'Incorrect admin password.');
      }
      saveToken(res.session_token, remember);
      state.isAdmin = true;
      updateAuthUi();
      $('#auth-password').value = '';
      $('#auth-modal').classList.remove('open');
      showToast('Admin live editing unlocked!');
      renderWorkspace();
      if (pendingSyncCount() > 0 && !isOffline()) {
        await flushOfflineQueue(false);
      }
    } catch (err) {
      errEl.className = 'regen-banner show error';
      errEl.textContent = err.message;
    } finally {
      submitBtn.disabled = false;
      submitBtn.textContent = 'Sign In & Unlock Studio';
    }
  });

  $('#btn-auth-logout').addEventListener('click', async () => {
    const tok = state.adminToken;
    if (tok) callRpc('sf_admin_logout', { p_session_token: tok }).catch(() => {});
    saveToken('', false);
    state.isAdmin = false;
    updateAuthUi();
    $('#auth-modal').classList.remove('open');
    showToast('Signed out of admin editing');
    renderWorkspace();
  });

  $('#btn-cache-offline')?.addEventListener('click', () => preloadAllOffline());
  $('#btn-sync-offline')?.addEventListener('click', () => flushOfflineQueue(true));

  window.addEventListener('online', () => {
    updateOfflinePill();
    if (pendingSyncCount() > 0) {
      showToast('Back online — uploading your offline edits…');
      flushOfflineQueue(false);
    } else {
      showToast('Back online ✓');
    }
  });

  window.addEventListener('offline', () => {
    updateOfflinePill();
    setSaveIndicator('saved', 'Offline Ready ✈');
    showToast('Offline Mode active — notes & reorders save on this device ✈');
  });

  $('#btn-print-book').addEventListener('click', () => triggerPrint('book'));
  $('#btn-print-all').addEventListener('click', () => triggerPrint('all'));
  $('#btn-export-json').addEventListener('click', exportManuscriptJson);

  $('#hidden-file-input').addEventListener('change', (e) => {
    const file = e.target.files?.[0];
    if (file && state.uploadTargetPageId) uploadImageForPage(state.uploadTargetPageId, file);
    e.target.value = '';
  });

  const backBtn = $('#btn-back-top');
  const syncBackBtn = () => {
    const y = isMobileLayout() ? window.scrollY : ($('#workspace')?.scrollTop || 0);
    backBtn.classList.toggle('visible', y > 420);
  };
  window.addEventListener('scroll', syncBackBtn, { passive: true });
  $('#workspace')?.addEventListener('scroll', syncBackBtn, { passive: true });
  backBtn.addEventListener('click', scrollToTop);

  window.addEventListener('resize', () => {
    if (!isMobileLayout()) closeDrawer();
    updateAuthUi();
  });

  window.addEventListener('keydown', (e) => {
    const tag = document.activeElement?.tagName;
    if (tag === 'TEXTAREA' || tag === 'INPUT' || tag === 'SELECT') return;
    if (e.key === '1') {
      state.view = 'grid';
      renderAll();
    } else if (e.key === '2') {
      state.view = 'scroll';
      renderAll();
    } else if (e.key === '3') {
      state.view = 'spread';
      renderAll();
    } else if (e.key === '4') {
      state.view = 'focus';
      renderAll();
    } else if (e.key === 'Escape') {
      closeDrawer();
      closeMoveModal();
      $('#refs-modal').classList.remove('open');
      $('#auth-modal').classList.remove('open');
    } else if (e.key === 'ArrowRight') {
      if (state.view === 'spread') {
        const totalSpreads = Math.ceil(getVisiblePages().length / 2);
        if (state.spreadIndex < totalSpreads - 1) {
          state.spreadIndex++;
          renderWorkspace();
        }
      } else if (state.view === 'focus') {
        const idx = state.pages.findIndex((p) => p.id === state.focusPageId);
        if (idx >= 0 && idx < state.pages.length - 1) navigateToFocusPage(state.pages[idx + 1]);
      }
    } else if (e.key === 'ArrowLeft') {
      if (state.view === 'spread') {
        if (state.spreadIndex > 0) {
          state.spreadIndex--;
          renderWorkspace();
        }
      } else if (state.view === 'focus') {
        const idx = state.pages.findIndex((p) => p.id === state.focusPageId);
        if (idx > 0) navigateToFocusPage(state.pages[idx - 1]);
      }
    }
  });
}

registerStoryServiceWorker();
bindGlobalEvents();
updateOfflinePill();
loadStudioData();
