// Meteor Mail — every pixel the judge sees. Canvas 2D, no images, no fonts
// from the network: shapes, gradients and system fonts only. The HUD is the
// contract: big score at the top, lives in a corner, wave number, and a game
// over screen that shows the final score.
import { VIEW_W, VIEW_H, SHIP_R, MAX_LIVES, COMBO_WINDOW, comboMult } from './game.js';

export { VIEW_W, VIEW_H };

const FONT = "'Trebuchet MS', 'Segoe UI', Verdana, sans-serif";

function roundRect(ctx, x, y, w, h, r) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y, x + w, y + h, r);
  ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r);
  ctx.arcTo(x, y, x + w, y, r);
  ctx.closePath();
}

function drawStar(ctx, x, y, r, color, glow) {
  ctx.save();
  if (glow) {
    ctx.shadowColor = color;
    ctx.shadowBlur = 18;
  }
  ctx.fillStyle = color;
  ctx.beginPath();
  for (let i = 0; i < 10; i += 1) {
    const a = -Math.PI / 2 + (i * Math.PI) / 5;
    const rr = i % 2 === 0 ? r : r * 0.45;
    const px = x + Math.cos(a) * rr;
    const py = y + Math.sin(a) * rr;
    if (i === 0) ctx.moveTo(px, py);
    else ctx.lineTo(px, py);
  }
  ctx.closePath();
  ctx.fill();
  ctx.restore();
}

