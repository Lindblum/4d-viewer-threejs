// What each input does here, for Options → Controls (controlsGuide.js draws it) and the
// XR Control Guides (ControllerGuide.jsx labels the controllers with XR_CONTROLS).

/** XR controllers: what each part does, by hand; the XR Control Guides' labels too. */
const GRIP = 'Hold: move the shape, or a menu\nBoth grips: scale, turn\nTap twice: dock / undock\nTap 3 times: menus here';
const TRIGGER = 'Point and press\nShape: next one';
export const XR_CONTROLS = {
  left: { 'xr-standard-trigger': TRIGGER, 'xr-standard-squeeze': GRIP, 'xr-standard-thumbstick': 'Move\nGripping: push / pull, roll' },
  right: { 'xr-standard-trigger': TRIGGER, 'xr-standard-squeeze': GRIP, 'xr-standard-thumbstick': 'Turn\nGripping: push / pull, roll' },
};
/** Each input's controls (see controlsGuide.js; the gamepad's: Gamepad.jsx). */
export const CONTROLS = {
  mk: {
    mouse: {
      left: 'Drag: orbit (Orbit: User: look around)\nClick the shape: the next one',
      middle: 'Drag: pan',
      wheel: 'Zoom',
      right: 'Drag: look around\nShift + drag: orbit the shape',
    },
    keys: [
      { keys: ['→'], action: 'Next shape' },
      { keys: ['←'], action: 'Previous shape' },
      { keys: ['1'], action: 'Show / hide the shape' },
      { keys: ['2'], action: 'Shadow on / off' },
      { keys: ['Space', '/', 'P'], action: 'Automatic rotation on / off' },
      { keys: ['Enter', '/', 'Esc'], action: 'Options' },
      { keys: ['Alt', 'C'], action: 'Camera Tracking' },
      { keys: ['Alt', '2'], action: 'View Mode: Normal (2D)' },
      { keys: ['Alt', '3'], action: 'View Mode: 3D: SBS (Half)' },
      { keys: ['Alt', 'P'], action: 'Performance on / off' },
    ],
  },
  touch: {
    tap: 'The shape: the next one',
    drag: 'Orbit the shape',
    pinch: 'Zoom',
    twoDrag: 'Pan',
  },
  pad: {
    L: 'Move around\nMenus: step',
    L3: 'Held: move 2× as fast',
    LT: 'Zoom out',
    RT: 'Zoom in',
    R3: 'Orbit: User / Object',
    R: 'Orbit: User: look around\nOrbit: Object: orbit the shape',
    A: 'Next shape\nMenus: choose',
    B: 'Menus: back / out',
    X: 'Automatic rotation on / off',
    Y: 'Shadow on / off',
    view: 'Orbit: User / Object',
    dpad: 'Up / down: rise, sink\nLeft / right: shape before / after\nMenus: step',
    start: 'Options',
  },
  xr: XR_CONTROLS,
};
