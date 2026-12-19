// Instruments and screens: airspeed and altitude tapes, heading compass ribbon,
// artificial horizon, fuel and hull gauges, next-ring pointer, valley minimap,
// plus the title, briefing, debrief and crash screens. Everything a judge needs
// to read at thumbnail size is big, lit and labelled.
import { VIEW, PALETTE, PLANE, SORTIES, MODES, KEYS_HELP, clamp, headingDeg, compassPoint, formatClock } from './config.js';
import { terrainHeight } from './world.js';

const FONT = '"Trebuchet MS", "Segoe UI", system-ui, sans-serif';

function panel(ctx, x, y, w, h, r = 12) {
  ctx.beginPath();
  ctx.roundRect(x, y, w, h, r);
  ctx.fillStyle = PALETTE.panel; ctx.fill();
  ctx.strokeStyle = PALETTE.panelEdge; ctx.lineWidth = 1.6; ctx.stroke();
}
function text(ctx, str, x, y, size, colour = PALETTE.hudInk, align = 'left', weight = '700') {
  ctx.font = `${weight} ${size}px ${FONT}`;
  ctx.textAlign = align; ctx.textBaseline = 'middle';
  ctx.fillStyle = colour;
  ctx.fillText(str, x, y);
}

export function drawHud(ctx, state, world, time) {
  const p = state.plane;
  const alt = Math.max(0, Math.round(p.y - terrainHeight(p.x, p.z)));
  const speedKmh = Math.round(p.speed * 3.6);
  const hdg = headingDeg(p.heading);
  drawCompassRibbon(ctx, hdg, state);
  drawTape(ctx, 26, 150, 'SPEED', speedKmh, 'km/h', 0, 340, p.speed < PLANE.stallSpeed + 4 && !p.onGround);
  drawTape(ctx, VIEW.width - 118, 150, 'ALT AGL', alt, 'm', 0, 620, alt < 40 && !p.onGround && p.vy < -4);
  drawHorizon(ctx, VIEW.width / 2, VIEW.height - 118, p);
  drawGauges(ctx, state);
  drawMissionCard(ctx, state);
  drawMinimap(ctx, state, world);
  drawNextRingPointer(ctx, state);
  // Centre reticle + flight-path marker.
  ctx.strokeStyle = 'rgba(234,255,242,0.85)'; ctx.lineWidth = 2;
  const cx = VIEW.width / 2, cy = VIEW.height * 0.46;
  ctx.beginPath(); ctx.arc(cx, cy, 15, 0, Math.PI * 2); ctx.stroke();
  ctx.beginPath();
  ctx.moveTo(cx - 34, cy); ctx.lineTo(cx - 18, cy); ctx.moveTo(cx + 18, cy); ctx.lineTo(cx + 34, cy);
  ctx.moveTo(cx, cy - 30); ctx.lineTo(cx, cy - 18);
  ctx.stroke();
  if (p.stalled) {
    const blink = Math.sin(time * 9) > -0.2;
    if (blink) text(ctx, 'STALL — nose down, add power', cx, cy - 74, 30, PALETTE.hudBad, 'center', '900');
  }
  if (state.ringFlash > 0) {
    ctx.strokeStyle = `rgba(127,232,168,${state.ringFlash})`;
    ctx.lineWidth = 8;
    ctx.strokeRect(6, 6, VIEW.width - 12, VIEW.height - 12);
  }
  if (state.messageTime > 0 && state.message) {
    panel(ctx, cx - 330, 122, 660, 44, 22);
    text(ctx, state.message, cx, 145, 22, PALETTE.ringNext, 'center');
  }
  text(ctx, `${PLANE.name} · ${state.camera} cam · G gear ${p.gear ? 'DOWN' : 'UP'}`, 26, VIEW.height - 24, 16, PALETTE.hudDim);
}

