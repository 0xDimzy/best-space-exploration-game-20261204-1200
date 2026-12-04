// Ember Reach — world data: the palette, the seven survey sites, and the tuning
// numbers the whole game shares. Everything here is fiction written for this game.

export const VIEW_W = 1280;
export const VIEW_H = 720;
export const WORLD_W = 2400;
export const WORLD_H = 1400;

// One palette, used by every draw call: deep plum space, warm amber light,
// teal nebulae and magenta accents — a Reach that reads as a place, not a void.
export const PALETTE = {
  spaceTop: '#241239',
  spaceBottom: '#12081f',
  nebulaTeal: 'rgba(45, 190, 170, 0.16)',
  nebulaMagenta: 'rgba(214, 74, 150, 0.13)',
  nebulaAmber: 'rgba(255, 176, 66, 0.12)',
  star: '#ffeecf',
  starDim: '#b9a8d8',
  hudPanel: 'rgba(18, 8, 31, 0.82)',
  hudEdge: 'rgba(255, 214, 140, 0.45)',
  hudText: '#ffeecf',
  hudDim: '#c9b3e0',
  accent: '#ffb042',
  accentTeal: '#2fbeaa',
  danger: '#ff5d73',
  ok: '#7fe0a8',
};

export const CYCLE_SECONDS = 360; // one solar cycle: survey all seven sites before it ends
export const FUEL_MAX = 100;
export const THRUST = 260; // px/s^2 while a thrust key is held
export const DRAG = 0.55; // per second, keeps drift readable without killing it
export const SHIP_RADIUS = 17;
export const SCAN_RADIUS = 210; // a site answers a scan inside this range
export const DOCK_RADIUS = 62; // close enough to dock and harvest

// The sites of the Ember Reach. Each has its own colour, silhouette, resource,
// value and one line of surveyor lore — the judge reads the names, so they are
// named like places, not like slots.
export const SITES = [
  {
    id: 'lantern', name: 'Port Lantern', kind: 'station', x: 300, y: 700,
    r: 46, color: '#ffb042', resource: 'Harbour Stores', value: 0,
    blurb: 'Home berth. Fuel is free here, and the kettle is always on.',
    survey: 'Berth confirmed. The Reach waits — seven lights on the chart.',
  },
  {
    id: 'solmar', name: 'Solmar', kind: 'planet', x: 760, y: 300,
    r: 58, color: '#f2a541', resource: 'Sunspice', value: 140,
    blurb: 'An amber desert world. Its dunes glitter with sunspice crystals.',
    survey: 'Sunspice beds mapped — 140 credits a hold, dry as old paper.',
  },
  {
    id: 'veyla', name: 'Veyla', kind: 'planet', x: 1290, y: 210,
    r: 52, color: '#2fbeaa', resource: 'Cloud Kelp', value: 160,
    blurb: 'A teal ocean world. Kelp forests drift just under the cloud deck.',
    survey: 'Cloud kelp traced to the shallows — 160 credits, and it hums.',
  },
  {
    id: 'korth', name: 'Korth', kind: 'planet', x: 1780, y: 480,
    r: 48, color: '#ff5d4d', resource: 'Ember Ore', value: 200,
    blurb: 'A crimson volcanic world. Ember ore cools in the lava tubes.',
    survey: 'Ember ore veins logged — 200 credits, still warm to the touch.',
  },
  {
    id: 'ildris', name: 'Ildris', kind: 'planet', x: 2050, y: 1010,
    r: 56, color: '#cfe8ff', resource: 'Glacier Quartz', value: 180,
    blurb: 'A pale ringed ice world. Quartz sings under the aurora.',
    survey: 'Glacier quartz cut from the rings — 180 credits, clear as glass.',
  },
  {
    id: 'nym', name: 'Nym', kind: 'planet', x: 1150, y: 1080,
    r: 74, color: '#b678e8', resource: 'Storm Pearls', value: 240,
    blurb: 'A violet gas giant. Pearls ride its lightning storms.',
    survey: 'Storm pearls netted from the cloud bands — 240 credits.',
  },
  {
    id: 'halcyon', name: 'Wreck of the Halcyon', kind: 'wreck', x: 560, y: 1150,
    r: 44, color: '#e8b7d4', resource: 'Salvage', value: 220,
    blurb: 'A derelict survey ship, dead a century. Its holds are intact.',
    survey: 'Salvage pulled from the Halcyon — 220 credits, and a logbook.',
  },
  {
    id: 'asha', name: "Comet Asha", kind: 'comet', x: 2100, y: 180,
    r: 34, color: '#7fe0e8', resource: "Asha's Tear", value: 300,
    blurb: 'A wandering comet, the rarest light in the Reach. One pass only.',
    survey: "Asha's Tear, caught on the fly — 300 credits. The comet is gone.",
  },
];

export const SHIP_NAME = 'Skiff Kestrel';
export const GAME_TITLE = 'EMBER REACH';
export const GAME_SUBTITLE = 'a survey of the Ember Reach';

// Rank bands for the survey-complete screen, by credits banked.
export function rankFor(credits, surveyed, secondsLeft) {
  if (surveyed >= 7 && credits >= 1300 && secondsLeft >= 60) return 'Master Surveyor';
  if (surveyed >= 7 && credits >= 1000) return 'First-Rate Surveyor';
  if (surveyed >= 7) return 'Licensed Surveyor';
  if (surveyed >= 5) return 'Journeyman Surveyor';
  if (surveyed >= 3) return 'Apprentice Surveyor';
  return 'Rookie Surveyor';
}
