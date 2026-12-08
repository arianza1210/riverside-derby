// Keyboard and mouse: the held keys give a direction and a sprint, and SPACE, ENTER and a click are
// queued as one-shot actions so a press between two frames is never lost and never counted twice.
// Pointer positions stay in client pixels; main.js is what knows how the stage is fitted into them.
export function createInput(canvas) {
  const held = new Set();
  let pass = false;
  let confirm = false;
  let click = null;
  const mouse = { x: 0, y: 0, inside: false };

  const LEFT = new Set(['ArrowLeft', 'KeyA']);
  const RIGHT = new Set(['ArrowRight', 'KeyD']);
  const UP = new Set(['ArrowUp', 'KeyW']);
  const DOWN = new Set(['ArrowDown', 'KeyS']);
  const SPRINT = new Set(['ShiftLeft', 'ShiftRight']);

  window.addEventListener('keydown', (event) => {
    if (LEFT.has(event.code) || RIGHT.has(event.code) || UP.has(event.code) || DOWN.has(event.code) || event.code === 'Space') {
      event.preventDefault();
    }
    if (event.repeat) return;
    held.add(event.code);
    if (event.code === 'Space') pass = true;
    if (event.code === 'Enter' || event.code === 'NumpadEnter') confirm = true;
  });

  window.addEventListener('keyup', (event) => {
    held.delete(event.code);
  });

  window.addEventListener('blur', () => {
    held.clear();
  });

  canvas.addEventListener('mousemove', (event) => {
    mouse.x = event.clientX;
    mouse.y = event.clientY;
    mouse.inside = true;
  });

  canvas.addEventListener('mouseleave', () => {
    mouse.inside = false;
  });

  canvas.addEventListener('mousedown', (event) => {
    if (event.button !== 0) return;
    event.preventDefault();
    click = { x: event.clientX, y: event.clientY };
    mouse.x = event.clientX;
    mouse.y = event.clientY;
  });

  canvas.addEventListener('contextmenu', (event) => {
    event.preventDefault();
  });

  return {
    mouse,
    /** Read this frame's input and clear the one-shot actions, so each press is used exactly once. */
    read() {
      let dx = 0;
      let dy = 0;
      for (const code of held) {
        if (LEFT.has(code)) dx -= 1;
        if (RIGHT.has(code)) dx += 1;
        if (UP.has(code)) dy -= 1;
        if (DOWN.has(code)) dy += 1;
      }
      let sprint = false;
      for (const code of held) if (SPRINT.has(code)) sprint = true;
      const frame = { dx, dy, sprint, pass, confirm, shootClient: click };
      pass = false;
      confirm = false;
      click = null;
      return frame;
    },
  };
}
