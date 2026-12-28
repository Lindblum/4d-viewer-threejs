import { useEffect, useRef } from 'react';
import { useFrame, useThree } from '@react-three/fiber';
import * as THREE from 'three';
import { MENU_TOGGLE, focusables, slideEndId, slideId } from './menu.js';
import { placeIn, trailOf } from './keepPlace.js';
import { stepCell } from './stepCell.js';
import { PERFORMANCE_TOGGLE } from './perf.js';
import { playTick } from './sound.js';
import { takeGyro } from './gyro.js';
import { look, orbit } from './viewTurns.js';
import { unleaned } from './HeadCamera.jsx';
import { chosenPads } from './gamepads.js';
import { cameraPanel } from './cameraPanel.js';

// A gamepad, windowed (standard mapping; in XR the controllers are the gamepads, see Grab.jsx and
// Scene.jsx's Player). The sticks as physics-sandbox-threejs's Gamepad.jsx:
//
// - The left stick moves you about (level, the way you face), the right looks round (turns the view
//   where it stands). Held in (L3): twice as fast. The D-pad's up / down: rise, sink.
// - L2 / R2: zoom out / in, as the wheel does; pulled further, faster.
// - Controls → Gyro Turning: turning the pad itself turns and tilts the view as the right stick
//   looks round (gyro.js, gyroUse); not while a menu has the focus.
// - A: the next shape. The D-pad's left / right: the shape before / after (as the arrow keys).
// - X: Rotate on / off. Y: 2D Shadow on / off. View (Select, Back, Share) or R3 (the right stick
//   pressed in): Controls → Orbit, User ↔ Object: the right stick looks round, or orbits the shape (circling it).
// - Start opens Options and steps into it, its gear lit; pressed again (open), it closes Options.
//   Stepping: the D-pad or the left stick up and down (round from the bottom to the gear, and back),
//   left / right set a slider, A presses what's lit, B goes up a level (closes the group or dropdown
//   it's in), and from the top level, back out.
// - A click in a panel gives it the focus too (the screen dimmed, gamepad or not; the pad then steps
//   on from the item clicked); a click outside the panels, or the panel closing, takes it away.

const DEAD_ZONE = 0.15;
const MOVE_SPEED = 1.5; // m/s at full tilt
const SPRINT = 2; // L3 held: moving this many times as fast
const LOOK_RATE = 1.5; // radians per second at full tilt
const ZOOM_RATE = 1.2; // a trigger pulled right in: e^this times as far, or near, each second
const MENU_TILT = 0.6; // a stick tilted this far steps (as Grab.jsx's)...
const MENU_REPEAT = [0.4, 0.12]; // ...again after this long held, then this often
// the standard mapping's buttons
const BUTTON = { A: 0, B: 1, X: 2, Y: 3, LB: 4, RB: 5, LT: 6, RT: 7, view: 8, start: 9, L3: 10, R3: 11, up: 12, down: 13, left: 14, right: 15 };
const EDGES = ['A', 'B', 'X', 'Y', 'view', 'R3', 'start', 'up', 'down', 'left', 'right']; // (the buttons whose presses are read, not their holding)

/** Controls → Gyro Turning, as App.jsx last drew it: { on (and a gyro found, windowed), sensitivity }. */
export const gyroUse = { on: false, sensitivity: 1 };
/** Controls → Orbit: Object (`on`: the right stick orbits the shape, the left drag the point looked at), else User
 *  (they turn the view where you stand). View or R3 switches it, as the menu's toggle does (`toggle`, set by
 *  App.jsx: the setting, saved). `drag`: what a mouse drag under way does, whatever the setting (true: orbits; null: none). */
export const orbitMode = {
  on: false,
  drag: null,
  toggle() {
    this.on = !this.on;
  },
};

/**
 * Whether Options has the controls' focus: { active, id (its lit item; null: its gear), clicked (a click
 * in the panel gave it, kept with no gamepad connected, the rest of the screen dimmed all the same) }.
 */
const padMenu = { active: false, id: null, clicked: false };
/** Whether a menu has the focus (the Camera Tracking panel too): the view isn't turned by the gyro or the head. */
export const menuFocused = () => padMenu.active || cameraPanel.open;

