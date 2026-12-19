// Rendering the vale: a hand-rolled perspective projector over analytic terrain.
// Chase, cockpit and tower cameras; dawn sky, ridges, terraced fields, the river,
// villages with lit windows, lantern rings, and the Mothlight herself drawn as a
// detailed vector aircraft that banks, pitches and trails lantern light.
import { VIEW, PALETTE, WORLD, clamp, lerp } from './config.js';
import { terrainHeight, riverCentreX } from './world.js';

export function makeCamera(state, time) {
  const p = state.plane;
  if (state.camera === 'cockpit') {
    return { x: p.x, y: p.y + 2.4, z: p.z, heading: p.heading, pitch: p.pitch * 0.85, bank: p.bank * 0.9, f: 620 };
  }
  if (state.camera === 'tower') {
    const tx = 190, tz = WORLD.runway.z + 60;
    const heading = Math.atan2(p.x - tx, -(p.z - tz));
    return { x: tx, y: terrainHeight(tx, tz) + 46, z: tz, heading, pitch: clamp(Math.atan2(p.y - 60, Math.hypot(p.x - tx, p.z - tz)), -0.2, 0.5), bank: 0, f: 760 };
  }
  const back = 46, up = 13;
  const cx = p.x - Math.sin(p.heading) * back * Math.cos(p.pitch * 0.5);
  const cz = p.z + Math.cos(p.heading) * back * Math.cos(p.pitch * 0.5);
  return { x: cx, y: Math.max(p.y + up - Math.sin(p.pitch) * 18, terrainHeight(cx, cz) + 6), z: cz, heading: p.heading, pitch: p.pitch * 0.55 - 0.11, bank: p.bank * 0.45, f: 640 };
}

// Project a world point. Returns {x, y, d} screen coords + depth, or null behind.
export function project(cam, x, y, z) {
  const dx = x - cam.x, dy = y - cam.y, dz = z - cam.z;
  const sh = Math.sin(-cam.heading), ch = Math.cos(-cam.heading);
  let rx = dx * ch - dz * sh;
  let rz = dx * sh + dz * ch;              // rz > 0 is behind after this rotation
  const depth = -rz;
  if (depth < 4) return null;
  const sp = Math.sin(-cam.pitch), cp = Math.cos(-cam.pitch);
  const ry = dy * cp - depth * sp;
  const rd = dy * sp + depth * cp;
  if (rd < 4) return null;
  let sx = VIEW.width / 2 + (rx / rd) * cam.f;
  let sy = VIEW.height / 2 - (ry / rd) * cam.f;
  // Roll the whole frame by camera bank.
  const sb = Math.sin(cam.bank), cb = Math.cos(cam.bank);
  const ox = sx - VIEW.width / 2, oy = sy - VIEW.height / 2;
  sx = VIEW.width / 2 + ox * cb - oy * sb;
  sy = VIEW.height / 2 + ox * sb + oy * cb;
  return { x: sx, y: sy, d: rd, scale: cam.f / rd };
}

function poly(ctx, pts, fill) {
  ctx.beginPath();
  ctx.moveTo(pts[0].x, pts[0].y);
  for (let i = 1; i < pts.length; i++) ctx.lineTo(pts[i].x, pts[i].y);
  ctx.closePath();
  ctx.fillStyle = fill;
  ctx.fill();
}

