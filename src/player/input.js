// Keyboard + mouse (pointer lock). sample() returns movement and one-shot action flags since the last call.
const SENSITIVITY = 0.0022;
/** Drop bogus pointer-lock spikes (Chrome sometimes reports one huge jump — it spun the player around).
 *  A spike is a single big event far bigger than the previous one; a real fast flick builds up, so it's kept. */
export function filterLook(dx, dy, prev = { dx: 0, dy: 0 }) {
  const big = Math.max(Math.abs(dx), Math.abs(dy));
  const before = Math.max(Math.abs(prev.dx), Math.abs(prev.dy));
  if (big > 400 && big > 4 * before + 50) return { dx: 0, dy: 0 };
  return { dx, dy };
}

/** The mouse's movement with the sensitivity and invert-Y settings. */
export const scaleLook = (dx, dy, sensitivity, invertY) => ({ x: dx * sensitivity, y: dy * sensitivity * (invertY ? -1 : 1) });

export function createInput(canvas) {
  const keys = new Set();
  let lastMove = { dx: 0, dy: 0 };
  let fireHeld = false; // left mouse button is being held down (drinking keeps going while held)
  let aimHeld = false; // right mouse button is being held down (the sand gun's scope)
  let reload = false; // R was pressed (the sand gun's reload)
  let dx = 0, dy = 0, interact = false, deposit = false, throwing = false, admin = false, cull = false, logout = false, craneKey = false, camKey = false, slot = -1, wheel = 0;
  const lockCbs = [], escCbs = [];
  const api = {
    locked: false,
    /** Settings: mouse sensitivity (1 = normal) and Invert mouse Y. */
    sensitivity: 1,
    invertY: false,
    /** Set by the game while playing without pointer lock (resumed with Esc): keys work, mouse look needs a click. */
    keysWithoutLock: false,
    /** Set by the game while a station menu or the shop is open (the free cursor is needed there: no relock on keys). */
    menuOpen: false,
    sample() {
      const k = (c) => keys.has(c);
      const look = scaleLook(dx * SENSITIVITY, dy * SENSITIVITY, api.sensitivity, api.invertY);
      const out = {
        moveZ: (k('KeyW') || k('ArrowUp') ? 1 : 0) - (k('KeyS') || k('ArrowDown') ? 1 : 0),
        moveX: (k('KeyD') || k('ArrowRight') ? 1 : 0) - (k('KeyA') || k('ArrowLeft') ? 1 : 0),
        sprint: k('ShiftLeft') || k('ShiftRight'),
        jump: k('Space'), cableUp: k('KeyR'), cableDown: k('KeyF'), wheel: -wheel, // (crane seat: R / F hold, the wheel scrolls the grab: positive = up)
        lookDX: look.x, lookDY: look.y,
        interact, interactHeld: k('KeyE'), deposit, throw: throwing, fireHeld, aimHeld, reload, admin, cull, logout, craneKey, camKey, slot, slotDelta: wheel,
      };
      dx = dy = 0; interact = deposit = throwing = admin = cull = logout = reload = craneKey = camKey = false; slot = -1; wheel = 0;
      return out;
    },
    onLockChange(cb) { lockCbs.push(cb); },
    /** Esc pressed while the mouse is free (with pointer lock on, the browser uses Esc to release it). */
    onEscape(cb) { escCbs.push(cb); },
    requestLock() {
      // Raw mouse input avoids OS acceleration jumps; fall back where unsupported.
      // The browser refuses (rejects) right after the player released the lock (e.g. Esc twice) or without a click:
      // that's expected, the game then waits for a click on the canvas, so swallow every refusal quietly.
      const plain = () => { try { const q = canvas.requestPointerLock?.(); if (q && q.catch) q.catch(() => {}); } catch { /* refused */ } };
      try {
        const p = canvas.requestPointerLock?.({ unadjustedMovement: true });
        if (p && p.catch) p.catch((e) => { if (!e || e.name !== 'SecurityError') plain(); }); // unsupported option → try plain; a refusal stays refused
      } catch { plain(); }
    },
  };
  addEventListener('keydown', (e) => {
    if (e.code === 'F3') { e.preventDefault(); if (!e.repeat) admin = true; return; }
    if (e.code === 'Escape') { if (!e.repeat) escCbs.forEach((cb) => cb()); return; }
    if (!api.locked && !api.keysWithoutLock) return;
    // Playing without the mouse captured (a menu was closed with Esc, which the browser doesn't count as a user action,
    // so it refuses to re-capture then): any other key press counts, so the first one (W, A, ...) captures it again, no click needed.
    if (!api.locked && !api.menuOpen && e.code !== 'KeyE') api.requestLock();
    keys.add(e.code);
    if (e.code === 'Space') e.preventDefault();
    if (e.code === 'KeyE' && !e.repeat) interact = true;
    if (e.code === 'KeyF' && !e.repeat) deposit = true;
    if (e.code === 'KeyR' && !e.repeat) reload = true;
    if (e.code === 'KeyQ' && !e.repeat) craneKey = true; // (in the truck: crane mode)
    if (e.code === 'KeyC' && !e.repeat) camKey = true; // (in the truck: third person / cab view)
    if (e.code === 'KeyV' && !e.repeat) cull = true; // (admin mode's culling view)
    if (e.code === 'KeyL' && !e.repeat) logout = true; // (admin mode: log out)
    if (!e.repeat && /^Digit[0-9]$/.test(e.code)) slot = e.code === 'Digit0' ? 9 : Number(e.code[5]) - 1; // (0 is the tenth key: only admin mode uses it)
  });
  addEventListener('keyup', (e) => keys.delete(e.code));
  addEventListener('blur', () => keys.clear());
  addEventListener('mousemove', (e) => {
    if (!api.locked) return;
    const f = filterLook(e.movementX, e.movementY, lastMove);
    lastMove = { dx: e.movementX, dy: e.movementY };
    dx += f.dx; dy += f.dy;
  });
  addEventListener('wheel', (e) => { if (api.locked || api.keysWithoutLock) wheel += Math.sign(e.deltaY); }, { passive: true });
  addEventListener('mousedown', (e) => { if (api.locked && e.button === 0) { throwing = true; fireHeld = true; } if (api.locked && e.button === 2) aimHeld = true; });
  addEventListener('mouseup', (e) => { if (e.button === 0) fireHeld = false; if (e.button === 2) aimHeld = false; });
  addEventListener('contextmenu', (e) => { if (api.locked) e.preventDefault(); });
  addEventListener('blur', () => { fireHeld = false; aimHeld = false; });
  document.addEventListener('pointerlockchange', () => {
    api.locked = document.pointerLockElement === canvas;
    if (!api.locked) { keys.clear(); fireHeld = false; aimHeld = false; }
    lockCbs.forEach((cb) => cb(api.locked));
  });
  return api;
}
