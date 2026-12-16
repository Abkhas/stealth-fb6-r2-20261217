// Keyboard and mouse, read once a frame into a plain intent the round understands: movement
// axes, the held modifiers, and the one-shot actions (interact, throw, rope) that fire on the
// frame a key goes down.

const KEYS = {
  up: ['KeyW', 'ArrowUp'],
  down: ['KeyS', 'ArrowDown'],
  left: ['KeyA', 'ArrowLeft'],
  right: ['KeyD', 'ArrowRight'],
  sprint: ['ShiftLeft', 'ShiftRight'],
  crouch: ['KeyC', 'ControlLeft'],
  interact: ['KeyE'],
  throwChime: ['KeyQ'],
  useRope: ['KeyR'],
  pause: ['KeyP', 'Escape'],
  confirm: ['Enter', 'Space'],
  restart: ['KeyR'],
  mute: ['KeyM'],
};

export function createInput(target = window) {
  const held = new Set();
  const pressed = new Set();

  function onDown(e) {
    if (e.repeat) return;
    // Never steal the browser's own keys for a game that is not focused on an input.
    if (['Space', 'ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'Tab'].includes(e.code)) e.preventDefault();
    held.add(e.code);
    pressed.add(e.code);
  }
  function onUp(e) {
    held.delete(e.code);
  }
  function onBlur() {
    held.clear();
  }
  target.addEventListener('keydown', onDown);
  target.addEventListener('keyup', onUp);
  target.addEventListener('blur', onBlur);

  const any = (codes, set) => codes.some((c) => set.has(c));

  return {
    /** The round's intent this step. One-shot actions are consumed by `endStep`. */
    read() {
      const dx = (any(KEYS.right, held) ? 1 : 0) - (any(KEYS.left, held) ? 1 : 0);
      const dy = (any(KEYS.down, held) ? 1 : 0) - (any(KEYS.up, held) ? 1 : 0);
      return {
        dx,
        dy,
        sprint: any(KEYS.sprint, held),
        crouch: any(KEYS.crouch, held),
        interact: any(KEYS.interact, pressed),
        throwChime: any(KEYS.throwChime, pressed),
        useRope: any(KEYS.useRope, pressed),
      };
    },
    /** Whether a one-shot key went down this frame (for menus). */
    tapped(action) {
      return any(KEYS[action], pressed);
    },
    held(action) {
      return any(KEYS[action], held);
    },
    /** Clears the one-shot keys at the end of a frame. */
    endStep() {
      pressed.clear();
    },
    dispose() {
      target.removeEventListener('keydown', onDown);
      target.removeEventListener('keyup', onUp);
      target.removeEventListener('blur', onBlur);
    },
  };
}
