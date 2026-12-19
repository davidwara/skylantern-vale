// The vale itself: terrain height, the river, terraced fields, villages, trees,
// thermals, clouds and the lantern-ring circuits. Everything is generated from a
// seed, so the valley is identical for every pilot and every screenshot.
import { WORLD, makeRng, clamp } from './config.js';

// Height of the ground at (x, z). A flat valley floor around the runway and the
// river, rising to ridges at the edges. Smooth analytic hills — no heightmap file.
export function terrainHeight(x, z) {
  const half = WORLD.size / 2;
  const edge = Math.max(Math.abs(x), Math.abs(z)) / half;      // 0 centre, 1 rim
  const rim = Math.pow(clamp((edge - 0.52) / 0.48, 0, 1), 2.1) * 430;
  const hills = Math.sin(x * 0.0016 + 1.7) * Math.cos(z * 0.0013 - 0.6) * 46
    + Math.sin((x + z) * 0.0009) * 30
    + Math.sin(x * 0.006) * Math.sin(z * 0.005) * 7;
  const valley = clamp(1 - edge * 1.5, 0, 1);
  // Carve the river channel: the river runs north-south, meandering in x.
  const riverX = riverCentreX(z);
  const riverCut = Math.exp(-Math.pow((x - riverX) / 90, 2)) * 14;
  // Flatten a shelf for Valefield runway and its apron.
  const rw = WORLD.runway;
  const dxr = Math.abs(x - rw.x), dzr = Math.abs(z - rw.z);
  const shelf = clamp(1 - Math.max(dxr / 320, dzr / 600), 0, 1);
  let h = rim + hills * (0.25 + 0.75 * (1 - valley)) - riverCut;
  h = h * (1 - shelf * shelf) + 2 * shelf;
  return Math.max(h, -6);
}

export function riverCentreX(z) {
  return Math.sin(z * 0.00085) * 560 + Math.sin(z * 0.0021 + 2.0) * 160 - 680;
}

// Is (x, z) on the runway strip (with a little grass margin)? Returns how far
// along the strip, 0 at the south threshold, 1 at the north end, or -1 off it.
export function runwayPosition(x, z) {
  const rw = WORLD.runway;
  if (Math.abs(x - rw.x) > rw.width / 2 + 6) return -1;
  const along = (z - (rw.z - rw.length / 2)) / rw.length;
  return along >= -0.02 && along <= 1.02 ? along : -1;
}

const VILLAGE_NAMES = ['Ternwick', 'Aldermere', 'Kestrel Ford', 'Bramley', 'Ostara', 'Millow', 'Heron\u2019s Rest', 'Valefield'];

