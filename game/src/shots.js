// Screenshot scenes behind ?shot=title|flight|cockpit|debrief. Each poses the
// real game state — same world, same renderer, same HUD — at a moment worth
// judging: the title over the dawn vale, threading a ring in chase view, final
// approach from the cockpit, and the sortie debrief. Deterministic per seed.
import { SORTIES } from './config.js';
import { buildWorld, buildCircuit, terrainHeight } from './world.js';
import { newFlight, PHASE, finishSortie } from './flight.js';

export function shotScene(name, seed) {
  const world = buildWorld(seed);
  const sortie = SORTIES[2];
  const rings = buildCircuit(world, sortie.rings, seed);
  const state = newFlight({ mode: 'campaign', sortie, rings, fuel: 74, wind: sortie.wind, gusts: sortie.gusts });
  const p = state.plane;

  if (name === 'title') {
    // Airborne over the terraces at dawn, title menu over the live scene.
    pose(p, -420, 300, 760, 0.5, 0.05, -0.32, 58);
    state.ringIndex = 0;
    return { world, state, screen: 'title' };
  }
  if (name === 'flight') {
    // On the run to ring 3: ring dead ahead, village and river below, banked.
    const ring = rings[2];
    rings[0].passed = true; rings[1].passed = true;
    state.ringIndex = 2; state.ringsHit = 2; state.score = 312; state.time = 96;
    const back = 315;
    pose(p,
      ring.x - Math.sin(ring.heading) * back,
      ring.y + 20,
      ring.z + Math.cos(ring.heading) * back,
      ring.heading, 0.02, -0.3, 64);
    p.throttle = 0.82; p.fuel = 71; p.hull = 96;
    state.message = 'Ring threaded over Kestrel Ford. +148';
    state.messageTime = 3;
    return { world, state, screen: 'fly' };
  }
  if (name === 'cockpit') {
    // Final approach to Valefield from the cockpit: strip ahead, gear down.
    rings.forEach((r) => { r.passed = true; });
    state.ringIndex = rings.length; state.ringsHit = rings.length; state.score = 1240; state.time = 231;
    pose(p, 10, terrainHeight(0, 1500) + 138, 540, Math.PI, -0.07, 0.05, 39);
    p.throttle = 0.34; p.fuel = 38; p.hull = 92; p.gear = true;
    state.camera = 'cockpit';
    state.message = 'All rings lit — bring her home to Valefield.';
    state.messageTime = 3;
    return { world, state, screen: 'fly' };
  }
  // debrief: sortie complete over the strip at first light.
  rings.forEach((r) => { r.passed = true; });
  state.ringIndex = rings.length; state.ringsHit = rings.length;
  state.score = 1180; state.time = 238;
  pose(p, -160, terrainHeight(0, 1500) + 150, 1960, -0.4, 0.02, 0.24, 52);
  p.fuel = 41; p.hull = 94;
  p.touchdown = { sink: 1.4, speed: 34, onRunway: true, headingErr: 0.04, time: 238 };
  finishSortie(state);
  state.phase = PHASE.DEBRIEF;
  return { world, state, screen: 'debrief' };
}

function pose(p, x, y, z, heading, pitch, bank, speed) {
  p.x = x; p.y = y; p.z = z;
  p.heading = heading; p.pitch = pitch; p.bank = bank; p.speed = speed;
  p.onGround = false; p.airborne = true; p.throttle = 0.7; p.gear = false;
  p.vy = Math.sin(pitch) * speed;
}