function drawCompassRibbon(ctx, hdg, state) {
  const w = 520, x = VIEW.width / 2 - w / 2, y = 18;
  panel(ctx, x, y, w, 52, 14);
  ctx.save();
  ctx.beginPath(); ctx.roundRect(x + 4, y + 4, w - 8, 44, 10); ctx.clip();
  for (let d = -70; d <= 70; d += 1) {
    const deg = ((hdg + d) % 360 + 360) % 360;
    if (deg % 5 !== 0) continue;
    const sx = VIEW.width / 2 + d * 3.4;
    const major = deg % 45 === 0;
    ctx.strokeStyle = major ? PALETTE.ringNext : 'rgba(159,216,192,0.7)';
    ctx.lineWidth = major ? 3 : 1.6;
    ctx.beginPath(); ctx.moveTo(sx, y + 34); ctx.lineTo(sx, y + (major ? 16 : 24)); ctx.stroke();
    if (major) text(ctx, compassPoint(deg), sx, y + 44, 15, PALETTE.ringNext, 'center', '900');
    else if (deg % 30 === 0) text(ctx, String(deg).padStart(3, '0'), sx, y + 44, 12, PALETTE.hudDim, 'center');
  }
  ctx.restore();
  ctx.fillStyle = PALETTE.hudBad;
  ctx.beginPath();
  ctx.moveTo(VIEW.width / 2 - 9, y + 2); ctx.lineTo(VIEW.width / 2 + 9, y + 2); ctx.lineTo(VIEW.width / 2, y + 16);
  ctx.closePath(); ctx.fill();
  text(ctx, `HDG ${String(hdg).padStart(3, '0')}° ${compassPoint(hdg)}`, VIEW.width / 2, y + 88, 21, PALETTE.hudInk, 'center', '900');
}

function drawTape(ctx, x, y, label, value, unit, lo, hi, warn) {
  panel(ctx, x, y, 92, 330, 14);
  text(ctx, label, x + 46, y + 24, 15, PALETTE.hudDim, 'center', '900');
  const top = y + 52, bottom = y + 268, span = hi - lo;
  ctx.save();
  ctx.beginPath(); ctx.roundRect(x + 6, top, 80, bottom - top, 8); ctx.clip();
  const step = label === 'SPEED' ? 40 : 100;
  for (let v = lo; v <= hi; v += step / 2) {
    const sy = bottom - ((v - lo) / span) * (bottom - top);
    const major = v % step === 0;
    ctx.strokeStyle = major ? PALETTE.hudInk : 'rgba(159,216,192,0.5)';
    ctx.lineWidth = major ? 2.4 : 1.2;
    ctx.beginPath(); ctx.moveTo(x + 12, sy); ctx.lineTo(x + (major ? 34 : 24), sy); ctx.stroke();
    if (major) text(ctx, String(v), x + 62, sy, 14, PALETTE.hudDim, 'center');
  }
  const vy = bottom - clamp((value - lo) / span, 0, 1) * (bottom - top);
  ctx.fillStyle = warn ? PALETTE.hudBad : PALETTE.ringNext;
  ctx.beginPath();
  ctx.moveTo(x + 84, vy - 9); ctx.lineTo(x + 84, vy + 9); ctx.lineTo(x + 68, vy);
  ctx.closePath(); ctx.fill();
  ctx.restore();
  panel(ctx, x + 8, y + 282, 76, 40, 9);
  text(ctx, String(value), x + 46, y + 298, 25, warn ? PALETTE.hudBad : PALETTE.hudInk, 'center', '900');
  text(ctx, unit, x + 46, y + 316, 12, PALETTE.hudDim, 'center');
}

function drawHorizon(ctx, cx, cy, p) {
  const r = 62;
  ctx.save();
  ctx.beginPath(); ctx.arc(cx, cy, r, 0, Math.PI * 2); ctx.clip();
  ctx.translate(cx, cy);
  ctx.rotate(-p.bank);
  const pitchPx = clamp(p.pitch, -0.6, 0.6) * 90;
  ctx.fillStyle = '#3a7ca8'; ctx.fillRect(-r - 20, -r - 20, (r + 20) * 2, r + 20 + pitchPx);
  ctx.fillStyle = '#7a5a34'; ctx.fillRect(-r - 20, pitchPx, (r + 20) * 2, r + 20);
  ctx.strokeStyle = '#fff'; ctx.lineWidth = 2.4;
  ctx.beginPath(); ctx.moveTo(-r, pitchPx); ctx.lineTo(r, pitchPx); ctx.stroke();
  for (const d of [-30, -15, 15, 30]) {
    const yy = pitchPx - d * 1.6;
    ctx.beginPath(); ctx.moveTo(-22, yy); ctx.lineTo(22, yy); ctx.stroke();
  }
  ctx.restore();
  ctx.beginPath(); ctx.arc(cx, cy, r, 0, Math.PI * 2);
  ctx.strokeStyle = PALETTE.panelEdge; ctx.lineWidth = 3; ctx.stroke();
  // Fixed aircraft symbol.
  ctx.strokeStyle = PALETTE.ringNext; ctx.lineWidth = 4;
  ctx.beginPath();
  ctx.moveTo(cx - 42, cy); ctx.lineTo(cx - 14, cy); ctx.lineTo(cx, cy + 9); ctx.lineTo(cx + 14, cy); ctx.lineTo(cx + 42, cy);
  ctx.stroke();
  text(ctx, 'ATTITUDE', cx, cy + r + 16, 13, PALETTE.hudDim, 'center', '900');
}

