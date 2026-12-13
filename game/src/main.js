// main.js — game state and rules for Senja di Dermaga (Dusk Pier).
// One job: the loop. Charge a cast, read nibbles vs the real bite, fight the
// tension meter, fill the basket, sell at the dusk market, upgrade gear.
// Drawing lives in render.js, species/gear data in fish.js, sound in audio.js.

import { SPECIES, SPOTS, makeRng, pickSpecies, rollCatch, zoneForDistance, ZONE_NAMES, GEAR_TRACKS } from "./fish.js";
import { ensureAudio, toggleMute, sfx } from "./audio.js";
import {
  W, H, WATER_Y, palette, drawSky, drawSea, drawPierAndFisher, drawLine, drawBobber,
  drawFishShape, drawFishShadow, drawHud, drawCatchLog, drawTensionMeter, drawPowerMeter,
  drawBanner, drawCatchCard, drawShop, drawHelpBar, drawZoneMarkers,
} from "./render.js";

const canvas = document.getElementById("game");
const ctx = canvas.getContext("2d");
canvas.width = W;
canvas.height = H;

const params = new URLSearchParams(location.search);
const shot = params.get("shot");
const rng = makeRng(Number(params.get("seed") || 20261213));

const DAY_SECONDS = 210; // one full day, morning to dusk

const state = {
  phase: "idle", // idle | charging | casting | waiting | bite | fighting | caught | shop
  time: 0,
  day: 1,
  dayT: 0.62,
  dayOver: false,
  spotIndex: 0,
  coins: 40,
  gear: { rod: 0, line: 0, lure: 0 },
  basket: [],
  log: [],
  catchCount: 0,
  aim: 0.55,          // 0 low arc .. 1 high arc
  power: 0,
  powerDir: 1,
  bobber: null,       // {x, y, vx, vy, landed}
  zone: 1,
  waitTimer: 0,
  nibbleTimer: 0,
  nibblesLeft: 0,
  biteTimer: 0,
  dipped: 0,
  shadows: [],
  hooked: null,       // {species, kg, coins, trophy}
  fishPos: { x: 900, y: 620 },
  fishDistance: 0,    // metres of line still out
  tension: 0,
  surging: false,
  surgeTimer: 0,
  surgeWarn: 0,
  slackTimer: 0,
  reeling: false,
  held: false,
  message: "",
  messageSub: "",
  messageTimer: 0,
  catchCardTimer: 0,
  lastCatch: null,
  particles: [],
  shake: 0,
  muted: false,
  frozen: false,
};

Object.defineProperty(state, "basketValue", {
  get() { return state.basket.reduce((sum, f) => sum + f.coins, 0); },
});

function say(text, sub = "", seconds = 2.4) {
  state.message = text;
  state.messageSub = sub;
  state.messageTimer = seconds;
}

function spawnSplash(x, y, count = 26, spread = 130) {
  for (let i = 0; i < count; i++) {
    state.particles.push({
      x, y,
      vx: (rng() - 0.5) * spread * 2,
      vy: -60 - rng() * 190,
      life: 0.5 + rng() * 0.55,
      r: 2 + rng() * 3.6,
    });
  }
}

function rodTipApprox() {
  const fx = state.spotIndex === 2 ? 252 : 238;
  const fy = state.spotIndex === 2 ? WATER_Y - 22 : state.spotIndex === 1 ? WATER_Y - 40 : 416;
  const bend = state.phase === "fighting" ? Math.min(1, state.tension / 110) : state.phase === "charging" ? 0.25 : 0.05;
  return { x: fx + 238 - bend * 54, y: fy - 238 + bend * 118 };
}

// ---------- casting ----------
function startCharge() {
  if (state.phase !== "idle") return;
  state.phase = "charging";
  state.power = 0;
  state.powerDir = 1;
}

