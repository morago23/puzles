import {
  BUILTIN_PUZZLES,
  CATEGORIES,
  getCategoryLabel,
  renderBuiltinImage,
  renderBuiltinThumb,
} from './gallery.js';
import { PuzzleEngine } from './puzzleEngine.js';
import { sound } from './audio.js';
import {
  clearSavedGame,
  deleteCustomPhoto,
  getPrefs,
  getRecords,
  getSavedGame,
  loadCustomPhotos,
  saveCustomPhoto,
  saveGameState,
  savePrefs,
  saveRecord,
} from './storage.js';

const DIFFICULTIES = [
  { key: '3x3', label: 'Fácil', cols: 3, rows: 3 },
  { key: '4x4', label: 'Normal', cols: 4, rows: 4 },
  { key: '5x5', label: 'Media', cols: 5, rows: 5 },
  { key: '6x6', label: 'Difícil', cols: 6, rows: 6 },
  { key: '7x7', label: 'Avanzado', cols: 7, rows: 7 },
  { key: '8x8', label: 'Experto', cols: 8, rows: 8 },
];

const GUIDE_LEVELS = [0, 0.16, 0.34];

const ICON_SOUND_ON = `
<svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" stroke-width="2.1" stroke-linecap="round" stroke-linejoin="round">
  <polygon points="11 5 6 9 2 9 2 15 6 15 11 19 11 5"/>
  <path d="M15.54 8.46a5 5 0 0 1 0 7.07"/>
  <path d="M19.07 4.93a10 10 0 0 1 0 14.14"/>
</svg>`;
const ICON_SOUND_OFF = `
<svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" stroke-width="2.1" stroke-linecap="round" stroke-linejoin="round">
  <polygon points="11 5 6 9 2 9 2 15 6 15 11 19 11 5"/>
  <line x1="23" y1="9" x2="17" y2="15"/>
  <line x1="17" y1="9" x2="23" y2="15"/>
</svg>`;

const state = {
  category: 'all',
  statusFilter: 'all', // 'all' | 'pending' | 'solved'
  searchQuery: '',
  customPhotos: [],
  selectedPuzzle: null, // { id, title, category, src, isCustom }
  selectedAspect: 4 / 3,
  activeDiffKey: '4x4',
  activeGrid: { cols: 4, rows: 4 },
  guideOpacity: 0.16,
  allowRotation: false,
  timerSec: 0,
  timerPaused: false,
  timerHandle: null,
  gameLoadToken: 0,
  engine: null,
  confettiStop: null,
};

// ===== DOM refs =====
const $ = (id) => document.getElementById(id);

const viewGallery = $('view-gallery');
const viewGame = $('view-game');
const categoryTabs = $('category-tabs');
const searchInput = $('search-input');
const btnSearchClear = $('btn-search-clear');
const statusFilterEl = $('status-filter');
const galleryProgressEl = $('gallery-progress');
const btnRandomPuzzle = $('btn-random-puzzle');
const galleryGrid = $('gallery-grid');
const fileInput = $('file-input');
const cameraInput = $('camera-input');
const dropBanner = $('drop-banner');
const dragOverlay = $('drag-overlay');
const resumeBanner = $('resume-banner');
const resumeThumb = $('resume-thumb');
const resumeTitle = $('resume-title');
const resumeMeta = $('resume-meta');

const modalSetup = $('modal-setup');
const setupImg = $('setup-img');
const setupGridCanvas = $('setup-grid-canvas');
const setupTitle = $('setup-title');
const setupCatBadge = $('setup-category-badge');
const difficultyGrid = $('difficulty-grid');
const setupGuideSeg = $('setup-guide-seg');
const setupRotation = $('setup-rotation');
const btnResumeSetup = $('btn-resume-setup');
const btnStartPuzzle = $('btn-start-puzzle');

const puzzleCanvas = $('puzzle-canvas');
const gameTitle = $('game-title');
const gameDiffLabel = $('game-diff-label');
const gameProgress = $('game-progress');
const gameTimer = $('game-timer');
const btnGuide = $('btn-guide');
const btnEdges = $('btn-edges');
const btnPreview = $('btn-preview');
const previewPopover = $('preview-popover');
const previewImg = $('preview-img');
const rotationHint = $('rotation-hint');
const pieceTray = $('piece-tray');
const trayScroll = $('tray-scroll');
const trayCount = $('tray-count');
const btnTrayReturn = $('btn-tray-return');
const btnTrayEdgesClear = $('btn-tray-edges-clear');

const modalVictory = $('modal-victory');
const victoryBest = $('victory-best');
const confettiCanvas = $('confetti-canvas');
const modalConfirm = $('modal-confirm');
const confirmTitle = $('confirm-title');
const confirmDesc = $('confirm-desc');
const confirmActions = $('confirm-actions');
const toastEl = $('toast');