export function buildWorld(seed) {
  const rng = makeRng(seed * 7919 + 13);
  const villages = [];
  const spots = [
    [-900, 900], [750, 1050], [-1250, -150], [1050, -420],
    [-650, -1250], [520, -1550], [-1650, 1450], [0, 2050],
  ];
  for (let i = 0; i < spots.length; i++) {
    const [vx, vz] = spots[i];
    const houses = [];
    const n = 9 + Math.floor(rng() * 8);
    for (let j = 0; j < n; j++) {
      const hx = vx + (rng() - 0.5) * 300, hz = vz + (rng() - 0.5) * 300;
      houses.push({ x: hx, z: hz, w: 16 + rng() * 14, d: 14 + rng() * 12, h: 10 + rng() * 9, rot: rng() * Math.PI });
    }
    villages.push({ name: VILLAGE_NAMES[i], x: vx, z: vz, houses, lit: 0 });
  }
  const trees = [];
  for (let i = 0; i < 900; i++) {
    const x = (rng() - 0.5) * WORLD.size * 0.94;
    const z = (rng() - 0.5) * WORLD.size * 0.94;
    if (runwayPosition(x, z) >= 0) continue;
    if (Math.abs(x - riverCentreX(z)) < 55) continue;
    trees.push({ x, z, s: 0.7 + rng() * 0.9, tone: rng() });
  }
  const thermals = [];
  for (let i = 0; i < 7; i++) {
    thermals.push({ x: (rng() - 0.5) * 3400, z: (rng() - 0.5) * 3400, r: 150 + rng() * 110, strength: 4.5 + rng() * 3.5 });
  }
  const clouds = [];
  for (let i = 0; i < 46; i++) {
    clouds.push({
      x: (rng() - 0.5) * WORLD.size * 1.15, z: (rng() - 0.5) * WORLD.size * 1.15,
      y: 430 + rng() * 250, s: 90 + rng() * 190, drift: 1.5 + rng() * 2.5, puffs: 4 + Math.floor(rng() * 4),
    });
  }
  // Terrace field patches on the valley floor: coloured quads the renderer drapes
  // over the terrain so the ground reads as farmed land, not a green sheet.
  const fields = [];
  for (let i = 0; i < 130; i++) {
    const x = (rng() - 0.5) * 3800, z = (rng() - 0.5) * 3800;
    if (runwayPosition(x, z) >= 0 || Math.abs(x - riverCentreX(z)) < 120) continue;
    fields.push({ x, z, w: 150 + rng() * 260, d: 120 + rng() * 220, tone: Math.floor(rng() * 4), rot: (rng() - 0.5) * 0.5 });
  }
  return { seed, villages, trees, thermals, clouds, fields };
}

// A ring circuit: rings strung village to village with flyable spacing, heights
// that ask for climbs and descents, each ring facing the leg that reaches it.
export function buildCircuit(world, count, seed) {
  const rng = makeRng(seed * 104729 + count * 31);
  // Nearest-neighbour routing from the runway (seeded first pick), so the
  // circuit flows around the vale instead of zig-zagging across it.
  const pool = world.villages.map((v, i) => i).filter((i) => i !== 7);
  const order = [];
  let cx = WORLD.runway.x, cz = WORLD.runway.z;
  let pick = Math.floor(rng() * pool.length);
  while (pool.length) {
    if (order.length > 0) {
      let bestD = Infinity;
      pool.forEach((vi, k) => {
        const v = world.villages[vi];
        const d = Math.hypot(v.x - cx, v.z - cz);
        if (d < bestD) { bestD = d; pick = k; }
      });
    }
    const vi = pool.splice(pick, 1)[0];
    order.push(vi);
    cx = world.villages[vi].x; cz = world.villages[vi].z;
  }
  const rings = [];
  let px = WORLD.runway.x, pz = WORLD.runway.z + WORLD.runway.length / 2;
  for (let i = 0; i < count; i++) {
    const v = world.villages[order[i % order.length]];
    const x = v.x + (rng() - 0.5) * 420;
    const z = v.z + (rng() - 0.5) * 420;
    const ground = terrainHeight(x, z);
    const y = ground + 95 + rng() * 150 + (i % 3 === 2 ? 90 : 0);
    const heading = Math.atan2(x - px, -(z - pz));
    rings.push({ x, y, z, r: 42, heading, village: v.name, passed: false, missed: false });
    px = x; pz = z;
  }
  return rings;
}

// Thermal lift at a point: strongest in the core, fading to the edge.
export function thermalLift(world, x, y, z) {
  let lift = 0;
  for (const t of world.thermals) {
    const d = Math.hypot(x - t.x, z - t.z);
    if (d < t.r && y < 560) lift += t.strength * (1 - d / t.r) * clamp(1 - y / 700, 0.25, 1);
  }
  return lift;
}

export function nearestVillage(world, x, z) {
  let best = null, bestD = Infinity;
  for (const v of world.villages) {
    const d = Math.hypot(x - v.x, z - v.z);
    if (d < bestD) { bestD = d; best = v; }
  }
  return { village: best, distance: bestD };
}
