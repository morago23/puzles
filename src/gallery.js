// Batería de 240 fotografías reales (Unsplash vía Picsum Photos, apaisadas 4:3, CORS habilitado)
// Cada foto está revisada visualmente y clasificada por categoría con título descriptivo en español.
import { PHOTOS } from './photos.js';

export const CATEGORIES = [
  { id: 'all', label: 'Todas', emoji: '✨' },
  { id: 'custom', label: 'Mis fotos', emoji: '📷' },
  { id: 'naturaleza', label: 'Naturaleza', emoji: '🌲' },
  { id: 'mar', label: 'Mar y costa', emoji: '🌊' },
  { id: 'ciudades', label: 'Ciudades y viajes', emoji: '🏙️' },
  { id: 'animales', label: 'Animales', emoji: '🐾' },
  { id: 'objetos', label: 'Objetos y comida', emoji: '☕' },
  { id: 'personas', label: 'Personas', emoji: '🚶' },
];

const PHOTO_MAP = new Map();

export const BUILTIN_PUZZLES = PHOTOS.map((p) => {
  const id = `foto_${p.id}`;
  PHOTO_MAP.set(id, p.id);
  return {
    id,
    photoId: p.id,
    title: p.title,
    author: p.author || 'Unsplash',
    category: p.cat,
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
