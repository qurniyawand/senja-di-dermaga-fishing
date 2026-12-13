// render.js — all canvas drawing for Senja di Dermaga: sunset sky, cross-section sea,
// pier and fisher, species-shaped fish, HUD, catch log, tension meter and market shop.
// One job: pixels. It reads game state, never changes it.

import { SPECIES, SPOTS, GEAR_TRACKS, RARITY_STYLE, ZONE_NAMES } from "./fish.js";

export const W = 1280;
export const H = 800;
export const WATER_Y = 452;
export const PIER_X = 268;
export const PIER_Y = 430;

function lerp(a, b, t) { return a + (b - a) * t; }
function mix(c1, c2, t) {
  return [0, 1, 2].map((i) => Math.round(lerp(c1[i], c2[i], t)));
}
function rgb(c, a = 1) { return `rgba(${c[0]},${c[1]},${c[2]},${a})`; }

// dayT: 0 = morning, 0.72 = golden hour, 1 = dusk. The whole palette rides on it.
export function palette(dayT) {
  const stops = [
    { t: 0,    skyTop: [86, 156, 214], skyMid: [168, 216, 240], skyLow: [255, 240, 205], seaTop: [46, 140, 168], seaDeep: [16, 74, 104], sun: [255, 244, 190] },
    { t: 0.55, skyTop: [74, 110, 190], skyMid: [240, 170, 120], skyLow: [255, 196, 110], seaTop: [38, 116, 150], seaDeep: [13, 60, 92],  sun: [255, 214, 130] },
    { t: 0.82, skyTop: [52, 48, 116],  skyMid: [214, 92, 92],   skyLow: [255, 138, 76],  seaTop: [30, 84, 124],  seaDeep: [10, 42, 74],  sun: [255, 150, 80] },
    { t: 1,    skyTop: [24, 24, 66],   skyMid: [112, 54, 96],   skyLow: [214, 92, 76],   seaTop: [20, 58, 96],   seaDeep: [7, 30, 56],   sun: [255, 110, 70] },
  ];
  let a = stops[0], b = stops[stops.length - 1];
  for (let i = 0; i < stops.length - 1; i++) {
    if (dayT >= stops[i].t && dayT <= stops[i + 1].t) { a = stops[i]; b = stops[i + 1]; break; }
  }
  const t = (dayT - a.t) / Math.max(0.0001, b.t - a.t);
  const out = {};
  for (const k of Object.keys(a)) if (k !== "t") out[k] = mix(a[k], b[k], t);
  return out;
}

export function drawSky(ctx, pal, dayT, time) {
  const g = ctx.createLinearGradient(0, 0, 0, WATER_Y);
  g.addColorStop(0, rgb(pal.skyTop));
  g.addColorStop(0.55, rgb(pal.skyMid));
  g.addColorStop(1, rgb(pal.skyLow));
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, W, WATER_Y);

  // Sun sinking toward the horizon, with a halo.
  const sunX = lerp(980, 860, dayT);
  const sunY = lerp(150, WATER_Y - 46, Math.pow(dayT, 1.25));
  const halo = ctx.createRadialGradient(sunX, sunY, 10, sunX, sunY, 240);
  halo.addColorStop(0, rgb(pal.sun, 0.85));
  halo.addColorStop(0.25, rgb(pal.sun, 0.32));
  halo.addColorStop(1, rgb(pal.sun, 0));
  ctx.fillStyle = halo;
  ctx.fillRect(sunX - 260, sunY - 260, 520, 520);
  ctx.fillStyle = rgb(pal.sun);
  ctx.beginPath(); ctx.arc(sunX, sunY, 52, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = "rgba(255,255,255,0.55)";
  ctx.beginPath(); ctx.arc(sunX, sunY, 40, 0, Math.PI * 2); ctx.fill();

  // Layered clouds drifting slowly.
  ctx.fillStyle = "rgba(255,235,220,0.5)";
  const clouds = [[180, 96, 150], [520, 64, 110], [760, 128, 180], [1120, 82, 130], [380, 168, 90]];
  for (const [cx, cy, cw] of clouds) {
    const x = ((cx + time * 6) % (W + 320)) - 160;
    for (const [ox, oy, r] of [[0, 0, 0.32], [-0.34, 0.1, 0.24], [0.36, 0.08, 0.26], [0.1, -0.16, 0.22]]) {
      ctx.beginPath();
      ctx.ellipse(x + ox * cw, cy + oy * cw, r * cw, r * cw * 0.42, 0, 0, Math.PI * 2);
      ctx.fill();
    }
  }

  // Distant headland + lighthouse silhouette.
  ctx.fillStyle = "rgba(40,36,78,0.55)";
  ctx.beginPath();
  ctx.moveTo(0, WATER_Y);
  ctx.quadraticCurveTo(140, WATER_Y - 92, 330, WATER_Y - 58);
  ctx.quadraticCurveTo(520, WATER_Y - 30, 700, WATER_Y);
  ctx.closePath(); ctx.fill();
  ctx.fillStyle = "rgba(28,26,60,0.8)";
  ctx.beginPath();
  ctx.moveTo(1050, WATER_Y);
  ctx.quadraticCurveTo(1170, WATER_Y - 70, 1280, WATER_Y - 34);
  ctx.lineTo(1280, WATER_Y);
  ctx.closePath(); ctx.fill();
  // Lighthouse on the right headland: striped tower, lamp room, gallery rail.
  ctx.fillStyle = "#e8e2d4";
  ctx.beginPath();
  ctx.moveTo(1194, WATER_Y - 52); ctx.lineTo(1198, WATER_Y - 116);
  ctx.lineTo(1212, WATER_Y - 116); ctx.lineTo(1216, WATER_Y - 52);
  ctx.closePath(); ctx.fill();
  ctx.fillStyle = "#c0392b";
  ctx.fillRect(1196.5, WATER_Y - 104, 17, 13);
  ctx.fillRect(1195, WATER_Y - 80, 20, 13);
  ctx.fillStyle = "rgba(28,26,60,0.9)";
  ctx.fillRect(1190, WATER_Y - 122, 30, 7);
  ctx.fillRect(1197, WATER_Y - 136, 16, 14);
  ctx.beginPath();
  ctx.moveTo(1194, WATER_Y - 136); ctx.lineTo(1205, WATER_Y - 150); ctx.lineTo(1216, WATER_Y - 136);
  ctx.closePath(); ctx.fill();
  const blink = (Math.sin(time * 1.6) > 0.55) ? 0.85 : 0.12;
  ctx.fillStyle = `rgba(255,240,170,${blink})`;
  ctx.beginPath(); ctx.arc(1204, WATER_Y - 123, 7, 0, Math.PI * 2); ctx.fill();
  if (blink > 0.5) {
    ctx.fillStyle = "rgba(255,240,170,0.13)";
    ctx.beginPath();
    ctx.moveTo(1204, WATER_Y - 123);
    ctx.lineTo(900, WATER_Y - 170);
    ctx.lineTo(900, WATER_Y - 60);
    ctx.closePath(); ctx.fill();
  }

  // Birds heading home.
  ctx.strokeStyle = "rgba(30,28,60,0.75)";
  ctx.lineWidth = 2.4;
  for (let i = 0; i < 5; i++) {
    const bx = ((time * 26 + i * 190) % (W + 200)) - 100;
    const by = 92 + i * 26 + Math.sin(time * 2 + i) * 6;
    const flap = Math.sin(time * 7 + i * 1.7) * 6;
    ctx.beginPath();
    ctx.moveTo(bx - 13, by + flap);
    ctx.quadraticCurveTo(bx - 4, by - 5, bx, by);
    ctx.quadraticCurveTo(bx + 4, by - 5, bx + 13, by + flap);
    ctx.stroke();
  }
}

