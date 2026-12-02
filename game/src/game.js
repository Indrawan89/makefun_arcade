// Meteor Mail — the rules. Pure state + functions: no DOM here, so the
// self-test and the screenshot stager play the exact same rules a player does.
// You are Pip, a courier ship. Shoot the meteors, catch the star parcels,
// and never let a rock touch your hull. Near misses pay: a graze feeds combo.
import { makeRng, range, intRange, pick } from './random.js';
import { sfx } from './audio.js';

export const VIEW_W = 1280;
export const VIEW_H = 720;
export const SHIP_Y = 620;
export const SHIP_R = 16;
export const MAX_LIVES = 3;
export const COMBO_WINDOW = 2.5;
export const COMBO_MAX = 5;

const METEOR_COLORS = ['#8d7d6b', '#a08a70', '#7a6a58', '#b09a80'];

/** Fresh game: title screen, ship parked, sky already busy. */
export function createGame(seed) {
  const rng = makeRng(seed || 1);
  const game = {
    seed: seed || 1,
    rng,
    screen: 'title', // 'title' | 'play' | 'over'
    time: 0,
    score: 0,
    best: 0,
    lives: MAX_LIVES,
    wave: 1,
    combo: 0,
    comboTimer: 0,
    ship: { x: VIEW_W / 2, y: SHIP_Y, vx: 0, invuln: 0, tilt: 0 },
    bolts: [],
    meteors: [],
    parcels: [],
    particles: [],
    popups: [],
    keys: new Set(),
    mouse: { x: VIEW_W / 2, y: SHIP_Y, down: false },
    fireCooldown: 0,
    spawnTimer: 0.4,
    parcelTimer: 1.6,
    waveKills: 0,
    waveTarget: 8,
    wavePause: 0,
    toast: '',
    toastTimer: 0,
    banner: '',
    bannerTimer: 0,
    shake: 0,
    flash: 0,
    paused: false,
    frozenT: 0,
    stats: { shots: 0, hits: 0, grazes: 0, parcels: 0, waves: 0 },
    stars: [],
    nebulae: [],
  };
  for (let i = 0; i < 90; i += 1) {
    game.stars.push({ x: rng() * VIEW_W, y: rng() * VIEW_H, r: range(rng, 0.6, 2.2), layer: intRange(rng, 1, 3), phase: rng() * Math.PI * 2 });
  }
  for (let i = 0; i < 5; i += 1) {
    game.nebulae.push({ x: rng() * VIEW_W, y: rng() * VIEW_H * 0.7, r: range(rng, 140, 260), hue: pick(rng, ['#1d2f6e', '#3d1d5e', '#0f3d4d', '#4d1d3d']) });
  }
  // A few meteors already drifting on the title screen, for a lively backdrop.
  for (let i = 0; i < 5; i += 1) spawnMeteor(game, { y: range(rng, -40, 300), ambient: true });
  return game;
}

/** Start (or restart) a run: fresh ship, wave 1, score 0. */
export function startGame(game) {
  const seed = game.seed;
  const fresh = createGame(seed);
  fresh.screen = 'play';
  fresh.best = game.best;
  fresh.stars = game.stars;
  fresh.nebulae = game.nebulae;
  Object.assign(game, fresh);
  game.rng = makeRng(seed + game.stats.waves);
  setToast(game, 'Arrows / WASD to fly — SPACE or CLICK to shoot!', 4);
  sfx.click();
}

export function setToast(game, text, seconds) {
  game.toast = text;
  game.toastTimer = seconds;
}

export function setBanner(game, text, seconds) {
  game.banner = text;
  game.bannerTimer = seconds;
}

export function addPopup(game, x, y, text, color, size) {
  game.popups.push({ x, y, text, color: color || '#ffffff', size: size || 26, life: 1.1, maxLife: 1.1 });
}

export function addBurst(game, x, y, color, count, speed) {
  for (let i = 0; i < count; i += 1) {
    const a = game.rng() * Math.PI * 2;
    const v = range(game.rng, speed * 0.3, speed);
    game.particles.push({ x, y, vx: Math.cos(a) * v, vy: Math.sin(a) * v, r: range(game.rng, 2, 5), color, life: range(game.rng, 0.35, 0.8), maxLife: 0.8 });
  }
}