// ===== Utilidades =====
function escapeHtml(str) {
  return String(str ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

function normalizeText(str) {
  return String(str ?? '')
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase();
}

function askConfirm({ title, desc, actions }) {
  return new Promise((resolve) => {
    confirmTitle.textContent = title;
    confirmDesc.textContent = desc;
    confirmActions.innerHTML = '';

    let settled = false;
    const finish = (val) => {
      if (settled) return;
      settled = true;
      modalConfirm.hidden = true;
      modalConfirm.removeEventListener('click', onBackdrop);
      window.removeEventListener('keydown', onKey);
      resolve(val);
    };

    const onBackdrop = (e) => {
      if (e.target === modalConfirm) finish(null);
    };
    const onKey = (e) => {
      if (e.key === 'Escape') finish(null);
    };

    actions.forEach((act) => {
      const btn = document.createElement('button');
      btn.type = 'button';
      btn.className = act.className || 'btn btn-secondary';
      btn.textContent = act.label;
      btn.addEventListener('click', () => finish(act.id));
      confirmActions.appendChild(btn);
    });

    modalConfirm.addEventListener('click', onBackdrop);
    window.addEventListener('keydown', onKey);
    modalConfirm.hidden = false;
  });
}
function formatTime(sec) {
  const m = Math.floor(sec / 60);
  const s = sec % 60;
  return `${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}`;
}

let toastTimer = null;
function showToast(msg) {
  toastEl.textContent = msg;
  toastEl.hidden = false;
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => {
    toastEl.hidden = true;
  }, 2400);
}

function updateSoundIcons() {
  document.querySelectorAll('.sound-icon').forEach((el) => {
    el.innerHTML = sound.enabled ? ICON_SOUND_ON : ICON_SOUND_OFF;
  });
}

function getAllPuzzles() {
  const custom = state.customPhotos.map((p) => ({
    ...p,
    category: 'custom',
    isCustom: true,
  }));
  const builtins = BUILTIN_PUZZLES.map((p) => ({
    ...p,
    isCustom: false,
    src: null,
  }));
  return [...custom, ...builtins];
}

function resolvePuzzleWithSrc(item) {
  if (!item) return null;
  const fullSrc = item.isCustom ? item.src : renderBuiltinImage(item.id);
  return { ...item, src: fullSrc };
}

function getValidSavedGame() {
  const saved = getSavedGame();
  if (!saved) return null;
  const item = getAllPuzzles().find((p) => p.id === saved.puzzleId);
  if (!item) {
    clearSavedGame();
    return null;
  }
  return { saved, puzzle: resolvePuzzleWithSrc(item), item };
}

function persistCurrentGame() {
  if (
    !viewGame.classList.contains('active') ||
    !state.selectedPuzzle ||
    !state.engine ||
    state.engine.isComplete
  ) {
    return;
  }
  if (!state.engine.hasProgress()) {
    if (getSavedGame()?.puzzleId === state.selectedPuzzle.id) {
      clearSavedGame();
    }
    return;
  }
  const engineState = state.engine.exportState();
  if (!engineState) return;
  saveGameState({
    puzzleId: state.selectedPuzzle.id,
    diffKey: state.activeDiffKey,
    timerSec: state.timerSec,
    guideOpacity: state.guideOpacity,
    allowRotation: state.allowRotation,
    lockedCount: state.engine.getLockedCount(),
    totalPieces: engineState.pieces.length,
    engineState,
    updatedAt: Date.now(),
  });
}

function computeGridForAspect(diff, aspect) {
  // Las fotos 4:3 (galería integrada) o cuadradas mantienen la rejilla clásica (3×3..8×8).
  // En fotos verticales (p. ej. cámara de iPhone) o panorámicas, adaptamos filas/columnas
  // para que las piezas salgan proporcionadas y cómodas de manipular.
  if (!aspect || !Number.isFinite(aspect) || (aspect >= 0.85 && aspect <= 1.45)) {
    return { cols: diff.cols, rows: diff.rows };
  }
  const targetN = diff.cols * diff.rows;
  const minN = Math.max(8, Math.round(targetN * 0.8));
  const maxN = Math.round(targetN * 1.2);
  const maxDim = Math.max(12, Math.ceil(Math.sqrt(targetN * Math.max(aspect, 1 / aspect))) + 2);

  let best = { cols: diff.cols, rows: diff.rows };
  let bestScore = Infinity;

  for (let c = 2; c <= maxDim; c++) {
    for (let r = 2; r <= maxDim; r++) {
      if (aspect < 1 && r <= c) continue;
      if (aspect > 1 && c <= r) continue;
      const n = c * r;
      if (n < minN || n > maxN) continue;
      const pieceAspect = (aspect * r) / c;
      const score =
        Math.abs(Math.log(pieceAspect)) * 1.0 + Math.abs(Math.log(n / targetN)) * 1.7;
      if (score < bestScore) {
        bestScore = score;
        best = { cols: c, rows: r };
      }
    }
  }
  return best;
}

function renderResumeBanner() {
  if (!resumeBanner) return;
  const active = getValidSavedGame();
  if (!active) {
    resumeBanner.hidden = true;
    return;
  }
  const { saved, item } = active;
  const diff = DIFFICULTIES.find((d) => d.key === saved.diffKey) || DIFFICULTIES[1];
  const cols = Number(saved.engineState?.cols) || diff.cols;
  const rows = Number(saved.engineState?.rows) || diff.rows;
  const thumbSrc = item.isCustom ? item.src : renderBuiltinThumb(item.id);
  setImageSource(resumeThumb, thumbSrc);
  resumeTitle.textContent = item.title;
  const locked = Number(saved.lockedCount) || 0;
  const total = Number(saved.totalPieces) || cols * rows;
  resumeMeta.textContent = `${diff.label} (${cols}×${rows}) · ${locked}/${total} colocadas · ${formatTime(saved.timerSec || 0)}`;
  resumeBanner.hidden = false;
}

// Redimensionar foto subida con ObjectURL (menos RAM en iPad/iPhone) y fondo claro para PNGs
function readAndResizeImage(file) {
  return new Promise((resolve, reject) => {
    const objectUrl = URL.createObjectURL(file);
    const cleanup = () => URL.revokeObjectURL(objectUrl);
    const img = new Image();

    img.onerror = () => {
      cleanup();
      reject(new Error('Formato de imagen no compatible'));
    };

    img.onload = async () => {
      try {
        if (typeof img.decode === 'function') {
          try {
            await img.decode();
          } catch {
            // Continuar aunque decode() no aplique
          }
        }
        const maxSide = 1400;
        let w = img.naturalWidth;
        let h = img.naturalHeight;
        if (!w || !h) {
          throw new Error('Dimensiones de imagen no válidas');
        }
        if (w > maxSide || h > maxSide) {
          const ratio = Math.min(maxSide / w, maxSide / h);
          w = Math.max(1, Math.round(w * ratio));
          h = Math.max(1, Math.round(h * ratio));
        }
        const canvas = document.createElement('canvas');
        canvas.width = w;
        canvas.height = h;
        const ctx = canvas.getContext('2d');
        // Evitar fondos negros al convertir PNGs con transparencia a JPEG
        ctx.fillStyle = '#FFFDF8';
        ctx.fillRect(0, 0, w, h);
        ctx.drawImage(img, 0, 0, w, h);
        resolve(canvas.toDataURL('image/jpeg', 0.88));
      } catch (err) {
        reject(err);
      } finally {
        cleanup();
      }
    };

    img.src = objectUrl;
  });
}

function loadImageElement(src) {
  return new Promise((resolve, reject) => {
    const img = new Image();
    if (/^https?:/i.test(src)) {
      img.crossOrigin = 'anonymous';
    }
    img.onload = async () => {
      if (typeof img.decode === 'function') {
        try {
          await img.decode();
        } catch {
          // Continuar si decode() no está soportado para este formato
        }
      }
      resolve(img);
    };
    img.onerror = () => reject(new Error('Error al cargar la imagen'));
    img.src = src;
  });
}

// ===== Galería =====
function renderCategories() {
  const all = getAllPuzzles();
  categoryTabs.innerHTML = '';

  CATEGORIES.forEach((cat) => {
    const count =
      cat.id === 'all' ? all.length : all.filter((p) => p.category === cat.id).length;
    const btn = document.createElement('button');
    btn.className = `cat-tab${state.category === cat.id ? ' active' : ''}`;
    btn.type = 'button';
    btn.innerHTML = `<span>${cat.emoji}</span><span>${cat.label}</span><span class="cat-count">${count}</span>`;
    btn.addEventListener('click', () => {
      state.category = cat.id;
      renderCategories();
      renderGallery();
    });
    categoryTabs.appendChild(btn);
  });
}

let thumbObserver = null;

function ensureThumbObserver() {
  if (thumbObserver) thumbObserver.disconnect();
  if (!('IntersectionObserver' in window)) return null;
  thumbObserver = new IntersectionObserver(
    (entries) => {
      entries.forEach((entry) => {
        if (!entry.isIntersecting) return;
        const img = entry.target;
        const id = img.dataset.builtinId;
        if (id && !img.dataset.loaded) {
          img.src = renderBuiltinThumb(id);
          img.dataset.loaded = '1';
        }
        thumbObserver.unobserve(img);
      });
    },
    { rootMargin: '300px 0px' }
  );
  return thumbObserver;
}

function updateGalleryStats(all, records) {
  const solvedTotal = all.reduce((acc, p) => acc + (records[p.id]?.solved ? 1 : 0), 0);
  if (galleryProgressEl) {
    galleryProgressEl.textContent = `🏆 ${solvedTotal} / ${all.length} completados`;
  }
  if (statusFilterEl) {
    const inCat =
      state.category === 'all' ? all : all.filter((p) => p.category === state.category);
    const catSolved = inCat.reduce((acc, p) => acc + (records[p.id]?.solved ? 1 : 0), 0);
    const catPending = inCat.length - catSolved;
    statusFilterEl.querySelectorAll('button').forEach((btn) => {
      const s = btn.dataset.status;
      btn.classList.toggle('active', s === state.statusFilter);
      if (s === 'all') btn.textContent = `Todos (${inCat.length})`;
      if (s === 'pending') btn.textContent = `Pendientes (${catPending})`;
      if (s === 'solved') btn.textContent = `Hechos (${catSolved})`;
    });
  }
}

function openRandomPuzzle() {
  const all = getAllPuzzles();
  if (all.length === 0) return;
  const records = getRecords();
  const inCat =
    state.category === 'all' ? all : all.filter((p) => p.category === state.category);
  const catUnsolved = inCat.filter((p) => !records[p.id]?.solved);
  const allUnsolved = all.filter((p) => !records[p.id]?.solved);

  let pool = catUnsolved.length > 0 ? catUnsolved : allUnsolved.length > 0 ? allUnsolved : all;
  if (pool.length > 1 && state.selectedPuzzle) {
    pool = pool.filter((p) => p.id !== state.selectedPuzzle.id);
  }
  const pick = pool[Math.floor(Math.random() * pool.length)];
  if (pick) {
    openSetup(resolvePuzzleWithSrc(pick));
  }
}

function renderGallery() {
  renderResumeBanner();
  const all = getAllPuzzles();
  const records = getRecords();
  const savedInfo = getValidSavedGame();
  const savedPuzzleId = savedInfo?.saved.puzzleId || null;

  updateGalleryStats(all, records);

  const rawQ = state.searchQuery.trim();
  const q = normalizeText(rawQ);
  if (btnSearchClear) {
    btnSearchClear.hidden = state.searchQuery.length === 0;
  }

  const list = all.filter((p) => {
    const matchCat = state.category === 'all' || p.category === state.category;
    const isSolved = Boolean(records[p.id]?.solved);
    const matchStatus =
      state.statusFilter === 'all' ||
      (state.statusFilter === 'solved' && isSolved) ||
      (state.statusFilter === 'pending' && !isSolved);
    const matchSearch =
      !q ||
      normalizeText(p.title).includes(q) ||
      (p.author && normalizeText(p.author).includes(q)) ||
      normalizeText(getCategoryLabel(p.category)).includes(q);
    return matchCat && matchStatus && matchSearch;
  });

  galleryGrid.innerHTML = '';

  if (list.length === 0) {
    const empty = document.createElement('div');
    empty.className = 'empty-state';
    if (q) {
      empty.innerHTML = `
        <div style="font-size:38px">🔍</div>
        <p>No encontramos ningún puzzle que coincida con «${escapeHtml(rawQ)}».</p>
        <button type="button" class="btn btn-secondary btn-sm" id="btn-empty-clear">Limpiar búsqueda</button>
      `;
      empty.querySelector('#btn-empty-clear').addEventListener('click', () => {
        searchInput.value = '';
        state.searchQuery = '';
        renderGallery();
      });
    } else if (state.statusFilter === 'solved') {
      empty.innerHTML = `
        <div style="font-size:38px">🧩</div>
        <p>Todavía no has completado ningún puzzle en esta categoría.</p>
        <button type="button" class="btn btn-secondary btn-sm" id="btn-empty-all">Ver todos</button>
      `;
      empty.querySelector('#btn-empty-all').addEventListener('click', () => {
        state.statusFilter = 'all';
        renderGallery();
      });
    } else if (state.statusFilter === 'pending') {
      empty.innerHTML = `
        <div style="font-size:38px">🎉</div>
        <p>¡Genial! Ya has completado todos los puzzles de esta categoría.</p>
        <button type="button" class="btn btn-secondary btn-sm" id="btn-empty-all">Ver completados</button>
      `;
      empty.querySelector('#btn-empty-all').addEventListener('click', () => {
        state.statusFilter = 'all';
        renderGallery();
      });
    } else {
      empty.innerHTML = `
        <div style="font-size:40px">📸</div>
        <p>Aún no has añadido fotos propias. Sube una imagen desde tu iPad o haz una foto.</p>
        <button type="button" class="btn btn-primary" id="btn-empty-upload">Añadir mi primera foto</button>
      `;
      empty.querySelector('#btn-empty-upload').addEventListener('click', () => fileInput.click());
    }
    galleryGrid.appendChild(empty);
    return;
  }

  const observer = ensureThumbObserver();

  list.forEach((item) => {
    const card = document.createElement('div');
    card.className = 'puzzle-card';
    card.setAttribute('role', 'button');
    card.setAttribute('tabindex', '0');

    const rec = records[item.id];
    const isInProgress = savedPuzzleId === item.id;
    const statusBadge = isInProgress
      ? `<span class="card-progress-badge">⏳ En curso</span>`
      : rec?.solved
      ? `<span class="card-solved-badge">✓ Hecho</span>`
      : '';
    const deleteBtn = item.isCustom
      ? `<button type="button" class="card-delete-btn" title="Eliminar foto" aria-label="Eliminar foto">✕</button>`
      : '';

    const safeTitle = escapeHtml(item.title);
    const safeTag = escapeHtml(
      item.isCustom ? 'Mi foto' : item.author || getCategoryLabel(item.category)
    );

    card.innerHTML = `
      <div class="card-thumb">
        <img alt="${safeTitle}" decoding="async" />
        ${statusBadge}
        ${deleteBtn}
      </div>
      <div class="card-info">
        <h3 class="card-title">${safeTitle}</h3>
        <span class="card-tag">${safeTag}</span>
      </div>
    `;

    const imgEl = card.querySelector('img');
    const thumbWrap = card.querySelector('.card-thumb');
    imgEl.addEventListener('error', () => {
      thumbWrap.classList.add('is-broken');
    });
    imgEl.addEventListener('load', () => {
      thumbWrap.classList.remove('is-broken');
    });

    if (item.isCustom) {
      imgEl.src = item.src;
    } else if (observer) {
      imgEl.dataset.builtinId = item.id;
      observer.observe(imgEl);
    } else {
      imgEl.src = renderBuiltinThumb(item.id);
    }

    const openCard = () => {
      openSetup(resolvePuzzleWithSrc(item));
    };

    card.addEventListener('click', (e) => {
      if (e.target.closest('.card-delete-btn')) return;
      openCard();
    });
    card.addEventListener('keydown', (e) => {
      if ((e.key === 'Enter' || e.key === ' ') && !e.target.closest('.card-delete-btn')) {
        e.preventDefault();
        openCard();
      }
    });

    if (item.isCustom) {
      card.querySelector('.card-delete-btn').addEventListener('click', async (e) => {
        e.stopPropagation();
        const choice = await askConfirm({
          title: `¿Eliminar «${item.title}»?`,
          desc: 'Se borrará de «Mis fotos» en este dispositivo.',
          actions: [
            { id: 'delete', label: 'Eliminar foto', className: 'btn btn-danger' },
            { id: 'cancel', label: 'Cancelar', className: 'btn btn-secondary' },
          ],
        });
        if (choice !== 'delete') return;

        await deleteCustomPhoto(item.id);
        if (getSavedGame()?.puzzleId === item.id) {
          clearSavedGame();
        }
        state.customPhotos = state.customPhotos.filter((p) => p.id !== item.id);
        renderCategories();
        renderGallery();
        showToast('Foto eliminada');
      });
    }

    galleryGrid.appendChild(card);
  });
}

// ===== Subida de imágenes =====
async function handleFiles(files) {
  const imageFiles = Array.from(files || []).filter((f) => f.type.startsWith('image/'));
  if (imageFiles.length === 0) return;

  let lastAdded = null;
  let storageFailed = false;
  for (const file of imageFiles) {
    try {
      const src = await readAndResizeImage(file);
      const cleanName = (file.name || 'Mi foto')
        .replace(/\.[^.]+$/, '')
        .replace(/[-_]+/g, ' ')
        .trim();
      const photo = {
        id: `custom_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`,
        title: cleanName ? cleanName.charAt(0).toUpperCase() + cleanName.slice(1) : 'Mi foto',
        src,
        createdAt: Date.now(),
      };
      const persisted = await saveCustomPhoto(photo);
      if (!persisted) storageFailed = true;
      state.customPhotos.unshift(photo);
      lastAdded = { ...photo, category: 'custom', isCustom: true };
    } catch {
      showToast('No se pudo cargar una de las imágenes');
    }
  }

  renderCategories();
  renderGallery();

  if (lastAdded) {
    if (storageFailed) {
      showToast('Foto cargada solo en esta sesión (almacenamiento lleno)');
    } else {
      showToast(imageFiles.length > 1 ? `${imageFiles.length} fotos añadidas` : '¡Foto lista para jugar!');
    }
    if (imageFiles.length === 1) {
      openSetup(lastAdded);
    }
  }
}

// ===== Modal de dificultad =====
function renderDifficultyButtons() {
  difficultyGrid.innerHTML = '';
  const puzzleRec = state.selectedPuzzle ? getRecords()[state.selectedPuzzle.id] : null;

  DIFFICULTIES.forEach((d) => {
    const grid = computeGridForAspect(d, state.selectedAspect);
    const btn = document.createElement('button');
    btn.type = 'button';
    btn.className = `diff-btn${state.activeDiffKey === d.key ? ' active' : ''}`;
    const bestSec = puzzleRec?.[d.key];
    const bestHtml =
      typeof bestSec === 'number'
        ? `<em class="diff-best">🏆 ${formatTime(bestSec)}</em>`
        : '';
    btn.innerHTML = `<strong>${d.label}</strong><span>${grid.cols}×${grid.rows} · ${grid.cols * grid.rows} pzs</span>${bestHtml}`;
    btn.addEventListener('click', () => {
      state.activeDiffKey = d.key;
      savePrefs({ diffKey: d.key });
      renderDifficultyButtons();
      drawSetupGridPreview();
    });
    difficultyGrid.appendChild(btn);
  });
}

function drawSetupGridPreview() {
  const diff = DIFFICULTIES.find((d) => d.key === state.activeDiffKey) || DIFFICULTIES[1];
  const { cols, rows } = computeGridForAspect(diff, state.selectedAspect);
  const rect = setupGridCanvas.parentElement.getBoundingClientRect();
  const w = Math.max(200, Math.round(rect.width));
  const h = Math.max(150, Math.round(rect.height));
  setupGridCanvas.width = w * 2;
  setupGridCanvas.height = h * 2;
  const ctx = setupGridCanvas.getContext('2d');
  ctx.scale(2, 2);
  ctx.clearRect(0, 0, w, h);

  // Calcular el área exacta de la imagen con object-fit: contain para alinear la rejilla 1:1
  const aspect =
    setupImg.naturalWidth > 0 && setupImg.naturalHeight > 0
      ? setupImg.naturalWidth / setupImg.naturalHeight
      : state.selectedAspect || 4 / 3;
  let drawW = w;
  let drawH = drawW / aspect;
  if (drawH > h) {
    drawH = h;
    drawW = drawH * aspect;
  }
  const ox = (w - drawW) / 2;
  const oy = (h - drawH) / 2;

  ctx.strokeStyle = 'rgba(255, 255, 255, 0.80)';
  ctx.lineWidth = 1.6;
  ctx.shadowColor = 'rgba(0,0,0,0.45)';
  ctx.shadowBlur = 3;

  for (let c = 1; c < cols; c++) {
    const x = ox + (drawW / cols) * c;
    ctx.beginPath();
    ctx.moveTo(x, oy);
    ctx.lineTo(x, oy + drawH);
    ctx.stroke();
  }
  for (let r = 1; r < rows; r++) {
    const y = oy + (drawH / rows) * r;
    ctx.beginPath();
    ctx.moveTo(ox, y);
    ctx.lineTo(ox + drawW, y);
    ctx.stroke();
  }
}

function setImageSource(imgEl, src) {
  if (!imgEl || !src) return;
  if (imgEl.dataset.resolvedSrc === src) return;
  imgEl.dataset.resolvedSrc = src;
  if (/^https?:/i.test(src)) {
    imgEl.crossOrigin = 'anonymous';
  } else {
    imgEl.removeAttribute('crossorigin');
  }
  imgEl.src = src;
}

function openSetup(puzzle) {
  state.selectedPuzzle = puzzle;
  const alreadyLoadedSame =
    setupImg.dataset.resolvedSrc === puzzle.src &&
    setupImg.complete &&
    setupImg.naturalWidth > 0 &&
    setupImg.naturalHeight > 0;
  state.selectedAspect = alreadyLoadedSame
    ? setupImg.naturalWidth / setupImg.naturalHeight
    : 4 / 3;
  setImageSource(setupImg, puzzle.src);
  setupTitle.textContent = puzzle.title;
  setupCatBadge.textContent = puzzle.isCustom ? 'Mi foto' : getCategoryLabel(puzzle.category);

  // Comprobar si este puzzle tiene una partida guardada a medias
  const savedInfo = getValidSavedGame();
  const matchingSave = savedInfo?.saved.puzzleId === puzzle.id ? savedInfo.saved : null;
  if (btnResumeSetup) {
    if (matchingSave) {
      const diff = DIFFICULTIES.find((d) => d.key === matchingSave.diffKey) || DIFFICULTIES[1];
      const cols = Number(matchingSave.engineState?.cols) || diff.cols;
      const rows = Number(matchingSave.engineState?.rows) || diff.rows;
      const locked = Number(matchingSave.lockedCount) || 0;
      const total = Number(matchingSave.totalPieces) || cols * rows;
      btnResumeSetup.textContent = `Continuar partida (${cols}×${rows} · ${locked}/${total})`;
      btnResumeSetup.hidden = false;
      btnStartPuzzle.textContent = 'Empezar de nuevo';
      btnStartPuzzle.className = 'btn btn-secondary btn-lg btn-block';
    } else {
      btnResumeSetup.hidden = true;
      btnStartPuzzle.textContent = '¡Empezar puzzle!';
      btnStartPuzzle.className = 'btn btn-primary btn-lg btn-block';
    }
  }

  // Sincronizar opciones guardadas
  setupGuideSeg.querySelectorAll('button').forEach((b) => {
    b.classList.toggle('active', Number(b.dataset.val) === state.guideOpacity);
  });
  setupRotation.checked = state.allowRotation;
  renderDifficultyButtons();

  modalSetup.hidden = false;
  requestAnimationFrame(() => drawSetupGridPreview());
}

function closeSetup() {
  modalSetup.hidden = true;
}

function updateTrayReturnBtn() {
  if (!btnTrayReturn) return;
  const looseSingles = state.engine ? state.engine.getLooseSingleCount() : 0;
  btnTrayReturn.hidden = looseSingles === 0;
  btnTrayReturn.textContent = looseSingles > 0 ? `Recoger (${looseSingles})` : 'Recoger';
}

// ===== Juego =====
async function startGame(puzzle, diffKey, savedGame = null) {
  const loadToken = ++state.gameLoadToken;
  const effectiveDiffKey = savedGame?.diffKey || diffKey;
  const diff = DIFFICULTIES.find((d) => d.key === effectiveDiffKey) || DIFFICULTIES[1];
  state.selectedPuzzle = puzzle;
  state.activeDiffKey = diff.key;

  if (savedGame) {
    if (typeof savedGame.guideOpacity === 'number') {
      state.guideOpacity = savedGame.guideOpacity;
    }
    state.allowRotation = Boolean(savedGame.allowRotation);
  }

  closeSetup();
  modalVictory.hidden = true;
  previewPopover.hidden = true;
  btnPreview.classList.remove('active');
  const edgesOnly = Boolean(savedGame?.engineState?.edgesOnlyTray);
  btnEdges.classList.toggle('active', edgesOnly);
  btnTrayEdgesClear.hidden = !edgesOnly;

  viewGallery.classList.remove('active');
  viewGame.classList.add('active');

  gameTitle.textContent = puzzle.title;
  const initialCols = Number(savedGame?.engineState?.cols) || diff.cols;
  const initialRows = Number(savedGame?.engineState?.rows) || diff.rows;
  gameDiffLabel.textContent = `${diff.label} · ${initialCols}×${initialRows}`;
  setImageSource(previewImg, puzzle.src);
  rotationHint.hidden = !state.allowRotation;
  btnGuide.classList.toggle('active', state.guideOpacity > 0);

  if (!state.engine) {
    state.engine = new PuzzleEngine(puzzleCanvas, {
      trayEl: pieceTray,
      onTrayHover: (hover) => pieceTray.classList.toggle('is-drop-target', hover),
      onProgress: ({ locked, total }) => {
        gameProgress.textContent = `${locked} / ${total}`;
        updateTrayReturnBtn();
      },
      onTrayChange: (data) => {
        renderTray(data);
        updateTrayReturnBtn();
      },
      onStateChange: () => {
        updateTrayReturnBtn();
        persistCurrentGame();
      },
      onComplete: () => handleVictory(),
    });
  }
  window.scrollTo(0, 0);

  let img;
  try {
    img = await loadImageElement(puzzle.src);
  } catch (err) {
    if (loadToken !== state.gameLoadToken) return;
    console.error('Error al cargar imagen del puzzle:', err);
    showToast(
      navigator.onLine === false
        ? 'Sin conexión para descargar esta foto'
        : 'No se pudo cargar la imagen del puzzle'
    );
    goToGallery();
    return;
  }

  // Cancelar si el usuario volvió a la galería o abrió otro puzzle mientras cargaba la foto
  if (loadToken !== state.gameLoadToken || !viewGame.classList.contains('active')) {
    return;
  }

  try {
    if (!savedGame) {
      clearSavedGame();
    }
    const aspect =
      img.naturalWidth > 0 && img.naturalHeight > 0
        ? img.naturalWidth / img.naturalHeight
        : 4 / 3;
    const grid =
      savedGame?.engineState?.cols && savedGame?.engineState?.rows
        ? { cols: savedGame.engineState.cols, rows: savedGame.engineState.rows }
        : computeGridForAspect(diff, aspect);
    state.activeGrid = grid;
    gameDiffLabel.textContent = `${diff.label} · ${grid.cols}×${grid.rows}`;

    state.engine.load({
      image: img,
      cols: grid.cols,
      rows: grid.rows,
      guideOpacity: state.guideOpacity,
      allowRotation: state.allowRotation,
      savedState: savedGame?.engineState || null,
    });
    updateTrayReturnBtn();
    startTimer(savedGame ? savedGame.timerSec : 0);
  } catch (err) {
    console.error('Error al iniciar el motor del puzzle:', err);
    showToast('Error al iniciar el puzzle');
    goToGallery();
  }
}

function resumeSavedGame() {
  const active = getValidSavedGame();
  if (!active) {
    renderResumeBanner();
    if (state.selectedPuzzle) {
      startGame(state.selectedPuzzle, state.activeDiffKey);
    }
    return;
  }
  startGame(active.puzzle, active.saved.diffKey, active.saved);
}

async function handleBackToGallery() {
  if (state.engine && state.engine.hasProgress() && !state.engine.isComplete) {
    state.timerPaused = true;
    const choice = await askConfirm({
      title: '¿Volver a la galería?',
      desc: 'Puedes guardar tu progreso para continuar más tarde o descartar esta partida.',
      actions: [
        { id: 'save', label: 'Guardar y salir', className: 'btn btn-primary' },
        { id: 'stay', label: 'Seguir jugando', className: 'btn btn-secondary' },
        { id: 'discard', label: 'Salir sin guardar', className: 'btn btn-ghost' },
      ],
    });
    state.timerPaused = false;

    if (!choice || choice === 'stay') return;
    if (choice === 'save') {
      persistCurrentGame();
      showToast('Partida guardada');
    } else if (choice === 'discard') {
      clearSavedGame();
    }
  }
  goToGallery();
}

function goToGallery() {
  state.gameLoadToken++;
  stopTimer();
  stopConfetti();
  modalVictory.hidden = true;
  viewGame.classList.remove('active');
  viewGallery.classList.add('active');
  renderCategories();
  renderGallery();
}

function startTimer(initialSec = 0) {
  stopTimer();
  state.timerSec = Math.max(0, Math.floor(Number(initialSec) || 0));
  state.timerPaused = false;
  gameTimer.textContent = formatTime(state.timerSec);
  state.timerHandle = setInterval(() => {
    if (document.hidden || state.timerPaused) return;
    state.timerSec++;
    gameTimer.textContent = formatTime(state.timerSec);
    if (state.timerSec % 5 === 0) {
      persistCurrentGame();
    }
  }, 1000);
}

function stopTimer() {
  if (state.timerHandle) {
    clearInterval(state.timerHandle);
    state.timerHandle = null;
  }
}

// ===== Bandeja táctil (toque o arrastre al tablero) =====
function renderTray({ items, totalRemaining, edgesOnly }) {
  trayCount.textContent =
    totalRemaining === 0
      ? 'Todas en el tablero'
      : edgesOnly
      ? `Bordes (${items.length})`
      : `Piezas (${totalRemaining})`;
  btnTrayEdgesClear.hidden = !edgesOnly;

  trayScroll.innerHTML = '';

  if (items.length === 0) {
    const empty = document.createElement('div');
    empty.className = 'tray-empty';
    empty.textContent =
      totalRemaining === 0
        ? '¡Ya sacaste todas las piezas al tablero!'
        : 'No quedan piezas de borde en la bandeja.';
    trayScroll.appendChild(empty);
    return;
  }

  items.forEach((p) => {
    const btn = document.createElement('div');
    btn.className = `tray-piece${p.isEdge ? ' is-edge' : ''}`;
    btn.setAttribute('role', 'button');
    btn.setAttribute('aria-label', p.isEdge ? 'Pieza de borde' : 'Pieza de puzzle');
    if (p.thumbCanvas) {
      const deg = state.engine?.allowRotation ? (p.rotation % 4) * 90 : 0;
      p.thumbCanvas.style.transform = deg ? `rotate(${deg}deg)` : '';
      btn.appendChild(p.thumbCanvas);
    }

    // Permitir tocar para sacar al centro o arrastrar hacia arriba/izquierda al tablero
    // sin destruir el nodo DOM mientras el dedo sigue pulsando (evita cuelgues en Safari iPad).
    let startX = 0;
    let startY = 0;
    let spawned = false;
    let activePid = null;

    const onDown = (e) => {
      activePid = e.pointerId;
      startX = e.clientX;
      startY = e.clientY;
      spawned = false;
    };

    const onTouchMove = (e) => {
      if (spawned) {
        e.preventDefault();
      }
    };

    const onMove = (e) => {
      if (activePid !== e.pointerId || spawned) return;
      const dx = e.clientX - startX;
      const dy = e.clientY - startY;
      const dist = Math.hypot(dx, dy);
      if (dist < 12) return;

      // Si el usuario arrastra claramente hacia el área del canvas, sacar y enganchar al dedo
      // (detección dinámica de la posición real de la bandeja respecto al tablero)
      const canvasRect = puzzleCanvas.getBoundingClientRect();
      const trayRect = pieceTray.getBoundingClientRect();
      const isLandscapeTray = trayRect.left >= canvasRect.right - 24;
      const towardBoard = isLandscapeTray
        ? dx < -10 && Math.abs(dx) >= Math.abs(dy) * 0.85
        : dy < -10 && Math.abs(dy) >= Math.abs(dx) * 0.85;
      const insideCanvas =
        e.clientX >= canvasRect.left &&
        e.clientX < canvasRect.right - 8 &&
        e.clientY >= canvasRect.top &&
        e.clientY < canvasRect.bottom - 8;

      if (towardBoard || insideCanvas) {
        spawned = true;
        btn.classList.add('is-ghost');
        trayScroll.classList.add('is-dragging-piece');
        state.engine.spawnFromTray(p.id, e.clientX, e.clientY, e.pointerId, true);
      }
    };

    const onUp = (e) => {
      if (activePid !== e.pointerId) return;
      const moved = Math.hypot(e.clientX - startX, e.clientY - startY);
      const wasSpawned = spawned;
      cleanup();
      if (e.type !== 'pointercancel' && !wasSpawned && moved < 10) {
        state.engine.spawnFromTray(p.id);
      }
    };

    const cleanup = () => {
      activePid = null;
      trayScroll.classList.remove('is-dragging-piece');
      window.removeEventListener('pointermove', onMove);
      window.removeEventListener('pointerup', onUp);
      window.removeEventListener('pointercancel', onUp);
      btn.removeEventListener('touchmove', onTouchMove);
    };

    btn.addEventListener('pointerdown', (e) => {
      onDown(e);
      window.addEventListener('pointermove', onMove);
      window.addEventListener('pointerup', onUp);
      window.addEventListener('pointercancel', onUp);
      btn.addEventListener('touchmove', onTouchMove, { passive: false });
    });

    trayScroll.appendChild(btn);
  });
}

// ===== Victoria y confeti =====
function handleVictory() {
  stopTimer();
  clearSavedGame();
  const diff = DIFFICULTIES.find((d) => d.key === state.activeDiffKey) || DIFFICULTIES[1];
  let recordResult = null;
  if (state.selectedPuzzle) {
    recordResult = saveRecord(state.selectedPuzzle.id, diff.key, state.timerSec);
  }

  const gridCols = state.activeGrid?.cols || diff.cols;
  const gridRows = state.activeGrid?.rows || diff.rows;

  $('victory-time').textContent = formatTime(state.timerSec);
  $('victory-diff').textContent = diff.label;
  $('victory-pieces').textContent = String(gridCols * gridRows);
  $('victory-subtitle').textContent = `«${state.selectedPuzzle?.title || 'Puzzle'}» terminado`;

  if (victoryBest && recordResult) {
    if (recordResult.isNewBest) {
      victoryBest.textContent = `🏆 ¡Nuevo récord en ${gridCols}×${gridRows}!`;
      victoryBest.classList.add('is-record');
    } else {
      victoryBest.textContent = `🏆 Mejor tiempo en ${gridCols}×${gridRows}: ${formatTime(recordResult.bestTime)}`;
      victoryBest.classList.remove('is-record');
    }
    victoryBest.hidden = false;
  } else if (victoryBest) {
    victoryBest.hidden = true;
  }

  const idx = DIFFICULTIES.findIndex((d) => d.key === diff.key);
  $('btn-victory-harder').hidden = idx === -1 || idx >= DIFFICULTIES.length - 1;

  modalVictory.hidden = false;
  startConfetti();
}

function startConfetti() {
  stopConfetti();
  const c = confettiCanvas;
  const ctx = c.getContext('2d');
  c.width = window.innerWidth;
  c.height = window.innerHeight;

  const colors = ['#D96B38', '#FFD166', '#3D8B6E', '#4D96FF', '#FF8FA3', '#FFF3B0'];
  const pieces = Array.from({ length: 110 }, () => ({
    x: Math.random() * c.width,
    y: -20 - Math.random() * c.height * 0.4,
    w: 8 + Math.random() * 8,
    h: 5 + Math.random() * 6,
    vy: 2.2 + Math.random() * 3.8,
    vx: (Math.random() - 0.5) * 2.4,
    rot: Math.random() * Math.PI * 2,
    vrot: (Math.random() - 0.5) * 0.16,
    color: colors[Math.floor(Math.random() * colors.length)],
  }));

  let running = true;
  const loop = () => {
    if (!running) return;
    ctx.clearRect(0, 0, c.width, c.height);
    for (const p of pieces) {
      p.x += p.vx;
      p.y += p.vy;
      p.rot += p.vrot;
      if (p.y > c.height + 24) {
        p.y = -16;
        p.x = Math.random() * c.width;
      }
      ctx.save();
      ctx.translate(p.x, p.y);
      ctx.rotate(p.rot);
      ctx.fillStyle = p.color;
      ctx.fillRect(-p.w / 2, -p.h / 2, p.w, p.h);
      ctx.restore();
    }
    requestAnimationFrame(loop);
  };
  loop();

  state.confettiStop = () => {
    running = false;
    ctx.clearRect(0, 0, c.width, c.height);
  };
}

function stopConfetti() {
  if (state.confettiStop) {
    state.confettiStop();
    state.confettiStop = null;
  }
}

// ===== Inicialización y eventos =====
async function init() {
  const prefs = getPrefs();
  state.activeDiffKey = prefs.diffKey;
  state.guideOpacity = prefs.guideOpacity;
  state.allowRotation = prefs.allowRotation;

  updateSoundIcons();
  state.customPhotos = await loadCustomPhotos();
  renderCategories();
  renderGallery();

  let searchDebounce = null;
  if (searchInput) {
    searchInput.addEventListener('input', () => {
      state.searchQuery = searchInput.value;
      if (btnSearchClear) {
        btnSearchClear.hidden = state.searchQuery.length === 0;
      }
      clearTimeout(searchDebounce);
      searchDebounce = setTimeout(() => {
        renderGallery();
      }, 120);
    });
  }
  if (btnSearchClear) {
    btnSearchClear.addEventListener('click', () => {
      clearTimeout(searchDebounce);
      searchInput.value = '';
      state.searchQuery = '';
      renderGallery();
    });
  }
  if (statusFilterEl) {
    statusFilterEl.querySelectorAll('button').forEach((btn) => {
      btn.addEventListener('click', () => {
        state.statusFilter = btn.dataset.status || 'all';
        renderGallery();
      });
    });
  }
  btnRandomPuzzle?.addEventListener('click', openRandomPuzzle);

  // Actualizar rejilla y conteos reales al cargar la imagen en el modal de dificultad
  setupImg.addEventListener('load', () => {
    if (setupImg.naturalWidth > 0 && setupImg.naturalHeight > 0) {
      state.selectedAspect = setupImg.naturalWidth / setupImg.naturalHeight;
      if (!modalSetup.hidden) {
        renderDifficultyButtons();
        drawSetupGridPreview();
      }
    }
  });
  window.addEventListener('resize', () => {
    if (!modalSetup.hidden) {
      drawSetupGridPreview();
    }
  });

  // Banner de continuar partida guardada
  $('btn-resume-play')?.addEventListener('click', resumeSavedGame);
  $('btn-resume-discard')?.addEventListener('click', async () => {
    const active = getValidSavedGame();
    if (!active) return;
    const choice = await askConfirm({
      title: '¿Descartar partida guardada?',
      desc: `Se perderá el progreso actual en «${active.item.title}».`,
      actions: [
        { id: 'discard', label: 'Descartar partida', className: 'btn btn-danger' },
        { id: 'cancel', label: 'Cancelar', className: 'btn btn-secondary' },
      ],
    });
    if (choice === 'discard') {
      clearSavedGame();
      renderGallery();
      showToast('Partida descartada');
    }
  });

  // Botones sonido
  [$('btn-sound-gallery'), $('btn-sound-game')].forEach((btn) => {
    btn.addEventListener('click', () => {
      sound.toggle();
      updateSoundIcons();
    });
  });

  // Subida de fotos
  $('btn-upload-hero').addEventListener('click', () => fileInput.click());
  dropBanner.addEventListener('click', (e) => {
    if (e.target.closest('#btn-camera')) return;
    fileInput.click();
  });
  dropBanner.addEventListener('keydown', (e) => {
    if ((e.key === 'Enter' || e.key === ' ') && !e.target.closest('#btn-camera')) {
      e.preventDefault();
      fileInput.click();
    }
  });
  $('btn-camera').addEventListener('click', (e) => {
    e.stopPropagation();
    cameraInput.click();
  });
  fileInput.addEventListener('change', (e) => {
    handleFiles(e.target.files);
    e.target.value = '';
  });
  cameraInput.addEventListener('change', (e) => {
    handleFiles(e.target.files);
    e.target.value = '';
  });

  // Drag & drop global en la galería
  let dragDepth = 0;
  window.addEventListener('dragenter', (e) => {
    if (!viewGallery.classList.contains('active')) return;
    if (e.dataTransfer?.types?.includes('Files')) {
      dragDepth++;
      dragOverlay.hidden = false;
    }
  });
  window.addEventListener('dragover', (e) => {
    if (viewGallery.classList.contains('active')) e.preventDefault();
  });
  window.addEventListener('dragleave', () => {
    dragDepth = Math.max(0, dragDepth - 1);
    if (dragDepth === 0) dragOverlay.hidden = true;
  });
  window.addEventListener('drop', (e) => {
    if (!viewGallery.classList.contains('active')) return;
    e.preventDefault();
    dragDepth = 0;
    dragOverlay.hidden = true;
    handleFiles(e.dataTransfer?.files);
  });

  // Modal de configuración
  $('btn-setup-close').addEventListener('click', closeSetup);
  modalSetup.addEventListener('click', (e) => {
    if (e.target === modalSetup) closeSetup();
  });
  setupGuideSeg.querySelectorAll('button').forEach((btn) => {
    btn.addEventListener('click', () => {
      state.guideOpacity = Number(btn.dataset.val);
      savePrefs({ guideOpacity: state.guideOpacity });
      setupGuideSeg.querySelectorAll('button').forEach((b) => b.classList.remove('active'));
      btn.classList.add('active');
    });
  });
  setupRotation.addEventListener('change', () => {
    state.allowRotation = setupRotation.checked;
    savePrefs({ allowRotation: state.allowRotation });
  });
  btnResumeSetup?.addEventListener('click', () => {
    const active = getValidSavedGame();
    if (active && state.selectedPuzzle && active.saved.puzzleId === state.selectedPuzzle.id) {
      startGame(active.puzzle, active.saved.diffKey, active.saved);
    } else if (state.selectedPuzzle) {
      startGame(state.selectedPuzzle, state.activeDiffKey);
    } else {
      resumeSavedGame();
    }
  });
  btnStartPuzzle.addEventListener('click', () => {
    if (state.selectedPuzzle) {
      startGame(state.selectedPuzzle, state.activeDiffKey);
    }
  });

  // Autoguardado al cambiar de pestaña o cerrar la PWA en iPad/iPhone
  document.addEventListener('visibilitychange', () => {
    if (document.hidden) {
      persistCurrentGame();
    }
  });
  window.addEventListener('pagehide', () => {
    persistCurrentGame();
  });

  // Evitar zoom accidental (pinch / doble toque) en Safari de iPad dentro del juego
  const preventGesture = (e) => {
    if (viewGame.classList.contains('active')) e.preventDefault();
  };
  document.addEventListener('gesturestart', preventGesture, { passive: false });
  document.addEventListener('gesturechange', preventGesture, { passive: false });
  document.addEventListener('gestureend', preventGesture, { passive: false });
  viewGame.addEventListener(
    'touchmove',
    (e) => {
      if (e.touches && e.touches.length > 1) e.preventDefault();
    },
    { passive: false }
  );
  viewGame.addEventListener('dblclick', (e) => e.preventDefault());

  // En iPadOS Safari, bloquear touchstart en el tablero evita por completo el zoom por doble toque
  // (especialmente al tocar rápido varias veces para rotar una pieza) y los eventos pointercancel.
  puzzleCanvas.addEventListener(
    'touchstart',
    (e) => {
      if (viewGame.classList.contains('active')) {
        e.preventDefault();
      }
    },
    { passive: false }
  );

  // En el resto de la vista de juego (incluida la bandeja de piezas, que usa pointer events),
  // bloqueamos el segundo touchend (< 400 ms) para impedir el zoom nativo por doble toque.
  let lastTouchEnd = 0;
  viewGame.addEventListener(
    'touchend',
    (e) => {
      const now = Date.now();
      const isControl = Boolean(e.target.closest('button, input'));
      if (now - lastTouchEnd < 400 && e.touches.length === 0 && !isControl) {
        e.preventDefault();
      }
      if (!isControl) {
        lastTouchEnd = now;
      }
    },
    { passive: false }
  );

  // Controles de juego
  $('btn-back').addEventListener('click', handleBackToGallery);
  btnPreview.addEventListener('click', () => {
    const show = previewPopover.hidden;
    previewPopover.hidden = !show;
    btnPreview.classList.toggle('active', show);
  });
  $('btn-preview-close').addEventListener('click', () => {
    previewPopover.hidden = true;
    btnPreview.classList.remove('active');
  });
  btnGuide.addEventListener('click', () => {
    const curIdx = GUIDE_LEVELS.indexOf(state.guideOpacity);
    const next = GUIDE_LEVELS[(curIdx + 1) % GUIDE_LEVELS.length];
    state.guideOpacity = next;
    savePrefs({ guideOpacity: next });
    state.engine?.setGuideOpacity(next);
    btnGuide.classList.toggle('active', next > 0);
    showToast(next === 0 ? 'Guía oculta' : next < 0.25 ? 'Guía suave' : 'Guía clara');
  });
  btnEdges.addEventListener('click', () => {
    if (!state.engine) return;
    const next = !state.engine.edgesOnlyTray;
    state.engine.setEdgesOnlyTray(next);
    btnEdges.classList.toggle('active', next);
  });
  btnTrayReturn?.addEventListener('click', () => {
    if (!state.engine) return;
    const count = state.engine.returnLooseSinglesToTray();
    if (count > 0) {
      showToast(
        count === 1
          ? '1 pieza devuelta a la bandeja'
          : `${count} piezas devueltas a la bandeja`
      );
    }
  });
  btnTrayEdgesClear.addEventListener('click', () => {
    state.engine?.setEdgesOnlyTray(false);
    btnEdges.classList.remove('active');
  });
  $('btn-shuffle').addEventListener('click', () => {
    state.engine?.shuffleLoose();
    showToast('Piezas ordenadas');
  });

  // Botones de victoria
  $('btn-victory-harder').addEventListener('click', () => {
    const idx = DIFFICULTIES.findIndex((d) => d.key === state.activeDiffKey);
    const next = DIFFICULTIES[Math.min(DIFFICULTIES.length - 1, idx + 1)];
    if (state.selectedPuzzle && next) startGame(state.selectedPuzzle, next.key);
  });
  $('btn-victory-replay').addEventListener('click', () => {
    if (state.selectedPuzzle) startGame(state.selectedPuzzle, state.activeDiffKey);
  });
  $('btn-victory-gallery').addEventListener('click', goToGallery);
}

init();

if ('serviceWorker' in navigator) {
  window.addEventListener('load', () => {
    navigator.serviceWorker.register('./sw.js').catch(() => {});
  });
}
