// Mouse and keyboard for delivery and sweeping.
// Aim with the mouse, hold to charge weight, release to throw;
// A/D call the curl, arrows fine-tune, hold mouse or S to sweep.
import { VIEW } from './config.js';

export function attachInput(canvas, handlers) {
  const toGame = (event) => {
    const rect = canvas.getBoundingClientRect();
    return {
      x: (event.clientX - rect.left) / rect.width * VIEW.w,
      y: (event.clientY - rect.top) / rect.height * VIEW.h,
    };
  };
  canvas.addEventListener('pointermove', (e) => handlers.onMove(toGame(e)));
  canvas.addEventListener('pointerdown', (e) => { canvas.setPointerCapture(e.pointerId); handlers.onDown(toGame(e)); });
  canvas.addEventListener('pointerup', (e) => handlers.onUp(toGame(e)));
  window.addEventListener('keydown', (e) => {
    if (['Space', 'ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight'].includes(e.code)) e.preventDefault();
    if (!e.repeat) handlers.onKey(e.code, true);
  });
  window.addEventListener('keyup', (e) => handlers.onKey(e.code, false));
}
