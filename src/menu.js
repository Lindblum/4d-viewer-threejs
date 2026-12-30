// Options menu model shared by the windowed panel (DOM) and the XR panel
// (drawn on a canvas): groups, Model, Rotation, Controls, Display and Accessibility, each
// opening a list of setting buttons beneath it, each "Name: Value". A
// dropdown opens a list of choices beneath it (a chevron on its right); a
// slider sets a value along its track; the rest toggle when pressed.

import { CAMERA_ITEMS, cameraItems } from './eye/options.js';
import { gamepadItem } from './gamepads.js';
import { ABOUT_LINKS, LINK_PREFIX, aboutRows } from './about.js';
import { SHAPES } from './polytopeGeometry.js';
import { NO_ROTATION, ROTATION_PLANES } from './orientation.js';
import { truncatedShape } from './truncate.js';
import { COLOR_LABELS, COLOR_MODES } from './cellColors.js';
import { FACE_LOOKS, FACE_LOOK_LABELS } from './faceLooks.js';
import { EDGE_LOOKS, EDGE_LOOK_LABELS } from './Edges.jsx';
import { XR_RESOLUTION } from './xrResolution.js';
import { controlsGuide } from './controlsGuide.js';
import { CONTROLS } from './controls.js';
import { THEMES, themeLabel, themeOptions } from './theme.js';

/** Rotation's sliders (degrees), one for each pair of axes. `stride`: a gamepad's step. */
export const ROTATION = { min: -180, max: 180, step: 1, stride: 5, default: 0 };
/** Truncate's slider. `stride`: a gamepad's step. */
export const TRUNCATION = { min: 0, max: 1, step: 0.01, stride: 0.05, default: 0 };
const AXIS_NAMES = ['x (across)', 'y (up)', 'z (toward you)', 'w (the fourth)'];

const COLOR_TITLES = {
  spectral: 'By the way each cell faces: neighbours are alike',
  paired: 'A cell and the one parallel to it on the far side share a color',
  random: 'A random color for each cell',
};

export const MENU_TITLE = '4D Polytope Viewer';

/** The panels' toggle buttons: Options' gear (opens and closes it) and the View panel's (into XR or back). */
export const MENU_TOGGLE = 'menu:toggle';
export const VIEW_TOGGLE = 'view:toggle';

/**
 * The panels, one template for both renderers (the windowed one in App.jsx,
 * the XR one in XRMenuPanel.jsx), stacked top to bottom: each { id, toggle:
 * { id, icon, label }, title, status?, open, items, labels? } (items and
 * labels: see menuItems, possibleLabels). Closed, a panel shows only its
 * toggle button, top left; open, the title beside it and its items beneath.
 *
 * Options: the gear, the title, the XR status line, the menu. `menu`: { open,
 * status, items, labels }.
 */
export function optionsPanel(menu) {
  return {
    id: 'options',
    toggle: { id: MENU_TOGGLE, icon: 'gear', label: menu.open ? 'Hide options' : 'Show options' },
    title: MENU_TITLE,
    ...menu,
  };
}

/**
 * The View panel, as in grid-game-threejs: one button, never opened, that
 * switches between the Normal view and XR: HMD Stereo, showing the one it
 * switches to (outside XR the headset, in XR the monitor).
 */
export function viewPanel(inXR) {
  const label = inXR ? 'Normal view' : 'XR: HMD Stereo';
  return { id: 'view', toggle: { id: VIEW_TOGGLE, icon: inXR ? 'monitor' : 'vr', label }, title: label, open: false, items: [] };
}

/** Options → Background, in list order (passthrough last). */
export const BACKGROUNDS = ['solid', 'skybox', 'passthrough'];
const BACKGROUND_LABELS = { solid: 'Solid', skybox: 'Skybox', passthrough: 'Passthrough (XR Only)' };

/** The Vite + React starter's page colour, used for the Solid background. */
export const SOLID_BACKGROUND = '#242424';

/**
 * Options → View, in list order. Normal and the 3D views are windowed; the
 * rest are XR sessions. Phones get the phone views, headsets the HMD one.
 */