export function drawSky(ctx, cam, time) {
  const horizonY = VIEW.height / 2 + Math.sin(cam.pitch) * cam.f * 0.9;
  const g = ctx.createLinearGradient(0, 0, 0, Math.max(horizonY, 1));
  g.addColorStop(0, PALETTE.skyTop); g.addColorStop(0.45, PALETTE.skyMid);
  g.addColorStop(0.78, PALETTE.skyLow); g.addColorStop(1, PALETTE.horizon);
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, VIEW.width, VIEW.height);
  // Fading stars up top.
  ctx.fillStyle = 'rgba(255,255,255,0.75)';
  for (let i = 0; i < 90; i++) {
    const sx = (i * 173.3) % VIEW.width, sy = (i * 97.7) % (VIEW.height * 0.34);
    ctx.globalAlpha = 0.25 + 0.55 * ((i * 37) % 10) / 10;
    ctx.fillRect(sx, sy, 2, 2);
  }
  ctx.globalAlpha = 1;
  // The rising sun, east of the vale: a glow disc that swings with heading.
  const sunBearing = Math.PI / 2;
  let rel = sunBearing - cam.heading;
  while (rel > Math.PI) rel -= Math.PI * 2;
  while (rel < -Math.PI) rel += Math.PI * 2;
  if (Math.abs(rel) < 1.5) {
    const sx = VIEW.width / 2 + Math.tan(rel) * cam.f;
    const sy = horizonY - 46;
    const glow = ctx.createRadialGradient(sx, sy, 4, sx, sy, 240);
    glow.addColorStop(0, 'rgba(255,243,196,0.95)'); glow.addColorStop(0.25, 'rgba(255,205,120,0.55)');
    glow.addColorStop(1, 'rgba(255,180,90,0)');
    ctx.fillStyle = glow;
    ctx.fillRect(sx - 240, sy - 240, 480, 480);
    ctx.beginPath(); ctx.arc(sx, sy, 34, 0, Math.PI * 2); ctx.fillStyle = PALETTE.sun; ctx.fill();
  }
  // Two ridge silhouettes for parallax depth.
  drawRidge(ctx, cam, horizonY, 0.16, PALETTE.ridgeFar, 130, 3.1);
  drawRidge(ctx, cam, horizonY, 0.3, PALETTE.ridgeNear, 84, 7.7);
}

function drawRidge(ctx, cam, horizonY, parallax, colour, amp, phase) {
  ctx.beginPath();
  ctx.moveTo(-20, VIEW.height);
  for (let x = -20; x <= VIEW.width + 20; x += 26) {
    const a = cam.heading + (x - VIEW.width / 2) / 900;
    const y = horizonY - amp * (0.45 + 0.55 * Math.abs(Math.sin(a * 2.3 + phase)) * (0.6 + 0.4 * Math.sin(a * 5.1 + phase * 2)));
    ctx.lineTo(x, y + Math.sin(cam.bank) * (x - VIEW.width / 2) * parallax);
  }
  ctx.lineTo(VIEW.width + 20, VIEW.height);
  ctx.closePath();
  ctx.fillStyle = colour;
  ctx.globalAlpha = 0.62;
  ctx.fill();
  ctx.globalAlpha = 1;
}

const FIELD_COLOURS = ['#6fae54', '#86bd5c', '#c9b458', '#4c8a5e'];
function groundColour(h, x, z) {
  if (h > 300) return '#8a7f96';                       // bare ridge rock
  if (h > 210) return '#5d7a5e';
  if (h > 120) return '#4f8a58';
  const patch = Math.abs(Math.sin(x * 0.004) * Math.cos(z * 0.0035));
  return patch > 0.72 ? '#7db35a' : patch > 0.4 ? '#5f9e52' : '#548f4e';
}

export function drawTerrain(ctx, cam, world, plane) {
  const N = 56, spacing = 84;
  const cx = Math.round(plane.x / spacing) * spacing;
  const cz = Math.round(plane.z / spacing) * spacing;
  const pts = [];
  for (let j = 0; j <= N; j++) {
    pts.push([]);
    for (let i = 0; i <= N; i++) {
      const x = cx + (i - N / 2) * spacing, z = cz + (j - N / 2) * spacing;
      pts[j].push({ x, z, h: terrainHeight(x, z), s: project(cam, x, terrainHeight(x, z), z) });
    }
  }
  const quads = [];
  for (let j = 0; j < N; j++) for (let i = 0; i < N; i++) {
    const a = pts[j][i], b = pts[j][i + 1], c = pts[j + 1][i + 1], d = pts[j + 1][i];
    if (!a.s || !b.s || !c.s || !d.s) continue;
    quads.push({ a, b, c, d, depth: (a.s.d + c.s.d) / 2 });
  }
  quads.sort((p, q) => q.depth - p.depth);
  for (const q of quads) {
    const h = (q.a.h + q.c.h) / 2;
    const shade = clamp(0.82 + (q.b.h - q.a.h) * 0.012, 0.62, 1.12);
    poly(ctx, [q.a.s, q.b.s, q.c.s, q.d.s], shadeColour(groundColour(h, q.a.x, q.a.z), shade));
  }
  drawFields(ctx, cam, world);
  drawRiver(ctx, cam, plane);
  drawRunway(ctx, cam);
}

