const paths = {
  body: '<circle cx="12" cy="4.8" r="3"/><path d="M9 9c-2 0-3 2-4 5l-1 2m11-7c2 0 3 2 4 5l1 2M9 9l-1 6 1 7m6-13 1 6-1 7m-6-7h6m-3 0v7"/>',
  clothing: '<path fill="#e3af91" d="m8 4-5 3-2 5 5 2 1-3v10h10V11l1 3 5-2-2-5-5-3c0 4-8 4-8 0Z"/>',
  face: '<path fill="#f1c3a1" d="M21 12c0 5-4 9-9 9S3 17 3 12s4-9 9-9 9 4 9 9Z"/><path d="M8 10h.1m7.9 0h.1M8 14q4 5 8 0"/>',
  hair: '<path fill="#a66e50" d="M4 19C1 13 3 4 10 3c7-2 13 4 10 16l-4-2v-6c-4-1-6-3-7-5-1 4-3 5-3 9v4Z"/>',
  accessories:
    '<path d="M2 9h3m14 0h3M10 11q2-2 4 0"/><rect x="4" y="8" width="7" height="7" rx="3" fill="#efd1a8"/><rect x="13" y="8" width="7" height="7" rx="3" fill="#efd1a8"/>',
  backgrounds:
    '<rect x="3" y="4" width="18" height="16" rx="2" fill="#dfd8b8"/><path d="m4 17 6-6 4 4 3-3 4 5"/><circle cx="16" cy="8" r="1.5"/>',
  undo: '<path d="m9 5-6 6 6 5M3 11h11q7 0 7 8"/>',
  redo: '<path d="m15 5 6 6-6 5m6-5H10q-7 0-7 8"/>',
  fullscreen: '<path d="M9 3H3v6m12-6h6v6M3 15v6h6m12-6v6h-6"/>',
  plus: '<path d="M12 5v14M5 12h14"/>',
  minus: '<path d="M5 12h14"/>',
  close: '<path d="m6 6 12 12M18 6 6 18"/>',
  check: '<path d="m5 12 4 4L19 6"/>',
  lock: '<rect x="5" y="10" width="14" height="11" rx="2"/><path d="M8 10V7a4 4 0 0 1 8 0v3m-4 5v2"/>',
  fit: '<path d="M4 10a8 8 0 1 1 2 8M4 4v6h6"/>',
  random: '<path d="M3 6h3c5 0 7 12 12 12h3m-4-4 4 4-4 4M3 18h3c5 0 7-12 12-12h3m-4-4 4 4-4 4"/>',
  download: '<path d="M12 3v12m-5-5 5 5 5-5M4 17v4h16v-4"/>',
  save: '<path fill="currentColor" d="M6 3h12v18l-6-4-6 4Z"/>',
  heart: '<path d="M12 21 3 12C-3 4 8 0 12 7c4-7 15-3 9 5Z"/>',
  search: '<circle cx="10" cy="10" r="6.5"/><path d="m15 15 6 6"/>',
  magic: '<path d="m4 20 13-13 3 3L7 23Z M5 3v6M2 6h6m12-5v4m-2-2h4M12 2v3"/>',
  arrow: '<path d="M3 12h17m-6-6 6 6-6 6"/>',
  scissors:
    '<circle cx="6" cy="6" r="3"/><circle cx="6" cy="18" r="3"/><path d="m8 8 13 13M8 16 21 3"/>',
  spark: '<path fill="#e5a285" d="M12 1q1 10 11 11-10 1-11 11Q11 13 1 12 11 11 12 1Z"/>',
  menu: '<path d="M3 6h18M3 12h18M3 18h18"/>',
};
export const icon = (name) =>
  `<svg class="ico" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${paths[name] || paths.spark}</svg>`;
