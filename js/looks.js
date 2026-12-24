// Catálogo del vestidor. El orden importa: los looks se guardan por índice.
export const COLORS = ['#ff2e7e', '#00b8a9', '#ffc02e', '#7b3ff2', '#ff6b2c', '#2f80ed', '#8bd450', '#e5383b', '#f7f3ea', '#33263f', '#ff9ecb', '#7a4a2b'];
export const SLOTS = {
  pat: { name: 'Papel', items: ['Flecos', 'Rayas', 'Lunares', 'Sarape', 'Estrellas', 'Rombos', 'Vaca', 'Liso'] },
  hat: { name: 'Cabeza', items: ['Borlas', 'Sombrero', 'Gorra', 'Corona', 'Gorro tejido', 'Casco de obra', 'Cuernitos', 'Nopal', 'Chef', 'Moño', 'Copete', 'Hélice'] },
  face: { name: 'Cara', items: ['Botones', 'Enojón', 'Dormilón', 'Loquito', 'Lentes oscuros', 'Bigotón', 'Luchador', 'Pirata', 'Cíclope', 'Chapeado'] },
  top: { name: 'Ropa', items: ['Nada', 'Jersey', 'Capa', 'Sarape', 'Chaleco', 'Tutú', 'Overol', 'Corbata', 'Mochila', 'Salvavidas'] },
};
export const COLOR_SLOTS = { c1: 'Color 1', c2: 'Color 2', c3: 'Ropa y zapatos' };
const clampInt = (v, n) => { v = Math.floor(Number(v)); return v >= 0 && v < n ? v : 0; };
export function cleanLook(l = {}) { // lo que llega de un celular se valida siempre
  const o = {}; for (const k in SLOTS) o[k] = clampInt(l?.[k], SLOTS[k].items.length); for (const k in COLOR_SLOTS) o[k] = clampInt(l?.[k], COLORS.length); return o;
}
export function randomLook(rng = Math.random) {
  const r = n => Math.floor(rng() * n), l = { c1: r(COLORS.length), c3: r(COLORS.length) };
  do l.c2 = r(COLORS.length); while (l.c2 === l.c1);
  for (const k in SLOTS) l[k] = r(SLOTS[k].items.length); return l;
}
export const cleanName = s => String(s ?? '').replace(/[\u0000-\u001f<>]/g, '').trim().slice(0, 12) || 'Primo';
// En letreros, los colores oscuros se aclaran para que el nombre se lea.
export const uiColor = i => ({ 9: '#b3a1da', 11: '#d59a6d' })[i] || COLORS[i];
