// Billets : ce qui se réserve, et comment un billet daté tient sa place dans le planning. Fonctions pures, testées.
import { countDays, isoPlus, placeTicket } from './engine.js';

/** Sites dont les entrées partent souvent bien avant la visite (identifiants Wikidata). Liste indicative : le site officiel fait foi. */
const EARLY = new Set(('Q9188 Q11245 Q9202 Q202175 Q131354 Q243 Q19675 Q193193 Q28924 Q2946 Q48435 Q212867 Q461371 Q207870 Q47476 Q498261 Q165366 Q224124 Q10285 Q182955 Q2943 Q841506 '
  + 'Q51252 Q10855544 Q191739 Q128910 Q244952 Q62378 Q42182 Q27924395 Q151897 Q11819 Q131330 Q189883 Q12495 Q80290 Q947907 Q2663377 Q1395431 Q857763 Q676203 Q192493 Q4152 Q69513 Q9141').split(' '));
const PAID = ['museum', 'castle', 'zoo', 'expo', 'ruins'];
const FREE_FAR = ['park', 'mount', 'beach', 'viewpoint', 'hood', 'square', 'avenue', 'bridge', 'custom', 'church'];

/** 'early' : à réserver dès que possible ; 'likely' : réservation prudente ; '' : rien à signaler. Aucune base libre ne dit où c'est obligatoire. */
export function ticketNeed(p) {
  if (EARLY.has(p.id)) return 'early';
  if (p.fee === 'Gratuit' || p.cat === 'custom') return '';
  if (p.cat === 'fun' || p.cat === 'expo') return 'likely';
  if (p.far) return FREE_FAR.includes(p.cat) ? '' : 'likely';
  return PAID.includes(p.cat) && p.links >= 40 ? 'likely' : '';
}

/** Jour du séjour inscrit sur le billet, ou -1 si les dates ont changé et ne le couvrent plus. */
export function ticketDay(trip, p) {
  if (!p.booked) return -1;
  if (!trip.date || !p.booked.date) return trip.days.findIndex((d) => d.stops.some((s) => s.id === p.id));
  const k = countDays(trip.date, p.booked.date) - 1;
  return k >= 0 && k < trip.nbDays ? k : -1;
}

/** Problème entre le billet et le programme du jour i (`at` : heure d'arrivée calculée), ou ''. */
export function ticketIssue(trip, i, p, at) {
  if (!p.booked) return '';
  if (ticketDay(trip, p) !== i) return 'date';
  return p.booked.at != null && at !== p.booked.at ? 'time' : '';
}

/** Visites à réserver et billets déjà pris, dans l'ordre du séjour : { p, i, k, need }. */
export function ticketList(trip) {
  const rows = trip.days.flatMap((d, i) => d.stops.map((p, k) => ({ p, i, k, need: ticketNeed(p) })));
  return {
    todo: rows.filter((r) => !r.p.booked && r.need).sort((a, b) => (b.need === 'early') - (a.need === 'early')),
    done: rows.filter((r) => r.p.booked),
  };
}

export const hasTicket = (day) => day.stops.some((p) => p.booked);

/** Enregistre un billet : la visite passe au jour `day`, à l'heure `at` (null : sans horaire), et n'en bouge plus. */
export function book(trip, id, day, at = null) {
  const p = trip.days.flatMap((d) => d.stops).find((s) => s.id === id);
  return p ? placeTicket(trip, { ...p, booked: { date: trip.date ? isoPlus(trip.date, day) : '', at } }, day) : trip;
}

/** Billet annulé : la visite reste au programme, à une heure de nouveau libre. */
export const unbook = (trip, id) => ({
  ...trip,
  days: trip.days.map((d) => ({ ...d, stops: d.stops.map((p) => { if (p.id !== id) return p; const { booked, at, ...rest } = p; return rest; }) })),
});