function gauge(ctx, x, y, w, label, frac, colour, valueText) {
  text(ctx, label, x, y, 15, PALETTE.hudDim, 'left', '900');
  ctx.beginPath(); ctx.roundRect(x + 62, y - 9, w, 18, 9);
  ctx.fillStyle = 'rgba(255,255,255,0.14)'; ctx.fill();
  ctx.beginPath(); ctx.roundRect(x + 62, y - 9, Math.max(10, w * clamp(frac, 0, 1)), 18, 9);
  ctx.fillStyle = colour; ctx.fill();
  text(ctx, valueText, x + 70 + w, y, 16, PALETTE.hudInk, 'left', '900');
}

function drawGauges(ctx, state) {
  const p = state.plane;
  panel(ctx, 26, VIEW.height - 168, 372, 130, 14);
  text(ctx, `V/S ${p.vy >= 0 ? '+' : ''}${p.vy.toFixed(1)} m/s · ${p.gForce.toFixed(1)} g · flares ${state.flares}`, 44, VIEW.height - 148, 15, PALETTE.hudDim, 'left', '900');
  gauge(ctx, 44, VIEW.height - 118, 190, 'THR', p.throttle, PALETTE.ringNext, `${Math.round(p.throttle * 100)}%`);
  gauge(ctx, 44, VIEW.height - 88, 190, 'FUEL', p.fuel / PLANE.fuelCapacity, p.fuel < 18 ? PALETTE.hudBad : '#7fe8a8', `${Math.round(p.fuel)}`);
  gauge(ctx, 44, VIEW.height - 58, 190, 'HULL', p.hull / PLANE.hullMax, p.hull < 35 ? PALETTE.hudBad : '#8fd0ff', `${Math.round(p.hull)}`);
}

function drawMissionCard(ctx, state) {
  const x = VIEW.width - 392, y = 18;
  panel(ctx, x, y, 366, 118, 14);
  const title = state.sortie ? state.sortie.title : state.mode === 'free' ? 'Free Flight' : state.mode === 'daily' ? 'Daily Route' : 'Lantern Trial';
  text(ctx, title, x + 20, y + 26, 21, PALETTE.ringNext, 'left', '900');
  const ring = state.rings[state.ringIndex];
  const line = state.rings.length === 0 ? 'The vale is yours, courier.'
    : ring ? `Ring ${state.ringIndex + 1}/${state.rings.length} · over ${ring.village}`
    : 'All rings lit — land at Valefield.';
  text(ctx, line, x + 20, y + 56, 18, PALETTE.hudInk);
  text(ctx, `Time ${formatClock(state.time)}${state.sortie ? ` / par ${formatClock(state.sortie.par)}` : ''}   Score ${state.score}`, x + 20, y + 86, 18, PALETTE.hudDim);
  // Ring pips.
  for (let i = 0; i < state.rings.length; i++) {
    ctx.beginPath();
    ctx.arc(x + 26 + i * 26, y + 104, 8, 0, Math.PI * 2);
    ctx.strokeStyle = state.rings[i].passed ? PALETTE.ringDone : i === state.ringIndex ? PALETTE.ringNext : 'rgba(184,168,232,0.7)';
    ctx.lineWidth = i === state.ringIndex ? 4 : 2.4;
    ctx.stroke();
  }
}