export const VIEWS = ['normal', 'sbs', 'sbsFull', 'hmd', 'phoneAR', 'phoneViewer'];
export const XR_VIEWS = ['hmd', 'phoneAR', 'phoneViewer'];
/** The windowed stereo views (see SideBySide.jsx): 3D Depth and 3D Convergence set their eyes. */
export const SCREEN_STEREO_VIEWS = ['sbs', 'sbsFull'];
const VIEW_LABELS = {
  normal: 'Normal',
  sbs: '3D: SBS (Half)',
  sbsFull: '3D: SBS (Full)',
  hmd: 'XR: HMD Stereo',
  phoneAR: 'XR: Phone AR',
  phoneViewer: 'XR: Phone Viewer',
};
export const VIEW_ICONS = { normal: 'monitor', sbs: 'monitorSbs', sbsFull: 'monitorSbsFull', hmd: 'vr', phoneAR: 'phone', phoneViewer: 'phoneViewer' };

/**
 * The views this device can show. `env`: { phone, headset, xrSupported }.
 * A headset browser's own window can't show 3D: SBS usefully, so not there.
 */
export function availableViews(env) {
  return VIEWS.filter((view) => {
    if (SCREEN_STEREO_VIEWS.includes(view)) return !env.headset;
    if (view === 'hmd') return !env.phone && env.xrSupported;
    if (view === 'phoneAR' || view === 'phoneViewer') return env.phone;
    return true;
  });
}

/**
 * A label's setting name and its value, split at the first ": ". The panels
 * draw the name on the left and the value against the right edge.
 */
export function splitLabel(label) {
  const at = label.indexOf(': ');
  return at < 0 ? { name: label, value: '' } : { name: label.slice(0, at), value: label.slice(at + 2) };
}

export const PICK_PREFIX = 'pick:';

/** Accessibility → Volume: the interface's sounds (the menu tick), 0 (off) to 100%. */
export const VOLUME = Object.freeze({ min: 0, max: 1, step: 0.1, default: 1 });

/** Accessibility → Text Size: a multiplier on the panels' text and icons, 75% to 200% (as in grid-game-threejs). */
export const TEXT_SIZE = Object.freeze({ min: 0.75, max: 2, step: 0.25, default: 1 });

/** Controls → Gyro Sensitivity: how far the view turns for a turn of the controller (as physics-sandbox-threejs's). */
export const GYRO_SENSITIVITY = Object.freeze({ min: 0.25, max: 3, step: 0.25, default: 1 });

/** Display → 3D Depth: the eyes' separation, a share of the usual 64 mm, 0 (flat) to 200%. */
export const STEREO_DEPTH = Object.freeze({ min: 0, max: 2, step: 0.1, default: 1 });

/**
 * Display → 3D Convergence: how far away, in metres, things sit at the
 * screen's depth; nearer ones come out of it, farther ones go behind.
 */
export const STEREO_CONVERGENCE = Object.freeze({ min: 0.5, max: 20, step: 0.5, default: 10 });

/** `value` within `spec` ({ min, max, step, default }), snapped to its steps. */
export function snapToSlider(spec, value) {
  const n = value == null || value === '' ? NaN : Number(value); // (nothing saved: the default, not 0)
  const v = Math.min(spec.max, Math.max(spec.min, Number.isFinite(n) ? n : spec.default));
  return +(Math.round(v / spec.step) * spec.step).toFixed(4);
}

const SLIDE_PREFIX = 'slide:';
const SLIDE_END_PREFIX = 'slideEnd:';
/** The id a slider sends to set `value`: "slide:<id>=<value>" (a pointer's press or drag, the gaze's stare). */
export const slideId = (id, value) => `${SLIDE_PREFIX}${id}=${value}`;
/** A "slide:<id>=<value>" id's { id, value }, or null for any other id. */
export function parseSlide(slide) {
  if (!slide?.startsWith(SLIDE_PREFIX)) return null;
  const [id, value] = slide.slice(SLIDE_PREFIX.length).split('=');
  return { id, value: Number(value) };
}
/** The id a slider sends when it's let go ("slideEnd:<id>"), and back: the slider's id, or null. */
export const slideEndId = (id) => `${SLIDE_END_PREFIX}${id}`;
export const parseSlideEnd = (id) => (id?.startsWith(SLIDE_END_PREFIX) ? id.slice(SLIDE_END_PREFIX.length) : null);

