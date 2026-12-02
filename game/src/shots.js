// Screenshot scenes behind ?shot=start|cover|action|gameover&seed=N. Each scene
// plays the real rules forward from a fresh game — firing, collecting and
// getting hit with the same functions a player uses — then freezes on a frame
// that shows the game at its best. Same seed, same frame, every time.
import { createGame, startGame, fireBolt, spawnMeteor, spawnParcel, update, addPopup } from './game.js';

const DT = 1 / 60;

function freeze(game, t) {
  game.paused = true;
  game.frozenT = t;
  game.popups.forEach((p) => { p.life = 999; p.maxLife = 999; });
  game.keys.clear();
  game.mouse.down = false;
}

/** Simulate `seconds` of play with a scripted pilot: hold fire, weave. */
function simulate(game, seconds, weave) {
  game.keys.add('Space');
  const steps = Math.round(seconds / DT);
  for (let i = 0; i < steps; i += 1) {
    const phase = Math.floor(i / 45) % 2;
    game.keys.delete('ArrowLeft');
    game.keys.delete('ArrowRight');
    if (weave) game.keys.add(phase === 0 ? 'ArrowRight' : 'ArrowLeft');
    update(game, DT);
    if (game.screen !== 'play') break;
  }
  game.keys.clear();
}

/** Guaranteed real kills for staging: put a rock in the bolt lane, fire, and
 * let the rules destroy it. The ship is invulnerable while staging so a stray
 * rock cannot end the scene early; invulnerability is cleared before freezing. */
function guaranteedKills(game, spots) {
  game.ship.invuln = 999;
  for (let i = 0; i < spots.length; i += 1) {
    game.ship.x = spots[i];
    const big = i === spots.length - 1;
    const m = spawnMeteor(game, { x: game.ship.x, y: game.ship.y - 200, big });
    m.vy = 0;
    m.vx = 0;
    game.fireCooldown = 0;
    fireBolt(game);
    for (let s = 0; s < 40 && game.meteors.includes(m); s += 1) update(game, DT);
  }
  game.ship.invuln = 0;
}

/** Stage `name` on a fresh game and return it, frozen for the screenshot. */
export function stageShot(name, seed) {
  const game = createGame(seed || 1);
  if (name === 'start') {
    // Title screen: ship parked under the title, rocks and parcels drifting.
    spawnParcel(game, { x: 450, y: 540 });
    spawnParcel(game, { x: 830, y: 500 });
    freeze(game, 2.4);
    return game;
  }
  if (name === 'gameover') {
    // A real death: score staged, one life left, a rock placed on the ship.
    startGame(game);
    game.score = 1875;
    game.lives = 1;
    spawnMeteor(game, { x: game.ship.x, y: game.ship.y, big: false });
    for (let i = 0; i < 30 && game.screen === 'play'; i += 1) update(game, DT);
    game.toast = '';
    game.toastTimer = 0;
    freeze(game, 1.0);
    return game;
  }
  if (name === 'action') {
    // Wave 5, deep in a run: fast rocks, a full combo, a parcel mid-catch.
    startGame(game);
    game.wave = 5;
    game.waveTarget = 8 + game.wave * 2;
    simulate(game, 7, true);
    // A parcel drifts onto the ship for a real combo catch on the last step.
    spawnParcel(game, { x: game.ship.x, y: game.ship.y - 40 });
    update(game, DT);
    update(game, DT);
    for (let i = 0; i < 4; i += 1) spawnMeteor(game, { y: 60 + i * 70 });
    spawnParcel(game, { x: 300, y: 220 });
    spawnParcel(game, { x: 980, y: 160 });
    addPopup(game, game.ship.x, game.ship.y - 70, `COMBO ×${1 + game.combo} — KEEP IT UP!`, '#ffd23e', 30);
    freeze(game, 4.2);
    return game;
  }
  // Cover (default): wave 1 mid-action — real kills and a real parcel catch
  // put points on the board, bolts in the air, rocks at every height.
  startGame(game);
  simulate(game, 5, true);
  guaranteedKills(game, [420, 640, 880]);
  spawnParcel(game, { x: game.ship.x, y: game.ship.y });
  update(game, DT);
  update(game, DT);
  for (let i = 0; i < 3; i += 1) spawnMeteor(game, { y: 80 + i * 90 });
  spawnParcel(game, { x: 240, y: 200 });
  freeze(game, 3.1);
  return game;
}