/** Combo multiplier: 1 + combo, capped at COMBO_MAX. */
export function comboMult(game) {
  return Math.min(COMBO_MAX, 1 + game.combo);
}

function bumpCombo(game) {
  game.combo = Math.min(COMBO_MAX - 1, game.combo + 1);
  game.comboTimer = COMBO_WINDOW;
}

/** Spawn one meteor at the top (or at a given spot for tests/staging). */
export function spawnMeteor(game, opts) {
  const o = opts || {};
  const big = o.big !== undefined ? o.big : game.rng() < 0.22 + game.wave * 0.01;
  const r = big ? range(game.rng, 26, 34) : range(game.rng, 13, 22);
  const speed = (o.ambient ? 55 : 95 + game.wave * 16) * range(game.rng, 0.85, 1.25);
  const meteor = {
    x: o.x !== undefined ? o.x : range(game.rng, 40, VIEW_W - 40),
    y: o.y !== undefined ? o.y : -40,
    vx: range(game.rng, -42, 42),
    vy: speed,
    r,
    big,
    rot: game.rng() * Math.PI * 2,
    spin: range(game.rng, -1.2, 1.2),
    color: pick(game.rng, METEOR_COLORS),
    craters: [0, 1, 2].map(() => ({ a: game.rng() * Math.PI * 2, d: game.rng() * r * 0.45, cr: range(game.rng, 2, Math.max(3, r * 0.22)) })),
    grazed: false,
    seed: game.rng(),
  };
  game.meteors.push(meteor);
  return meteor;
}

/** Spawn one star parcel drifting down. */
export function spawnParcel(game, opts) {
  const o = opts || {};
  const parcel = {
    x: o.x !== undefined ? o.x : range(game.rng, 50, VIEW_W - 50),
    y: o.y !== undefined ? o.y : -30,
    vy: range(game.rng, 55, 80),
    sway: range(game.rng, 0.5, 1.4),
    phase: game.rng() * Math.PI * 2,
    r: 15,
    taken: false,
  };
  game.parcels.push(parcel);
  return parcel;
}

/** Fire one bolt from the ship's nose. */
export function fireBolt(game) {
  if (game.screen !== 'play' || game.fireCooldown > 0) return false;
  game.fireCooldown = 0.16;
  game.bolts.push({ x: game.ship.x, y: game.ship.y - 24, vy: -740, r: 5 });
  game.stats.shots += 1;
  sfx.shoot();
  return true;
}

/** Points for a meteor kill, before the combo multiplier. */
function meteorValue(meteor) {
  return meteor.big ? 50 : 25;
}

/** Destroy a meteor: score, maybe split a big one, count toward the wave. */
function destroyMeteor(game, meteor, byBolt) {
  const idx = game.meteors.indexOf(meteor);
  if (idx === -1) return;
  game.meteors.splice(idx, 1);
  const gained = meteorValue(meteor) * comboMult(game);
  game.score += gained;
  addPopup(game, meteor.x, meteor.y, `+${gained}`, '#7ee7ff', meteor.big ? 30 : 24);
  addBurst(game, meteor.x, meteor.y, '#ffb35c', meteor.big ? 22 : 12, meteor.big ? 260 : 190);
  sfx.boom();
  game.stats.hits += 1;
  if (byBolt) bumpCombo(game);
  if (meteor.big) {
    for (let i = 0; i < 2; i += 1) {
      const small = spawnMeteor(game, { x: meteor.x + (i === 0 ? -18 : 18), y: meteor.y, big: false });
      small.vy = meteor.vy * 0.9;
      small.vx = i === 0 ? -70 : 70;
    }
  }
  game.waveKills += 1;
  if (game.waveKills >= game.waveTarget && game.screen === 'play') clearWave(game);
}

/** Wave cleared: bonus, banner, next wave harder. */
function clearWave(game) {
  const bonus = 100 * game.wave;
  game.score += bonus;
  game.wave += 1;
  game.stats.waves += 1;
  game.waveKills = 0;
  game.waveTarget = 8 + game.wave * 2;
  game.wavePause = 1.2;
  setBanner(game, `WAVE ${game.wave} — FASTER!  +${bonus}`, 2.2);
  addPopup(game, VIEW_W / 2, 300, `WAVE BONUS +${bonus}`, '#ffd23e', 40);
  sfx.wave();
}