const percent = (v) => `${Math.round(v * 100)}%`;
const metres = (v) => `${v.toFixed(1)} m`;

/**
 * A dropdown: the button shows the current choice, and when it is open
 * (in `state.dropdowns`), lists every choice beneath it. `choices`:
 * [{ value, label, icon?, disabled?, title? }]. Choosing one sends "pick:<id>:<index>".
 */
function dropdown(state, id, choices, current) {
  return {
    open: state.dropdowns.includes(id),
    options: choices.map((choice, i) => ({ ...choice, id: `${PICK_PREFIX}${id}:${i}`, selected: choice.value === current })),
  };
}

/** Every setting in `items`, the ones inside groups included. */
export function settingItems(items) {
  return items.flatMap((item) => (item.group ? item.group.items : [item]));
}

/**
 * What the gamepad can step to in `panel` (Gamepad.jsx), top to bottom as drawn: its toggle button,
 * and open, its items, the settings of its open groups and the choices of its open dropdowns, each
 * { id, parent (the open group or dropdown it's in, or null), row, x (where it's drawn: see stepCell), slider? }.
 * Disabled ones are skipped, their places kept.
 */
export function focusables(panel) {
  const out = [{ id: panel.toggle.id, parent: null, row: 0, x: 0 }];
  let row = 0;
  if (!panel.open) return out;
  const walk = (items, parent) => {
    for (const item of items) {
      if (item.disabled) continue;
      if (item.well) {
        for (const href of Object.values(item.links ?? {})) out.push({ id: `${LINK_PREFIX}${href}`, parent, row: ++row, x: 0 }); // (a well's for reading: only its links are stepped to)
        continue;
      }
      out.push({ id: item.id, parent, row: ++row, x: 0, slider: item.slider });
      if (item.dropdown?.open) {
        // (two to a row, as both panels draw them)
        item.dropdown.options.forEach((option, i) => !option.disabled && out.push({ id: option.id, parent: item.id, row: row + 1 + Math.floor(i / 2), x: i % 2 }));
        row += Math.ceil(item.dropdown.options.length / 2);
      }
      if (item.group?.open) walk(item.group.items, item.id);
    }
  };
  walk(panel.items, null);
  return out;
}

/** The dropdown choice a "pick:<id>:<index>" id names, from `items`: { id, value } or null. */
export function pickedChoice(items, pickId) {
  const [id, index] = pickId.slice(PICK_PREFIX.length).split(':');
  const option = settingItems(items).find((item) => item.id === id)?.dropdown?.options[Number(index)];
  return option && !option.disabled ? { id, value: option.value } : null;
}

/**
 * Items: the groups Model, Rotation, Controls, Display, Accessibility and About, { id, label, icon, group: { open, items } },
 * which, when open (in `state.groups`), list their settings beneath, indented like
 * a dropdown's choices. Settings: { id, label ("Name: Value", see splitLabel),
 * icon, disabled?, title?, dropdown?, slider? } (an On / Off's drawn as a switch: toggle.js). `slider`: { min, max, step, value }. `dropdown`: { open, options: [{ id,
 * label, value, selected, icon?, disabled?, title? }] }, drawn with a chevron at the
 * far right and, when open, its options beneath. `env`: { passthroughAvailable,
 * views (available), phone, checking }.
 */
export function menuItems(state, env) {
  const settings = settingsById(state, env);
  const group = (id, label, icon, ids) => ({
    id,
    label,
    icon,
    group: { open: state.groups.includes(id), items: ids.map((setting) => settings[setting]) },
  });
  // Controls: the gyro's settings, then a drawing of what the input last touched does (controlsGuide.js)
  const input = env.input ?? 'mk';
  const controls = group('controls', 'Controls', 'controls', ['orbit', 'gamepad', 'gyroTurning', 'findGyro', 'gyroSensitivity', ...CAMERA_ITEMS]);
  if (controls.group.open) controls.group.guide = controlsGuide(input, CONTROLS);
  return [
    group('model', 'Model', 'shape', ['shape3D', 'shape4D', 'truncate', 'color', 'wBrightness', 'faces', 'edges', 'shadow']),
    group('rotation', 'Rotation', 'rotate', ['rotate', ...ROTATION_ITEMS, 'resetRotation']),
    controls,
    group('display', 'Display', 'display', ['theme', 'view', 'stereoDepth', 'stereoConvergence', 'background', 'vsync', 'xrResolution']),
    group('accessibility', 'Accessibility', 'accessibility', ['volume', 'textSize', 'controllerGuide']),
    {
      // (read-only; its text can be selected, to copy the version)
      id: 'about',
      label: 'About',
      icon: 'about',
      group: { open: state.groups.includes('about'), items: [{ id: 'about:well', well: aboutRows(MENU_TITLE), links: env.inXR ? undefined : ABOUT_LINKS, selectable: true }] },
    },
  ];
}