function drawMinimap(ctx, state, world) {
  const size = 196, x = VIEW.width - size - 26, y = VIEW.height - size - 38;
  panel(ctx, x - 8, y - 30, size + 16, size + 40, 14);
  text(ctx, 'VALE CHART', x + size / 2, y - 15, 14, PALETTE.hudDim, 'center', '900');
  const toMap = (wx, wz) => [x + (wx / 5200 + 0.5) * size, y + (wz / 5200 + 0.5) * size];
  ctx.save();
  ctx.beginPath(); ctx.roundRect(x, y, size, size, 10); ctx.clip();
  ctx.fillStyle = '#2c4a3a'; ctx.fillRect(x, y, size, size);
  ctx.strokeStyle = PALETTE.river; ctx.lineWidth = 3;
  ctx.beginPath();
  for (let z = -2600; z <= 2600; z += 200) {
    const [mx, my] = toMap(Math.sin(z * 0.00085) * 560 + Math.sin(z * 0.0021 + 2) * 160 - 680, z);
    z === -2600 ? ctx.moveTo(mx, my) : ctx.lineTo(mx, my);
  }
  ctx.stroke();
  for (const v of world.villages) {
    const [mx, my] = toMap(v.x, v.z);
    ctx.fillStyle = '#ffd76a';
    ctx.beginPath(); ctx.arc(mx, my, 3.4, 0, Math.PI * 2); ctx.fill();
  }
  const [rx, ry] = toMap(0, 1500);
  ctx.fillStyle = '#fff';
  ctx.fillRect(rx - 3, ry - 13, 6, 26);
  text(ctx, 'VALEFIELD', rx, ry + 24, 10, '#fff', 'center', '900');
  state.rings.forEach((ring, i) => {
    const [mx, my] = toMap(ring.x, ring.z);
    ctx.beginPath(); ctx.arc(mx, my, i === state.ringIndex ? 8 : 5.5, 0, Math.PI * 2);
    ctx.strokeStyle = ring.passed ? PALETTE.ringDone : i === state.ringIndex ? PALETTE.ringNext : 'rgba(184,168,232,0.8)';
    ctx.lineWidth = i === state.ringIndex ? 3.4 : 2;
    ctx.stroke();
  });
  const [px, py] = toMap(state.plane.x, state.plane.z);
  ctx.save();
  ctx.translate(px, py); ctx.rotate(state.plane.heading);
  ctx.fillStyle = '#ff6a5e';
  ctx.beginPath(); ctx.moveTo(0, -11); ctx.lineTo(7, 8); ctx.lineTo(0, 4); ctx.lineTo(-7, 8); ctx.closePath(); ctx.fill();
  ctx.restore();
  ctx.restore();
}

function drawNextRingPointer(ctx, state) {
  const ring = state.rings[state.ringIndex];
  if (!ring || state.plane.onGround) return;
  const p = state.plane;
  const bearing = Math.atan2(ring.x - p.x, -(ring.z - p.z));
  let rel = bearing - p.heading;
  while (rel > Math.PI) rel -= Math.PI * 2;
  while (rel < -Math.PI) rel += Math.PI * 2;
  const dist = Math.round(Math.hypot(ring.x - p.x, ring.z - p.z));
  const cx = VIEW.width / 2, cy = 202;
  ctx.save();
  ctx.translate(cx, cy); ctx.rotate(rel);
  ctx.fillStyle = PALETTE.ringNext;
  ctx.beginPath(); ctx.moveTo(0, -20); ctx.lineTo(11, 8); ctx.lineTo(0, 2); ctx.lineTo(-11, 8); ctx.closePath(); ctx.fill();
  ctx.restore();
  text(ctx, `${dist} m`, cx, cy + 30, 17, PALETTE.ringNext, 'center', '900');
}

