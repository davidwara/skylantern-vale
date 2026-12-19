// Skylantern Vale — Dawn Courier. Shared constants, palette and the sortie list.
// You are the valley's dawn courier: a little lantern-lit mail plane that carries
// first light from village to village before the sun clears the ridge. Thread the
// glowing lantern rings, mind your fuel and hull, ride the thermals, and bring her
// home to the grass runway at Valefield before the light runs out.

export const VIEW = { width: 1280, height: 800 };
export const STEP = 1 / 60;

export const PLANE = {
  name: 'MV-3 "Mothlight"',
  maxSpeed: 96,          // metres per second at full throttle, level
  stallSpeed: 24,        // below this the wing stops holding her up
  rotateSpeed: 31,       // liftoff speed on the runway
  climbRate: 0.62,       // radians of pitch the elevator can hold
  rollRate: 1.9,         // radians per second of bank authority
  maxBank: 1.15,
  fuelCapacity: 100,
  fuelBurnCruise: 0.16,  // per second at full throttle
  hullMax: 100,
};

export const WORLD = {
  size: 5200,            // valley is size x size metres, centred on origin
  ceiling: 620,          // soft ceiling, metres above the valley floor
  runway: { x: 0, z: 1500, length: 680, width: 46, heading: 0 },
  gravity: 9.81,
};

export const PALETTE = {
  skyTop: '#2b2358', skyMid: '#7a4a8f', skyLow: '#e8845f', horizon: '#ffd9a0',
  sun: '#fff3c4', cloudLit: '#ffe9d6', cloudShade: '#8a6aa8',
  ridgeFar: '#5a4a80', ridgeNear: '#46685a',
  fieldA: '#5f9e52', fieldB: '#7db35a', fieldC: '#c9b458', terrace: '#4c8a5e',
  river: '#5fc4d6', riverDeep: '#2e7fa8',
  runway: '#3c3f4a', runwayEdge: '#ffd76a', threshold: '#f5f2e8',
  ringNext: '#ffd76a', ringDone: '#7fe8a8', ringLater: '#b8a8e8',
  lantern: '#ffb84d', villageRoof: '#a84a3a', villageWall: '#e8d8b8',
  hudInk: '#eafff2', hudDim: '#9fd8c0', hudWarn: '#ffb84d', hudBad: '#ff6a5e',
  panel: 'rgba(16,20,38,0.78)', panelEdge: 'rgba(255,215,106,0.55)',
  planeBody: '#e8573a', planeWing: '#f2e3c2', planeTrim: '#2e6f8e', propBlur: 'rgba(240,240,255,0.35)',
};

// Five campaign sorties. Each names its rings, weather and the story beat the
// debrief grades: rings threaded, landing gentleness, fuel left, hull intact.
export const SORTIES = [
  { id: 'first-light', title: 'Sortie 1 · First Light', rings: 5, wind: 0, gusts: 0,
    fuel: 100, par: 240, brief: 'Five lantern rings over the terraces. Learn her manners, then land facing north.' },
  { id: 'river-post', title: 'Sortie 2 · River Post', rings: 7, wind: 3, gusts: 0.4,
    fuel: 92, par: 540, brief: 'Follow the river south. A crosswind leans on the valley — crab into it on final.' },
  { id: 'ridge-mail', title: 'Sortie 3 · Ridge Mail', rings: 8, wind: 5, gusts: 0.7,
    fuel: 88, par: 360, brief: 'Climb to the ridge villages. Thermals over the sunlit terraces will lift you for free.' },
  { id: 'storm-lanterns', title: 'Sortie 4 · Storm Lanterns', rings: 9, wind: 8, gusts: 1.4,
    fuel: 84, par: 300, brief: 'A dawn squall is crossing the vale. Gusts, low cloud, and nine rings to thread.' },
  { id: 'the-long-dawn', title: 'Sortie 5 · The Long Dawn', rings: 12, wind: 6, gusts: 1.0,
    fuel: 80, par: 420, brief: 'Every village, one tank. The full circuit of the vale before the sun clears the ridge.' },
];

export const MODES = [
  { id: 'campaign', label: 'Campaign — five sorties', hint: 'The dawn rounds, village by village' },
  { id: 'timetrial', label: 'Lantern Trial — beat the clock', hint: 'Ten rings, one stopwatch, no mercy' },
  { id: 'free', label: 'Free Flight — the whole vale', hint: 'No rings, no clock. Just fly her.' },
  { id: 'daily', label: 'Daily Route — today\u2019s circuit', hint: 'A fresh ring circuit every day' },
];

export const KEYS_HELP = [
  ['W / S or Shift / Ctrl', 'throttle up / down'],
  ['\u2190 \u2192 or A / D', 'bank left / right'],
  ['\u2191 \u2193', 'nose down / up (stick)'],
  ['Q / E', 'rudder'],
  ['B', 'air brake        G  landing gear'],
  ['C', 'camera: chase / cockpit / tower'],
  ['Space', 'drop a dawn flare (marks your line)'],
  ['P pause · M mute · R restart · Esc menu', ''],
];

export function clamp(v, lo, hi) { return v < lo ? lo : v > hi ? hi : v; }
export function lerp(a, b, t) { return a + (b - a) * t; }
export function wrapAngle(a) {
  while (a > Math.PI) a -= Math.PI * 2;
  while (a < -Math.PI) a += Math.PI * 2;
  return a;
}
export function headingDeg(rad) {
  const d = Math.round(((rad * 180 / Math.PI) % 360 + 360) % 360);
  return d === 0 ? 360 : d;
}
export function compassPoint(deg) {
  const pts = ['N', 'NE', 'E', 'SE', 'S', 'SW', 'W', 'NW'];
  return pts[Math.round(deg / 45) % 8];
}
// Deterministic RNG so a seed always builds the same valley dressing and the
// screenshot scenes render the identical frame on every machine.
export function makeRng(seed) {
  let s = (seed >>> 0) || 1;
  return () => {
    s = (s * 1664525 + 1013904223) >>> 0;
    return s / 4294967296;
  };
}
export function formatClock(seconds) {
  const m = Math.floor(seconds / 60);
  const s = Math.floor(seconds % 60);
  return `${m}:${String(s).padStart(2, '0')}`;
}
