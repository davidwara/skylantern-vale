// Skylantern Vale — Dawn Courier. Entry point: screen state machine (title,
// briefing, flight, pause, debrief, crash), fixed-step simulation, campaign
// progression with a saved best score, and the ?shot= screenshot scenes.
import { VIEW, STEP, SORTIES, MODES, makeRng } from './config.js';
import { buildWorld, buildCircuit } from './world.js';
import { newFlight, stepFlight, dropFlare, endFlight, PHASE } from './flight.js';
import { drawScene } from './render.js';
import { drawHud, drawTitle, drawBrief, drawDebrief, drawCrash, drawPaused } from './hud.js';
import { Input } from './input.js';
import { ValeAudio } from './audio.js';
import { shotScene } from './shots.js';

const canvas = document.getElementById('game');
const ctx = canvas.getContext('2d');
const statusEl = document.getElementById('status');
canvas.width = VIEW.width;
canvas.height = VIEW.height;

const params = new URLSearchParams(location.search);
const seed = Number(params.get('seed') || 7);
const shot = params.get('shot');

const input = new Input(canvas);
const audio = new ValeAudio();

const ui = {
  screen: 'title',           // title | brief | fly | debrief | crash
  menuIndex: 0,
  sortieIndex: 0,
  mode: 'campaign',
  best: Number(localStorage.getItem('skylantern-best') || 0) || null,
  nextLabel: '',
  paused: false,
};

let world = buildWorld(seed);
let state = menuBackdrop();

function menuBackdrop() {
  // A gentle autopilot circuit behind the title so the vale is alive at once.
  const rings = buildCircuit(world, 6, seed);
  const s = newFlight({ mode: 'free', sortie: null, rings, fuel: 100, wind: 2, gusts: 0.3 });
  const p = s.plane;
  p.x = -500; p.y = 320; p.z = 900; p.heading = 0.6; p.speed = 56;
  p.onGround = false; p.airborne = true; p.throttle = 0.72; p.gear = false; p.bank = -0.3;
  return s;
}

function startSortie(index) {
  const sortie = SORTIES[index];
  const rings = buildCircuit(world, sortie.rings, seed + index * 101);
  state = newFlight({ mode: 'campaign', sortie, rings, fuel: sortie.fuel, wind: sortie.wind, gusts: sortie.gusts });
  ui.screen = 'fly';
  ui.paused = false;
  announce(`${sortie.title}. Throttle up with W, rotate past 110 km/h, thread ${sortie.rings} rings, land at Valefield.`);
}

function startMode(modeId) {
  ui.mode = modeId;
  if (modeId === 'campaign') {
    ui.sortieIndex = 0;
    ui.screen = 'brief';
    return;
  }
  let rings = [], fuel = 100, wind = 3, gusts = 0.5;
  if (modeId === 'timetrial') { rings = buildCircuit(world, 10, seed + 55); wind = 4; gusts = 0.6; }
  if (modeId === 'daily') {
    const day = Math.floor(Date.now() / 86400000);
    rings = buildCircuit(world, 8, day);
    wind = 2 + (day % 6); gusts = 0.4 + (day % 5) * 0.2;
  }
  state = newFlight({ mode: modeId, sortie: null, rings, fuel, wind, gusts });
  ui.screen = 'fly';
  ui.paused = false;
  announce(modeId === 'free' ? 'Free flight. The whole vale is yours.' : 'Roll for takeoff. Thread every ring, then land at Valefield.');
}

function announce(msg) { if (statusEl) statusEl.textContent = msg; }

function saveBest(score) {
  if (!ui.best || score > ui.best) {
    ui.best = score;
    try { localStorage.setItem('skylantern-best', String(score)); } catch { /* private mode */ }
  }
}

let lastRingCount = 0;
let wasStalled = false;
let wasAirborne = false;