/** The ship is hit: lose a life, or the run ends. */
function hitShip(game, meteor) {
  const idx = game.meteors.indexOf(meteor);
  if (idx !== -1) game.meteors.splice(idx, 1);
  game.lives -= 1;
  game.combo = 0;
  game.comboTimer = 0;
  game.ship.invuln = 2;
  game.shake = 14;
  game.flash = 0.45;
  addBurst(game, game.ship.x, game.ship.y, '#ff5c5c', 26, 300);
  addBurst(game, game.ship.x, game.ship.y, '#ffd23e', 14, 200);
  sfx.hurt();
  if (game.lives <= 0) {
    gameOver(game);
  } else {
    setToast(game, `Hit by a meteor! ${game.lives} ${game.lives === 1 ? 'life' : 'lives'} left`, 2.5);
  }
}

/** End of the run: final score on screen, best kept. */
function gameOver(game) {
  game.screen = 'over';
  game.best = Math.max(game.best, game.score);
  addBurst(game, game.ship.x, game.ship.y, '#ff8c5c', 40, 340);
  sfx.over();
}

/** One simulation step: input, movement, spawns, collisions, timers. */
export function update(game, dt) {
  if (game.paused || game.screen === 'over' && game.overSettled) return;
  game.time += dt;
  const ship = game.ship;

  // Timers.
  if (ship.invuln > 0) ship.invuln -= dt;
  if (game.fireCooldown > 0) game.fireCooldown -= dt;
  if (game.comboTimer > 0) {
    game.comboTimer -= dt;
    if (game.comboTimer <= 0) game.combo = 0;
  }
  if (game.toastTimer > 0) game.toastTimer -= dt;
  if (game.bannerTimer > 0) game.bannerTimer -= dt;
  if (game.shake > 0) game.shake = Math.max(0, game.shake - dt * 30);
  if (game.flash > 0) game.flash = Math.max(0, game.flash - dt * 1.4);
  if (game.wavePause > 0) game.wavePause -= dt;

  // Particles and popups always animate.
  for (let i = game.particles.length - 1; i >= 0; i -= 1) {
    const p = game.particles[i];
    p.x += p.vx * dt;
    p.y += p.vy * dt;
    p.vx *= 0.98;
    p.vy *= 0.98;
    p.life -= dt;
    if (p.life <= 0) game.particles.splice(i, 1);
  }
  for (let i = game.popups.length - 1; i >= 0; i -= 1) {
    const p = game.popups[i];
    p.y -= 34 * dt;
    p.life -= dt;
    if (p.life <= 0) game.popups.splice(i, 1);
  }

  if (game.screen !== 'play') {
    // Title / game-over: meteors keep drifting for a lively backdrop.
    for (const m of game.meteors) {
      m.y += m.vy * 0.5 * dt;
      m.x += m.vx * 0.3 * dt;
      m.rot += m.spin * dt;
      if (m.y > VIEW_H + 50) { m.y = -50; m.x = range(game.rng, 40, VIEW_W - 40); }
    }
    return;
  }

  // --- Ship movement: keyboard, or mouse while held. ---
  const speed = 430;
  let mx = 0;
  let my = 0;
  if (game.keys.has('ArrowLeft') || game.keys.has('KeyA')) mx -= 1;
  if (game.keys.has('ArrowRight') || game.keys.has('KeyD')) mx += 1;
  if (game.keys.has('ArrowUp') || game.keys.has('KeyW')) my -= 1;
  if (game.keys.has('ArrowDown') || game.keys.has('KeyS')) my += 1;
  if (mx !== 0 || my !== 0) {
    const len = Math.hypot(mx, my);
    ship.x += (mx / len) * speed * dt;
    ship.y += (my / len) * speed * dt;
    ship.tilt = mx * 0.22;
  } else if (game.mouse.down) {
    const dx = game.mouse.x - ship.x;
    const dy = game.mouse.y - ship.y;
    const d = Math.hypot(dx, dy);
    if (d > 4) {
      const step = Math.min(d, speed * 1.25 * dt);
      ship.x += (dx / d) * step;
      ship.y += (dy / d) * step;
      ship.tilt = Math.max(-0.3, Math.min(0.3, (dx / d) * 0.3));
    }
  } else {
    ship.tilt *= 0.85;
  }
  ship.x = Math.max(36, Math.min(VIEW_W - 36, ship.x));
  ship.y = Math.max(130, Math.min(VIEW_H - 40, ship.y));

  // --- Firing: Space or held mouse. ---
  if (game.keys.has('Space') || game.mouse.down) fireBolt(game);

  // --- Spawns. ---
  if (game.wavePause <= 0) {
    game.spawnTimer -= dt;
    if (game.spawnTimer <= 0) {
      spawnMeteor(game);
      game.spawnTimer = Math.max(0.28, 0.85 - game.wave * 0.06) * range(game.rng, 0.7, 1.3);
    }
  }
  game.parcelTimer -= dt;
  if (game.parcelTimer <= 0) {
    spawnParcel(game);
    game.parcelTimer = range(game.rng, 1.8, 2.8);
  }

  // --- Bolts. ---
  for (let i = game.bolts.length - 1; i >= 0; i -= 1) {
    const b = game.bolts[i];
    b.y += b.vy * dt;
    if (b.y < -20) { game.bolts.splice(i, 1); continue; }
    let hit = null;
    for (const m of game.meteors) {
      const dx = b.x - m.x;
      const dy = b.y - m.y;
      if (dx * dx + dy * dy < (m.r + b.r) * (m.r + b.r)) { hit = m; break; }
    }
    if (hit) {
      game.bolts.splice(i, 1);
      destroyMeteor(game, hit, true);
    }
  }

  // --- Meteors: drift, spin, graze, collide. ---
  for (let i = game.meteors.length - 1; i >= 0; i -= 1) {
    const m = game.meteors[i];
    m.y += m.vy * dt;
    m.x += m.vx * dt;
    m.rot += m.spin * dt;
    if (m.x < 20 || m.x > VIEW_W - 20) m.vx *= -1;
    if (m.y > VIEW_H + 60) { game.meteors.splice(i, 1); continue; }
    const dx = m.x - ship.x;
    const dy = m.y - ship.y;
    const d2 = dx * dx + dy * dy;
    const hitR = m.r + SHIP_R - 4;
    if (ship.invuln <= 0 && d2 < hitR * hitR) {
      hitShip(game, m);
      if (game.screen !== 'play') return;
      continue;
    }
    // Graze: close pass, no touch — pays for risk, once per meteor.
    const grazeR = m.r + SHIP_R + 34;
    if (!m.grazed && ship.invuln <= 0 && d2 < grazeR * grazeR && d2 >= hitR * hitR) {
      m.grazed = true;
      const gained = 10 * comboMult(game);
      game.score += gained;
      game.stats.grazes += 1;
      bumpCombo(game);
      addPopup(game, ship.x + 30, ship.y - 30, `GRAZE +${gained}`, '#c9a7ff', 22);
      sfx.graze();
    }
  }

  // --- Parcels: sway down, catch or lose. ---
  for (let i = game.parcels.length - 1; i >= 0; i -= 1) {
    const p = game.parcels[i];
    p.y += p.vy * dt;
    p.x += Math.sin(game.time * p.sway + p.phase) * 26 * dt;
    if (p.y > VIEW_H + 30) { game.parcels.splice(i, 1); continue; }
    const dx = p.x - ship.x;
    const dy = p.y - ship.y;
    if (dx * dx + dy * dy < (p.r + SHIP_R + 6) * (p.r + SHIP_R + 6)) {
      game.parcels.splice(i, 1);
      const gained = 50 * comboMult(game);
      game.score += gained;
      game.stats.parcels += 1;
      bumpCombo(game);
      addPopup(game, p.x, p.y - 10, `+${gained} ★`, '#ffd23e', 28);
      addBurst(game, p.x, p.y, '#ffd23e', 10, 150);
      sfx.pickup(game.combo);
    }
  }
}
