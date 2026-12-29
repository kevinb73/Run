// Icônes au trait (24×24), couleur héritée du texte (currentColor).

const svg = (path) => `<svg viewBox="0 0 24 24" width="1em" height="1em" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${path}</svg>`;

// Footing et sortie longue : le même coureur, pour reconnaître une course d'un coup d'œil.
const runner = svg('<circle cx="13" cy="4" r="2"/><path d="M8 21l3-6 3 2v5"/><path d="M6 12l3-4 5 1 3 3"/><path d="M11 15l-1-4"/>');

export const ICONS = {
  easy: runner,
  long: runner,
  threshold: svg('<path d="M3 17l5-5 4 3 8-8"/><path d="M15 7h5v5"/>'),
  intervals: svg('<path d="M5 20V10M10 20V5M15 20v-8M20 20V8"/>'),
  hills: svg('<path d="M2 20l7-11 4 6 3-4 6 9z"/>'),
  fartlek: svg('<path d="M2 12c3-6 5 6 8 0s5 6 8 0 3-3 4-2"/>'),
  'race-pace': svg('<circle cx="12" cy="13" r="8"/><path d="M12 13l3-3M10 2h4"/>'),
  race: svg('<path d="M5 21V4h10l-1 4h5l-2 6H6"/>'),
  test: svg('<circle cx="12" cy="13" r="8"/><path d="M12 9v4l2 2M9 2h6"/>'),
  strength: svg('<path d="M6 7v10M18 7v10M3 10v4M21 10v4M6 12h12"/>'),
  muscu: svg('<rect x="2" y="9.5" width="3" height="5" rx="1"/><rect x="19" y="9.5" width="3" height="5" rx="1"/><path d="M5 12h14M7 10v4M17 10v4"/>'),
  hiit: svg('<path d="M12 3c3.5 4 5 6.5 5 10a5 5 0 0 1-10 0c0-2.3 1-4 2.5-5.3-.3 2 .6 3.3 1.5 3.3-.8-3 0-5.5 1-8z"/>'),
  futsal: svg('<circle cx="12" cy="12" r="9"/><path d="M12 7l4 3-1.5 5h-5L8 10z"/>'),
  referee: svg('<circle cx="12" cy="12" r="9"/><path d="M3 12h18M12 3v18M5.6 5.6c3.5 3.5 3.5 9.3 0 12.8M18.4 5.6c-3.5 3.5-3.5 9.3 0 12.8"/>'),
  today: svg('<circle cx="12" cy="12" r="9"/><path d="M12 7v5l3 2"/>'),
  plan: svg('<rect x="3" y="4" width="18" height="17" rx="2"/><path d="M3 9h18M8 2v4M16 2v4"/>'),
  progress: svg('<path d="M3 17l5-5 4 3 8-8"/><path d="M15 7h5v5"/>'),
  profile: svg('<circle cx="12" cy="8" r="4"/><path d="M4 21c1-4 4-6 8-6s7 2 8 6"/>'),
  prev: svg('<path d="M15 6l-6 6 6 6"/>'),
  next: svg('<path d="M9 6l6 6-6 6"/>'),
  plus: svg('<path d="M12 5v14M5 12h14"/>'),
  check: svg('<path d="M5 12.5l4.5 4.5L19 7.5"/>'),
  close: svg('<path d="M6 6l12 12M18 6L6 18"/>'),
  swap: svg('<path d="M7 4L3 8l4 4"/><path d="M3 8h13a5 5 0 0 1 5 5"/><path d="M17 20l4-4-4-4"/><path d="M21 16H8a5 5 0 0 1-5-5"/>'),
  later: svg('<rect x="3" y="4" width="18" height="17" rx="2"/><path d="M3 9h18M8 2v4M16 2v4M10 15h5M13 13l2 2-2 2"/>'),
  skip: svg('<circle cx="12" cy="12" r="9"/><path d="M8.5 12h7"/>'),
  moon: svg('<path d="M20 14.5A8.5 8.5 0 1 1 9.5 4a7 7 0 0 0 10.5 10.5z"/>'),
  gauge: svg('<path d="M4 18a9 9 0 1 1 16 0"/><path d="M12 14l4-5"/>'),
  scale: svg('<rect x="3" y="4" width="18" height="16" rx="4"/><path d="M8 9a5.5 5.5 0 0 1 8 0l-2.5 2.5h-3z"/>'),
  bell: svg('<path d="M6 16V11a6 6 0 0 1 12 0v5l1.5 2h-15z"/><path d="M10 21h4"/>'),
  chat: svg('<path d="M4 5h16v11H10l-5 4v-4H4z"/>'),
  mail: svg('<rect x="3" y="5" width="18" height="14" rx="2"/><path d="M3.5 7l8.5 6 8.5-6"/>'),
  save: svg('<path d="M12 4v11M7.5 11l4.5 4.5L16.5 11M4 20h16"/>'),
  history: svg('<path d="M4 12a8 8 0 1 0 2.5-5.8L4 8.5"/><path d="M4 4v4.5h4.5M12 8v4l3 2"/>'),
  edit: svg('<path d="M4 20h4L19 9l-4-4L4 16z"/>'),
  pause: svg('<path d="M9 5v14M15 5v14"/>'),
  watch: svg('<rect x="6" y="6" width="12" height="12" rx="3"/><path d="M9 6V3h6v3M9 18v3h6v-3"/>'),
};