function update(dt) {
  const time = performance.now() / 1000;
  if (ui.screen === 'title') {
    // Backdrop autopilot: lazy banked circuit, never lands, never stalls.
    const p = state.plane;
    p.bank = Math.sin(time * 0.14) * 0.42;
    p.pitch = Math.sin(time * 0.21) * 0.05;
    p.throttle = 0.72;
    stepFlight(state, world, { throttle: 0, pitch: 0, roll: p.bank / 1.15, rudder: 0, brake: false }, dt);
    p.y += (320 - p.y) * dt * 0.4;
    p.fuel = 100; p.hull = 100;
    if (input.tapped('arrowdown', 's')) ui.menuIndex = (ui.menuIndex + 1) % MODES.length;
    if (input.tapped('arrowup', 'w')) ui.menuIndex = (ui.menuIndex + MODES.length - 1) % MODES.length;
    if (input.tapped('enter', ' ')) { audio.ensure(); startMode(MODES[ui.menuIndex].id); }
    if (input.tapped('click')) {
      const row = Math.floor((input.mouse.y * VIEW.height - 252) / 72);
      if (row >= 0 && row < MODES.length) { ui.menuIndex = row; audio.ensure(); startMode(MODES[row].id); }
    }
    return;
  }
  if (ui.screen === 'brief') {
    if (input.tapped('enter', ' ', 'click')) { audio.ensure(); startSortie(ui.sortieIndex); }
    if (input.tapped('escape')) ui.screen = 'title';
    return;
  }
  if (ui.screen === 'debrief' || ui.screen === 'crash') {
    if (input.tapped('escape')) { ui.screen = 'title'; state = menuBackdrop(); }
    if (ui.screen === 'crash' && input.tapped('r', 'enter')) {
      ui.mode === 'campaign' ? startSortie(ui.sortieIndex) : startMode(ui.mode);
    }
    if (ui.screen === 'debrief' && input.tapped('enter', ' ')) {
      if (ui.mode === 'campaign' && ui.sortieIndex + 1 < SORTIES.length) {
        ui.sortieIndex += 1;
        ui.screen = 'brief';
      } else { ui.screen = 'title'; state = menuBackdrop(); }
    }
    return;
  }
  // Flying.
  if (input.tapped('p')) ui.paused = !ui.paused;
  if (input.tapped('m')) { audio.ensure(); audio.setMuted(!audio.muted); }
  if (input.tapped('escape')) { ui.screen = 'title'; state = menuBackdrop(); return; }
  if (input.tapped('r')) { ui.mode === 'campaign' ? startSortie(ui.sortieIndex) : startMode(ui.mode); return; }
  if (ui.paused) return;
  if (input.tapped('c')) {
    state.camera = state.camera === 'chase' ? 'cockpit' : state.camera === 'cockpit' ? 'tower' : 'chase';
  }
  if (input.tapped('g') && !state.plane.onGround) state.plane.gear = !state.plane.gear;
  if (input.tapped(' ')) dropFlare(state);
  if (input.tapped('enter') && state.plane.onGround && state.plane.speed < 3 && state.time > 20) endFlight(state);

  const wasOnGround = state.plane.onGround;
  stepFlight(state, world, input.flightControls(), dt);
  const p = state.plane;
  if (state.ringsHit > lastRingCount) { lastRingCount = state.ringsHit; audio.ring(); }
  if (p.stalled && !wasStalled) audio.stallWarning();
  wasStalled = p.stalled;
  if (!wasOnGround && p.onGround) audio.thump(p.touchdown && p.touchdown.sink > 4);
  if (p.airborne && !wasAirborne) wasAirborne = true;
  audio.update(p, dt, true);

  if (state.phase === PHASE.DEBRIEF) {
    saveBest(state.result.score);
    audio.fanfare();
    ui.nextLabel = ui.mode === 'campaign' && ui.sortieIndex + 1 < SORTIES.length
      ? `Enter — ${SORTIES[ui.sortieIndex + 1].title}        Esc — menu`
      : 'Enter — back to the title        Esc — menu';
    ui.screen = 'debrief';
    announce(`Sortie complete. Score ${state.result.score}.`);
  } else if (state.phase === PHASE.CRASH) {
    audio.thump(true);
    ui.screen = 'crash';
    announce(`Down. ${state.result.reason}`);
  }
}

function render() {
  const time = performance.now() / 1000;
  drawScene(ctx, state, world, time);
  if (ui.screen === 'title') drawTitle(ctx, ui, time);
  else if (ui.screen === 'brief') drawBrief(ctx, SORTIES[ui.sortieIndex], ui.sortieIndex);
  else if (ui.screen === 'fly') {
    drawHud(ctx, state, world, time);
    if (ui.paused) drawPaused(ctx);
  } else if (ui.screen === 'debrief') {
    drawDebrief(ctx, state, ui);
  } else if (ui.screen === 'crash') drawCrash(ctx, state);
}

if (shot) {
  const scene = shotScene(shot, seed);
  world = scene.world;
  state = scene.state;
  ui.screen = scene.screen;
  ui.nextLabel = 'Enter — Sortie 4 · Storm Lanterns        Esc — menu';
  ui.best = 1712;
  render();
  // One more frame after fonts/layout settle, so the capture is the final paint.
  requestAnimationFrame(render);
} else {
  let last = performance.now();
  let acc = 0;
  const frame = (now) => {
    acc += Math.min(0.1, (now - last) / 1000);
    last = now;
    while (acc >= STEP) { update(STEP); acc -= STEP; }
    render();
    input.endFrame();
    requestAnimationFrame(frame);
  };
  requestAnimationFrame(frame);
}