function releaseCast() {
  if (state.phase !== "charging") return;
  const spot = SPOTS[state.spotIndex];
  const rodBonus = 1 + state.gear.rod * 0.12;
  const reach = (210 + (state.power / 100) * 640 + spot.castBonus) * rodBonus;
  const targetX = Math.min(W - 70, 330 + reach);
  const tip = rodTipApprox();
  const flight = 0.85 + state.aim * 0.55;
  state.bobber = {
    x: tip.x, y: tip.y,
    vx: (targetX - tip.x) / flight,
    vy: (WATER_Y - tip.y) / flight - 0.5 * 620 * flight,
    landed: false,
    targetX,
  };
  state.phase = "casting";
  sfx.castRelease();
}

function landBobber() {
  const b = state.bobber;
  b.landed = true;
  b.y = WATER_Y - 2;
  state.zone = zoneForDistance(b.x - 330);
  state.phase = "waiting";
  const spot = SPOTS[state.spotIndex];
  const lureSpeed = 1 + state.gear.lure * 0.2;
  state.waitTimer = (2.6 + rng() * 3.6) / (spot.biteSpeed * lureSpeed);
  state.nibblesLeft = 1 + Math.floor(rng() * 3);
  state.nibbleTimer = state.waitTimer * (0.35 + rng() * 0.3);
  state.shadows = [];
  const school = 3 + Math.floor(rng() * 3);
  for (let i = 0; i < school; i++) {
    state.shadows.push({
      x: b.x + 190 + rng() * 340,
      y: WATER_Y + 90 + rng() * 190,
      size: 56 + rng() * 66,
      speed: 26 + rng() * 40,
      phase: rng() * 9,
      bold: rng(),
    });
  }
  spawnSplash(b.x, WATER_Y, 20, 80);
  sfx.splash(false);
  say(ZONE_NAMES[state.zone], state.zone === 2 ? "deep water — something big may rise" : "bobber down, watch it", 1.6);
}

// ---------- bite and fight ----------
function startBite() {
  state.phase = "bite";
  state.biteTimer = 0.95;
  state.dipped = 1;
  spawnSplash(state.bobber.x, WATER_Y, 30, 110);
  sfx.bite();
}

function strike() {
  if (state.phase === "waiting") {
    // Striking at a nibble scares the school off.
    state.phase = "idle";
    state.bobber = null;
    state.shadows = [];
    say("TOO SOON!", "that was only a nibble — wait for the !", 2.2);
    sfx.escape();
    return;
  }
  if (state.phase !== "bite") return;
  const duskFactor = state.dayT > 0.78 ? 1 : state.dayT > 0.55 ? 0.4 : 0;
  const species = pickSpecies(rng, state.spotIndex, state.zone, state.gear.lure, duskFactor);
  state.hooked = rollCatch(rng, species);
  state.phase = "fighting";
  state.fishDistance = 14 + state.zone * 9 + rng() * 6;
  state.tension = 34;
  state.surging = false;
  state.surgeWarn = 0;
  state.surgeTimer = 1.6 + rng() * 1.6;
  state.slackTimer = 0;
  state.fishPos = { x: state.bobber.x, y: WATER_Y + 120 };
  state.shadows = [];
  spawnSplash(state.bobber.x, WATER_Y, 42, 150);
  sfx.hook();
  say("HOOKED!", "hold to reel — release when it surges", 1.8);
}

function loseFish(reason) {
  state.phase = "idle";
  state.bobber = null;
  state.hooked = null;
  state.tension = 0;
  if (reason === "snap") {
    say("LINE SNAPPED!", "red tension breaks line — upgrade Senar at the market", 2.8);
    sfx.snap();
    state.shake = 0.35;
  } else {
    say("IT GOT AWAY…", "keep some tension on, but never through a surge", 2.6);
    sfx.escape();
  }
}

function landFish() {
  const entry = state.hooked;
  state.basket.push(entry);
  state.log.push(entry);
  state.catchCount += 1;
  state.lastCatch = entry;
  state.catchCardTimer = 2.6;
  state.phase = "caught";
  state.bobber = null;
  spawnSplash(430, WATER_Y, 54, 170);
  sfx.splash(true);
  sfx.catchJingle(entry.species.rarity === "epic" || entry.species.rarity === "legendary");
  state.hooked = null;
  state.tension = 0;
}