// the 3D turns first, as every shape has them
const ROTATION_ITEMS = ['rotateXY', 'rotateXZ', 'rotateYZ', 'rotateXW', 'rotateYW', 'rotateZW'];

function settingsById(state, env) {
  const xrMissing = !env.views.some((view) => XR_VIEWS.includes(view));
  const screenStereo = SCREEN_STEREO_VIEWS.includes(state.view);
  const inXRView = XR_VIEWS.includes(state.view);
  const gyro = env.gyro ?? {}; // { supported (WebHID), name (the connected pad, or null), status }
  // Camera, Camera Tracking (its panel), Head Tracking and Head Turning (eye/options.js; HeadCamera.jsx)
  const tracking = cameraItems(state, env, (choices, current) => dropdown(state, 'camera', choices, current), {
    recentre: 'Set Home Position, in Camera Tracking',
  }).map((item) => (inXRView ? { ...item, disabled: true, dropdown: undefined, title: 'Not in XR: the headset follows your head there' } : item));
  const noWebHID = "This browser can't read a gamepad's gyro (it needs WebHID: Chrome or Edge on a computer)";
  const items = [
    // --- Controls: what the view turns round (Gamepad.jsx's orbitMode), then a gamepad's gyro beside the right stick (gyro.js; as physics-sandbox-threejs) ---
    {
      id: 'orbit',
      label: `Orbit: ${state.orbit === 'object' ? 'Object' : 'User'}`,
      icon: state.orbit === 'object' ? 'orbitObject' : 'orbitUser',
      disabled: inXRView,
      title: inXRView
        ? 'Not in XR'
        : state.orbit === 'object'
          ? 'Left-drag and the right stick orbit round the shape. Right-drag always turns the view where you stand, Shift + right-drag orbits. R3 or View switches it'
          : 'Left-drag and the right stick turn the view where you stand, as right-drag always does; Shift + right-drag orbits round the shape. R3 or View switches it',
    },
    gamepadItem(state.gamepad, env.gamepads, (choices, current) => dropdown(state, 'gamepad', choices, current), inXRView), // (gamepads.js)
    {
      id: 'gyroTurning',
      label: `Gyro Turning: ${state.gyroTurning ? 'On' : 'Off'}`,
      icon: state.gyroTurning ? 'gyroOn' : 'gyroOff',
      disabled: !gyro.supported || inXRView, // (on first, then Gyro Controller and Gyro Sensitivity)
      title: inXRView
        ? 'Not in XR'
        : gyro.name
          ? 'Turning the gamepad turns and tilts the view, as the right stick does'
          : gyro.supported
            ? state.gyroTurning ? 'No gyro found yet: Gyro Controller picks one (a PlayStation, PS4-style or Switch Pro controller; not one in Xbox mode)' : 'Turn on, then Gyro Controller picks the gamepad (a PlayStation, PS4-style or Switch Pro controller; not one in Xbox mode)'
            : noWebHID,
    },
    {
      id: 'findGyro',
      label: gyro.name ? `Gyro Controller: ${gyro.name}` : gyro.status ? `Gyro Controller: ${gyro.status}` : 'Gyro Controller',
      icon: 'gyroOn',
      disabled: !gyro.supported || !state.gyroTurning || inXRView,
      title: !state.gyroTurning && gyro.supported
        ? 'Turn Gyro Turning on first'
        : gyro.supported
          ? "Browsers don't pass a gamepad's gyro on: click here and pick the controller (PlayStation 4 or 5, Switch Pro) to read it directly. Once picked, it's found again by itself"
          : noWebHID,
    },
    {
      id: 'gyroSensitivity',
      label: `Gyro Sensitivity: ${percent(state.gyroSensitivity)}`,
      icon: 'gyroOn',
      slider: { ...GYRO_SENSITIVITY, value: state.gyroSensitivity },
      disabled: !gyro.name || !state.gyroTurning || inXRView,
      title: !state.gyroTurning ? 'Turn Gyro Turning on first' : gyro.name ? 'How far the view turns for a turn of the controller (100%: as far)' : 'No gyro found in a gamepad',
    },
    ...tracking,
    shapeItem(state, 'shape3D', '3D Shape', true),
    shapeItem(state, 'shape4D', '4D Shape', false),
    {
      id: 'background',
      label: `Background: ${BACKGROUND_LABELS[state.background]}`,
      icon: state.background,
      dropdown: dropdown(
        state,
        'background',
        BACKGROUNDS.map((b) => {
          const unavailable = b === 'passthrough' && !env.passthroughAvailable;
          return {
            value: b,
            label: BACKGROUND_LABELS[b],
            icon: b, // (as the field shows it)
            disabled: unavailable,
            title: unavailable ? 'Passthrough needs an XR headset or a phone camera' : undefined,
          };
        }),
        state.background,
      ),
    },
    {
      id: 'theme', // (state.theme: the one shown, the system's light or dark until one's chosen)
      label: `Theme: ${themeLabel(state.theme)}`,
      icon: 'theme',
      title: "The menus' colours (until you choose, your system's light or dark)",
      dropdown: dropdown(state, 'theme', themeOptions(), state.theme),
    },
    {
      id: 'view',
      label: `View Mode: ${VIEW_LABELS[state.view]}`,
      icon: VIEW_ICONS[state.view],
      // every view, the ones this device can't show disabled
      dropdown: dropdown(
        state,
        'view',
        VIEWS.map((view) => {
          const unavailable = !env.views.includes(view);
          return {
            value: view,
            label: VIEW_LABELS[view],
            icon: VIEW_ICONS[view],
            disabled: unavailable,
            title: unavailable ? viewUnavailableReason(view, env) : undefined,
          };
        }),
        state.view,
      ),
      title: xrMissing && !env.checking ? "WebXR isn't available here. Open the page in a headset browser over HTTPS for XR." : undefined,
    },
    {
      id: 'stereoDepth',
      label: `3D Depth: ${percent(state.stereoDepth)}`,
      icon: 'stereoDepth',
      slider: { ...STEREO_DEPTH, value: state.stereoDepth },
      disabled: !screenStereo,
      title: screenStereo ? 'How far apart the eyes are: more for stronger 3D, 0% for flat' : 'Needs a 3D View Mode',
    },
    {
      id: 'stereoConvergence',
      label: `3D Convergence: ${metres(state.stereoConvergence)}`,
      icon: 'stereoConvergence',
      slider: { ...STEREO_CONVERGENCE, value: state.stereoConvergence },
      disabled: !screenStereo,
      title: screenStereo
        ? "The distance that sits at the screen's depth: nearer comes out of the screen, farther goes behind it"
        : 'Needs a 3D View Mode',
    },
    {
      id: 'truncate',
      label: `Truncate: ${percent(state.truncation)}`,
      icon: 'truncate',
      slider: { ...TRUNCATION, value: state.truncation },
      title: state.shape.base
        ? `Cuts the points off, down to the ${SHAPES.find(({ id }) => id === state.shape.base).name} at 100%`
        : `Cuts the corners off; at 100% only the cuts are left: a ${truncatedShape(state.shape, 1, SHAPES).name}`,
    },
    {
      id: 'color',
      label: `Color: ${COLOR_LABELS[state.color]}`,
      icon: 'color',
      dropdown: dropdown(state, 'color', COLOR_MODES.map((mode) => ({ value: mode, label: COLOR_LABELS[mode], title: COLOR_TITLES[mode] })), state.color),
      title: COLOR_TITLES[state.color],
    },
    {
      id: 'wBrightness',
      label: `W Brightness: ${state.wBrightness ? 'On' : 'Off'}`,
      icon: 'wBrightness',
      disabled: Boolean(state.shape.flat),
      title: state.shape.flat ? 'Needs a 4D Shape' : 'Colors by the fourth dimension too: brighter toward +w, darker toward -w',
    },
    {
      id: 'faces',
      label: `Faces: ${FACE_LOOK_LABELS[state.faces]}`,
      icon: 'faces',
      dropdown: dropdown(state, 'faces', FACE_LOOKS.map((look) => ({ value: look, label: FACE_LOOK_LABELS[look] })), state.faces),
    },
    {
      id: 'edges',
      label: `Edges: ${EDGE_LOOK_LABELS[state.edges]}`,
      icon: 'edges',
      dropdown: dropdown(state, 'edges', EDGE_LOOKS.map((look) => ({ value: look, label: EDGE_LOOK_LABELS[look] })), state.edges),
    },
    { id: 'shadow', label: `2D Shadow: ${state.showShadow ? 'On' : 'Off'}`, icon: state.showShadow ? 'on' : 'off' },
    { id: 'rotate', label: `Automatic Rotation: ${state.paused ? 'Off' : 'On'}`, icon: state.paused ? 'pause' : 'rotate', title: 'The shape turns by itself, through every plane at once, and the sliders below follow' },
    ...ROTATION_PLANES.map(({ id, name, axes }) => {
      const flat = axes[1] === 3 && state.shape.flat;
      return {
        id,
        label: `${name} Rotation: ${flat ? 0 : state.rotation[id]}°`,
        icon: 'rotationPlane',
        slider: { ...ROTATION, value: flat ? 0 : state.rotation[id] },
        disabled: flat,
        title: flat ? 'Needs a 4D Shape' : `Turns the shape in the plane of ${axes.map((axis) => AXIS_NAMES[axis]).join(' and ')}`,
      };
    }),
    { id: 'resetRotation', label: 'Reset Rotation', icon: 'resetRotation', title: 'The shape as it starts: every slider at 0°' },
    {
      id: 'vsync',
      label: `VSync: ${state.vsync ? 'On' : 'Off'}`,
      icon: state.vsync ? 'vsyncOn' : 'vsyncOff',
      title: 'On: a frame per display refresh. Off: frames as fast as they can be drawn (not in XR)',
    },
    {
      id: 'xrResolution',
      // (fixed when an XR session starts: changed during one, the session starts again when the slider's let go)
      label: `XR Resolution: ${percent(state.xrResolution)}${state.xrResolutionActive != null && state.xrResolution !== state.xrResolutionActive ? ' (on release)' : ''}`,
      icon: 'xrResolution',
      slider: { ...XR_RESOLUTION, value: state.xrResolution },
      disabled: !inXRView,
      title: inXRView ? "The headset's resolution: lower draws faster" : 'Needs an XR View Mode',
    },
    {
      id: 'volume',
      label: `Volume: ${state.volume > 0 ? percent(state.volume) : 'Off'}`,
      icon: state.volume > 0 ? 'soundOn' : 'soundOff',
      slider: { ...VOLUME, value: state.volume },
      title: "The interface's sounds (the menu tick)",
    },
    {
      id: 'textSize',
      label: `Text Size: ${percent(state.textSize)}`,
      icon: 'textSize',
      slider: { ...TEXT_SIZE, value: state.textSize },
    },
    {
      id: 'controllerGuide',
      label: `XR Control Guides: ${state.controllerGuide ? 'On' : 'Off'}`,
      icon: state.controllerGuide ? 'controllerGuideOn' : 'controllerGuideOff',
      title: "In XR, labels beside the controllers' buttons saying what they do",
    },
  ];
  return Object.fromEntries(items.map((item) => [item.id, item]));
}

