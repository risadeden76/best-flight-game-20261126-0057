// Keyboard and mouse input for Senja Sky Run. The stick answers at every speed:
// W/S or Up/Down pitch, A/D or Left/Right roll and turn, Shift/Ctrl throttle,
// Space airbrake, C camera, P pause, R restart, Enter to start. Mouse drag looks
// around without ever fighting the pilot — it only offsets the chase camera.

export function createInput() {
  const keys = new Set();
  const look = { x: 0, y: 0 };
  let dragging = false;
  let lastX = 0; let lastY = 0;

  function codeOf(e) { return e.code; }

  window.addEventListener('keydown', (e) => {
    if (['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'Space'].includes(e.code)) e.preventDefault();
    keys.add(codeOf(e));
  });
  window.addEventListener('keyup', (e) => keys.delete(codeOf(e)));
  window.addEventListener('blur', () => keys.clear());

  const canvas = document.getElementById('game');
  canvas.addEventListener('pointerdown', (e) => {
    dragging = true; lastX = e.clientX; lastY = e.clientY;
    canvas.setPointerCapture(e.pointerId);
  });
  canvas.addEventListener('pointermove', (e) => {
    if (!dragging) return;
    look.x += (e.clientX - lastX) * 0.004;
    look.y += (e.clientY - lastY) * 0.003;
    look.y = Math.max(-0.5, Math.min(0.6, look.y));
    lastX = e.clientX; lastY = e.clientY;
  });
  const endDrag = () => { dragging = false; };
  canvas.addEventListener('pointerup', endDrag);
  canvas.addEventListener('pointercancel', endDrag);

  return {
    keys,
    look,
    pitch() {
      return (keys.has('KeyW') || keys.has('ArrowUp') ? -1 : 0)
        + (keys.has('KeyS') || keys.has('ArrowDown') ? 1 : 0);
    },
    roll() {
      return (keys.has('KeyA') || keys.has('ArrowLeft') ? -1 : 0)
        + (keys.has('KeyD') || keys.has('ArrowRight') ? 1 : 0);
    },
    throttleUp() { return keys.has('ShiftLeft') || keys.has('ShiftRight'); },
    throttleDown() { return keys.has('ControlLeft') || keys.has('ControlRight'); },
    airbrake() { return keys.has('Space'); },
    pressed(code) {
      if (!keys.has(code)) return false;
      keys.delete(code);
      return true;
    },
    clearLook() { look.x = 0; look.y = 0; },
  };
}