function updateFight(dt) {
  const fight = state.hooked.species.fight * (0.7 + state.hooked.kg / 14);
  const cap = 100 + state.gear.line * 22;
  const reelSpeed = 3.4 * (1 + state.gear.rod * 0.18);

  // Surge cycle: a warning shudder, then the fish runs. Reeling through it spikes tension.
  state.surgeTimer -= dt;
  if (!state.surging && state.surgeTimer <= 0.55 && state.surgeTimer > 0) {
    if (state.surgeWarn === 0) sfx.surgeWarn();
    state.surgeWarn = 1;
  }
  if (!state.surging && state.surgeTimer <= 0) {
    state.surging = true;
    state.surgeTimer = 0.85 + rng() * 0.7;
    state.surgeWarn = 0;
    spawnSplash(state.fishPos.x, WATER_Y, 18, 90);
  } else if (state.surging && state.surgeTimer <= 0) {
    state.surging = false;
    state.surgeTimer = (1.7 + rng() * 1.9) / Math.min(1.8, fight);
  }

  if (state.reeling) {
    state.fishDistance -= reelSpeed * dt * (state.surging ? 0.25 : 1);
    state.tension += (state.surging ? 52 * fight : 17 * fight) * dt;
    state.slackTimer = 0;
    if (Math.random() < dt * 14) sfx.reelTick();
  } else {
    state.tension -= 34 * dt;
    if (state.surging) state.fishDistance += 2.6 * fight * dt;
    else state.fishDistance += 0.55 * fight * dt;
    if (state.tension < 8) {
      state.slackTimer += dt;
      if (state.slackTimer > 2.6) return loseFish("slack");
    } else state.slackTimer = 0;
  }
  state.tension = Math.max(0, state.tension);
  if (state.tension >= cap) return loseFish("snap");
  if (state.fishDistance > 46) return loseFish("run");
  if (state.fishDistance <= 1.2) return landFish();

  // Fish position: closer to the pier as distance falls, thrashing near the surface.
  const targetX = 400 + state.fishDistance * 19;
  state.fishPos.x += (targetX - state.fishPos.x) * Math.min(1, dt * 3.2);
  const surfacePull = state.fishDistance < 7 ? 46 : 128;
  state.fishPos.y = WATER_Y + surfacePull + Math.sin(state.time * 3.1) * 26 - (state.surging ? 34 : 0);
  if (state.fishPos.y < WATER_Y + 26 && Math.random() < dt * 7) {
    spawnSplash(state.fishPos.x, WATER_Y, 12, 80);
  }
}

// ---------- market ----------
function sellBasket() {
  if (!state.basket.length) { sfx.deny(); return; }
  const value = state.basketValue;
  state.coins += value;
  state.basket = [];
  say(`SOLD FOR ${value} COINS`, "the market loves a dusk basket", 2.2);
  sfx.coin();
}

function buyGear(trackId) {
  const track = GEAR_TRACKS.find((t) => t.id === trackId);
  const lvl = state.gear[trackId];
  if (lvl >= 3) { sfx.deny(); return; }
  const cost = track.costs[lvl + 1];
  if (state.coins < cost) { sfx.deny(); say("NOT ENOUGH COINS", "sell the basket first (S)", 1.8); return; }
  state.coins -= cost;
  state.gear[trackId] = lvl + 1;
  sfx.buy();
}

function nextDay() {
  state.day += 1;
  state.dayT = 0.04;
  state.dayOver = false;
  state.catchCount = 0;
  state.log = [];
  state.phase = "idle";
  say("DAY " + state.day, "morning light, hungry fish", 2.4);
}