function shadeColour(hex, f) {
  const n = parseInt(hex.slice(1), 16);
  const r = clamp(Math.round(((n >> 16) & 255) * f), 0, 255);
  const g = clamp(Math.round(((n >> 8) & 255) * f), 0, 255);
  const b = clamp(Math.round((n & 255) * f), 0, 255);
  return `rgb(${r},${g},${b})`;
}

function drawFields(ctx, cam, world) {
  const items = [];
  for (const f of world.fields) {
    const c = project(cam, f.x, terrainHeight(f.x, f.z) + 1, f.z);
    if (c && c.d < 2600) items.push({ f, d: c.d });
  }
  items.sort((a, b) => b.d - a.d);
  for (const { f } of items) {
    const cos = Math.cos(f.rot), sin = Math.sin(f.rot);
    const corners = [[-f.w / 2, -f.d / 2], [f.w / 2, -f.d / 2], [f.w / 2, f.d / 2], [-f.w / 2, f.d / 2]]
      .map(([lx, lz]) => {
        const x = f.x + lx * cos - lz * sin, z = f.z + lx * sin + lz * cos;
        return project(cam, x, terrainHeight(x, z) + 1.2, z);
      });
    if (corners.some((c) => !c)) continue;
    poly(ctx, corners, FIELD_COLOURS[f.tone]);
    ctx.strokeStyle = 'rgba(60,90,50,0.5)'; ctx.lineWidth = 1;
    ctx.beginPath();
    corners.forEach((c, i) => i ? ctx.lineTo(c.x, c.y) : ctx.moveTo(c.x, c.y));
    ctx.closePath(); ctx.stroke();
  }
}

function drawRiver(ctx, cam, plane) {
  const segs = [];
  for (let z = plane.z - 2400; z < plane.z + 2400; z += 120) {
    const x = riverCentreX(z);
    const a = project(cam, x - 34, terrainHeight(x - 34, z) + 1.5, z);
    const b = project(cam, x + 34, terrainHeight(x + 34, z) + 1.5, z);
    const x2 = riverCentreX(z + 120);
    const c = project(cam, x2 + 34, terrainHeight(x2 + 34, z + 120) + 1.5, z + 120);
    const d = project(cam, x2 - 34, terrainHeight(x2 - 34, z + 120) + 1.5, z + 120);
    if (a && b && c && d) segs.push({ pts: [a, b, c, d], depth: a.d });
  }
  segs.sort((p, q) => q.depth - p.depth);
  for (const s of segs) poly(ctx, s.pts, s.depth < 700 ? PALETTE.river : PALETTE.riverDeep);
}