/** Options' item `id` lit (null: none), in the windowed panel (both copies, in 3D: SBS); the rest of the screen dimmed while it has the focus. */
function light(id) {
  document.body.classList.toggle('menu-focus', padMenu.active); // (see styles.css)
  for (const el of document.querySelectorAll('[data-pad-focus]')) if (el.dataset.menuId !== id) delete el.dataset.padFocus;
  // (the gear focused as the page starts, App.jsx's Hud: not lit beside another)
  const focused = document.activeElement;
  if (focused?.closest?.('.hud-stack') && focused.dataset.menuId !== id) focused.blur();
  if (id == null) return;
  for (const el of document.querySelectorAll(`.hud-stack [data-menu-id="${CSS.escape(id)}"]`)) {
    if (el.dataset.padFocus) continue;
    el.dataset.padFocus = '1';
    el.scrollIntoView({ block: 'nearest' });
  }
}

/** The focus given up (the screen undimmed). */
function unfocus() {
  padMenu.active = false;
  padMenu.clicked = false;
  light(null);
}

const shaped = (v) => (Math.abs(v) < DEAD_ZONE ? 0 : (v - Math.sign(v) * DEAD_ZONE) / (1 - DEAD_ZONE));

/** How far a trigger's pulled, 0 to 1 (past a little play: some don't rest at 0). */
const pull = (button) => Math.max(0, ((button?.value ?? 0) - 0.05) / 0.95);

let activeIndex = null; // the pad last used (its index in getGamepads())

/** Whether a pad's being used: a button pressed, or a stick pushed past half way. */
const inUse = (p) => p.buttons.some((b) => b.pressed) || p.axes.some((v) => Math.abs(v) > 0.5);

/**
 * The pad last used, read: with more than one connected, whichever was last touched works the
 * controls; until one is, the first (standard mapping preferred). `switched`: it's just taken over
 * (its buttons held then aren't fresh presses). As physics-sandbox-threejs's.
 */
function readPad() {
  const pads = chosenPads();
  const used = pads.find((p) => p.index !== activeIndex && inUse(p));
  let switched = false;
  if (used) {
    switched = activeIndex != null;
    activeIndex = used.index;
  }
  let pad = pads.find((p) => p.index === activeIndex);
  if (!pad) {
    pad = pads.find((p) => p.mapping === 'standard') ?? pads[0];
    activeIndex = pad?.index ?? null;
  }
  if (!pad) return null;
  const out = {
    switched,
    ls: { x: shaped(pad.axes[0] ?? 0), y: shaped(pad.axes[1] ?? 0) },
    rs: { x: shaped(pad.axes[2] ?? 0), y: shaped(pad.axes[3] ?? 0) },
  };
  out.zoom = pull(pad.buttons[BUTTON.LT]) - pull(pad.buttons[BUTTON.RT]); // (> 0: out)
  for (const [name, i] of Object.entries(BUTTON)) out[name] = Boolean(pad.buttons[i]?.pressed);
  return out;
}

const buttonsOf = (pad) => Object.fromEntries(EDGES.map((b) => [b, pad[b]]));

const _forward = new THREE.Vector3();
const _right = new THREE.Vector3();
const _move = new THREE.Vector3();

/** The way the camera faces, level, and its right (either way up: camera.up is ±Y, see viewTurns.js): into `_forward`, `_right`. */
function levelAxes(camera) {
  camera.getWorldDirection(_forward);
  _forward.y = 0;
  if (_forward.lengthSq() < 1e-8) _forward.set(0, 0, -1).applyQuaternion(camera.quaternion).setY(0);
  _forward.normalize();
  _right.crossVectors(_forward, camera.up).normalize();
}


/**
 * The gamepad, windowed (`enabled`). `options`: Options' template (menu.js optionsPanel);
 * `onSelect(id)`: its buttons' dispatcher; `actions`: App.jsx's (the shapes, Rotate, …).
 */