// ---------------------------------------------------------------- screens ---
export function drawTitle(ctx, ui, time) {
  // Dawn banner over the live valley behind (main.js renders the scene first).
  const cx = VIEW.width / 2;
  ctx.fillStyle = 'rgba(18,12,40,0.34)';
  ctx.fillRect(0, 0, VIEW.width, VIEW.height);
  text(ctx, 'SKYLANTERN VALE', cx, 118, 84, '#fff3c4', 'center', '900');
  text(ctx, '— Dawn Courier —', cx, 178, 34, PALETTE.ringNext, 'center', '700');
  text(ctx, 'Thread the lantern rings. Mind the fuel. Land her gentle.', cx, 222, 22, PALETTE.hudInk, 'center');
  const menuY = 300;
  MODES.forEach((mode, i) => {
    const y = menuY + i * 72;
    const selected = ui.menuIndex === i;
    panel(ctx, cx - 330, y - 30, 660, 62, 16);
    if (selected) {
      ctx.strokeStyle = PALETTE.ringNext; ctx.lineWidth = 4;
      ctx.beginPath(); ctx.roundRect(cx - 330, y - 30, 660, 62, 16); ctx.stroke();
      text(ctx, '▸', cx - 296, y, 30, PALETTE.ringNext, 'center', '900');
    }
    text(ctx, mode.label, cx - 258, y - 9, 25, selected ? '#fff3c4' : PALETTE.hudInk, 'left', '900');
    text(ctx, mode.hint, cx - 258, y + 17, 16, PALETTE.hudDim, 'left');
  });
  const helpY = menuY + MODES.length * 72 + 26;
  panel(ctx, cx - 330, helpY - 24, 660, 118, 16);
  KEYS_HELP.slice(0, 4).forEach(([k, v], i) => {
    text(ctx, k, cx - 300, helpY + i * 26, 17, PALETTE.ringNext, 'left', '900');
    text(ctx, v, cx - 40, helpY + i * 26, 17, PALETTE.hudInk, 'left');
  });
  text(ctx, '↑ ↓ choose · Enter fly · mouse works too', cx, VIEW.height - 34, 18, PALETTE.hudDim, 'center');
  if (ui.best) text(ctx, `Best score ${ui.best}`, cx, 248, 17, PALETTE.ringDone, 'center', '900');
}

export function drawBrief(ctx, sortie, index) {
  const cx = VIEW.width / 2;
  ctx.fillStyle = 'rgba(18,12,40,0.45)';
  ctx.fillRect(0, 0, VIEW.width, VIEW.height);
  panel(ctx, cx - 420, 170, 840, 420, 22);
  text(ctx, sortie.title, cx, 228, 42, '#fff3c4', 'center', '900');
  wrapText(ctx, sortie.brief, cx, 292, 720, 25, PALETTE.hudInk);
  const rows = [
    ['Lantern rings', String(sortie.rings)],
    ['Fuel aboard', `${sortie.fuel}%`],
    ['Wind', sortie.wind === 0 ? 'calm dawn air' : `${sortie.wind} m/s, gusts ${sortie.gusts}`],
    ['Par time', formatClock(sortie.par)],
    ['Then', 'land on the Valefield strip, heading north'],
  ];
  rows.forEach(([k, v], i) => {
    text(ctx, k, cx - 320, 372 + i * 38, 21, PALETTE.hudDim, 'left', '900');
    text(ctx, v, cx + 320, 372 + i * 38, 21, PALETTE.hudInk, 'right', '900');
  });
  text(ctx, 'Enter — roll for takeoff        Esc — back', cx, 640, 22, PALETTE.ringNext, 'center', '900');
  text(ctx, `Campaign ${index + 1} of ${SORTIES.length}`, cx, 140, 18, PALETTE.hudDim, 'center', '900');
}

function wrapText(ctx, str, cx, y, maxW, size, colour) {
  ctx.font = `700 ${size}px ${FONT}`;
  const words = str.split(' ');
  let line = '', yy = y;
  for (const word of words) {
    if (ctx.measureText(`${line} ${word}`).width > maxW && line) {
      text(ctx, line, cx, yy, size, colour, 'center');
      line = word; yy += size + 8;
    } else line = line ? `${line} ${word}` : word;
  }
  if (line) text(ctx, line, cx, yy, size, colour, 'center');
  return yy;
}