export function drawRunway(ctx, cam) {
  const rw = WORLD.runway;
  const z0 = rw.z - rw.length / 2, z1 = rw.z + rw.length / 2, hw = rw.width / 2;
  const y = terrainHeight(rw.x, rw.z) + 1.6;
  const corners = [[rw.x - hw, z0], [rw.x + hw, z0], [rw.x + hw, z1], [rw.x - hw, z1]]
    .map(([x, z]) => project(cam, x, y, z));
  if (corners.some((c) => !c)) return;
  poly(ctx, corners, PALETTE.runway);
  ctx.strokeStyle = PALETTE.runwayEdge; ctx.lineWidth = 3;
  ctx.beginPath();
  corners.forEach((c, i) => i ? ctx.lineTo(c.x, c.y) : ctx.moveTo(c.x, c.y));
  ctx.closePath(); ctx.stroke();
  // Threshold bars and centreline dashes.
  ctx.fillStyle = PALETTE.threshold;
  for (let i = -2; i <= 2; i++) {
    const a = project(cam, rw.x + i * 6 - 1.6, y + 0.2, z0 + 8);
    const b = project(cam, rw.x + i * 6 + 1.6, y + 0.2, z0 + 30);
    if (a && b) ctx.fillRect(Math.min(a.x, b.x), Math.min(a.y, b.y), Math.max(2, Math.abs(b.x - a.x)), Math.max(2, Math.abs(b.y - a.y)));
  }
  for (let z = z0 + 60; z < z1 - 30; z += 64) {
    const a = project(cam, rw.x - 1.1, y + 0.2, z);
    const b = project(cam, rw.x + 1.1, y + 0.2, z + 30);
    if (a && b) poly(ctx, [a, { x: b.x, y: a.y }, b, { x: a.x, y: b.y }], 'rgba(245,242,232,0.9)');
  }
  // Edge lanterns: the strip glows so final approach reads at a glance.
  for (let z = z0; z <= z1; z += 53) {
    for (const side of [-1, 1]) {
      const s = project(cam, rw.x + side * (hw + 4), y + 2.5, z);
      if (!s) continue;
      const r = clamp(1.7 * s.scale * 8, 1.1, 4.5);
      const glow = ctx.createRadialGradient(s.x, s.y, 0, s.x, s.y, r * 2);
      glow.addColorStop(0, 'rgba(255,215,106,0.95)'); glow.addColorStop(1, 'rgba(255,215,106,0)');
      ctx.fillStyle = glow;
      ctx.beginPath(); ctx.arc(s.x, s.y, r * 2, 0, Math.PI * 2); ctx.fill();
    }
  }
  // Approach lanterns reaching out from the north threshold toward final.
  for (let z = z0 - 46; z > z0 - 330; z -= 47) {
    const s = project(cam, rw.x, terrainHeight(rw.x, z) + 3, z);
    if (!s) continue;
    const r = clamp(1.6 * s.scale * 8, 1.2, 4);
    const glow = ctx.createRadialGradient(s.x, s.y, 0, s.x, s.y, r * 2.1);
    glow.addColorStop(0, 'rgba(255,240,190,0.98)'); glow.addColorStop(1, 'rgba(255,200,90,0)');
    ctx.fillStyle = glow;
    ctx.beginPath(); ctx.arc(s.x, s.y, r * 2.1, 0, Math.PI * 2); ctx.fill();
  }
  // Windsock and the Valefield hangar.
  const sock = project(cam, rw.x + 52, y + 16, rw.z - 60);
  if (sock) {
    ctx.strokeStyle = '#e8e2d0'; ctx.lineWidth = Math.max(1, sock.scale * 2);
    ctx.beginPath(); ctx.moveTo(sock.x, sock.y + 16 * sock.scale * 4); ctx.lineTo(sock.x, sock.y); ctx.stroke();
    ctx.fillStyle = '#e8573a';
    ctx.beginPath();
    ctx.moveTo(sock.x, sock.y); ctx.lineTo(sock.x + 26 * sock.scale, sock.y + 4);
    ctx.lineTo(sock.x, sock.y + 9 * sock.scale); ctx.closePath(); ctx.fill();
  }
}

export function drawObjects(ctx, cam, world, state, time) {
  const items = [];
  for (const v of world.villages) for (const h of v.houses) {
    const s = project(cam, h.x, terrainHeight(h.x, h.z), h.z);
    if (s && s.d < 2400) items.push({ kind: 'house', h, s, d: s.d });
  }
  for (const t of world.trees) {
    const s = project(cam, t.x, terrainHeight(t.x, t.z), t.z);
    if (s && s.d < 1700) items.push({ kind: 'tree', t, s, d: s.d });
  }
  items.sort((a, b) => b.d - a.d);
  for (const it of items) {
    if (it.kind === 'tree') drawTree(ctx, it);
    else drawHouse(ctx, it, time);
  }
  drawThermals(ctx, cam, world, time);
  drawClouds(ctx, cam, world, time);
  drawFlares(ctx, cam, state);
  drawRings(ctx, cam, state, time);
}

function drawTree(ctx, { t, s }) {
  const h = 17 * t.s * s.scale;
  if (h < 2) return;
  ctx.fillStyle = t.tone > 0.6 ? '#2f6b46' : '#3d7d4e';
  ctx.beginPath();
  ctx.moveTo(s.x, s.y - h);
  ctx.lineTo(s.x + h * 0.34, s.y);
  ctx.lineTo(s.x - h * 0.34, s.y);
  ctx.closePath(); ctx.fill();
  ctx.fillStyle = 'rgba(255,200,130,0.35)';
  ctx.beginPath();
  ctx.moveTo(s.x, s.y - h); ctx.lineTo(s.x + h * 0.2, s.y - h * 0.35); ctx.lineTo(s.x, s.y - h * 0.35);
  ctx.closePath(); ctx.fill();
}