/** One of the two Shape dropdowns, the 3D ones' (`flat`) or the 4D ones': None while the shape shown is in the other. */
function shapeItem(state, id, name, flat) {
  const choices = SHAPES.flatMap((shape, value) => (Boolean(shape.flat) === flat ? [{ value, label: shape.name }] : []));
  const current = SHAPES.indexOf(state.shape);
  return {
    id,
    label: `${name}: ${choices.find(({ value }) => value === current)?.label ?? 'None'}`,
    icon: id,
    dropdown: dropdown(state, id, choices, current),
  };
}

/** Why this device can't show `view` (see availableViews). */
function viewUnavailableReason(view, env) {
  if (SCREEN_STEREO_VIEWS.includes(view)) return `A headset's browser can't show ${VIEW_LABELS[view]}`;
  if (view === 'phoneAR' || view === 'phoneViewer') return 'Needs a phone';
  if (env.phone) return 'Needs a headset';
  return env.checking ? 'Checking for WebXR…' : "WebXR isn't available here. Open the page in a headset browser over HTTPS for XR.";
}

/** A shape's name and Schläfli symbol, if it has one, e.g. `Tesseract {4,3,3}` (the Header Label's; the menu shows the name alone). */
export const shapeLabel = (shape) => [shape.name, shape.schlafli].filter(Boolean).join(' ');

