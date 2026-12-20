const paths = {
  ferry:
    '<path d="M3 15l9-3 9 3-3 5M6 20l-3-5M6 14V7h12v7M5 7h14M10 7V3h4v4M9 10h.5m5 0h.5M2 21q2-2 5 0t5 0q2-2 5 0t5 0M12 12v6"/>',
  map: '<path d="m3 5 6-2 6 3 6-2v15l-6 2-6-3-6 2zM9 3v15M15 6v15"/>',
  walk: '<circle cx="13" cy="3.4" r="1.8"/><path d="m6.3 21.5 3.9-5.6 1.3-6.6M6.5 13l1.2-4 4.6-2.1 3 4.3 3.5 1M11 13l4.7 3.1 1.4 5.4"/>',
  inspect:
    '<path d="M3 9V5a2 2 0 0 1 2-2h4m6 0h4a2 2 0 0 1 2 2v4m0 6v4a2 2 0 0 1-2 2h-4m-6 0H5a2 2 0 0 1-2-2v-4"/><circle cx="12" cy="12" r="4.2"/>',
  muted: '<path d="M3 9h4l5-4v14l-5-4H3zM16 10l5 5m0-5-5 5"/>',
  sound: '<path d="M3 9h4l5-4v14l-5-4H3zM16 8q4 4 0 8m3-11q7 7 0 14"/>',
  settings:
    '<path d="M3 7h10m4 0h4M3 17h4m4 0h10"/><circle cx="15" cy="7" r="2.5"/><circle cx="9" cy="17" r="2.5"/>',
  help: '<path d="M8 8a4 4 0 1 1 6 3.5c-1 .6-2 1.2-2 3M12 18.5v.4"/>',
  close: '<path d="m6 6 12 12M6 18 18 6"/>',
  add: '<path d="M12 5v14M5 12h14"/>',
  minus: '<path d="M5 12h14"/>',
  mouse: '<rect x="6" y="2" width="12" height="20" rx="6"/><path d="M12 6v4"/>',
  next: '<path d="m9 5 7 7-7 7"/>',
  previous: '<path d="m15 5-7 7 7 7"/>',
  crosshair:
    '<circle cx="12" cy="12" r="7.5"/><circle cx="12" cy="12" r="2.5"/><path d="M12 1v4m0 14v4M1 12h4m14 0h4"/>',
  bell: '<path d="M6 10a6 6 0 0 1 12 0q0 5 3 7H3q3-2 3-7M10 20q2 3 4 0M12 2v2"/>',
  up: '<path d="m5 15 7-7 7 7"/>',
  down: '<path d="m5 9 7 7 7-7"/>',
  signal: '<rect x="6" y="5" width="12" height="13" rx="3"/><path d="M12 18v4M6 2h12M9 10h6"/>',
  lighthouse: '<path d="M7 21 9 9h6l2 12M6 9h12M9 9V5l3-3 3 3v4M5 5 2 4m17 1 3-1M5 21h14"/>',
  pointer: '<path d="M20 20 4 4l4 16 4-7 8-2L4 4"/>',
};
export type Icon = keyof typeof paths;
export const icon = (name: Icon) =>
  '<svg aria-hidden="true" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.75" stroke-linecap="round" stroke-linejoin="round">' +
  paths[name] +
  '</svg>';
export function icons() {
  document
    .querySelectorAll<HTMLElement>('[data-icon]')
    .forEach((el) => (el.innerHTML = icon(el.dataset.icon as Icon)));
}
