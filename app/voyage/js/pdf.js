// Programme en PDF, fabriqué sur le téléphone : rien n'est envoyé nulle part. Les bibliothèques ne se chargent qu'à la demande.
import { airportLead, CATS, schedule, weekdayOf, clock } from './engine.js';
import { hoursFor, hoursGap } from './hours.js';
import { breaks, foodLabel } from './food.js';
import { ticketNeed, ticketIssue } from './booking.js';

const INK = [18, 41, 44];
const MUTED = [82, 106, 109];
const LAGOON = [11, 79, 87];
const LINK = [11, 100, 112];
const PAGE = { w: 210, h: 297, x: 18, bottom: 280 };

const minutes = (m) => (m < 60 ? `${m} min` : `${Math.floor(m / 60)} h${m % 60 ? ` ${String(m % 60).padStart(2, '0')}` : ''}`);
const dateText = (date, i, opt) => { const [y, m, d] = date.split('-').map(Number); return new Date(y, m - 1, d + i).toLocaleDateString('fr-FR', opt).replace(/\b1 (?=\p{L}{3})/u, '1er '); };

/** Lignes du programme d'une journée, dans l'ordre : { at, title, detail, note, link, desc }. */
export function dayRows(t, i, ideas = () => []) {
  const day = t.days[i];
  const wd = weekdayOf(t.date, i);
  const plan = schedule(day, t.hotel, day.pace, wd);
  const base = t.hotel.area ? 'centre-ville' : 'logement';
  const rows = [];
  const spots = breaks(plan, t.hotel);
  if (i === 0 && t.land != null) rows.push({ at: clock(t.land), title: 'Atterrissage', detail: `Au ${base} vers ${clock(t.firstStart)}` });
  for (const x of plan.items) {
    if (x.type !== 'stop') {
      const found = ideas(i, spots[x.type], x.type);
      rows.push({ at: clock(x.at), title: x.type === 'lunch' ? 'Pause déjeuner' : 'Pause gourmande', detail: `Jusqu'à ${clock(x.at + x.dur)} (${minutes(x.dur)})`, note: found.map((p) => `${p.name} : ${foodLabel(p)}`).join('\n') });
      continue;
    }
    const addr = x.p.addr ? { text: x.p.addr, exact: true } : t.addr?.[x.p.id];
    const h = hoursFor(x.p.hours, wd);
    const open = h?.length ? `Ouvert de ${h.map(([a, b]) => `${clock(a)} à ${clock(b)}`).join(' et de ')}${x.p.soft ? ' selon le guide, à confirmer' : ''}` : '';
    if (x.leg.min > 0) rows.push({ at: '', title: x.leg.mode === 'walk' ? `Trajet : ${x.leg.min} min à pied` : `Trajet : environ ${x.leg.min} min en transports`, detail: '', leg: true });
    rows.push({
      at: clock(x.at), title: x.p.name, main: true,
      detail: `Arrivée ${clock(x.at)}, départ ${clock(x.until)} : ${minutes(x.feast ? x.until - x.at : x.dur)} sur place${x.feast ? ', déjeuner au marché' : x.lunchIn ? ', déjeuner en plus' : ''}`,
      note: [ticketIssue(t, i, x.p, x.at) ? 'Billet à vérifier : il ne correspond pas à ce programme' : x.p.booked ? 'BILLET RÉSERVÉ' : ticketNeed(x.p) ? 'Réservation à prévoir' : '', CATS[x.p.cat].label, x.warn || open || hoursGap(x.p)].filter(Boolean).join('. '),
      desc: [x.p.local && `Nom sur place : ${x.p.local}`, x.p.desc, x.p.look && 'Vue de l\'extérieur : ni horaires ni prix trouvés, intérieur non garanti', x.p.with?.length && `Comprend aussi : ${x.p.with.join(', ')}`, x.p.facade && 'À voir de l\'extérieur : aucune visite intérieure trouvée', addr?.text && `${addr.exact ? 'Adresse : ' : 'Près de : '}${addr.text}`].filter(Boolean).join('\n'), link: `https://www.google.com/maps/dir/?api=1&destination=${x.p.lat},${x.p.lon}`, web: x.p.web || '',
    });
  }
  if (day.stops.length) rows.push({ at: clock(plan.end), title: `Retour au ${base}`, detail: '' });
  if (i === t.nbDays - 1 && t.leave != null) {
    rows.push({ at: clock((t.lastEnd + 1440) % 1440), title: `Départ pour l'aéroport${t.lastEnd < 0 ? ' (la veille)' : ''}`, detail: `${minutes(t.transfer ?? 45)} de trajet` });
    rows.push({ at: clock((t.leave - airportLead(t.hotel) + 1440) % 1440), title: 'Arrivée à l\'aéroport', detail: `${minutes(airportLead(t.hotel))} avant le vol` });
    rows.push({ at: clock(t.leave), title: 'Décollage', detail: '' });
  }
  return rows;
}

