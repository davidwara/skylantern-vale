// The Mothlight herself: flight model, sortie state, ring threading, landings,
// crashes and scoring. Arcade-true rather than simulator-true — throttle and
// turn discipline matter, a stall bites, a hard arrival bends the airframe —
// but she always answers the stick the way a pilot expects.
import { PLANE, WORLD, clamp, wrapAngle } from './config.js';
import { terrainHeight, runwayPosition, thermalLift } from './world.js';

export const PHASE = { TITLE: 'title', BRIEF: 'brief', FLY: 'fly', PAUSED: 'paused', DEBRIEF: 'debrief', CRASH: 'crash' };

export function newFlight({ mode, sortie, rings, fuel, wind, gusts }) {
  const rw = WORLD.runway;
  return {
    mode, sortie, rings, wind, gusts,
    phase: PHASE.FLY,
    time: 0, ringIndex: 0, ringsHit: 0, flares: 6, flareTrail: [],
    score: 0, events: [], message: '', messageTime: 0,
    plane: {
      x: rw.x, y: terrainHeight(rw.x, rw.z + rw.length / 2 - 46) + 2.2, z: rw.z + rw.length / 2 - 46,
      heading: 0, pitch: 0, bank: 0, speed: 0, vy: 0,
      throttle: 0, fuel, hull: PLANE.hullMax, gear: true, brake: false,
      onGround: true, airborne: false, stalled: false, propAngle: 0,
      gForce: 1, touchdown: null,
    },
    camera: 'chase', shake: 0, finished: false, result: null,
  };
}

function say(state, text) { state.message = text; state.messageTime = 3.2; state.events.push(text); }