function drawHouse(ctx, { h, s }, time) {
  const w = h.w * s.scale, hh = h.h * s.scale;
  if (w < 2) return;
  ctx.fillStyle = PALETTE.villageWall;
  ctx.fillRect(s.x - w / 2, s.y - hh, w, hh);
  ctx.fillStyle = PALETTE.villageRoof;
  ctx.beginPath();
  ctx.moveTo(s.x - w * 0.62, s.y - hh);
  ctx.lineTo(s.x, s.y - hh - w * 0.42);
  ctx.lineTo(s.x + w * 0.62, s.y - hh);
  ctx.closePath(); ctx.fill();
  // Lit windows: the village is waking, waiting for its dawn post.
  ctx.fillStyle = '#ffd76a';
  const win = Math.max(1.4, w * 0.11);
  ctx.fillRect(s.x - w * 0.3, s.y - hh * 0.62, win, win * 1.3);
  ctx.fillRect(s.x + w * 0.16, s.y - hh * 0.62, win, win * 1.3);
  if (s.d < 500) {
    const glow = ctx.createRadialGradient(s.x, s.y - hh * 0.5, 0, s.x, s.y - hh * 0.5, w * 0.9);
    glow.addColorStop(0, 'rgba(255,190,90,0.28)'); glow.addColorStop(1, 'rgba(255,190,90,0)');
    ctx.fillStyle = glow;
    ctx.beginPath(); ctx.arc(s.x, s.y - hh * 0.5, w * 0.9, 0, Math.PI * 2); ctx.fill();
  }
}

function drawThermals(ctx, cam, world, time) {
  for (const t of world.thermals) {
    const base = project(cam, t.x, terrainHeight(t.x, t.z), t.z);
    if (!base || base.d > 1250) continue;
    ctx.strokeStyle = 'rgba(255,240,200,0.10)';
    ctx.lineWidth = 2;
    for (let k = 0; k < 3; k++) {
      ctx.beginPath();
      for (let i = 0; i <= 14; i++) {
        const yy = i * 30;
        const ang = time * 1.4 + k * 2.1 + i * 0.55;
        const s = project(cam, t.x + Math.cos(ang) * t.r * 0.45, terrainHeight(t.x, t.z) + yy, t.z + Math.sin(ang) * t.r * 0.45);
        if (!s) continue;
        i === 0 ? ctx.moveTo(s.x, s.y) : ctx.lineTo(s.x, s.y);
      }
      ctx.stroke();
    }
  }
}

function drawClouds(ctx, cam, world, time) {
  const items = [];
  for (const c of world.clouds) {
    const x = c.x + ((time * c.drift) % 400);
    const s = project(cam, x, c.y, c.z);
    if (s && s.d > 480 && s.d < 4200) items.push({ c, s, d: s.d });
  }
  items.sort((a, b) => b.d - a.d);
  for (const { c, s } of items) {
    const w = c.s * s.scale;
    for (let i = 0; i < c.puffs; i++) {
      const px = s.x + (i - c.puffs / 2) * w * 0.34;
      const py = s.y + Math.sin(i * 2.4) * w * 0.06;
      const r = w * (0.24 + 0.1 * Math.sin(i * 1.7 + 1));
      const g = ctx.createRadialGradient(px, py - r * 0.3, r * 0.1, px, py, r);
      g.addColorStop(0, 'rgba(255,233,214,0.46)');
      g.addColorStop(0.7, 'rgba(214,178,214,0.34)');
      g.addColorStop(1, 'rgba(160,130,190,0)');
      ctx.fillStyle = g;
      ctx.beginPath(); ctx.arc(px, py, r, 0, Math.PI * 2); ctx.fill();
    }
  }
}

function drawFlares(ctx, cam, state) {
  for (const f of state.flareTrail) {
    const s = project(cam, f.x, f.y, f.z);
    if (!s) continue;
    const r = clamp(3 * s.scale * 8, 1.5, 10) * clamp(f.life / 6, 0.2, 1);
    const glow = ctx.createRadialGradient(s.x, s.y, 0, s.x, s.y, r * 4);
    glow.addColorStop(0, 'rgba(255,220,140,0.95)'); glow.addColorStop(1, 'rgba(255,170,60,0)');
    ctx.fillStyle = glow;
    ctx.beginPath(); ctx.arc(s.x, s.y, r * 4, 0, Math.PI * 2); ctx.fill();
  }
}