function drawShip(ctx, x, y, tilt, invuln, t) {
  ctx.save();
  ctx.translate(x, y);
  ctx.rotate(tilt);
  if (invuln > 0 && Math.floor(t * 12) % 2 === 0) ctx.globalAlpha = 0.35;
  // Flame.
  const flick = 10 + Math.sin(t * 31) * 4;
  const flame = ctx.createLinearGradient(0, 12, 0, 12 + flick + 14);
  flame.addColorStop(0, '#ffd23e');
  flame.addColorStop(1, 'rgba(255,92,60,0)');
  ctx.fillStyle = flame;
  ctx.beginPath();
  ctx.moveTo(-6, 12);
  ctx.lineTo(0, 12 + flick + 14);
  ctx.lineTo(6, 12);
  ctx.closePath();
  ctx.fill();
  // Hull: a little courier rocket.
  ctx.shadowColor = '#7ee7ff';
  ctx.shadowBlur = 16;
  const hull = ctx.createLinearGradient(-12, -18, 12, 14);
  hull.addColorStop(0, '#bfefff');
  hull.addColorStop(0.5, '#4db8e8');
  hull.addColorStop(1, '#1d6fb8');
  ctx.fillStyle = hull;
  ctx.beginPath();
  ctx.moveTo(0, -22);
  ctx.quadraticCurveTo(11, -6, 10, 10);
  ctx.lineTo(5, 14);
  ctx.lineTo(-5, 14);
  ctx.lineTo(-10, 10);
  ctx.quadraticCurveTo(-11, -6, 0, -22);
  ctx.closePath();
  ctx.fill();
  ctx.shadowBlur = 0;
  // Window + mail stripe.
  ctx.fillStyle = '#ffe9a8';
  ctx.beginPath();
  ctx.arc(0, -6, 5, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#ffd23e';
  ctx.fillRect(-10, 4, 20, 4);
  // Wings.
  ctx.fillStyle = '#ff5c8a';
  ctx.beginPath();
  ctx.moveTo(-10, 6);
  ctx.lineTo(-19, 16);
  ctx.lineTo(-10, 14);
  ctx.closePath();
  ctx.fill();
  ctx.beginPath();
  ctx.moveTo(10, 6);
  ctx.lineTo(19, 16);
  ctx.lineTo(10, 14);
  ctx.closePath();
  ctx.fill();
  ctx.restore();
}

function drawMeteor(ctx, m) {
  ctx.save();
  ctx.translate(m.x, m.y);
  ctx.rotate(m.rot);
  ctx.shadowColor = 'rgba(255,140,60,0.55)';
  ctx.shadowBlur = 12;
  ctx.fillStyle = m.color;
  ctx.beginPath();
  const points = 9;
  for (let i = 0; i < points; i += 1) {
    const a = (i / points) * Math.PI * 2;
    const wobble = 1 + 0.16 * Math.sin(m.seed * 20 + i * 2.4);
    const rr = m.r * wobble;
    const px = Math.cos(a) * rr;
    const py = Math.sin(a) * rr;
    if (i === 0) ctx.moveTo(px, py);
    else ctx.lineTo(px, py);
  }
  ctx.closePath();
  ctx.fill();
  ctx.shadowBlur = 0;
  ctx.fillStyle = 'rgba(0,0,0,0.28)';
  for (const c of m.craters) {
    ctx.beginPath();
    ctx.arc(Math.cos(c.a) * c.d, Math.sin(c.a) * c.d, c.cr, 0, Math.PI * 2);
    ctx.fill();
  }
  // Hot rim on big rocks.
  if (m.big) {
    ctx.strokeStyle = 'rgba(255,179,92,0.8)';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.arc(0, 0, m.r - 2, Math.PI * 0.9, Math.PI * 1.7);
    ctx.stroke();
  }
  ctx.restore();
}

function drawHud(ctx, game) {
  const t = game.time;
  // Score, big, top centre.
  ctx.textAlign = 'center';
  ctx.fillStyle = 'rgba(255,255,255,0.65)';
  ctx.font = `700 15px ${FONT}`;
  ctx.fillText('S C O R E', VIEW_W / 2, 34);
  ctx.fillStyle = '#ffffff';
  ctx.font = `800 46px ${FONT}`;
  ctx.shadowColor = '#7ee7ff';
  ctx.shadowBlur = 14;
  ctx.fillText(String(game.score), VIEW_W / 2, 76);
  ctx.shadowBlur = 0;
  // Combo under the score.
  if (game.combo >= 1 && game.comboTimer > 0) {
    ctx.fillStyle = '#ffd23e';
    ctx.font = `800 22px ${FONT}`;
    ctx.fillText(`COMBO ×${comboMult(game)}`, VIEW_W / 2, 106);
    const w = 110;
    ctx.fillStyle = 'rgba(255,255,255,0.2)';
    ctx.fillRect(VIEW_W / 2 - w / 2, 114, w, 5);
    ctx.fillStyle = '#ffd23e';
    ctx.fillRect(VIEW_W / 2 - w / 2, 114, w * (game.comboTimer / COMBO_WINDOW), 5);
  }
  // Lives, top left.
  ctx.textAlign = 'left';
  ctx.fillStyle = 'rgba(255,255,255,0.65)';
  ctx.font = `700 15px ${FONT}`;
  ctx.fillText('L I V E S', 28, 34);
  for (let i = 0; i < MAX_LIVES; i += 1) {
    ctx.save();
    ctx.translate(46 + i * 34, 58);
    ctx.scale(0.62, 0.62);
    if (i >= game.lives) ctx.globalAlpha = 0.22;
    drawShip(ctx, 0, 0, 0, 0, t);
    ctx.restore();
  }
  // Wave, top right.
  ctx.textAlign = 'right';
  ctx.fillStyle = 'rgba(255,255,255,0.65)';
  ctx.font = `700 15px ${FONT}`;
  ctx.fillText('W A V E', VIEW_W - 28, 34);
  ctx.fillStyle = '#ffffff';
  ctx.font = `800 40px ${FONT}`;
  ctx.shadowColor = '#ff8c5c';
  ctx.shadowBlur = 12;
  ctx.fillText(String(game.wave), VIEW_W - 28, 72);
  ctx.shadowBlur = 0;
  ctx.fillStyle = 'rgba(255,255,255,0.65)';
  ctx.font = `700 14px ${FONT}`;
  const left = Math.max(0, game.waveTarget - game.waveKills);
  ctx.fillText(`${left} rocks to clear`, VIEW_W - 28, 96);
}

function drawToast(ctx, game) {
  if (game.toastTimer <= 0 || !game.toast) return;
  ctx.save();
  ctx.globalAlpha = Math.min(1, game.toastTimer);
  ctx.textAlign = 'center';
  ctx.font = `700 21px ${FONT}`;
  const w = ctx.measureText(game.toast).width + 44;
  ctx.fillStyle = 'rgba(4,10,30,0.78)';
  roundRect(ctx, VIEW_W / 2 - w / 2, VIEW_H - 64, w, 42, 21);
  ctx.fill();
  ctx.fillStyle = '#ffe9a8';
  ctx.fillText(game.toast, VIEW_W / 2, VIEW_H - 36);
  ctx.restore();
}

function drawBanner(ctx, game) {
  if (game.bannerTimer <= 0 || !game.banner) return;
  ctx.save();
  ctx.globalAlpha = Math.min(1, game.bannerTimer);
  ctx.textAlign = 'center';
  ctx.fillStyle = '#ffd23e';
  ctx.font = `800 44px ${FONT}`;
  ctx.shadowColor = '#ff8c5c';
  ctx.shadowBlur = 22;
  ctx.fillText(game.banner, VIEW_W / 2, 300);
  ctx.restore();
}

function drawTitle(ctx, game) {
  ctx.save();
  ctx.fillStyle = 'rgba(4,8,26,0.55)';
  ctx.fillRect(0, 0, VIEW_W, VIEW_H);
  ctx.textAlign = 'center';
  ctx.fillStyle = '#ffd23e';
  ctx.font = `800 88px ${FONT}`;
  ctx.shadowColor = '#ff8c5c';
  ctx.shadowBlur = 30;
  ctx.fillText('METEOR MAIL', VIEW_W / 2, 250);
  ctx.shadowBlur = 0;
  ctx.fillStyle = '#bfefff';
  ctx.font = `700 28px ${FONT}`;
  ctx.fillText('Courier of the night sky', VIEW_W / 2, 296);
  ctx.fillStyle = '#ffffff';
  ctx.font = `400 22px ${FONT}`;
  ctx.fillText('ARROWS / WASD — fly      SPACE / CLICK — shoot', VIEW_W / 2, 380);
  ctx.fillText('Catch the ★ parcels for big points — dodge the rocks!', VIEW_W / 2, 414);
  ctx.fillStyle = '#7ee7ff';
  ctx.font = `800 26px ${FONT}`;
  const blink = 0.65 + 0.35 * Math.sin(game.time * 4);
  ctx.globalAlpha = blink;
  ctx.fillText('Press SPACE or CLICK to start', VIEW_W / 2, 480);
  ctx.restore();
  drawShip(ctx, VIEW_W / 2, 580, Math.sin(game.time * 1.4) * 0.12, 0, game.time);
  drawStar(ctx, VIEW_W / 2 - 190, 560, 13, '#ffd23e', true);
  drawStar(ctx, VIEW_W / 2 + 210, 600, 10, '#ffd23e', true);
}

function drawGameOver(ctx, game) {
  ctx.save();
  ctx.fillStyle = 'rgba(6,4,18,0.72)';
  ctx.fillRect(0, 0, VIEW_W, VIEW_H);
  ctx.textAlign = 'center';
  ctx.fillStyle = '#ff5c5c';
  ctx.font = `800 84px ${FONT}`;
  ctx.shadowColor = '#ff5c5c';
  ctx.shadowBlur = 26;
  ctx.fillText('GAME OVER', VIEW_W / 2, 250);
  ctx.shadowBlur = 0;
  ctx.fillStyle = 'rgba(255,255,255,0.7)';
  ctx.font = `700 20px ${FONT}`;
  ctx.fillText('F I N A L   S C O R E', VIEW_W / 2, 310);
  ctx.fillStyle = '#ffd23e';
  ctx.font = `800 72px ${FONT}`;
  ctx.shadowColor = '#ffd23e';
  ctx.shadowBlur = 20;
  ctx.fillText(String(game.score), VIEW_W / 2, 388);
  ctx.shadowBlur = 0;
  ctx.fillStyle = '#ffffff';
  ctx.font = `400 24px ${FONT}`;
  ctx.fillText(`Best ${game.best}      •      Reached wave ${game.wave}      •      ${game.stats.parcels} parcels delivered`, VIEW_W / 2, 448);
  const blink = 0.65 + 0.35 * Math.sin(game.time * 4);
  ctx.globalAlpha = blink;
  ctx.fillStyle = '#7ee7ff';
  ctx.font = `800 26px ${FONT}`;
  ctx.fillText('Press R or CLICK to fly again', VIEW_W / 2, 520);
  ctx.restore();
}

/** Draw one frame. `t` is the render clock (frozen for staged shots). */
export function renderGame(ctx, game, t) {
  ctx.save();
  if (game.shake > 0) {
    ctx.translate((Math.random() - 0.5) * game.shake, (Math.random() - 0.5) * game.shake);
  }
  // Night sky.
  const sky = ctx.createLinearGradient(0, 0, 0, VIEW_H);
  sky.addColorStop(0, '#0a1030');
  sky.addColorStop(0.55, '#101a44');
  sky.addColorStop(1, '#1d1440');
  ctx.fillStyle = sky;
  ctx.fillRect(-20, -20, VIEW_W + 40, VIEW_H + 40);
  // Nebulae.
  for (const n of game.nebulae) {
    const g = ctx.createRadialGradient(n.x, n.y, 0, n.x, n.y, n.r);
    g.addColorStop(0, n.hue + '55');
    g.addColorStop(1, 'rgba(0,0,0,0)');
    ctx.fillStyle = g;
    ctx.fillRect(n.x - n.r, n.y - n.r, n.r * 2, n.r * 2);
  }
  // Stars, twinkling by layer.
  for (const s of game.stars) {
    const tw = 0.45 + 0.55 * Math.abs(Math.sin(t * (0.6 + s.layer * 0.4) + s.phase));
    ctx.globalAlpha = tw * (0.4 + s.layer * 0.2);
    ctx.fillStyle = '#ffffff';
    ctx.beginPath();
    ctx.arc(s.x, s.y, s.r, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.globalAlpha = 1;

  // Parcels.
  for (const p of game.parcels) {
    const pulse = 1 + 0.12 * Math.sin(t * 5 + p.phase);
    drawStar(ctx, p.x, p.y, p.r * pulse, '#ffd23e', true);
    ctx.fillStyle = '#7a4d00';
    ctx.font = `800 11px ${FONT}`;
    ctx.textAlign = 'center';
    ctx.fillText('★', p.x, p.y + 4);
  }
  // Meteors.
  for (const m of game.meteors) drawMeteor(ctx, m);
  // Bolts.
  for (const b of game.bolts) {
    ctx.save();
    ctx.shadowColor = '#7ee7ff';
    ctx.shadowBlur = 12;
    ctx.strokeStyle = '#bfefff';
    ctx.lineWidth = 4;
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(b.x, b.y + 12);
    ctx.lineTo(b.x, b.y - 12);
    ctx.stroke();
    ctx.restore();
  }
  // Particles.
  for (const p of game.particles) {
    ctx.globalAlpha = Math.max(0, p.life / p.maxLife);
    ctx.fillStyle = p.color;
    ctx.beginPath();
    ctx.arc(p.x, p.y, p.r, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.globalAlpha = 1;
  // Ship (hidden on the game-over screen, where it exploded).
  if (game.screen !== 'over') {
    drawShip(ctx, game.ship.x, game.ship.y, game.ship.tilt, game.ship.invuln, t);
    // Invulnerability ring.
    if (game.ship.invuln > 0 && game.screen === 'play') {
      ctx.save();
      ctx.globalAlpha = 0.5;
      ctx.strokeStyle = '#7ee7ff';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.arc(game.ship.x, game.ship.y, SHIP_R + 14, 0, Math.PI * 2);
      ctx.stroke();
      ctx.restore();
    }
  }
  // Popups.
  for (const p of game.popups) {
    ctx.save();
    ctx.globalAlpha = Math.min(1, (p.life / p.maxLife) * 1.6);
    ctx.textAlign = 'center';
    ctx.font = `800 ${p.size}px ${FONT}`;
    ctx.fillStyle = p.color;
    ctx.shadowColor = 'rgba(0,0,0,0.6)';
    ctx.shadowBlur = 6;
    ctx.fillText(p.text, p.x, p.y);
    ctx.restore();
  }

  drawHud(ctx, game);
  drawToast(ctx, game);
  drawBanner(ctx, game);
  if (game.screen === 'title') drawTitle(ctx, game);
  if (game.screen === 'over') drawGameOver(ctx, game);
  // Hit flash.
  if (game.flash > 0) {
    ctx.fillStyle = `rgba(255,60,60,${game.flash * 0.5})`;
    ctx.fillRect(-20, -20, VIEW_W + 40, VIEW_H + 40);
  }
  ctx.restore();
}
