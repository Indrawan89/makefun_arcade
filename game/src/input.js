// Keyboard + mouse for Meteor Mail. Arrows/WASD fly, Space fires, R restarts
// after game over; a held mouse steers the ship and clicking fires. The same
// handlers start the game from the title screen and restart it after game over.
import { startGame } from './game.js';
import { initAudio } from './audio.js';

export function attachInput(canvas, game) {
  const down = (e) => {
    if (['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'Space'].includes(e.code)) e.preventDefault();
    initAudio();
    if (e.repeat) return;
    game.keys.add(e.code);
    if (e.code === 'Space' || e.code === 'Enter') {
      if (game.screen === 'title') startGame(game);
      else if (game.screen === 'over') startGame(game);
    }
    if (e.code === 'KeyR' && game.screen === 'over') startGame(game);
  };
  const up = (e) => {
    game.keys.delete(e.code);
  };
  window.addEventListener('keydown', down);
  window.addEventListener('keyup', up);

  const pos = (e) => {
    const rect = canvas.getBoundingClientRect();
    const scaleX = canvas.width / rect.width;
    const scaleY = canvas.height / rect.height;
    return { x: (e.clientX - rect.left) * scaleX, y: (e.clientY - rect.top) * scaleY };
  };
  canvas.addEventListener('mousemove', (e) => {
    const p = pos(e);
    game.mouse.x = p.x;
    game.mouse.y = p.y;
  });
  canvas.addEventListener('mousedown', (e) => {
    initAudio();
    const p = pos(e);
    game.mouse.x = p.x;
    game.mouse.y = p.y;
    game.mouse.down = true;
    if (game.screen === 'title' || game.screen === 'over') startGame(game);
  });
  window.addEventListener('mouseup', () => {
    game.mouse.down = false;
  });
  canvas.addEventListener('contextmenu', (e) => e.preventDefault());
}
