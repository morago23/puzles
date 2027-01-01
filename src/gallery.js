// Batería de fotografías reales (Unsplash vía Picsum Photos, Dog CEO y RandomFox, CORS habilitado)
// Cada foto está clasificada por categoría con título descriptivo en español.
import { PHOTOS } from './photos.js';

export const CATEGORIES = [
  { id: 'all', label: 'Todas', emoji: '✨' },
  { id: 'custom', label: 'Mis fotos', emoji: '📷' },
  { id: 'cuentos', label: 'Cuentos y fantasía', emoji: '🏰' },
  { id: 'naturaleza', label: 'Naturaleza', emoji: '🌲' },
  { id: 'mar', label: 'Mar y costa', emoji: '🌊' },
  { id: 'ciudades', label: 'Ciudades y viajes', emoji: '🏙️' },
  { id: 'animales', label: 'Animales', emoji: '🐾' },
  { id: 'objetos', label: 'Objetos y comida', emoji: '☕' },
  { id: 'personas', label: 'Personas', emoji: '🚶' },
];

const PHOTO_MAP = new Map();

export const BUILTIN_PUZZLES = PHOTOS.map((p) => {
  const id = p.url ? p.id : `foto_${p.id}`;
  PHOTO_MAP.set(id, p);
  return {
    id,
    photoId: p.id,
    title: p.title,
    author: p.author || 'Unsplash',
    category: p.cat,
  };
});

export function renderBuiltinThumb(id) {
  const p = PHOTO_MAP.get(id);
  if (!p) return null;
  if (p.url) return p.url;
  return `https://picsum.photos/id/${p.id}/400/300`;
}

export function renderBuiltinImage(id) {
  const p = PHOTO_MAP.get(id);
  if (!p) return null;
  if (p.url) return p.url;
  return `https://picsum.photos/id/${p.id}/960/720`;
}

export function getCategoryLabel(catId) {
  return CATEGORIES.find((c) => c.id === catId)?.label || 'Galería';
}