/**
 * Every label the settings can show in this environment, so both panels can
 * size themselves to the widest one and not change width as values change.
 * (The groups' labels are short, so they don't set it; the panels also fit
 * the dropdowns' choices, two to a row.)
 */
function labelSets(env) {
  const labels = new Set();
  const sliderNames = new Set(); // (a slider's row is its label and a track)
  const backgrounds = BACKGROUNDS.filter((b) => b !== 'passthrough' || env.passthroughAvailable);
  for (const shape of SHAPES)
    for (const flag of [false, true])
      for (const background of backgrounds)
        for (const view of env.views)
          for (const item of Object.values(settingsById({ theme: 'light', shape, truncation: 1, wBrightness: flag, showShadow: flag, paused: flag, background, view, rotation: NO_ROTATION, color: 'spectral', faces: 'glow', edges: 'off', dropdowns: [], volume: 1, textSize: 1, controllerGuide: flag, vsync: flag, xrResolution: 1, xrResolutionActive: null, stereoDepth: 1, stereoConvergence: 10, orbit: flag ? 'object' : 'user', gyroTurning: flag, gyroSensitivity: 1 }, env))) {
            labels.add(item.label);
            if (item.slider) sliderNames.add(splitLabel(item.label).name);
          }
  for (const { name } of ROTATION_PLANES) labels.add(`${name} Rotation: ${ROTATION.min}°`);
  for (const color of COLOR_MODES) labels.add(`Color: ${COLOR_LABELS[color]}`);
  for (const faces of FACE_LOOKS) labels.add(`Faces: ${FACE_LOOK_LABELS[faces]}`);
  for (const edges of EDGE_LOOKS) labels.add(`Edges: ${EDGE_LOOK_LABELS[edges]}`);
  // the sliders' widest values, and XR Control Guides both ways
  for (const theme of THEMES) labels.add(`Theme: ${themeLabel(theme)}`);
  labels.add(`Text Size: ${percent(TEXT_SIZE.max)}`);
  labels.add(`Volume: ${percent(VOLUME.max)}`);
  labels.add('Volume: Off');
  labels.add(`XR Resolution: ${percent(XR_RESOLUTION.max)} (on release)`);
  labels.add(`3D Depth: ${percent(STEREO_DEPTH.max)}`);
  labels.add(`3D Convergence: ${metres(STEREO_CONVERGENCE.max)}`);
  for (const flag of [false, true]) {
    labels.add(`XR Control Guides: ${flag ? 'On' : 'Off'}`);
    labels.add(`VSync: ${flag ? 'On' : 'Off'}`);
  }
  // the gyro's, whatever's connected
  labels.add('Camera: Integrated Camera'); // (a longer name's cut short)
  labels.add('Gamepad: Switch Pro Controller');
  labels.add('Gyro Turning: No Gyro Found');
  labels.add(`Gyro Sensitivity: ${percent(GYRO_SENSITIVITY.max)}`);
  labels.add('Gyro Controller: No Gyro in It');
  labels.add('Gyro Controller: PS4-Style Controller');
  return { labels: [...labels], sliderNames: [...sliderNames] };
}

export const possibleLabels = (env) => labelSets(env).labels;
/** The names of the sliders among possibleLabels: the windowed panel sizes their rows with a track. */
export const possibleSliderNames = (env) => labelSets(env).sliderNames;
