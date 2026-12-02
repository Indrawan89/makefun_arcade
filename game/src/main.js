// Meteor Mail — the entry point. Wires the game state, the renderer and the
// input together, stages screenshot scenes from the URL, and runs a scripted
// self-test (?selftest=1) that plays the real rules and reports PASS/FAIL
// into the page for the test runner to read.
import { createGame, startGame, fireBolt, spawnMeteor, spawnParcel, update, SHIP_R } from './game.js';
import { renderGame, VIEW_W, VIEW_H } from './render.js';
import { attachInput } from './input.js';
import { stageShot } from './shots.js';

const params = new URLSearchParams(window.location.search);
const seed = Number(params.get('seed') || '1');

let game;
if (params.get('shot')) {
  game = stageShot(params.get('shot'), seed);
} else {
  game = createGame(seed);
}

const canvas = document.getElementById('game');
canvas.width = VIEW_W;
canvas.height = VIEW_H;
const ctx = canvas.getContext('2d');

attachInput(canvas, game);

let last = performance.now();
function frame(now) {
  const dt = Math.min(0.05, (now - last) / 1000);
  last = now;
  if (!game.paused) update(game, dt);
  renderGame(ctx, game, game.paused ? game.frozenT : game.time);
  requestAnimationFrame(frame);
}
requestAnimationFrame(frame);

/** Scripted self-test: plays the real rules and writes PASS/FAIL lines. */
function selfTest() {
  const lines = [];
  const check = (name, ok) => lines.push(`${ok ? 'PASS' : 'FAIL'} ${name}`);
  const DT = 1 / 60;
  const step = (g, n) => { for (let i = 0; i < n; i += 1) update(g, DT); };

  const g = createGame(7);
  check('fresh game: title screen, 3 lives, score 0, wave 1', g.screen === 'title' && g.lives === 3 && g.score === 0 && g.wave === 1);
  startGame(g);
  check('startGame switches to play', g.screen === 'play');
  check('fireBolt creates a bolt', fireBolt(g) && g.bolts.length === 1);

  // Bolt meets a meteor in its path: score rises, rock is gone.
  const m1 = spawnMeteor(g, { x: g.ship.x, y: g.ship.y - 100, big: false });
  const scoreBefore = g.score;
  step(g, 20);
  check('bolt destroys meteor and scores', g.score > scoreBefore && !g.meteors.includes(m1));

  // A big meteor splits into two small ones when shot.
  const big = spawnMeteor(g, { x: g.ship.x, y: g.ship.y - 100, big: true });
  const countBefore = g.meteors.length;
  g.fireCooldown = 0;
  fireBolt(g);
  step(g, 20);
  const smalls = g.meteors.filter((m) => !m.big);
  check('big meteor splits into 2 small', !g.meteors.includes(big) && g.meteors.length >= countBefore + 1 && smalls.length >= 2);

  // A parcel caught on the ship pays and feeds combo.
  const scoreBeforeParcel = g.score;
  const comboBefore = g.combo;
  spawnParcel(g, { x: g.ship.x, y: g.ship.y });
  step(g, 3);
  check('parcel catch pays and raises combo', g.score > scoreBeforeParcel && g.combo > comboBefore && g.stats.parcels === 1);

  // A rock on the ship costs a life; invulnerability blocks the next hit.
  const livesBefore = g.lives;
  g.ship.invuln = 0;
  spawnMeteor(g, { x: g.ship.x, y: g.ship.y, big: false });
  step(g, 2);
  check('meteor hit costs one life', g.lives === livesBefore - 1);
  const livesAfterHit = g.lives;
  spawnMeteor(g, { x: g.ship.x, y: g.ship.y, big: false });
  step(g, 2);
  check('invulnerability blocks the next hit', g.lives === livesAfterHit);

  // Clearing the wave's kill target advances the wave.
  g.waveKills = g.waveTarget - 1;
  const waveBefore = g.wave;
  const rock = spawnMeteor(g, { x: g.ship.x, y: g.ship.y - 100, big: false });
  g.fireCooldown = 0;
  g.ship.invuln = 2;
  fireBolt(g);
  step(g, 20);
  check('wave clears and advances after target kills', g.wave === waveBefore + 1 && !g.meteors.includes(rock));

  // Graze: a close pass pays once per meteor, without a hit.
  const g2 = createGame(11);
  startGame(g2);
  const grazeRock = spawnMeteor(g2, { x: g2.ship.x + SHIP_R + 15 + 20, y: g2.ship.y, big: false });
  grazeRock.vy = 0;
  grazeRock.vx = 0;
  const grazeScore = g2.score;
  step(g2, 3);
  check('graze pays once per meteor', g2.stats.grazes === 1 && g2.score > grazeScore);
  const grazeScore2 = g2.score;
  step(g2, 3);
  check('graze does not pay twice', g2.stats.grazes === 1 && g2.score === grazeScore2);

  // Last life lost ends the run with the final score on screen.
  const g3 = createGame(13);
  startGame(g3);
  g3.score = 900;
  g3.lives = 1;
  spawnMeteor(g3, { x: g3.ship.x, y: g3.ship.y, big: false });
  step(g3, 2);
  check('last life lost ends the run (game over, best kept)', g3.screen === 'over' && g3.best === 900);
  startGame(g3);
  check('restart resets score, lives, wave and screen', g3.screen === 'play' && g3.score === 0 && g3.lives === 3 && g3.wave === 1);

  // The ship cannot leave the play area.
  const g4 = createGame(17);
  startGame(g4);
  g4.keys.add('ArrowLeft');
  step(g4, 240);
  check('ship stays inside the left bound', g4.ship.x >= 36);
  g4.keys.delete('ArrowLeft');
  g4.keys.add('ArrowRight');
  step(g4, 240);
  check('ship stays inside the right bound', g4.ship.x <= VIEW_W - 36);

  const el = document.getElementById('selftest');
  const text = lines.join('\n');
  if (el) el.textContent = text;
  document.title = lines.every((l) => l.startsWith('PASS')) ? 'SELFTEST ALL PASS' : 'SELFTEST FAIL';
  return text;
}

if (params.get('selftest') === '1') {
  window.addEventListener('load', () => {
    const text = selfTest();
    console.log(text);
  });
}