export function GamepadControls({ enabled, options, onSelect, actions, model }) {
  const camera = useThree((s) => s.camera);
  const controls = useThree((s) => s.controls); // (OrbitControls, makeDefault)
  const was = useRef({}); // the buttons last frame
  const steps = useRef({});
  const sliding = useRef(null);
  const wasOpen = useRef(false);

  // Options open as the page starts: it has the focus (the rest dimmed) until it's closed or a click is elsewhere
  // (run again, not once by a ref, as React's dev double-mount's cleanup below unfocuses)
  useEffect(() => {
    if (enabled && options?.open && !padMenu.active) {
      Object.assign(padMenu, { active: true, id: MENU_TOGGLE, clicked: true });
      light(MENU_TOGGLE);
    }
  }, [enabled]); // eslint-disable-line react-hooks/exhaustive-deps

  // a click (or tap) in a panel gives it the controls' focus, the item clicked lit for the gamepad; one outside the panels takes it away
  useEffect(() => {
    if (!enabled) return;
    const onDown = (e) => {
      if (e.target instanceof Element && e.target.closest('[data-panel="performance"]')) return; // (it never takes the focus, nor from Options)
      const stack = e.target instanceof Element && e.target.closest('.hud-stack');
      if (!stack) {
        if (padMenu.active) unfocus();
        return;
      }
      const id = e.target.closest('[data-menu-id]')?.dataset.menuId ?? null;
      Object.assign(padMenu, { active: true, id, clicked: true });
      document.body.classList.add('menu-focus');
    };
    document.addEventListener('pointerdown', onDown, true);
    return () => {
      document.removeEventListener('pointerdown', onDown, true);
      if (padMenu.active) unfocus();
    };
  }, [enabled]);

  useFrame((state, dt) => {
    // Options closed (its gear clicked, Escape, …): the focus goes with it
    const open = Boolean(options?.open);
    if (padMenu.active && wasOpen.current && !open) unfocus();
    // Options opened, however (Start, its gear clicked, Enter or Escape): it takes the focus, its gear lit,
    // stepping on from there (threejs-ui). Kept with no gamepad unless Start gave it.
    if (enabled && open && !wasOpen.current) {
      Object.assign(padMenu, { active: true, id: MENU_TOGGLE, clicked: padMenu.active ? padMenu.clicked : true });
      light(MENU_TOGGLE);
    }
    wasOpen.current = open;
    // Controls → Gyro Turning: the degrees the pad's turned since last frame (taken every frame, so none pile up while it's off)
    const gyro = takeGyro();
    if (gyroUse.on && enabled && controls && !menuFocused() && (gyro.yaw || gyro.pitch)) {
      const k = gyroUse.sensitivity * THREE.MathUtils.DEG2RAD;
      unleaned(camera, () => {
        look(camera, controls, gyro.yaw * k, gyro.pitch * k); // (yaw +: turned left; pitch +: up)
        controls.update();
      });
    }
    if (cameraPanel.open) {
      // (the Camera Tracking panel reads the pad itself; what's held as it closes isn't pressed then)
      const held = enabled ? readPad() : null;
      was.current = held ? buttonsOf(held) : {};
      return;
    }
    const pad = enabled ? readPad() : null;
    if (!pad) {
      if (padMenu.active && (!enabled || !padMenu.clicked)) unfocus(); // (a click's focus kept without a gamepad)
      was.current = {};
      return;
    }
    if (pad.switched) was.current = buttonsOf(pad); // (another pad taken over: what it holds down already isn't pressed now)
    dt = Math.min(dt, 0.1);
    const now = state.clock.elapsedTime;
    const pressedNow = (b) => pad[b] && !was.current[b];
    /** Held over along `key` (dir -1, 0 or 1): -1 or 1 when it steps (at once, then again while held), else 0. */
    const step = (key, dir) => {
      const s = (steps.current[key] ??= { dir: 0, next: 0 });
      if (dir !== s.dir) {
        s.dir = dir;
        s.next = now + MENU_REPEAT[0];
        return dir;
      }
      if (dir && now >= s.next) {
        s.next = now + MENU_REPEAT[1];
        return dir;
      }
      return 0;
    };

    if (pressedNow('start') && options) {
      // Start: Options opened and stepped into (its gear lit), or (open) closed
      if (options.open) {
        onSelect(MENU_TOGGLE);
        unfocus();
      } else {
        Object.assign(padMenu, { active: true, id: null, clicked: false });
        onSelect(MENU_TOGGLE);
      }
    } else if (padMenu.active && options?.open) {
      // stepping through Options
      const list = [...focusables(options), { id: PERFORMANCE_TOGGLE, parent: null, row: Infinity, x: 0 }]; // (the Performance panel's button, beneath: the pad's way to it)
      let i = placeIn(list, padMenu.id, padMenu.trail); // (just opened: its gear, top left; gone, a choice picked: its dropdown)
      const dy = step('y', (pad.down ? 1 : pad.up ? -1 : 0) || (pad.ls.y > MENU_TILT ? 1 : pad.ls.y < -MENU_TILT ? -1 : 0));
      if (dy && list.length) {
        const next = stepCell(list, i, dy < 0 ? 'up' : 'down'); // (a row of choices at a time, keeping to the column; round from the bottom to the top, and back)
        if (next !== i) playTick();
        i = next;
      }
      let at = list[i];
      const dx = step('x', (pad.right ? 1 : pad.left ? -1 : 0) || (pad.ls.x > MENU_TILT ? 1 : pad.ls.x < -MENU_TILT ? -1 : 0));
      if (dx && at?.slider) {
        const { min, max, step: least, stride: by = least, value } = at.slider;
        const v = THREE.MathUtils.clamp(+(value + dx * by).toFixed(4), min, max);
        if (v !== value) {
          onSelect(slideId(at.id, v));
          sliding.current = at.id;
        }
      } else if (dx && at) {
        // choices two to a row: across
        const next = stepCell(list, i, dx < 0 ? 'left' : 'right');
        if (next !== i) playTick();
        at = list[(i = next)];
      }
      if (!dx && !steps.current.x?.dir && sliding.current) {
        onSelect(slideEndId(sliding.current)); // (let go: Text Size and XR Resolution take it now)
        sliding.current = null;
      }
      if (pressedNow('A') && at && !at.slider) onSelect(at.id);
      if (pressedNow('B')) {
        if (at?.parent) {
          onSelect(at.parent); // (up a level: the dropdown or group it's in closes, and is lit)
          at = { id: at.parent };
        } else {
          padMenu.active = false; // (out: the panel stays open, the sticks back on the scene)
          padMenu.clicked = false;
          playTick();
          at = null;
        }
      }
      padMenu.id = at?.id ?? null;
      padMenu.trail = trailOf(list, i);
      light(padMenu.active ? padMenu.id : null);
    } else {
      // the scene: the shapes and the model's looks, as the keys do
      if (pressedNow('A') || pressedNow('right')) actions.nextShape();
      if (pressedNow('left')) actions.prevShape();
      if (pressedNow('X')) actions.togglePause();
      if (pressedNow('Y')) actions.toggleShadow();
      if (pressedNow('view') || pressedNow('R3')) orbitMode.toggle(); // (Controls → Orbit)
      if (controls?.dollyIn && pad.zoom) unleaned(camera, () => controls.dollyIn(Math.exp(pad.zoom * ZOOM_RATE * dt))); // (over 1: out)
      // you: moved about and looking round
      const rise = (pad.up ? 1 : 0) - (pad.down ? 1 : 0);
      if (controls && (pad.ls.x || pad.ls.y || pad.rs.x || pad.rs.y || rise)) {
        levelAxes(camera);
        _move
          .set(0, 0, 0)
          .addScaledVector(_right, pad.ls.x)
          .addScaledVector(_forward, -pad.ls.y)
          .addScaledVector(camera.up, rise) // (up the screen, either way up)
          .multiplyScalar(MOVE_SPEED * (pad.L3 ? SPRINT : 1) * dt);
        unleaned(camera, () => {
          camera.position.add(_move);
          controls.target.add(_move); // (the point looked at with it, so the view doesn't turn)
          const yaw = -pad.rs.x * LOOK_RATE * dt, pitch = -pad.rs.y * LOOK_RATE * dt;
          if (orbitMode.on && model?.current && (yaw || pitch)) orbit(camera, controls, model.current.position, yaw, pitch);
          else look(camera, controls, yaw, pitch);
          controls.update();
        });
      }
    }
    was.current = buttonsOf(pad);
  });
  return null;
}
