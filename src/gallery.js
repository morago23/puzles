// Batería de 240 fotografías reales (Unsplash vía Picsum Photos, apaisadas 4:3, CORS habilitado)
import { PHOTOS } from './photos.js';

export const CATEGORIES = [
  { id: 'all', label: 'Todas', emoji: '✨' },
  { id: 'custom', label: 'Mis fotos', emoji: '📷' },
  { id: 'coleccion1', label: 'Colección 1', emoji: '🌄' },
  { id: 'coleccion2', label: 'Colección 2', emoji: '🌍' },
  { id: 'coleccion3', label: 'Colección 3', emoji: '🌿' },
  { id: 'coleccion4', label: 'Colección 4', emoji: '📸' },
  { id: 'coleccion5', label: 'Colección 5', emoji: '☀️' },
  { id: 'coleccion6', label: 'Colección 6', emoji: '🎨' },
];

const CAT_IDS = [
  'coleccion1',
  'coleccion2',
  'coleccion3',
  'coleccion4',
  'coleccion5',
  'coleccion6',
];

const PHOTO_MAP = new Map();

export const BUILTIN_PUZZLES = PHOTOS.map((p, idx) => {
  const id = `foto_${p.id}`;
  const category = CAT_IDS[Math.floor(idx / 40) % CAT_IDS.length];
  PHOTO_MAP.set(id, p.id);
  return {
    id,
    photoId: p.id,
    title: `Postal #${idx + 1}`,
    author: p.author || 'Unsplash',
    category,
  };
});

export function renderBuiltinThumb(id) {
  const photoId = PHOTO_MAP.get(id);
  if (!photoId) return null;
  return `https://picsum.photos/id/${photoId}/400/300`;
}

export function renderBuiltinImage(id) {
  const photoId = PHOTO_MAP.get(id);
  if (!photoId) return null;
  return `https://picsum.photos/id/${photoId}/960/720`;
}

export function getCategoryLabel(catId) {
  return CATEGORIES.find((c) => c.id === catId)?.label || 'Galería';
}