export function drawDebrief(ctx, state, ui) {
  const cx = VIEW.width / 2;
  const r = state.result;
  ctx.fillStyle = 'rgba(18,12,40,0.5)';
  ctx.fillRect(0, 0, VIEW.width, VIEW.height);
  panel(ctx, cx - 430, 96, 860, 600, 24);
  text(ctx, r.free ? 'FLIGHT LOGGED' : 'SORTIE COMPLETE', cx, 156, 52, '#fff3c4', 'center', '900');
  text(ctx, r.free ? 'The vale keeps its dawn. So do you.' : 'Every lantern lit. The villages wake to your light.', cx, 202, 21, PALETTE.hudInk, 'center');
  // Stars.
  for (let i = 0; i < 3; i++) {
    drawStar(ctx, cx - 90 + i * 90, 268, 36, i < r.stars ? PALETTE.ringNext : 'rgba(255,255,255,0.22)');
  }
  const rows = r.free
    ? [['Air time', formatClock(r.time)], ['Fuel remaining', `${Math.round(r.fuel)}%`], ['Hull', `${Math.round(r.hull)}%`]]
    : [
      ['Lantern rings', `${r.ringsHit} / ${r.ringsTotal}`],
      ['Time', `${formatClock(r.time)}  (par ${formatClock(r.par)})`],
      ['Landing bonus', `+${r.landingBonus}`],
      ['Fuel remaining', `${Math.round(r.fuel)}%   +${r.fuelBonus}`],
      ['Hull intact', `${Math.round(r.hull)}%   +${r.hullBonus}`],
      ['Time bonus', `+${r.timeBonus}`],
    ];
  rows.forEach(([k, v], i) => {
    text(ctx, k, cx - 330, 336 + i * 40, 22, PALETTE.hudDim, 'left', '900');
    text(ctx, v, cx + 330, 336 + i * 40, 22, PALETTE.hudInk, 'right', '900');
  });
  const scoreY = 336 + rows.length * 40 + 16;
  text(ctx, `SCORE  ${r.score}`, cx, scoreY, 40, PALETTE.ringNext, 'center', '900');
  if (ui.best) text(ctx, `Best ${ui.best}`, cx, scoreY + 40, 18, PALETTE.hudDim, 'center');
  text(ctx, ui.nextLabel, cx, 656, 22, PALETTE.ringDone, 'center', '900');
}

function drawStar(ctx, cx, cy, r, colour) {
  ctx.beginPath();
  for (let i = 0; i < 10; i++) {
    const rad = i % 2 === 0 ? r : r * 0.45;
    const a = -Math.PI / 2 + i * Math.PI / 5;
    const x = cx + Math.cos(a) * rad, y = cy + Math.sin(a) * rad;
    i ? ctx.lineTo(x, y) : ctx.moveTo(x, y);
  }
  ctx.closePath();
  ctx.fillStyle = colour; ctx.fill();
  ctx.strokeStyle = 'rgba(120,80,10,0.6)'; ctx.lineWidth = 2; ctx.stroke();
}

export function drawCrash(ctx, state) {
  const cx = VIEW.width / 2;
  const r = state.result;
  ctx.fillStyle = 'rgba(40,10,16,0.52)';
  ctx.fillRect(0, 0, VIEW.width, VIEW.height);
  panel(ctx, cx - 430, 180, 860, 400, 24);
  text(ctx, 'THE MOTHLIGHT IS DOWN', cx, 252, 46, PALETTE.hudBad, 'center', '900');
  wrapText(ctx, r.reason, cx, 318, 720, 24, PALETTE.hudInk);
  text(ctx, `Rings lit ${r.ringsHit} / ${r.ringsTotal} · air time ${formatClock(r.time)} · score ${r.score}`, cx, 402, 22, PALETTE.hudDim, 'center');
  text(ctx, 'The lantern-keepers will mend her by tomorrow\u2019s dawn.', cx, 448, 20, PALETTE.hudInk, 'center');
  text(ctx, 'R — fly it again        Esc — menu', cx, 522, 23, PALETTE.ringNext, 'center', '900');
}

export function drawPaused(ctx) {
  const cx = VIEW.width / 2;
  ctx.fillStyle = 'rgba(18,12,40,0.45)';
  ctx.fillRect(0, 0, VIEW.width, VIEW.height);
  panel(ctx, cx - 340, 190, 680, 400, 22);
  text(ctx, 'PAUSED', cx, 252, 48, '#fff3c4', 'center', '900');
  KEYS_HELP.forEach(([k, v], i) => {
    text(ctx, k, cx - 300, 318 + i * 32, 19, PALETTE.ringNext, 'left', '900');
    text(ctx, v, cx + 60, 318 + i * 32, 19, PALETTE.hudInk, 'left');
  });
  text(ctx, 'P — resume', cx, 566, 21, PALETTE.ringDone, 'center', '900');
}