/** Construit le document. `fonts` : { normal, bold } en base64 (accents de toutes les langues européennes). */
export function buildPdf(t, JsPDF, fonts, ideas) {
  const doc = new JsPDF({ unit: 'mm', format: 'a4' });
  for (const style of ['normal', 'bold']) {
    doc.addFileToVFS(`${style}.ttf`, fonts[style]);
    doc.addFont(`${style}.ttf`, 'Text', style);
  }
  const write = (txt, x, y, size, color, style = 'normal') => { doc.setFont('Text', style).setFontSize(size).setTextColor(...color); doc.text(txt, x, y); };
  const split = (txt, size, width, style = 'normal') => { doc.setFont('Text', style).setFontSize(size); return doc.splitTextToSize(txt, width); };

  doc.setFillColor(...LAGOON).rect(0, 0, PAGE.w, 44, 'F');
  write(split(t.hotel.city, 26, 174, 'bold')[0], PAGE.x, 21, 26, [255, 255, 255], 'bold');
  const full = { day: 'numeric', month: 'long', year: 'numeric' };
  write(t.date ? `Du ${dateText(t.date, 0, { day: 'numeric', month: 'long' })} au ${dateText(t.date, t.nbDays - 1, full)}` : `${t.nbDays} jours`, PAGE.x, 30, 12, [255, 255, 255]);
  if (!t.hotel.area) write(split(`Logement : ${[t.hotel.name, t.hotel.detail].filter(Boolean).join(', ')}`, 10, 174)[0], PAGE.x, 37, 10, [255, 255, 255]);

  write('L\'heure à gauche est l\'heure d\'arrivée sur place. Le trajet est indiqué juste avant.', PAGE.x, 53, 9, MUTED);
  let y = 64;
  const x = PAGE.x + 24;
  const width = PAGE.w - x - PAGE.x;
  t.days.forEach((_, i) => {
    const rows = dayRows(t, i, ideas).map((r) => {
      const title = split(r.title, r.main ? 12 : 10.5, width, r.main ? 'bold' : 'normal');
      const small = [r.detail, r.note, r.desc].filter(Boolean).flatMap((s) => split(s, 9, width));
      return { ...r, title, small, h: title.length * 5.2 + small.length * 4.2 + (r.link ? 4.2 : 0) + 3.5 };
    });
    if (y + 12 + (rows[0]?.h ?? 8) > PAGE.bottom) { doc.addPage(); y = 22; }
    write(t.date ? dateText(t.date, i, { weekday: 'long', day: 'numeric', month: 'long' }).replace(/^./, (c) => c.toUpperCase()) : `Jour ${i + 1}`, PAGE.x, y, 15, LAGOON, 'bold');
    doc.setDrawColor(...LAGOON).setLineWidth(0.4).line(PAGE.x, y + 2.5, PAGE.w - PAGE.x, y + 2.5);
    y += 10;
    if (!t.days[i].stops.length) { write('Pas de visite prévue.', x, y, 10.5, MUTED); y += 7; }
    for (const r of rows) {
      if (y + r.h > PAGE.bottom) { doc.addPage(); y = 22; }
      write(r.at, PAGE.x, y, 10.5, r.main ? INK : MUTED, r.main ? 'bold' : 'normal');
      for (const l of r.title) { write(l, x, y, r.main ? 12 : 10.5, r.main ? INK : MUTED, r.main ? 'bold' : 'normal'); y += 5.2; }
      for (const l of r.small) { write(l, x, y, 9, MUTED); y += 4.2; }
      if (r.link) { doc.setFont('Text', 'normal').setFontSize(9).setTextColor(...LINK); doc.textWithLink('Itinéraire sur Google Maps', x, y, { url: r.link }); if (r.web) doc.textWithLink('Site officiel', x + 48, y, { url: r.web }); y += 4.2; }
      y += 3.5;
    }
    y += 7;
  });
  const n = doc.getNumberOfPages();
  for (let p = 1; p <= n; p++) {
    doc.setPage(p);
    write(`Page ${p} sur ${n}. Durées et trajets estimés. Horaires non officiels${t.readOn ? ` relevés le ${dateText(t.readOn, 0, full)}` : ''} (OpenStreetMap, Wikivoyage, Wikidata) : à confirmer.`, PAGE.x, 290, 8, MUTED);
  }
  return doc;
}

export const pdfName = (t) => `${t.hotel.city.normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/[^A-Za-z0-9]+/g, '-').replace(/^-|-$/g, '') || 'voyage'}${t.date ? `-${t.date}` : ''}.pdf`;

const loadLib = () => (window.jspdf ? Promise.resolve() : new Promise((ok, ko) => {
  const s = document.createElement('script');
  s.src = 'vendor/jspdf.umd.min.js';
  s.onload = ok;
  s.onerror = () => { s.remove(); ko(new Error('jspdf')); };
  document.head.append(s);
}));

async function base64(url) {
  const res = await fetch(url);
  if (!res.ok) throw new Error(url);
  const bytes = new Uint8Array(await res.arrayBuffer());
  let out = '';
  for (let i = 0; i < bytes.length; i += 32768) out += String.fromCharCode(...bytes.subarray(i, i + 32768));
  return btoa(out);
}

/** Fichier PDF prêt à partager ou à enregistrer. */
export async function tripPdf(t, ideas) {
  const [normal, bold] = await Promise.all([base64('vendor/DejaVuSansCondensed.ttf'), base64('vendor/DejaVuSansCondensed-Bold.ttf'), loadLib()]);
  return new File([buildPdf(t, window.jspdf.jsPDF, { normal, bold }, ideas).output('blob')], pdfName(t), { type: 'application/pdf' });
}
