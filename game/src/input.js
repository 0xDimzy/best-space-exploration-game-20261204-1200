// Ember Reach — keyboard and mouse input, kept apart from the game logic so
// the loop only ever reads a plain state object.

export function createInput(canvas, onAction) {
  const keys = new Set();
  const mouse = { x: 0, y: 0, down: false, clicked: null };

  const KEYMAP = {
    ArrowUp: 'up', KeyW: 'up',
    ArrowDown: 'down', KeyS: 'down',
    ArrowLeft: 'left', KeyA: 'left',
    ArrowRight: 'right', KeyD: 'right',
    Space: 'scan',
    KeyE: 'dock',
    KeyR: 'restart',
    KeyC: 'chart',
    Enter: 'start',
    KeyM: 'mute',
    Escape: 'pause',
  };

  function keyName(e) {
    return KEYMAP[e.code] ?? null;
  }

  window.addEventListener('keydown', (e) => {
    const name = keyName(e);
    if (!name) return;
    if (name === 'scan' || name === 'start') e.preventDefault();
    if (!keys.has(name)) onAction(name, 'down');
    keys.add(name);
  });
  window.addEventListener('keyup', (e) => {
    const name = keyName(e);
    if (!name) return;
    keys.delete(name);
    onAction(name, 'up');
  });
  window.addEventListener('blur', () => keys.clear());

  function toCanvas(e) {
    const rect = canvas.getBoundingClientRect();
    return {
      x: ((e.clientX - rect.left) / rect.width) * 1280,
      y: ((e.clientY - rect.top) / rect.height) * 720,
    };
  }

  canvas.addEventListener('mousemove', (e) => {
    const p = toCanvas(e);
    mouse.x = p.x;
    mouse.y = p.y;
  });
  canvas.addEventListener('mousedown', (e) => {
    const p = toCanvas(e);
    mouse.x = p.x;
    mouse.y = p.y;
    mouse.down = true;
    mouse.clicked = { x: p.x, y: p.y, at: performance.now() };
    onAction('click', 'down');
  });
  window.addEventListener('mouseup', () => {
    mouse.down = false;
  });

  return {
    keys,
    mouse,
    // True while any thrust key is held.
    thrust() {
      return {
        x: (keys.has('right') ? 1 : 0) - (keys.has('left') ? 1 : 0),
        y: (keys.has('down') ? 1 : 0) - (keys.has('up') ? 1 : 0),
      };
    },
    consumeClick() {
      const c = mouse.clicked;
      mouse.clicked = null;
      return c;
    },
  };
}
