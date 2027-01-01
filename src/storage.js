// Almacenamiento local para fotos propias (IndexedDB) y récords (localStorage)

const DB_NAME = 'puzlearte_db';
const DB_VERSION = 1;
const STORE_PHOTOS = 'custom_photos';
const RECORDS_KEY = 'puzlearte_records';
const PREFS_KEY = 'puzlearte_prefs';
const SAVED_GAME_KEY = 'puzlearte_saved_game';

function openDB() {
  return new Promise((resolve, reject) => {
    if (!('indexedDB' in window)) {
      reject(new Error('IndexedDB no disponible'));
      return;
    }
    const req = indexedDB.open(DB_NAME, DB_VERSION);
    req.onupgradeneeded = () => {
      const db = req.result;
      if (!db.objectStoreNames.contains(STORE_PHOTOS)) {
        db.createObjectStore(STORE_PHOTOS, { keyPath: 'id' });
      }
    };
    req.onsuccess = () => resolve(req.result);
    req.onerror = () => reject(req.error);
  });
}

export async function loadCustomPhotos() {
  try {
    const db = await openDB();
    return await new Promise((resolve, reject) => {
      const tx = db.transaction(STORE_PHOTOS, 'readonly');
      const req = tx.objectStore(STORE_PHOTOS).getAll();
      req.onsuccess = () => {
        const list = (req.result || []).sort((a, b) => (b.createdAt || 0) - (a.createdAt || 0));
        resolve(list);
      };
      req.onerror = () => reject(req.error);
    });
  } catch {
    return [];
  }
}

export async function saveCustomPhoto(photo) {
  try {
    const db = await openDB();
    await new Promise((resolve, reject) => {
      const tx = db.transaction(STORE_PHOTOS, 'readwrite');
      tx.objectStore(STORE_PHOTOS).put(photo);
      tx.oncomplete = () => resolve();
      tx.onerror = () => reject(tx.error);
    });
    return true;
  } catch {
    return false;
  }
}

export async function deleteCustomPhoto(id) {
  try {
    const db = await openDB();
    await new Promise((resolve, reject) => {
      const tx = db.transaction(STORE_PHOTOS, 'readwrite');
      tx.objectStore(STORE_PHOTOS).delete(id);
      tx.oncomplete = () => resolve();
      tx.onerror = () => reject(tx.error);
    });
    return true;
  } catch {
    return false;
  }
}

export function getRecords() {
  try {
    return JSON.parse(localStorage.getItem(RECORDS_KEY) || '{}');
  } catch {
    return {};
  }
}

export function saveRecord(puzzleId, diffKey, seconds) {
  const records = getRecords();
  const prev = records[puzzleId] || {};
  const best = prev[diffKey];
  const isNewBest = typeof best !== 'number' || seconds < best;
  if (isNewBest) {
    prev[diffKey] = seconds;
  }
  prev.solved = true;
  prev.lastDiff = diffKey;
  records[puzzleId] = prev;
  try {
    localStorage.setItem(RECORDS_KEY, JSON.stringify(records));
  } catch {
    // Ignorar si localStorage está lleno
  }
  return { isNewBest, bestTime: prev[diffKey] };
}

export function getSavedGame() {
  try {
    const raw = localStorage.getItem(SAVED_GAME_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw);
    if (!parsed || !parsed.puzzleId || !parsed.engineState) return null;
    return parsed;
  } catch {
    return null;
  }
}

export function saveGameState(gameData) {
  try {
    localStorage.setItem(SAVED_GAME_KEY, JSON.stringify(gameData));
    return true;
  } catch {
    return false;
  }
}

export function clearSavedGame() {
  try {
    localStorage.removeItem(SAVED_GAME_KEY);
  } catch {
    // Ignorar
  }
}

export function getPrefs() {
  try {
    return {
      diffKey: '4x4',
      guideOpacity: 0.16,
      allowRotation: false,
      ...JSON.parse(localStorage.getItem(PREFS_KEY) || '{}'),
    };
  } catch {
    return { diffKey: '4x4', guideOpacity: 0.16, allowRotation: false };
  }
}

export function savePrefs(partial) {
  const next = { ...getPrefs(), ...partial };
  try {
    localStorage.setItem(PREFS_KEY, JSON.stringify(next));
  } catch {
    // Ignorar
  }
  return next;
}