// ---------- update ----------
function update(dt) {
  if (state.frozen) return;
  state.time += dt;
  if (state.messageTimer > 0) state.messageTimer -= dt;
  if (state.shake > 0) state.shake -= dt;
  state.dipped = Math.max(0, state.dipped - dt * 2.2);

  for (const p of state.particles) {
    p.life -= dt;
    p.x += p.vx * dt;
    p.y += p.vy * dt;
    p.vy += 620 * dt;
  }
  state.particles = state.particles.filter((p) => p.life > 0 && p.y < WATER_Y + 26);

  if (state.phase !== "shop" && !state.dayOver) {
    state.dayT += dt / DAY_SECONDS;
    if (state.dayT >= 1) {
      state.dayT = 1;
      state.dayOver = true;
      state.phase = "shop";
      state.bobber = null;
      state.hooked = null;
      say("DUSK — MARKET TIME", "", 3);
      sfx.dayEnd();
    }
  }

  if (state.phase === "charging") {
    state.power += state.powerDir * dt * 88;
    if (state.power >= 100) { state.power = 100; state.powerDir = -1; }
    if (state.power <= 0) { state.power = 0; state.powerDir = 1; }
    if (Math.random() < dt * 9) sfx.castCharge(state.power);
  }

  if (state.phase === "casting" && state.bobber) {
    const b = state.bobber;
    b.x += b.vx * dt;
    b.y += b.vy * dt;
    b.vy += 620 * dt;
    if (b.y >= WATER_Y - 2 && b.vy > 0) landBobber();
  }

  if (state.phase === "waiting") {
    // Shadows close in on the bobber; the boldest one will bite.
    for (const s of state.shadows) {
      const tx = state.bobber.x + 26;
      const ty = WATER_Y + 104;
      const dx = tx - s.x;
      s.x += Math.sign(dx) * Math.min(Math.abs(dx), s.speed * dt * (0.4 + s.bold));
      s.y += (ty + Math.sin(state.time * 1.7 + s.phase) * 22 - s.y) * dt * 0.8;
    }
    state.waitTimer -= dt;
    state.nibbleTimer -= dt;
    if (state.nibbleTimer <= 0 && state.nibblesLeft > 0 && state.waitTimer > 0.7) {
      state.nibblesLeft -= 1;
      state.dipped = 0.45;
      state.nibbleTimer = 0.8 + rng() * 1.1;
      spawnSplash(state.bobber.x, WATER_Y, 7, 42);
      sfx.nibble();
    }
    if (state.waitTimer <= 0) startBite();
  }

  if (state.phase === "bite") {
    state.biteTimer -= dt;
    state.dipped = 1;
    if (state.biteTimer <= 0) {
      state.phase = "idle";
      state.bobber = null;
      state.shadows = [];
      say("MISSED IT!", "strike the instant the ! appears", 2.2);
      sfx.escape();
    }
  }

  if (state.phase === "fighting") updateFight(dt);

  if (state.phase === "caught") {
    state.catchCardTimer -= dt;
    if (state.catchCardTimer <= 0) state.phase = "idle";
  }
}