export function drawRings(ctx, cam, state, time) {
  const rings = state.rings;
  for (let i = rings.length - 1; i >= 0; i--) {
    const ring = rings[i];
    const isNext = i === state.ringIndex;
    const centre = project(cam, ring.x, ring.y, ring.z);
    if (!centre) continue;
    const pts = [];
    for (let k = 0; k <= 28; k++) {
      const a = (k / 28) * Math.PI * 2;
      // Ring plane faces its heading: horizontal axis across, vertical up.
      const lx = Math.cos(a) * ring.r, ly = Math.sin(a) * ring.r;
      const wx = ring.x + lx * Math.cos(ring.heading);
      const wz = ring.z + lx * Math.sin(ring.heading);
      const s = project(cam, wx, ring.y + ly, wz);
      if (s) pts.push(s);
    }
    if (pts.length < 8) continue;
    const colour = ring.passed ? PALETTE.ringDone : isNext ? PALETTE.ringNext : PALETTE.ringLater;
    const pulse = isNext ? 0.75 + 0.25 * Math.sin(time * 5) : 0.55;
    ctx.globalAlpha = pulse;
    ctx.strokeStyle = colour;
    ctx.lineWidth = clamp(centre.scale * 26, 2, 13);
    ctx.shadowColor = colour;
    ctx.shadowBlur = isNext ? 26 : 10;
    ctx.beginPath();
    pts.forEach((s, k) => k ? ctx.lineTo(s.x, s.y) : ctx.moveTo(s.x, s.y));
    ctx.closePath(); ctx.stroke();
    ctx.shadowBlur = 0;
    ctx.globalAlpha = 1;
    // Lanterns strung around the ring.
    for (let k = 0; k < 8; k++) {
      const s = pts[Math.floor(k * pts.length / 8)];
      if (!s) continue;
      const r = clamp(centre.scale * 12, 1.4, 6);
      ctx.fillStyle = '#fff0c0';
      ctx.beginPath(); ctx.arc(s.x, s.y, r, 0, Math.PI * 2); ctx.fill();
    }
    if (isNext && centre.d > 120) {
      // Beacon column so the next ring is findable across the vale.
      const top = project(cam, ring.x, ring.y + 260, ring.z);
      if (top) {
        ctx.strokeStyle = 'rgba(255,215,106,0.4)';
        ctx.lineWidth = 3;
        ctx.setLineDash([10, 14]);
        ctx.beginPath(); ctx.moveTo(centre.x, centre.y); ctx.lineTo(top.x, top.y); ctx.stroke();
        ctx.setLineDash([]);
      }
    }
  }
}