// Advance the flight one fixed step. input: {throttle, pitch, roll, rudder, brake}
export function stepFlight(state, world, input, dt) {
  const p = state.plane;
  state.time += dt;
  if (state.messageTime > 0) state.messageTime -= dt;

  // --- controls -------------------------------------------------------------
  p.throttle = clamp(p.throttle + input.throttle * dt * 0.55, 0, 1);
  if (p.fuel <= 0) p.throttle = 0;
  const authority = clamp(p.speed / 46, 0.18, 1);          // controls bite with airflow
  const targetBank = clamp(input.roll, -1, 1) * PLANE.maxBank;
  p.bank += clamp(targetBank - p.bank, -PLANE.rollRate * dt, PLANE.rollRate * dt);
  if (!p.onGround) {
    p.pitch = clamp(p.pitch + input.pitch * dt * 0.85 * authority, -0.62, PLANE.climbRate);
    if (input.pitch === 0) p.pitch += clamp(-p.pitch * 0.35 * dt, -dt, dt); // trim toward level
  } else {
    p.pitch = p.speed > PLANE.rotateSpeed && input.pitch > 0 ? Math.min(p.pitch + dt * 0.5, 0.22) : Math.max(p.pitch - dt, 0);
  }
  // Coordinated turn: bank turns her, rudder helps or skids her.
  const turnRate = (Math.tan(p.bank) * WORLD.gravity) / Math.max(p.speed, 18) + input.rudder * 0.16 * authority;
  if (!p.onGround) p.heading = wrapAngle(p.heading + turnRate * dt);
  else if (p.speed > 2) p.heading = wrapAngle(p.heading + input.rudder * 0.35 * dt * clamp(p.speed / 20, 0, 1));

  // --- energy: thrust, drag, gravity along the flight path -----------------
  const thrust = p.throttle * 15.5;
  const drag = 0.0016 * p.speed * p.speed + (p.gear ? 0.9 : 0) + (input.brake ? 4.2 : 0)
    + Math.abs(p.bank) * 1.1;
  const gravityAlong = -Math.sin(p.pitch) * WORLD.gravity * 0.92;
  p.speed = clamp(p.speed + (thrust - drag + gravityAlong) * dt, 0, 128);
  p.propAngle += dt * (4 + p.throttle * 46);

  // --- vertical: lift, stall, thermals --------------------------------------
  const liftFactor = clamp((p.speed - PLANE.stallSpeed) / 26, 0, 1);
  p.stalled = !p.onGround && p.speed < PLANE.stallSpeed + 3 && p.pitch > -0.1;
  let vy = Math.sin(p.pitch) * p.speed * (0.35 + 0.65 * liftFactor);
  if (!p.onGround && liftFactor < 1) vy -= (1 - liftFactor) * 13;      // mushing / stall sink
  if (p.stalled) { vy -= 6; p.pitch = Math.max(p.pitch - dt * 0.7, -0.4); } // nose drops
  const thermal = p.onGround ? 0 : thermalLift(world, p.x, p.y, p.z);
  vy += thermal;
  if (thermal > 2.2 && state.time % 4 < dt) say(state, 'Thermal! She climbs on warm air.');
  p.vy = vy;
  p.gForce = 1 + Math.abs(p.bank) * 0.9 + Math.max(0, input.pitch) * authority * 0.7;

  // --- move ------------------------------------------------------------------
  const windX = Math.sin(state.time * 0.11) * state.wind + Math.sin(state.time * 1.7) * state.gusts * 2.2;
  const windZ = Math.cos(state.time * 0.07) * state.wind * 0.5 + Math.cos(state.time * 2.3) * state.gusts * 1.6;
  const vx = Math.sin(p.heading) * p.speed * Math.cos(p.pitch) + (p.onGround ? 0 : windX);
  const vz = -Math.cos(p.heading) * p.speed * Math.cos(p.pitch) + (p.onGround ? 0 : windZ);
  p.x += vx * dt; p.z += vz * dt;
  if (!p.onGround) p.y += vy * dt;
  p.x = clamp(p.x, -WORLD.size / 2 - 400, WORLD.size / 2 + 400);
  p.z = clamp(p.z, -WORLD.size / 2 - 400, WORLD.size / 2 + 400);
  if (p.y > WORLD.ceiling + 160) { p.y = WORLD.ceiling + 160; say(state, 'Thin air up here — she will not climb further.'); }

  // --- fuel ------------------------------------------------------------------
  if (p.throttle > 0) {
    p.fuel = Math.max(0, p.fuel - PLANE.fuelBurnCruise * (0.25 + p.throttle) * dt);
    if (p.fuel === 0 && !state.fuelWarned) { state.fuelWarned = true; say(state, 'Tank dry! Glide her home, pilot.'); }
    else if (p.fuel < 18 && !state.fuelLow) { state.fuelLow = true; say(state, 'Fuel low — plan the landing now.'); }
  }

  // --- ground ----------------------------------------------------------------
  const ground = terrainHeight(p.x, p.z);
  const clearance = p.y - ground;
  if (p.onGround) {
    p.y = ground + 2.2;
    if (p.speed >= PLANE.rotateSpeed && p.pitch > 0.1) {
      p.onGround = false; p.airborne = true;
      say(state, 'Airborne. The vale is yours.');
    } else if (p.speed > 4 && runwayPosition(p.x, p.z) < 0) {
      p.speed = Math.max(0, p.speed - 9 * dt);              // rough grass drags at her
      state.shake = Math.max(state.shake, 0.35);
    }
  } else if (clearance <= 2.2) {
    landOrCrash(state, ground);
  }
  if (state.shake > 0) state.shake = Math.max(0, state.shake - dt * 1.6);

  // --- rings -------------------------------------------------------------------
  checkRings(state, dt);

  // --- flare trail fades -------------------------------------------------------
  for (const f of state.flareTrail) f.life -= dt;
  state.flareTrail = state.flareTrail.filter((f) => f.life > 0);
  return state;
}

function checkRings(state, dt) {
  const p = state.plane;
  const ring = state.rings[state.ringIndex];
  if (!ring || p.onGround) return;
  const d = Math.hypot(p.x - ring.x, p.y - ring.y, p.z - ring.z);
  // Threading: close to the centre while roughly aligned with the ring's face.
  const align = Math.abs(wrapAngle(p.heading - ring.heading));
  if (d < ring.r * 0.92 && align < 1.15) {
    ring.passed = true;
    state.ringsHit += 1;
    state.ringIndex += 1;
    const centred = 1 - d / ring.r;
    const points = 100 + Math.round(centred * 60);
    state.score += points;
    say(state, centred > 0.72 ? `Dead centre over ${ring.village}! +${points}` : `Ring threaded over ${ring.village}. +${points}`);
    state.ringFlash = 0.6;
  } else if (d < ring.r * 1.5 && align >= 1.15 && !ring.warned) {
    ring.warned = true;
    say(state, 'That ring wants a straighter approach.');
  }
  if (state.ringFlash > 0) state.ringFlash -= dt;
}

