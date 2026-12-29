// Petites briques d'interface partagées : nombres, profil d'effort, onglets du plan, lignes d'action.
import { esc } from './format.js';
import { ICONS } from './icons.js';

/** 3.2 → « 3,2 » */
export const num = (n, digits = 1) => Number(n).toLocaleString('fr-FR', { maximumFractionDigits: digits });

const EFFORT = { walk: 24, E: 42, M: 58, T: 74, I: 88, R: 100, race: 80 };
const REST_EFFORT = 22;

const flat = (steps) => steps.flatMap((st) => (st.kind === 'repeat' ? Array.from({ length: st.times }, () => flat(st.steps)).flat() : [st]));

/**
 * Profil d'effort d'une séance : une barre par étape (les longues portions sont coupées au kilomètre),
 * largeur = durée, hauteur = intensité. On voit d'un coup d'œil si la séance est calme ou exigeante.
 */
export function effortBar(steps) {
  const bars = flat(steps ?? []).filter((st) => st.dur).flatMap((st) => {
    const perKm = st.pace ? (st.pace[0] + st.pace[1]) / 2 : 600;
    const sec = st.dur.type === 'distance' ? (st.dur.m / 1000) * perKm : st.dur.s;
    const lvl = st.zone ? EFFORT[st.zone] ?? 42 : st.kind === 'recovery' ? REST_EFFORT : 42;
    const cut = Math.max(1, Math.round(sec / perKm));
    return Array.from({ length: cut }, () => ({ w: sec / cut, lvl }));
  });
  if (!bars.length) return '';
  return `<div class="effort" aria-hidden="true">${bars.map((b) => `<i style="flex:${Math.max(18, Math.round(b.w))};height:${b.lvl}%"${b.lvl >= 58 ? ' class="hot"' : ''}></i>`).join('')}</div>`;
}

/** Les trois vues de l'onglet Plan. */
export const planTabs = (active) => `<nav class="seg" aria-label="Vues du plan">${[['semaine', 'Semaine'], ['plan', 'Programme'], ['muscu', 'Muscu']]
  .map(([k, l]) => `<a href="#/${k}"${k === active ? ' class="active" aria-current="page"' : ''}>${l}</a>`).join('')}</nav>`;

/** Ligne d'action (feuilles et réglages) : icône, titre, précision. `attrs` = attributs HTML déjà sûrs. */
export const actionRow = ({ icon, title, sub = '', attrs = '', href = null, end = ICONS.next }) => {
  const inner = `<span class="icon" aria-hidden="true">${ICONS[icon] ?? ''}</span><span class="row-txt"><strong>${esc(title)}</strong>${sub ? `<small>${esc(sub)}</small>` : ''}</span><span class="row-end" aria-hidden="true">${end}</span>`;
  return href ? `<a class="act-row" href="${href}" ${attrs}>${inner}</a>` : `<button type="button" class="act-row" ${attrs}>${inner}</button>`;
};