// The Mothlight in chase view: fuselage, high wing, tail, spinning prop disc,
// lanterns on the wingtips, gear down or tucked, banking with the pilot.
export function drawPlane(ctx, state, time) {
  const p = state.plane;
  if (state.camera !== 'chase') return;
  const cx = VIEW.width / 2;
  const cy = VIEW.height * 0.645 + Math.sin(time * 2.1) * 3 - p.pitch * 60;
  ctx.save();
  ctx.translate(cx, cy);
  ctx.rotate(-p.bank * 0.82);
  const s = 1.38;
  ctx.scale(s, s);
  // Lantern glow under the wings.
  const glow = ctx.createRadialGradient(0, 6, 4, 0, 6, 150);
  glow.addColorStop(0, 'rgba(255,190,90,0.34)'); glow.addColorStop(1, 'rgba(255,190,90,0)');
  ctx.fillStyle = glow;
  ctx.beginPath(); ctx.arc(0, 6, 150, 0, Math.PI * 2); ctx.fill();
  // Main wing (high-wing monoplane), slight dihedral, cream with teal tips.
  for (const side of [-1, 1]) {
    ctx.beginPath();
    ctx.moveTo(side * 6, -14);
    ctx.lineTo(side * 118, -26);
    ctx.lineTo(side * 124, -14);
    ctx.lineTo(side * 10, 2);
    ctx.closePath();
    ctx.fillStyle = PALETTE.planeWing; ctx.fill();
    ctx.strokeStyle = 'rgba(90,60,30,0.55)'; ctx.lineWidth = 1.4; ctx.stroke();
    ctx.fillStyle = PALETTE.planeTrim;
    ctx.beginPath();
    ctx.moveTo(side * 96, -23.4); ctx.lineTo(side * 118, -26); ctx.lineTo(side * 124, -14); ctx.lineTo(side * 100, -11);
    ctx.closePath(); ctx.fill();
    // Wing strut.
    ctx.strokeStyle = '#7a4a2e'; ctx.lineWidth = 3;
    ctx.beginPath(); ctx.moveTo(side * 12, 16); ctx.lineTo(side * 62, -18); ctx.stroke();
    // Wingtip lantern: port red, starboard green, both warm.
    const lx = side * 122, ly = -20;
    const lg = ctx.createRadialGradient(lx, ly, 0, lx, ly, 26);
    lg.addColorStop(0, side < 0 ? 'rgba(255,90,80,0.95)' : 'rgba(110,255,170,0.95)');
    lg.addColorStop(1, 'rgba(255,190,90,0)');
    ctx.fillStyle = lg;
    ctx.beginPath(); ctx.arc(lx, ly, 26, 0, Math.PI * 2); ctx.fill();
  }
  // Tailplane and fin, nearer the camera so drawn larger and lower.
  for (const side of [-1, 1]) {
    ctx.beginPath();
    ctx.moveTo(side * 4, 34); ctx.lineTo(side * 52, 26); ctx.lineTo(side * 56, 36); ctx.lineTo(side * 6, 44);
    ctx.closePath(); ctx.fillStyle = PALETTE.planeWing; ctx.fill();
    ctx.strokeStyle = 'rgba(90,60,30,0.5)'; ctx.lineWidth = 1.2; ctx.stroke();
  }
  ctx.beginPath();
  ctx.moveTo(0, 44); ctx.lineTo(0, 2); ctx.lineTo(9, 30); ctx.lineTo(6, 46);
  ctx.closePath(); ctx.fillStyle = PALETTE.planeBody; ctx.fill();
  ctx.fillStyle = PALETTE.planeTrim;
  ctx.beginPath(); ctx.moveTo(0, 12); ctx.lineTo(0, 2); ctx.lineTo(9, 30); ctx.lineTo(4, 30); ctx.closePath(); ctx.fill();
  // Fuselage: rounded body tapering to the tail, mail sacks in the back.
  const body = ctx.createLinearGradient(-20, 0, 20, 0);
  body.addColorStop(0, '#b23c24'); body.addColorStop(0.5, PALETTE.planeBody); body.addColorStop(1, '#c94a2e');
  ctx.beginPath();
  ctx.ellipse(0, 8, 19, 40, 0, 0, Math.PI * 2);
  ctx.fillStyle = body; ctx.fill();
  ctx.strokeStyle = 'rgba(70,25,15,0.6)'; ctx.lineWidth = 1.6; ctx.stroke();
  // Cream cheatline and roundel.
  ctx.fillStyle = PALETTE.planeWing;
  ctx.beginPath(); ctx.ellipse(0, 20, 15, 5, 0, 0, Math.PI * 2); ctx.fill();
  ctx.beginPath(); ctx.arc(0, 30, 7, 0, Math.PI * 2); ctx.fillStyle = PALETTE.planeTrim; ctx.fill();
  ctx.beginPath(); ctx.arc(0, 30, 3.4, 0, Math.PI * 2); ctx.fillStyle = PALETTE.ringNext; ctx.fill();
  // Canopy glass with the pilot's silhouette.
  const glass = ctx.createLinearGradient(0, -26, 0, 2);
  glass.addColorStop(0, '#bfe8f2'); glass.addColorStop(1, '#3a7ca8');
  ctx.beginPath(); ctx.ellipse(0, -12, 12.5, 17, 0, 0, Math.PI * 2);
  ctx.fillStyle = glass; ctx.fill();
  ctx.strokeStyle = 'rgba(30,50,70,0.7)'; ctx.lineWidth = 1.6; ctx.stroke();
  ctx.fillStyle = 'rgba(40,30,50,0.85)';
  ctx.beginPath(); ctx.arc(0, -14, 5.4, 0, Math.PI * 2); ctx.fill();       // head
  ctx.beginPath(); ctx.ellipse(0, -4, 7, 6, 0, 0, Math.PI * 2); ctx.fill(); // shoulders
  ctx.strokeStyle = 'rgba(255,255,255,0.75)'; ctx.lineWidth = 2;
  ctx.beginPath(); ctx.arc(-4, -16, 7, Math.PI * 1.05, Math.PI * 1.55); ctx.stroke();
  // Nose, spinner and the blurred prop disc ahead of the canopy.
  ctx.beginPath(); ctx.ellipse(0, -34, 10, 9, 0, 0, Math.PI * 2);
  ctx.fillStyle = '#8a2f1c'; ctx.fill();
  const blur = 0.16 + p.throttle * 0.3;
  ctx.fillStyle = `rgba(235,240,255,${blur})`;
  ctx.beginPath(); ctx.ellipse(0, -38, 62, 7.5, Math.sin(p.propAngle) * 0.06, 0, Math.PI * 2); ctx.fill();
  ctx.strokeStyle = `rgba(60,50,70,${0.25 + p.throttle * 0.4})`;
  ctx.lineWidth = 3;
  for (const a of [p.propAngle, p.propAngle + Math.PI]) {
    ctx.beginPath();
    ctx.moveTo(Math.cos(a) * 8, -38 + Math.sin(a) * 1.6);
    ctx.lineTo(Math.cos(a) * 60, -38 + Math.sin(a) * 7);
    ctx.stroke();
  }
  ctx.beginPath(); ctx.arc(0, -38, 5, 0, Math.PI * 2); ctx.fillStyle = PALETTE.ringNext; ctx.fill();
  // Landing gear: legs and spatted wheels when down.
  if (p.gear) {
    for (const side of [-1, 1]) {
      ctx.strokeStyle = '#5a4030'; ctx.lineWidth = 4;
      ctx.beginPath(); ctx.moveTo(side * 10, 22); ctx.lineTo(side * 26, 52); ctx.stroke();
      ctx.fillStyle = '#2c2c34';
      ctx.beginPath(); ctx.ellipse(side * 27, 56, 7, 10, 0, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = PALETTE.planeTrim;
      ctx.beginPath(); ctx.ellipse(side * 27, 52, 7.5, 6, 0, Math.PI, Math.PI * 2); ctx.fill();
    }
  }
  ctx.restore();
}

// Cockpit frame: coaming, glareshield instruments hinted, wing roots either side.
export function drawCockpit(ctx, state, time) {
  if (state.camera !== 'cockpit') return;
  const p = state.plane;
  ctx.save();
  ctx.translate(VIEW.width / 2, VIEW.height);
  ctx.rotate(-p.bank * 0.12);
  ctx.fillStyle = '#241a30';
  ctx.beginPath();
  ctx.moveTo(-VIEW.width / 2 - 40, 40);
  ctx.quadraticCurveTo(0, -210, VIEW.width / 2 + 40, 40);
  ctx.lineTo(VIEW.width / 2 + 40, 60); ctx.lineTo(-VIEW.width / 2 - 40, 60);
  ctx.closePath(); ctx.fill();
  ctx.strokeStyle = 'rgba(255,215,106,0.5)'; ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.moveTo(-VIEW.width / 2 - 40, 40);
  ctx.quadraticCurveTo(0, -210, VIEW.width / 2 + 40, 40);
  ctx.stroke();
  // Wing roots sweeping out of frame.
  for (const side of [-1, 1]) {
    ctx.beginPath();
    ctx.moveTo(side * 120, -120); ctx.lineTo(side * (VIEW.width / 2 + 30), -60);
    ctx.lineTo(side * (VIEW.width / 2 + 30), -6); ctx.lineTo(side * 150, -52);
    ctx.closePath(); ctx.fillStyle = PALETTE.planeWing; ctx.fill();
    ctx.fillStyle = PALETTE.planeTrim;
    ctx.beginPath();
    ctx.moveTo(side * (VIEW.width / 2 - 130), -76); ctx.lineTo(side * (VIEW.width / 2 + 30), -60);
    ctx.lineTo(side * (VIEW.width / 2 + 30), -6); ctx.lineTo(side * (VIEW.width / 2 - 110), -30);
    ctx.closePath(); ctx.fill();
  }
  // Prop blur arc over the nose.
  ctx.fillStyle = `rgba(235,240,255,${0.1 + p.throttle * 0.22})`;
  ctx.beginPath(); ctx.ellipse(0, -238, 300, 26, 0, 0, Math.PI * 2); ctx.fill();
  ctx.restore();
}

export function drawScene(ctx, state, world, time) {
  const cam = makeCamera(state, time);
  ctx.save();
  if (state.shake > 0) {
    ctx.translate((Math.random() - 0.5) * state.shake * 14, (Math.random() - 0.5) * state.shake * 11);
  }
  drawSky(ctx, cam, time);
  drawTerrain(ctx, cam, world, state.plane);
  drawObjects(ctx, cam, world, state, time);
  drawPlane(ctx, state, time);
  drawCockpit(ctx, state, time);
  ctx.restore();
  return cam;
}

export { lerp };