export function drawSea(ctx, pal, time, spotIndex) {
  const g = ctx.createLinearGradient(0, WATER_Y, 0, H);
  g.addColorStop(0, rgb(pal.seaTop));
  g.addColorStop(0.35, rgb(mix(pal.seaTop, pal.seaDeep, 0.55)));
  g.addColorStop(1, rgb(pal.seaDeep));
  ctx.fillStyle = g;
  ctx.fillRect(0, WATER_Y, W, H - WATER_Y);

  // Sun glitter path on the surface.
  ctx.fillStyle = rgb(pal.sun, 0.35);
  for (let i = 0; i < 46; i++) {
    const y = WATER_Y + 4 + (i * 37) % 120;
    const spread = 26 + (y - WATER_Y) * 0.9;
    const x = 900 + Math.sin(i * 12.9898) * spread + Math.sin(time * 2.2 + i) * 7;
    const w = 14 + ((i * 53) % 34);
    ctx.globalAlpha = 0.14 + 0.2 * Math.abs(Math.sin(time * 1.8 + i * 2.1));
    ctx.fillRect(x - w / 2, y, w, 2.6);
  }
  ctx.globalAlpha = 1;

  // Surface wave lines.
  ctx.strokeStyle = "rgba(255,255,255,0.4)";
  ctx.lineWidth = 2;
  for (let row = 0; row < 3; row++) {
    ctx.beginPath();
    for (let x = 0; x <= W; x += 16) {
      const y = WATER_Y + 2 + row * 13 + Math.sin(x * 0.022 + time * (1.6 + row * 0.5) + row * 2) * 3;
      if (x === 0) ctx.moveTo(x, y); else ctx.lineTo(x, y);
    }
    ctx.globalAlpha = 0.55 - row * 0.16;
    ctx.stroke();
  }
  ctx.globalAlpha = 1;

  // God-ray shafts under the surface.
  ctx.fillStyle = "rgba(255,220,160,0.07)";
  for (let i = 0; i < 6; i++) {
    const x = 560 + i * 115 + Math.sin(time * 0.4 + i) * 14;
    ctx.beginPath();
    ctx.moveTo(x, WATER_Y);
    ctx.lineTo(x + 46, WATER_Y);
    ctx.lineTo(x + 130, H);
    ctx.lineTo(x + 30, H);
    ctx.closePath(); ctx.fill();
  }

  // Seabed: sand, rocks at the reef spot, kelp swaying.
  ctx.fillStyle = spotIndex === 1 ? "#3d4a52" : "#8a7a56";
  ctx.beginPath();
  ctx.moveTo(0, H);
  ctx.quadraticCurveTo(360, H - 44, 720, H - 30);
  ctx.quadraticCurveTo(1020, H - 52, W, H - 26);
  ctx.lineTo(W, H);
  ctx.closePath(); ctx.fill();
  if (spotIndex === 1) {
    ctx.fillStyle = "#2e3a42";
    for (const [rx, rw, rh] of [[520, 150, 74], [760, 190, 96], [1010, 160, 66]]) {
      ctx.beginPath();
      ctx.moveTo(rx, H - 18);
      ctx.lineTo(rx + rw * 0.3, H - 18 - rh);
      ctx.lineTo(rx + rw * 0.72, H - 18 - rh * 0.8);
      ctx.lineTo(rx + rw, H - 18);
      ctx.closePath(); ctx.fill();
    }
    // Coral fans on the rocks.
    for (const [cx, cy, col] of [[600, H - 96, "#ff8f6b"], [845, H - 118, "#ff6b9d"], [1080, H - 88, "#ffb35c"]]) {
      ctx.strokeStyle = col;
      ctx.lineWidth = 3;
      for (let b = -2; b <= 2; b++) {
        ctx.beginPath();
        ctx.moveTo(cx, cy + 26);
        ctx.quadraticCurveTo(cx + b * 9, cy + 8, cx + b * 15, cy - 8 - Math.abs(b) * -3);
        ctx.stroke();
      }
    }
  }
  ctx.strokeStyle = "rgba(46,140,96,0.8)";
  ctx.lineWidth = 5;
  ctx.lineCap = "round";
  for (let i = 0; i < 9; i++) {
    const kx = 420 + i * 96 + ((i * 37) % 30);
    const kh = 58 + ((i * 53) % 56);
    const sway = Math.sin(time * 1.3 + i * 1.4) * 13;
    ctx.beginPath();
    ctx.moveTo(kx, H - 24);
    ctx.quadraticCurveTo(kx + sway * 0.4, H - 24 - kh * 0.55, kx + sway, H - 24 - kh);
    ctx.stroke();
  }
  ctx.lineCap = "butt";

  // Rising bubbles.
  ctx.strokeStyle = "rgba(220,245,255,0.55)";
  ctx.lineWidth = 1.4;
  for (let i = 0; i < 22; i++) {
    const bx = 360 + ((i * 173) % 860);
    const by = H - 30 - ((time * (16 + (i % 5) * 6) + i * 61) % 290);
    ctx.beginPath();
    ctx.arc(bx + Math.sin(time * 2 + i) * 4, by, 2 + (i % 3), 0, Math.PI * 2);
    ctx.stroke();
  }
}