// ---------- draw ----------
function draw() {
  const pal = palette(state.dayT);
  ctx.save();
  if (state.shake > 0) {
    ctx.translate((Math.random() - 0.5) * 14 * state.shake * 3, (Math.random() - 0.5) * 10 * state.shake * 3);
  }
  drawSky(ctx, pal, state.dayT, state.time);
  drawSea(ctx, pal, state.time, state.spotIndex);
  if (state.phase === "idle" || state.phase === "charging") drawZoneMarkers(ctx, state.spotIndex);

  // Ambient school drifting deep, so the water always feels alive.
  for (let i = 0; i < 5; i++) {
    const ax = ((state.time * (12 + i * 4) + i * 280) % (W + 240)) - 120;
    const ay = WATER_Y + 196 + (i % 3) * 52 + Math.sin(state.time * 1.4 + i * 2) * 12;
    drawFishShadow(ctx, ax, ay, 44 + (i % 3) * 14, 1, state.time * 5 + i, 0.3);
  }

  const bend = state.phase === "fighting" ? Math.min(1, state.tension / 105)
    : state.phase === "charging" ? 0.3 + state.power / 260
    : state.phase === "bite" ? 0.55 : 0.06;
  const { tip } = drawPierAndFisher(ctx, state.spotIndex, bend, state.time, state.phase === "charging");

  // Aim guide while idle/charging: dotted arc preview.
  if (state.phase === "idle" || state.phase === "charging") {
    const power = state.phase === "charging" ? state.power : 46;
    const spot = SPOTS[state.spotIndex];
    const reach = (210 + (power / 100) * 640 + spot.castBonus) * (1 + state.gear.rod * 0.12);
    const tx = Math.min(W - 70, 330 + reach);
    ctx.strokeStyle = "rgba(255,255,255,0.55)";
    ctx.lineWidth = 2.4;
    ctx.setLineDash([3, 11]);
    ctx.beginPath();
    ctx.moveTo(tip.x, tip.y);
    ctx.quadraticCurveTo((tip.x + tx) / 2, Math.min(tip.y, WATER_Y) - 130 - state.aim * 150, tx, WATER_Y);
    ctx.stroke();
    ctx.setLineDash([]);
    ctx.strokeStyle = "rgba(255,217,77,0.9)";
    ctx.beginPath();
    ctx.ellipse(tx, WATER_Y + 6, 30, 8, 0, 0, Math.PI * 2);
    ctx.stroke();
  }

  // Shadows deciding, then the hooked fish itself on the line.
  for (const s of state.shadows) {
    // Head toward the bobber: a shadow approaching from the right faces left.
    drawFishShadow(ctx, s.x, s.y, s.size, s.x > state.bobber.x ? 1 : -1, state.time * 6 + s.phase, 0.62);
  }

  if (state.bobber && state.phase !== "fighting") {
    drawLine(ctx, tip, { x: state.bobber.x, y: state.bobber.y - 16 }, state.phase === "casting" ? 0.12 : 0.4, 0);
    if (state.phase === "casting") {
      ctx.fillStyle = "#e23b2e";
      ctx.beginPath(); ctx.arc(state.bobber.x, state.bobber.y, 9, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = "#ffffff";
      ctx.beginPath(); ctx.arc(state.bobber.x, state.bobber.y + 3, 6, 0, Math.PI); ctx.fill();
    } else {
      drawBobber(ctx, state.bobber.x, state.bobber.y, state.time, state.dipped);
    }
  }

  if (state.phase === "fighting" && state.hooked) {
    const size = 92 + Math.min(150, state.hooked.kg * 17);
    const leap = state.fishPos.y < WATER_Y + 40;
    drawLine(ctx, tip, { x: state.fishPos.x - size * 0.42, y: state.fishPos.y - 6 },
      state.reeling ? 0.05 : 0.3, state.tension / (100 + state.gear.line * 22));
    // Head toward the pier, tail kicking away: the fish is being pulled in.
    drawFishShape(ctx, state.hooked.species, state.fishPos.x, state.fishPos.y, size, 1,
      state.time * (state.surging ? 15 : 9), 1);
    if (leap) spawnSplashThrottled(state.fishPos.x);
    // Name tag on the fish so the fight reads at a glance.
    ctx.textAlign = "center";
    ctx.font = "900 19px system-ui, sans-serif";
    ctx.lineWidth = 5;
    ctx.strokeStyle = "rgba(10,20,36,0.85)";
    const label = `${state.hooked.species.name} · ${state.hooked.kg.toFixed(1)} kg`;
    ctx.strokeText(label, state.fishPos.x, state.fishPos.y - size * 0.42 - 14);
    ctx.fillStyle = "#ffffff";
    ctx.fillText(label, state.fishPos.x, state.fishPos.y - size * 0.42 - 14);
    ctx.textAlign = "left";
  }

  // Splash particles.
  ctx.fillStyle = "rgba(235,250,255,0.92)";
  for (const p of state.particles) {
    ctx.globalAlpha = Math.min(1, p.life * 2);
    ctx.beginPath(); ctx.arc(p.x, p.y, p.r, 0, Math.PI * 2); ctx.fill();
  }
  ctx.globalAlpha = 1;

  drawHud(ctx, state);
  if (state.phase !== "shop") drawCatchLog(ctx, state);
  // The power/tension meters carry their own instructions; the help bar would
  // sit underneath them, so it steps aside during charge and fight.
  if (state.phase !== "charging" && state.phase !== "fighting") drawHelpBar(ctx, state);

  if (state.phase === "charging") drawPowerMeter(ctx, state);
  if (state.phase === "fighting") drawTensionMeter(ctx, state);

  if (state.phase === "bite") {
    const bx = state.bobber.x;
    const pulse = 1 + Math.sin(state.time * 22) * 0.14;
    ctx.save();
    ctx.translate(bx, WATER_Y - 96);
    ctx.scale(pulse, pulse);
    ctx.fillStyle = "#e23b2e";
    ctx.beginPath(); ctx.arc(0, 0, 40, 0, Math.PI * 2); ctx.fill();
    ctx.strokeStyle = "#ffffff"; ctx.lineWidth = 5; ctx.stroke();
    ctx.fillStyle = "#ffffff";
    ctx.font = "900 56px system-ui, sans-serif";
    ctx.textAlign = "center";
    ctx.fillText("!", 0, 20);
    ctx.restore();
    ctx.textAlign = "left";
    drawBanner(ctx, "BITE!", "STRIKE NOW — SPACE or click", "#ffdf6b", 150);
  } else if (state.surging && state.phase === "fighting") {
    drawBanner(ctx, "SURGE!", "release the reel or the line snaps", "#ff8a6b", 150);
  } else if (state.messageTimer > 0 && state.message) {
    drawBanner(ctx, state.message, state.messageSub, "#ffe3ae", 150);
  }

  if (state.phase === "caught" && state.lastCatch) {
    drawCatchCard(ctx, state.lastCatch, 2.6 - state.catchCardTimer);
  }
  if (state.phase === "shop") drawShop(ctx, state);
  ctx.restore();
}

let lastSplashAt = 0;
function spawnSplashThrottled(x) {
  if (state.time - lastSplashAt < 0.22) return;
  lastSplashAt = state.time;
  spawnSplash(x, WATER_Y, 10, 90);
}

// ---------- input ----------
function pressAction() {
  ensureAudio();
  if (state.phase === "idle") startCharge();
  else if (state.phase === "waiting" || state.phase === "bite") strike();
  else if (state.phase === "fighting") state.reeling = true;
  state.held = true;
}

function releaseAction() {
  state.held = false;
  if (state.phase === "charging") releaseCast();
  state.reeling = false;
}

window.addEventListener("keydown", (e) => {
  if (e.repeat) return;
  const key = e.key.toLowerCase();
  if (key === " " || key === "arrowup") { e.preventDefault(); pressAction(); return; }
  if (key === "arrowleft") state.aim = Math.max(0, state.aim - 0.12);
  if (key === "arrowright") state.aim = Math.min(1, state.aim + 0.12);
  if (key === "m") { ensureAudio(); state.muted = toggleMute(); say(state.muted ? "MUTED" : "SOUND ON", "", 1.2); }
  if (["1", "2", "3"].includes(key) && state.phase === "idle") {
    state.spotIndex = Number(key) - 1;
    ensureAudio(); sfx.uiClick();
    say(SPOTS[state.spotIndex].name.toUpperCase(), SPOTS[state.spotIndex].blurb, 2.2);
  }
  if (key === "b" && state.phase === "idle") { state.phase = "shop"; ensureAudio(); sfx.uiClick(); }
  else if ((key === "b" || key === "escape") && state.phase === "shop" && !state.dayOver) state.phase = "idle";
  if (state.phase === "shop") {
    if (key === "s") sellBasket();
    if (key === "r") buyGear("rod");
    if (key === "l") buyGear("line");
    if (key === "u") buyGear("lure");
    if (key === "enter" && state.dayOver) nextDay();
  }
});
window.addEventListener("keyup", (e) => {
  if (e.key === " " || e.key === "ArrowUp") releaseAction();
});
canvas.addEventListener("pointerdown", (e) => {
  const rect = canvas.getBoundingClientRect();
  state.aim = Math.min(1, Math.max(0, 1 - (e.clientY - rect.top) / rect.height));
  pressAction();
});
window.addEventListener("pointerup", releaseAction);
canvas.addEventListener("pointermove", (e) => {
  const rect = canvas.getBoundingClientRect();
  if (state.phase === "idle" || state.phase === "charging") {
    state.aim = Math.min(1, Math.max(0, 1.15 - (e.clientY - rect.top) / rect.height));
  }
});

// ---------- deterministic screenshot scenes (?shot=cover|bite|catch|shop) ----------
function seedBasket() {
  const picks = [SPECIES[2], SPECIES[4], SPECIES[1], SPECIES[6]];
  const weights = [2.4, 4.1, 0.9, 5.6];
  state.basket = picks.map((species, i) => ({
    species, kg: weights[i],
    coins: Math.round(weights[i] * species.coinsPerKg),
    trophy: i === 3,
  }));
  state.log = [...state.basket];
  state.catchCount = 7;
  state.coins = 186;
  state.gear = { rod: 1, line: 1, lure: 1 };
}

function setupShot(name) {
  state.frozen = true;
  state.time = 14.35;
  seedBasket();
  if (name === "cover") {
    // Golden-hour fight: a tuna leaping on a taut line, log + counters visible.
    state.dayT = 0.88;
    state.phase = "fighting";
    state.hooked = { species: SPECIES[5], kg: 7.8, coins: 749, trophy: true };
    state.fishPos = { x: 872, y: WATER_Y - 6 };
    state.fishDistance = 9;
    state.tension = 68;
    state.reeling = true;
    state.surging = false;
    say("HOOKED!", "hold to reel — release when it surges", 99);
    state.messageTimer = 99;
    for (let i = 0; i < 40; i++) {
      state.particles.push({ x: 872 + (rng() - 0.5) * 190, y: WATER_Y - rng() * 96, vx: 0, vy: 0, life: 9, r: 2 + rng() * 4 });
    }
  } else if (name === "bite") {
    state.dayT = 0.66;
    state.spotIndex = 1;
    state.phase = "bite";
    state.bobber = { x: 838, y: WATER_Y - 2, landed: true };
    state.dipped = 1;
    state.shadows = [
      { x: 884, y: WATER_Y + 104, size: 108, speed: 0, phase: 1, bold: 1 },
      { x: 1010, y: WATER_Y + 168, size: 76, speed: 0, phase: 3, bold: 0.5 },
      { x: 716, y: WATER_Y + 196, size: 62, speed: 0, phase: 5, bold: 0.3 },
    ];
    for (let i = 0; i < 26; i++) {
      state.particles.push({ x: 838 + (rng() - 0.5) * 130, y: WATER_Y - rng() * 70, vx: 0, vy: 0, life: 9, r: 2 + rng() * 3.4 });
    }
  } else if (name === "catch") {
    state.dayT = 0.93;
    state.phase = "caught";
    state.lastCatch = { species: SPECIES[7], kg: 3.2, coins: 1088, trophy: true };
    state.catchCardTimer = 2.2;
    state.basket.push(state.lastCatch);
    state.log.push(state.lastCatch);
    state.catchCount = 8;
    for (let i = 0; i < 34; i++) {
      state.particles.push({ x: 430 + (rng() - 0.5) * 220, y: WATER_Y - rng() * 110, vx: 0, vy: 0, life: 9, r: 2 + rng() * 4 });
    }
  } else if (name === "shop") {
    state.dayT = 0.97;
    state.phase = "shop";
    state.dayOver = true;
  }
}

if (shot) setupShot(shot);

// ---------- loop ----------
let lastTs = performance.now();
function frame(ts) {
  const dt = Math.min(0.05, (ts - lastTs) / 1000);
  lastTs = ts;
  update(dt);
  draw();
  requestAnimationFrame(frame);
}
requestAnimationFrame(frame);

// Small handle for automated checks; harmless in play.
window.__senja = { state, SPECIES, SPOTS };