function landOrCrash(state, ground) {
  const p = state.plane;
  const onRunway = runwayPosition(p.x, p.z) >= 0;
  const sink = -p.vy;
  const headingErr = Math.min(Math.abs(wrapAngle(p.heading)), Math.abs(wrapAngle(p.heading - Math.PI)));
  const gentle = sink < 3.2 && Math.abs(p.bank) < 0.22 && p.speed < 58;
  p.touchdown = { sink, speed: p.speed, onRunway, headingErr, time: state.time };
  if (!p.gear && p.speed > 30) return crash(state, 'Belly landing at speed — she dug in and flipped.');
  if (sink > 9 || Math.abs(p.bank) > 0.75) return crash(state, sink > 9 ? 'She fell out of the sky onto the vale.' : 'A wingtip caught the ground.');
  if (!onRunway && (sink > 5.5 || p.speed > 62)) return crash(state, 'Rough ground, too fast. The undercarriage folded.');
  // A landing. Damage scales with how unkind it was.
  let damage = 0;
  if (sink > 3.2) damage += (sink - 3.2) * 7;
  if (!p.gear) damage += 16;
  if (!onRunway) damage += 9;
  if (headingErr > 0.5) damage += 8;
  p.hull = Math.max(0, p.hull - damage);
  p.onGround = true; p.pitch = 0; p.bank *= 0.3; p.y = ground + 2.2;
  state.shake = Math.max(state.shake, clamp(sink / 9, 0.15, 0.8));
  if (p.hull <= 0) return crash(state, 'She held together until the roll-out. Then she didn\u2019t.');
  say(state, gentle && onRunway ? 'Greased it. The lantern-keepers applaud.'
    : onRunway ? 'Down, if not gracefully.' : 'Down in a field. She\u2019ll fly again.');
  // Sortie complete when every ring is threaded and she is home on the strip.
  if (state.rings.length > 0 && state.ringIndex >= state.rings.length && onRunway && p.speed < 58) {
    finishSortie(state);
  }
}

function crash(state, reason) {
  state.phase = PHASE.CRASH;
  state.result = { crashed: true, reason, ringsHit: state.ringsHit, ringsTotal: state.rings.length, time: state.time, score: state.score };
}

export function finishSortie(state) {
  const p = state.plane;
  const landingBonus = state.plane.touchdown && state.plane.touchdown.sink < 2 ? 250
    : state.plane.touchdown && state.plane.touchdown.sink < 3.2 ? 150 : 60;
  const fuelBonus = Math.round(p.fuel * 4);
  const hullBonus = Math.round(p.hull * 2);
  const par = state.sortie ? state.sortie.par : 240;
  const timeBonus = Math.max(0, Math.round((par - state.time) * 2));
  state.score += landingBonus + fuelBonus + hullBonus + timeBonus;
  state.phase = PHASE.DEBRIEF;
  state.result = {
    crashed: false, ringsHit: state.ringsHit, ringsTotal: state.rings.length,
    time: state.time, par, fuel: p.fuel, hull: p.hull,
    landingBonus, fuelBonus, hullBonus, timeBonus, score: state.score,
    stars: state.score > 1500 ? 3 : state.score > 1050 ? 2 : 1,
  };
}

// Free flight / trial end: pilot calls it done (Enter on the ground, or menu).
export function endFlight(state) {
  if (state.mode === 'free') {
    state.phase = PHASE.DEBRIEF;
    state.result = { crashed: false, free: true, time: state.time, ringsHit: 0, ringsTotal: 0, score: Math.round(state.time * 2), stars: 1, fuel: state.plane.fuel, hull: state.plane.hull };
  } else if (state.ringIndex >= state.rings.length) finishSortie(state);
}

export function dropFlare(state) {
  const p = state.plane;
  if (state.flares <= 0 || p.onGround) return false;
  state.flares -= 1;
  state.flareTrail.push({ x: p.x, y: p.y - 4, z: p.z, life: 26 });
  say(state, 'Dawn flare away — your line is marked.');
  return true;
}