// A fish drawn facing left (toward the pier) or right; shape comes from the species.
export function drawFishShape(ctx, species, x, y, size, facing = -1, wiggle = 0, alpha = 1) {
  const s = species || SPECIES[1];
  ctx.save();
  ctx.translate(x, y);
  ctx.scale(facing, 1);
  ctx.globalAlpha = alpha;
  const L = size;           // body length
  const Hh = size * (s.shape === "heavy" ? 0.52 : s.shape === "flat" ? 0.62 : s.shape === "long" ? 0.3 : s.shape === "slim" ? 0.26 : 0.42);
  const tailSwing = Math.sin(wiggle) * L * 0.1;

  // Tail fin.
  ctx.fillStyle = s.fin;
  ctx.beginPath();
  ctx.moveTo(L * 0.34, 0);
  ctx.lineTo(L * 0.62, -Hh * 0.62 + tailSwing);
  ctx.lineTo(L * 0.56, tailSwing * 0.4);
  ctx.lineTo(L * 0.62, Hh * 0.62 + tailSwing);
  ctx.closePath(); ctx.fill();

  // Body.
  const grad = ctx.createLinearGradient(0, -Hh / 2, 0, Hh / 2);
  grad.addColorStop(0, s.color);
  grad.addColorStop(0.62, s.color);
  grad.addColorStop(1, s.belly);
  ctx.fillStyle = grad;
  ctx.beginPath();
  ctx.moveTo(-L * 0.5, 0);
  ctx.quadraticCurveTo(-L * 0.28, -Hh * 0.58, L * 0.08, -Hh * 0.5);
  ctx.quadraticCurveTo(L * 0.36, -Hh * 0.36, L * 0.4, 0);
  ctx.quadraticCurveTo(L * 0.36, Hh * 0.36, L * 0.08, Hh * 0.5);
  ctx.quadraticCurveTo(-L * 0.28, Hh * 0.58, -L * 0.5, 0);
  ctx.closePath(); ctx.fill();

  // Dorsal fin + side fin.
  ctx.fillStyle = s.fin;
  ctx.beginPath();
  ctx.moveTo(-L * 0.05, -Hh * 0.46);
  ctx.quadraticCurveTo(L * 0.14, -Hh * 0.92, L * 0.3, -Hh * 0.4);
  ctx.closePath(); ctx.fill();
  ctx.beginPath();
  ctx.ellipse(-L * 0.08, Hh * 0.18, L * 0.13, Hh * 0.2, 0.7 + Math.sin(wiggle * 1.4) * 0.25, 0, Math.PI * 2);
  ctx.fill();

  // Species markings.
  if (s.id === "kakap" || s.id === "kerapu") {
    ctx.fillStyle = "rgba(255,255,255,0.28)";
    for (let i = 0; i < 4; i++) {
      ctx.beginPath();
      ctx.ellipse(-L * 0.22 + i * L * 0.16, (i % 2 ? -1 : 1) * Hh * 0.14, L * 0.045, Hh * 0.13, 0, 0, Math.PI * 2);
      ctx.fill();
    }
  }
  if (s.id === "tenggiri" || s.id === "tuna") {
    ctx.strokeStyle = "rgba(20,50,90,0.45)";
    ctx.lineWidth = Math.max(1.6, L * 0.02);
    for (let i = 0; i < 5; i++) {
      ctx.beginPath();
      ctx.moveTo(-L * 0.2 + i * L * 0.13, -Hh * 0.42);
      ctx.quadraticCurveTo(-L * 0.14 + i * L * 0.13, 0, -L * 0.2 + i * L * 0.13, Hh * 0.1);
      ctx.stroke();
    }
  }
  if (s.id === "arwana") {
    ctx.strokeStyle = "rgba(160,90,10,0.55)";
    ctx.lineWidth = Math.max(1.4, L * 0.016);
    for (let i = 0; i < 6; i++) {
      ctx.beginPath();
      ctx.arc(-L * 0.3 + i * L * 0.12, 0, Hh * 0.34, -1.1, 1.1);
      ctx.stroke();
    }
  }
  if (s.id === "pari") {
    ctx.fillStyle = "rgba(255,255,255,0.5)";
    for (const [ox, oy] of [[-0.2, -0.16], [0.02, 0.1], [0.18, -0.12], [-0.05, -0.28]]) {
      ctx.beginPath(); ctx.arc(ox * L, oy * Hh * 2, L * 0.035, 0, Math.PI * 2); ctx.fill();
    }
    // Long ray tail.
    ctx.strokeStyle = s.fin;
    ctx.lineWidth = Math.max(2, L * 0.03);
    ctx.beginPath();
    ctx.moveTo(L * 0.4, 0);
    ctx.quadraticCurveTo(L * 0.85, tailSwing, L * 1.25, tailSwing * 1.6 + Hh * 0.3);
    ctx.stroke();
  }

  // Gill curve, eye, mouth.
  ctx.strokeStyle = "rgba(0,0,0,0.28)";
  ctx.lineWidth = Math.max(1.6, L * 0.02);
  ctx.beginPath();
  ctx.arc(-L * 0.3, 0, Hh * 0.42, -1.15, 1.15);
  ctx.stroke();
  ctx.fillStyle = "#10222e";
  ctx.beginPath(); ctx.arc(-L * 0.36, -Hh * 0.14, Math.max(2.4, L * 0.045), 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = "#ffffff";
  ctx.beginPath(); ctx.arc(-L * 0.375, -Hh * 0.19, Math.max(1, L * 0.018), 0, Math.PI * 2); ctx.fill();
  ctx.strokeStyle = "rgba(0,0,0,0.4)";
  ctx.beginPath();
  ctx.arc(-L * 0.47, Hh * 0.08, L * 0.05, 0.4, 2.2);
  ctx.stroke();
  ctx.restore();
}

// Dark silhouette used for fish still deciding whether to bite.
export function drawFishShadow(ctx, x, y, size, facing, wiggle, alpha = 0.5) {
  ctx.save();
  ctx.translate(x, y);
  ctx.scale(facing, 1);
  ctx.globalAlpha = alpha;
  ctx.fillStyle = "#0b2c42";
  const L = size, Hh = size * 0.36;
  const tail = Math.sin(wiggle) * L * 0.09;
  ctx.beginPath();
  ctx.moveTo(-L * 0.5, 0);
  ctx.quadraticCurveTo(-L * 0.1, -Hh * 0.6, L * 0.36, -Hh * 0.3);
  ctx.lineTo(L * 0.62, -Hh * 0.66 + tail);
  ctx.lineTo(L * 0.55, tail * 0.4);
  ctx.lineTo(L * 0.62, Hh * 0.66 + tail);
  ctx.lineTo(L * 0.36, Hh * 0.3);
  ctx.quadraticCurveTo(-L * 0.1, Hh * 0.6, -L * 0.5, 0);
  ctx.closePath(); ctx.fill();
  ctx.restore();
}

export function drawPierAndFisher(ctx, spotIndex, rodBend, time, charging) {
  if (spotIndex === 2) {
    // Fishing boat hull instead of a pier.
    ctx.fillStyle = "#5a3a26";
    ctx.beginPath();
    ctx.moveTo(38, WATER_Y - 6);
    ctx.lineTo(330, WATER_Y - 6);
    ctx.quadraticCurveTo(300, WATER_Y + 44, 220, WATER_Y + 52);
    ctx.lineTo(96, WATER_Y + 52);
    ctx.quadraticCurveTo(52, WATER_Y + 34, 38, WATER_Y - 6);
    ctx.closePath(); ctx.fill();
    ctx.fillStyle = "#7a4e30";
    ctx.fillRect(38, WATER_Y - 22, 292, 18);
    ctx.fillStyle = "#3e2a1c";
    ctx.fillRect(70, WATER_Y - 64, 92, 44);
    ctx.fillStyle = "#ffd98a";
    ctx.fillRect(86, WATER_Y - 52, 26, 22);
    ctx.fillRect(124, WATER_Y - 52, 26, 22);
    ctx.strokeStyle = "#3e2a1c";
    ctx.lineWidth = 5;
    ctx.beginPath(); ctx.moveTo(196, WATER_Y - 20); ctx.lineTo(196, WATER_Y - 150); ctx.stroke();
    ctx.fillStyle = "#ffdf9e";
    ctx.beginPath(); ctx.arc(196, WATER_Y - 156, 7, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = "rgba(255,220,150,0.25)";
    ctx.beginPath(); ctx.arc(196, WATER_Y - 156, 24, 0, Math.PI * 2); ctx.fill();
  } else if (spotIndex === 1) {
    // Rocky outcrop.
    ctx.fillStyle = "#4a423e";
    ctx.beginPath();
    ctx.moveTo(0, H);
    ctx.lineTo(0, WATER_Y + 30);
    ctx.lineTo(90, WATER_Y - 34);
    ctx.lineTo(210, WATER_Y - 52);
    ctx.lineTo(330, WATER_Y - 8);
    ctx.lineTo(370, WATER_Y + 60);
    ctx.lineTo(330, H);
    ctx.closePath(); ctx.fill();
    ctx.fillStyle = "#5d534c";
    ctx.beginPath();
    ctx.moveTo(90, WATER_Y - 34); ctx.lineTo(210, WATER_Y - 52); ctx.lineTo(250, WATER_Y - 6); ctx.lineTo(140, WATER_Y + 6);
    ctx.closePath(); ctx.fill();
    ctx.strokeStyle = "rgba(255,255,255,0.65)";
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.moveTo(330, WATER_Y + 8 + Math.sin(time * 2) * 3);
    ctx.quadraticCurveTo(392, WATER_Y + 22, 440, WATER_Y + 6);
    ctx.stroke();
  } else {
    // Wooden pier on posts, string lights, crates and a bucket.
    ctx.fillStyle = "#4c3423";
    for (const px of [46, 138, 230, 316]) ctx.fillRect(px, PIER_Y + 8, 15, H - PIER_Y - 40);
    ctx.fillStyle = "#6e4a2f";
    ctx.fillRect(0, PIER_Y - 12, 352, 20);
    ctx.strokeStyle = "rgba(30,18,10,0.55)";
    ctx.lineWidth = 2;
    for (let x = 24; x < 352; x += 42) {
      ctx.beginPath(); ctx.moveTo(x, PIER_Y - 12); ctx.lineTo(x, PIER_Y + 8); ctx.stroke();
    }
    ctx.fillStyle = "#7d5636";
    ctx.fillRect(0, PIER_Y - 16, 352, 6);
    // Lamp posts with warm bulbs.
    for (const lx of [58, 322]) {
      ctx.fillStyle = "#3a2a1e";
      ctx.fillRect(lx, PIER_Y - 118, 7, 106);
      ctx.fillStyle = "#ffd98a";
      ctx.beginPath(); ctx.arc(lx + 3, PIER_Y - 126, 9, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = "rgba(255,214,140,0.28)";
      ctx.beginPath(); ctx.arc(lx + 3, PIER_Y - 126, 30, 0, Math.PI * 2); ctx.fill();
    }
    ctx.strokeStyle = "rgba(40,26,16,0.8)";
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(61, PIER_Y - 126);
    ctx.quadraticCurveTo(192, PIER_Y - 92, 325, PIER_Y - 126);
    ctx.stroke();
    for (let i = 1; i < 8; i++) {
      const t = i / 8;
      const bx = lerp(61, 325, t);
      const by = lerp(PIER_Y - 126, PIER_Y - 126, t) + Math.sin(t * Math.PI) * 30 + 8;
      ctx.fillStyle = ["#ffd98a", "#ff9d7a", "#9be3c0", "#8fc7ff"][i % 4];
      ctx.beginPath(); ctx.arc(bx, by, 5, 0, Math.PI * 2); ctx.fill();
    }
    // Crates + bucket of bait.
    ctx.fillStyle = "#8a623c";
    ctx.fillRect(36, PIER_Y - 54, 44, 40);
    ctx.fillRect(44, PIER_Y - 88, 36, 36);
    ctx.strokeStyle = "rgba(40,24,12,0.6)";
    ctx.strokeRect(36, PIER_Y - 54, 44, 40);
    ctx.strokeRect(44, PIER_Y - 88, 36, 36);
    ctx.fillStyle = "#2e7d8f";
    ctx.beginPath();
    ctx.moveTo(292, PIER_Y - 46); ctx.lineTo(330, PIER_Y - 46); ctx.lineTo(324, PIER_Y - 12); ctx.lineTo(298, PIER_Y - 12);
    ctx.closePath(); ctx.fill();
  }

  // The fisher: hat, jacket, seated stance, rod bending with the fight.
  const fx = spotIndex === 2 ? 252 : 238;
  const fy = spotIndex === 2 ? WATER_Y - 22 : spotIndex === 1 ? WATER_Y - 40 : PIER_Y - 14;
  const lean = charging ? -0.12 : rodBend * 0.16;
  ctx.save();
  ctx.translate(fx, fy);
  ctx.rotate(lean * 0.4);
  // Legs.
  ctx.strokeStyle = "#31435c";
  ctx.lineWidth = 13;
  ctx.lineCap = "round";
  ctx.beginPath(); ctx.moveTo(0, -52); ctx.lineTo(16, -18); ctx.lineTo(30, -2); ctx.stroke();
  ctx.beginPath(); ctx.moveTo(-2, -52); ctx.lineTo(-20, -24); ctx.lineTo(-30, -2); ctx.stroke();
  // Jacket torso.
  ctx.fillStyle = "#d96f32";
  ctx.beginPath();
  ctx.moveTo(-17, -108);
  ctx.quadraticCurveTo(20, -112, 22, -78);
  ctx.quadraticCurveTo(20, -50, 4, -46);
  ctx.lineTo(-14, -46);
  ctx.quadraticCurveTo(-22, -78, -17, -108);
  ctx.closePath(); ctx.fill();
  ctx.fillStyle = "#b9551f";
  ctx.fillRect(-16, -66, 36, 8);
  // Head + straw hat.
  ctx.fillStyle = "#e8b08a";
  ctx.beginPath(); ctx.arc(4, -126, 17, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = "#e9c46a";
  ctx.beginPath(); ctx.ellipse(4, -140, 34, 8, -0.08, 0, Math.PI * 2); ctx.fill();
  ctx.beginPath(); ctx.arc(4, -142, 18, Math.PI, 0); ctx.fill();
  ctx.fillStyle = "#c0392b";
  ctx.fillRect(-14, -146, 36, 6);
  // Arms reaching to the rod grip.
  ctx.strokeStyle = "#d96f32";
  ctx.lineWidth = 11;
  ctx.beginPath(); ctx.moveTo(10, -98); ctx.quadraticCurveTo(34, -88, 46, -72); ctx.stroke();
  ctx.beginPath(); ctx.moveTo(4, -92); ctx.quadraticCurveTo(24, -76, 34, -62); ctx.stroke();
  ctx.fillStyle = "#e8b08a";
  ctx.beginPath(); ctx.arc(47, -71, 7, 0, Math.PI * 2); ctx.fill();
  ctx.restore();

  // Rod: a tapered curve from the grip, tip pulled down by rodBend (0..1).
  const grip = { x: fx + 47, y: fy - 71 };
  const tipBase = { x: fx + 238, y: fy - 238 };
  const tip = { x: tipBase.x - rodBend * 54, y: tipBase.y + rodBend * 118 };
  ctx.strokeStyle = "#2c2118";
  ctx.lineWidth = 5;
  ctx.lineCap = "round";
  ctx.beginPath();
  ctx.moveTo(grip.x - 26, grip.y + 20);
  ctx.quadraticCurveTo(fx + 150, fy - 196 + rodBend * 46, tip.x, tip.y);
  ctx.stroke();
  ctx.strokeStyle = "rgba(255,255,255,0.35)";
  ctx.lineWidth = 1.6;
  ctx.beginPath();
  ctx.moveTo(grip.x - 20, grip.y + 16);
  ctx.quadraticCurveTo(fx + 150, fy - 200 + rodBend * 46, tip.x, tip.y);
  ctx.stroke();
  ctx.lineCap = "butt";
  // Reel spool.
  ctx.fillStyle = "#8a8f98";
  ctx.beginPath(); ctx.arc(grip.x + 8, grip.y + 12, 11, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = "#565b63";
  ctx.beginPath(); ctx.arc(grip.x + 8, grip.y + 12, 5, 0, Math.PI * 2); ctx.fill();
  return { grip, tip };
}

export function drawLine(ctx, tip, target, slack = 0.35, tensionGlow = 0) {
  const midX = (tip.x + target.x) / 2;
  const midY = Math.max(tip.y, target.y) + 30 + slack * 130;
  ctx.strokeStyle = tensionGlow > 0.72 ? "rgba(255,90,70,0.95)" : "rgba(245,250,255,0.85)";
  ctx.lineWidth = tensionGlow > 0.72 ? 2.6 : 1.8;
  ctx.beginPath();
  ctx.moveTo(tip.x, tip.y);
  ctx.quadraticCurveTo(midX, midY, target.x, target.y);
  ctx.stroke();
}

export function drawBobber(ctx, x, y, time, dipped = 0) {
  const bob = Math.sin(time * 2.6) * 3 + dipped * 12;
  // Ripples.
  ctx.strokeStyle = "rgba(255,255,255,0.5)";
  ctx.lineWidth = 2;
  for (let i = 0; i < 3; i++) {
    const r = 14 + ((time * 26 + i * 17) % 44);
    ctx.globalAlpha = 0.55 * (1 - r / 60);
    ctx.beginPath();
    ctx.ellipse(x, WATER_Y + 4, r, r * 0.26, 0, 0, Math.PI * 2);
    ctx.stroke();
  }
  ctx.globalAlpha = 1;
  ctx.save();
  ctx.translate(x, y + bob);
  ctx.fillStyle = "#e23b2e";
  ctx.beginPath(); ctx.arc(0, 0, 11, Math.PI, 0); ctx.fill();
  ctx.fillStyle = "#ffffff";
  ctx.beginPath(); ctx.arc(0, 0, 11, 0, Math.PI); ctx.fill();
  ctx.strokeStyle = "rgba(0,0,0,0.3)";
  ctx.lineWidth = 1.6;
  ctx.beginPath(); ctx.arc(0, 0, 11, 0, Math.PI * 2); ctx.stroke();
  ctx.fillStyle = "#ffd94d";
  ctx.fillRect(-2, -22, 4, 13);
  ctx.beginPath(); ctx.arc(0, -24, 4.5, 0, Math.PI * 2); ctx.fill();
  ctx.restore();
  // Leader line down to the hook.
  ctx.strokeStyle = "rgba(245,250,255,0.6)";
  ctx.lineWidth = 1.4;
  ctx.beginPath();
  ctx.moveTo(x, y + bob + 8);
  ctx.quadraticCurveTo(x + 8, y + 58, x + 2, y + 96);
  ctx.stroke();
  ctx.strokeStyle = "#dfe6ec";
  ctx.lineWidth = 2.4;
  ctx.beginPath();
  ctx.arc(x + 6, y + 102, 7, Math.PI * 0.2, Math.PI * 1.5);
  ctx.stroke();
}

export function panel(ctx, x, y, w, h, title) {
  ctx.fillStyle = "rgba(12,24,40,0.82)";
  ctx.strokeStyle = "rgba(255,214,150,0.55)";
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.roundRect(x, y, w, h, 14);
  ctx.fill(); ctx.stroke();
  if (title) {
    ctx.fillStyle = "#ffd98a";
    ctx.font = "800 19px system-ui, sans-serif";
    ctx.textAlign = "left";
    ctx.fillText(title, x + 16, y + 30);
  }
}

export function drawHud(ctx, state) {
  // Top-left: title + spot tabs.
  ctx.textAlign = "left";
  ctx.fillStyle = "rgba(10,20,36,0.72)";
  ctx.beginPath(); ctx.roundRect(16, 14, 430, 96, 14); ctx.fill();
  ctx.strokeStyle = "rgba(255,214,150,0.5)"; ctx.lineWidth = 2; ctx.stroke();
  ctx.fillStyle = "#ffe3ae";
  ctx.font = "900 30px system-ui, sans-serif";
  ctx.fillText("SENJA DI DERMAGA", 32, 50);
  ctx.fillStyle = "#cfe6f5";
  ctx.font = "600 15px system-ui, sans-serif";
  ctx.fillText("Dusk Pier — read the bite, fight the tension", 32, 74);
  SPOTS.forEach((spot, i) => {
    const x = 32 + i * 138;
    const active = state.spotIndex === i;
    ctx.fillStyle = active ? "#e8833a" : "rgba(255,255,255,0.14)";
    ctx.beginPath(); ctx.roundRect(x, 82, 128, 22, 7); ctx.fill();
    ctx.fillStyle = active ? "#fff7ea" : "#bcd6e8";
    ctx.font = "800 13px system-ui, sans-serif";
    ctx.fillText(`${spot.key}  ${spot.short}`, x + 12, 97);
  });

  // Top-right: clock, coins, catch count.
  const bw = 372;
  ctx.fillStyle = "rgba(10,20,36,0.72)";
  ctx.beginPath(); ctx.roundRect(W - bw - 16, 14, bw, 96, 14); ctx.fill();
  ctx.strokeStyle = "rgba(255,214,150,0.5)"; ctx.stroke();
  const hour = 6 + state.dayT * 13;
  const hh = Math.floor(hour);
  const mm = Math.floor((hour - hh) * 60);
  ctx.fillStyle = "#ffe3ae";
  ctx.font = "900 27px system-ui, sans-serif";
  ctx.fillText(`${String(hh).padStart(2, "0")}:${String(mm).padStart(2, "0")}`, W - bw, 50);
  ctx.font = "600 14px system-ui, sans-serif";
  ctx.fillStyle = "#cfe6f5";
  ctx.fillText(state.dayT > 0.8 ? "dusk bite!" : state.dayT > 0.55 ? "golden hour" : "day " + state.day, W - bw, 74);
  // Day progress bar.
  ctx.fillStyle = "rgba(255,255,255,0.16)";
  ctx.beginPath(); ctx.roundRect(W - bw, 84, 150, 10, 5); ctx.fill();
  const dg = ctx.createLinearGradient(W - bw, 0, W - bw + 150, 0);
  dg.addColorStop(0, "#7ec8f2"); dg.addColorStop(0.7, "#ffb35c"); dg.addColorStop(1, "#e2574c");
  ctx.fillStyle = dg;
  ctx.beginPath(); ctx.roundRect(W - bw, 84, Math.max(8, 150 * state.dayT), 10, 5); ctx.fill();

  ctx.textAlign = "right";
  ctx.fillStyle = "#ffd94d";
  ctx.font = "900 27px system-ui, sans-serif";
  ctx.fillText(`${state.coins} coins`, W - 34, 50);
  ctx.fillStyle = "#cfe6f5";
  ctx.font = "700 16px system-ui, sans-serif";
  ctx.fillText(`caught ${state.catchCount}  ·  basket ${state.basketValue}c`, W - 34, 76);
  ctx.font = "600 13px system-ui, sans-serif";
  ctx.fillStyle = "#9fc3da";
  ctx.fillText(`rod Lv${state.gear.rod} · line Lv${state.gear.line} · lure Lv${state.gear.lure}`, W - 34, 97);
  ctx.textAlign = "left";
}

export function drawCatchLog(ctx, state, x = 16, y = 470) {
  const rows = state.log.slice(-6).reverse();
  const h = 52 + Math.max(1, rows.length) * 34 + 34;
  panel(ctx, x, y, 318, h, "CATCH LOG — today's basket");
  ctx.font = "700 15px system-ui, sans-serif";
  if (!rows.length) {
    ctx.fillStyle = "#bcd6e8";
    ctx.fillText("Nothing yet. Cast far, watch", x + 16, y + 62);
    ctx.fillText("the bobber, strike on the !", x + 16, y + 84);
  }
  rows.forEach((entry, i) => {
    const ry = y + 58 + i * 34;
    drawFishShape(ctx, entry.species, x + 40, ry - 5, 52, 1, state.time * 6 + i, 1);
    ctx.fillStyle = "#f2f8fc";
    ctx.font = "700 15px system-ui, sans-serif";
    ctx.fillText(entry.species.name, x + 76, ry);
    ctx.fillStyle = RARITY_STYLE[entry.species.rarity].color;
    ctx.font = "800 11px system-ui, sans-serif";
    ctx.fillText(RARITY_STYLE[entry.species.rarity].label, x + 76, ry + 15);
    ctx.textAlign = "right";
    ctx.fillStyle = "#ffe3ae";
    ctx.font = "800 15px system-ui, sans-serif";
    ctx.fillText(`${entry.kg.toFixed(1)} kg · ${entry.coins}c`, x + 302, ry + 2);
    ctx.textAlign = "left";
  });
  ctx.fillStyle = "#ffd94d";
  ctx.font = "900 17px system-ui, sans-serif";
  ctx.fillText(`Basket worth ${state.basketValue} coins`, x + 16, y + h - 14);
}

export function drawTensionMeter(ctx, state) {
  const x = 392, y = H - 66, w = 560, h = 30;
  panel(ctx, x - 14, y - 44, w + 28, 96, null);
  ctx.fillStyle = "#ffe3ae";
  ctx.font = "900 17px system-ui, sans-serif";
  ctx.fillText(state.surging ? "SURGE — RELEASE THE REEL!" : "LINE TENSION", x, y - 16);
  ctx.textAlign = "right";
  ctx.fillStyle = "#cfe6f5";
  ctx.font = "700 15px system-ui, sans-serif";
  ctx.fillText(`fish ${Math.max(0, Math.round(state.fishDistance))} m out`, x + w, y - 16);
  ctx.textAlign = "left";
  ctx.fillStyle = "rgba(255,255,255,0.14)";
  ctx.beginPath(); ctx.roundRect(x, y, w, h, 9); ctx.fill();
  const cap = 100 + state.gear.line * 22;
  const frac = Math.min(1, state.tension / cap);
  const grad = ctx.createLinearGradient(x, 0, x + w, 0);
  grad.addColorStop(0, "#57d98a");
  grad.addColorStop(0.55, "#ffd94d");
  grad.addColorStop(0.82, "#ff8a3c");
  grad.addColorStop(1, "#e23b2e");
  ctx.fillStyle = grad;
  ctx.beginPath(); ctx.roundRect(x, y, Math.max(10, w * frac), h, 9); ctx.fill();
  // Danger zone hatch.
  ctx.strokeStyle = "rgba(226,59,46,0.9)";
  ctx.lineWidth = 2;
  for (let dx = w * 0.84; dx < w - 6; dx += 13) {
    ctx.beginPath(); ctx.moveTo(x + dx, y + h - 3); ctx.lineTo(x + dx + 8, y + 3); ctx.stroke();
  }
  ctx.fillStyle = "#ffffff";
  ctx.font = "900 16px system-ui, sans-serif";
  ctx.fillText(`${Math.round(state.tension)} / ${cap}`, x + 12, y + 21);
  ctx.textAlign = "right";
  ctx.font = "700 14px system-ui, sans-serif";
  ctx.fillText("hold SPACE / mouse to reel · let go on surges", x + w - 10, y + 21);
  ctx.textAlign = "left";
}

export function drawPowerMeter(ctx, state) {
  const x = 392, y = H - 66, w = 560, h = 30;
  panel(ctx, x - 14, y - 44, w + 28, 96, null);
  ctx.fillStyle = "#ffe3ae";
  ctx.font = "900 17px system-ui, sans-serif";
  ctx.fillText(`CAST POWER — aim with mouse / arrows, release to cast`, x, y - 16);
  ctx.fillStyle = "rgba(255,255,255,0.14)";
  ctx.beginPath(); ctx.roundRect(x, y, w, h, 9); ctx.fill();
  // Zone bands: near / mid / far.
  const bands = [[0, 0.34, "rgba(126,200,242,0.5)", "NEAR"], [0.34, 0.68, "rgba(87,217,138,0.5)", "MID"], [0.68, 1, "rgba(255,217,77,0.55)", "FAR DEEP"]];
  for (const [a, b, col, label] of bands) {
    ctx.fillStyle = col;
    ctx.fillRect(x + w * a, y, w * (b - a), h);
    ctx.fillStyle = "#10222e";
    ctx.font = "900 13px system-ui, sans-serif";
    ctx.fillText(label, x + w * a + 10, y + 20);
  }
  ctx.fillStyle = "#ffffff";
  const px = x + w * (state.power / 100);
  ctx.fillRect(px - 3, y - 6, 6, h + 12);
  ctx.beginPath();
  ctx.moveTo(px - 9, y - 14); ctx.lineTo(px + 9, y - 14); ctx.lineTo(px, y - 4);
  ctx.closePath(); ctx.fill();
}

export function drawBanner(ctx, text, sub, color = "#ffe3ae", y = 168) {
  ctx.textAlign = "center";
  ctx.font = "900 52px system-ui, sans-serif";
  ctx.lineWidth = 9;
  ctx.strokeStyle = "rgba(10,20,36,0.85)";
  ctx.strokeText(text, W / 2 + 90, y);
  ctx.fillStyle = color;
  ctx.fillText(text, W / 2 + 90, y);
  if (sub) {
    ctx.font = "700 21px system-ui, sans-serif";
    ctx.lineWidth = 6;
    ctx.strokeText(sub, W / 2 + 90, y + 36);
    ctx.fillStyle = "#eaf6ff";
    ctx.fillText(sub, W / 2 + 90, y + 36);
  }
  ctx.textAlign = "left";
}

export function drawCatchCard(ctx, entry, time) {
  const w = 520, h = 252;
  const x = W / 2 - w / 2 + 90, y = 196;
  panel(ctx, x, y, w, h, null);
  const pop = 1 + Math.sin(Math.min(1, time) * Math.PI) * 0.04;
  ctx.save();
  ctx.translate(x + w / 2, y + 96);
  ctx.scale(pop, pop);
  drawFishShape(ctx, entry.species, 0, 0, 300, 1, time * 7, 1);
  ctx.restore();
  ctx.textAlign = "center";
  ctx.fillStyle = RARITY_STYLE[entry.species.rarity].color;
  ctx.font = "900 16px system-ui, sans-serif";
  ctx.fillText((entry.trophy ? "TROPHY · " : "") + RARITY_STYLE[entry.species.rarity].label, x + w / 2, y + 34);
  ctx.fillStyle = "#ffffff";
  ctx.font = "900 36px system-ui, sans-serif";
  ctx.fillText(entry.species.name, x + w / 2, y + 178);
  ctx.fillStyle = "#ffd94d";
  ctx.font = "900 24px system-ui, sans-serif";
  ctx.fillText(`${entry.kg.toFixed(1)} kg  ·  worth ${entry.coins} coins`, x + w / 2, y + 214);
  ctx.textAlign = "left";
}

export function drawShop(ctx, state) {
  ctx.fillStyle = "rgba(6,12,24,0.62)";
  ctx.fillRect(0, 0, W, H);
  const w = 760, h = 560;
  const x = W / 2 - w / 2, y = 118;
  panel(ctx, x, y, w, h, null);
  ctx.textAlign = "center";
  ctx.fillStyle = "#ffe3ae";
  ctx.font = "900 38px system-ui, sans-serif";
  ctx.fillText(state.dayOver ? "PASAR SENJA — END OF DAY" : "PASAR SENJA — MARKET", W / 2, y + 54);
  ctx.fillStyle = "#cfe6f5";
  ctx.font = "600 17px system-ui, sans-serif";
  ctx.fillText("Sell the basket, upgrade the gear, fish a better tomorrow.", W / 2, y + 82);

  // Basket summary.
  ctx.fillStyle = "rgba(255,255,255,0.07)";
  ctx.beginPath(); ctx.roundRect(x + 36, y + 102, w - 72, 104, 12); ctx.fill();
  ctx.textAlign = "left";
  ctx.fillStyle = "#ffd94d";
  ctx.font = "900 22px system-ui, sans-serif";
  ctx.fillText(`Basket: ${state.basket.length} fish · ${state.basketValue} coins`, x + 56, y + 138);
  ctx.fillStyle = "#eaf6ff";
  ctx.font = "600 16px system-ui, sans-serif";
  const best = state.basket.reduce((a, b) => (!a || b.coins > a.coins ? b : a), null);
  ctx.fillText(best ? `Best catch: ${best.species.name} ${best.kg.toFixed(1)} kg (${best.coins}c)` : "Basket is empty — the sea kept its secrets today.", x + 56, y + 166);
  ctx.fillText(`Wallet: ${state.coins} coins   ·   Caught today: ${state.catchCount}   ·   Day ${state.day}`, x + 56, y + 192);
  ctx.textAlign = "right";
  ctx.fillStyle = state.basket.length ? "#57d98a" : "#5d7ea6";
  ctx.beginPath(); ctx.roundRect(x + w - 236, y + 122, 180, 48, 10); ctx.fill();
  ctx.fillStyle = "#0c1c2c";
  ctx.font = "900 19px system-ui, sans-serif";
  ctx.fillText("S  SELL ALL", x + w - 64, y + 153);
  ctx.textAlign = "left";

  // Gear rows.
  GEAR_TRACKS.forEach((track, i) => {
    const ry = y + 232 + i * 86;
    const lvl = state.gear[track.id];
    const maxed = lvl >= 3;
    const cost = maxed ? null : track.costs[lvl + 1];
    ctx.fillStyle = "rgba(255,255,255,0.07)";
    ctx.beginPath(); ctx.roundRect(x + 36, ry, w - 72, 72, 12); ctx.fill();
    ctx.fillStyle = "#ffffff";
    ctx.font = "900 20px system-ui, sans-serif";
    ctx.fillText(`${track.name}: ${track.levels[lvl]}`, x + 56, ry + 30);
    ctx.fillStyle = "#bcd6e8";
    ctx.font = "600 15px system-ui, sans-serif";
    ctx.fillText(maxed ? track.effect(lvl) + " · MAX" : `${track.effect(lvl)}  →  ${track.levels[lvl + 1]}: ${track.effect(lvl + 1)}`, x + 56, ry + 56);
    // Level pips.
    for (let p = 0; p < 4; p++) {
      ctx.fillStyle = p <= lvl ? "#ffd94d" : "rgba(255,255,255,0.18)";
      ctx.beginPath(); ctx.arc(x + 470 + p * 26, ry + 36, 9, 0, Math.PI * 2); ctx.fill();
    }
    ctx.textAlign = "right";
    ctx.fillStyle = maxed ? "#5d7ea6" : state.coins >= cost ? "#ffb35c" : "#7a5a4a";
    ctx.beginPath(); ctx.roundRect(x + w - 216, ry + 14, 160, 44, 10); ctx.fill();
    ctx.fillStyle = "#0c1c2c";
    ctx.font = "900 17px system-ui, sans-serif";
    ctx.fillText(maxed ? "MAXED" : `${track.key}  BUY ${cost}c`, x + w - 72, ry + 42);
    ctx.textAlign = "left";
  });

  ctx.textAlign = "center";
  ctx.fillStyle = "#ffe3ae";
  ctx.font = "800 19px system-ui, sans-serif";
  ctx.fillText(state.dayOver ? "ENTER — start day " + (state.day + 1) : "B / ESC — back to the pier", W / 2, y + h - 26);
  ctx.textAlign = "left";
}

export function drawHelpBar(ctx, state) {
  ctx.fillStyle = "rgba(10,20,36,0.66)";
  ctx.beginPath(); ctx.roundRect(16, H - 44, 742, 32, 9); ctx.fill();
  ctx.fillStyle = "#d9ecf8";
  ctx.font = "600 15px system-ui, sans-serif";
  const hints = {
    idle: "Hold SPACE / mouse: charge cast · mouse or ←→: aim · 1-3: spot · B: market · M: mute",
    charging: "Release to cast — far deep water holds the rare fish",
    waiting: "Watch the bobber… nibbles are lies. Strike only on the big !",
    bite: "STRIKE! Press SPACE / click NOW",
    fighting: "Hold to reel, RELEASE when it surges — red tension snaps the line",
    caught: "Into the basket it goes…",
    shop: "S: sell · R/L/U: buy gear · ENTER: next day",
  };
  ctx.fillText(hints[state.phase] || hints.idle, 30, H - 23);
}

export function drawZoneMarkers(ctx, spotIndex) {
  // Faint rings on the water naming the cast zones.
  const zones = [[560, "NEAR"], [800, "MID"], [1060, "FAR DEEP"]];
  ctx.textAlign = "center";
  for (const [zx, label] of zones) {
    ctx.strokeStyle = "rgba(255,255,255,0.35)";
    ctx.lineWidth = 2;
    ctx.setLineDash([8, 8]);
    ctx.beginPath();
    ctx.ellipse(zx, WATER_Y + 10, 108, 17, 0, 0, Math.PI * 2);
    ctx.stroke();
    ctx.setLineDash([]);
    ctx.fillStyle = "rgba(255,255,255,0.75)";
    ctx.font = "800 13px system-ui, sans-serif";
    ctx.fillText(label, zx, WATER_Y + 34);
  }
  ctx.textAlign = "left";
  void spotIndex;
}

export { ZONE_NAMES };
