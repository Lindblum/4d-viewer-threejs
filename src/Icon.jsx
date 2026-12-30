import themeSvg from 'lineicons/assets/svgs/regular/colour-palette-3.svg?raw';
import themeLightSvg from 'lineicons/assets/svgs/regular/sun-1.svg?raw';
import themeDarkSvg from 'lineicons/assets/svgs/regular/moon-half-right-5.svg?raw';
import themeGreenSvg from 'lineicons/assets/svgs/regular/leaf-1.svg?raw';
import themePinkSvg from 'lineicons/assets/svgs/regular/heart.svg?raw';
import sun from 'lineicons/assets/svgs/regular/sun-1.svg?raw';
import ban from 'lineicons/assets/svgs/regular/ban-2.svg?raw';
import globe from 'lineicons/assets/svgs/regular/globe-1.svg?raw';
import picture from 'lineicons/assets/svgs/regular/gallery.svg?raw';
import eye from 'lineicons/assets/svgs/regular/eye.svg?raw';
import gear from 'lineicons/assets/svgs/regular/gear-1.svg?raw';
import rotate from 'lineicons/assets/svgs/regular/refresh-circle-1-clockwise.svg?raw';
import pause from 'lineicons/assets/svgs/regular/pause.svg?raw';
import bucket from 'lineicons/assets/svgs/regular/paint-bucket.svg?raw';
import diamond from 'lineicons/assets/svgs/regular/diamonds-1.svg?raw';
import chevronDown from 'lineicons/assets/svgs/regular/chevron-down.svg?raw';
import chevronUp from 'lineicons/assets/svgs/regular/chevron-up.svg?raw';
import check from 'lineicons/assets/svgs/regular/check.svg?raw';
import gamepad from 'lineicons/assets/svgs/regular/game-pad-modern-1.svg?raw';
import volume from 'lineicons/assets/svgs/regular/volume-high.svg?raw';
import volumeMute from 'lineicons/assets/svgs/regular/volume-mute.svg?raw';
import gauge from 'lineicons/assets/svgs/regular/gauge-1.svg?raw';
import mouse from 'lineicons/assets/svgs/regular/mouse-2.svg?raw';
import { orbitObject, orbitUser } from './orbitIcons.js';
import { cameraIcons } from './eye/icons.js';

// Lineicons ship with a fixed fill; recolour to follow the surrounding text
// and size to the font.
const recolour = (svg) =>
  svg
    .replace(/fill="#323544"/g, 'fill="currentColor"')
    .replace(/\swidth="\d+"\sheight="\d+"/, ' width="1.25em" height="1.25em" aria-hidden="true"');

// The free Lineicons set has no VR headset (its "oculus" icon is the brand
// wordmark) and no cube, so these are drawn to match: 24px grid, 1.5px
// rounded strokes.
const headset = `<svg width="1.25em" height="1.25em" viewBox="0 0 24 24" fill="none" aria-hidden="true" xmlns="http://www.w3.org/2000/svg">
<path d="M5.5 7h13A2.5 2.5 0 0 1 21 9.5v5a2.5 2.5 0 0 1-2.5 2.5h-3.13a1.5 1.5 0 0 1-1.3-.76l-.77-1.35a1.5 1.5 0 0 0-2.6 0l-.77 1.35a1.5 1.5 0 0 1-1.3.76H5.5A2.5 2.5 0 0 1 3 14.5v-5A2.5 2.5 0 0 1 5.5 7Z" stroke="currentColor" stroke-width="1.5" stroke-linejoin="round"/>
<path d="M3 11.5H1.75M21 11.5h1.25" stroke="currentColor" stroke-width="1.5" stroke-linecap="round"/>
</svg>`;

// 4D Shape: a tesseract, a cube within a cube
const tesseract = `<svg width="1.25em" height="1.25em" viewBox="0 0 24 24" fill="none" aria-hidden="true" xmlns="http://www.w3.org/2000/svg">
<path d="M3.5 3.5h17v17h-17z" stroke="currentColor" stroke-width="1.5" stroke-linejoin="round"/>
<path d="M8.75 8.75h6.5v6.5h-6.5z" stroke="currentColor" stroke-width="1.5" stroke-linejoin="round"/>
<path d="m3.5 3.5 5.25 5.25M20.5 3.5l-5.25 5.25M3.5 20.5l5.25-5.25M20.5 20.5l-5.25-5.25" stroke="currentColor" stroke-width="1.5" stroke-linecap="round"/>
</svg>`;

// Truncate: a shape with its point cut off
const truncate = `<svg width="1.25em" height="1.25em" viewBox="0 0 24 24" fill="none" aria-hidden="true" xmlns="http://www.w3.org/2000/svg">
<path d="M8.5 9.75h7l5.25 10H3.25l5.25-10Z" stroke="currentColor" stroke-width="1.5" stroke-linejoin="round"/>
<path d="M9.9 7 12 3l2.1 4" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round" stroke-dasharray="1.6 2.4"/>
</svg>`;

// W Brightness: half dark, half light
const wBrightness = `<svg width="1.25em" height="1.25em" viewBox="0 0 24 24" fill="none" aria-hidden="true" xmlns="http://www.w3.org/2000/svg">
<circle cx="12" cy="12" r="8.25" stroke="currentColor" stroke-width="1.5"/>
<path d="M12 3.75a8.25 8.25 0 0 1 0 16.5V3.75Z" fill="currentColor"/>
</svg>`;

// Rotation's sliders: a pair of axes, and the turn from one to the other
const rotationPlane = `<svg width="1.25em" height="1.25em" viewBox="0 0 24 24" fill="none" aria-hidden="true" xmlns="http://www.w3.org/2000/svg">
<path d="M4.75 3.25v16h16M4.75 7.25a12 12 0 0 1 12 12M8.75 4.75l-4 2.5 3 3.5" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round"/>
</svg>`;

// Reset Rotation: a turn back round to a dot
const resetRotation = `<svg width="1.25em" height="1.25em" viewBox="0 0 24 24" fill="none" aria-hidden="true" xmlns="http://www.w3.org/2000/svg">
<path d="M4.75 8.5a8 8 0 1 1-.6 5.5M4.5 3.75V8.5h4.75" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round"/>
<circle cx="12" cy="12" r="1.75" fill="currentColor"/>
</svg>`;

const cube = `<svg width="1.25em" height="1.25em" viewBox="0 0 24 24" fill="none" aria-hidden="true" xmlns="http://www.w3.org/2000/svg">
<path d="M12 2.75 20.25 7.25v9.5L12 21.25 3.75 16.75v-9.5L12 2.75Z" stroke="currentColor" stroke-width="1.5" stroke-linejoin="round"/>
<path d="M3.75 7.25 12 11.75l8.25-4.5M12 11.75v9.5" stroke="currentColor" stroke-width="1.5" stroke-linejoin="round"/>
</svg>`;

// Solid background: a filled rectangle, as in grid-game-threejs
const solid = `<svg width="1.25em" height="1.25em" viewBox="0 0 24 24" fill="none" aria-hidden="true" xmlns="http://www.w3.org/2000/svg">
<rect x="2.75" y="5" width="18.5" height="14" rx="1.5" fill="currentColor" fill-opacity="0.35" stroke="currentColor" stroke-width="1.5"/>
</svg>`;

// Stereo: a pair of eyes (one-eye Mono is Lineicons' eye)
const eyes = `<svg width="1.25em" height="1.25em" viewBox="0 0 24 24" fill="none" aria-hidden="true" xmlns="http://www.w3.org/2000/svg">
<path d="M1.75 12C3.5 9 9 9 10.75 12 9 15 3.5 15 1.75 12Z M13.25 12C15 9 20.5 9 22.25 12 20.5 15 15 15 13.25 12Z" stroke="currentColor" stroke-width="1.5" stroke-linejoin="round"/>
<circle cx="6.25" cy="12" r="1.4" fill="currentColor"/>
<circle cx="17.75" cy="12" r="1.4" fill="currentColor"/>
</svg>`;

// View Mode icons, drawn to match: a screen, the screen split in two,
// the screen in rows, a phone, and a phone turned sideways in a viewer (two lenses)
const monitor = `<svg width="1.25em" height="1.25em" viewBox="0 0 24 24" fill="none" aria-hidden="true" xmlns="http://www.w3.org/2000/svg">
<rect x="2.75" y="4.25" width="18.5" height="12" rx="1.75" stroke="currentColor" stroke-width="1.5"/>
<path d="M12 16.25v3.5M8.5 19.75h7" stroke="currentColor" stroke-width="1.5" stroke-linecap="round"/>
</svg>`;

// Display: the screen, as Normal view's
const display = monitor;

const monitorSbs = monitor.replace(
  '</svg>',
  `<path d="M12 6v8.5" stroke="currentColor" stroke-width="1.5" stroke-linecap="round"/>
<circle cx="7.4" cy="10.25" r="1.4" fill="currentColor"/>
<circle cx="16.6" cy="10.25" r="1.4" fill="currentColor"/>
</svg>`,
);

// 3D: SBS (Full): the split screen with a whole, unsqueezed eye in each half
const monitorSbsFull = monitor.replace(
  '</svg>',
  `<path d="M12 6v8.5" stroke="currentColor" stroke-width="1.5" stroke-linecap="round"/>
<circle cx="7.4" cy="10.25" r="2.4" stroke="currentColor" stroke-width="1.5"/>
<circle cx="16.6" cy="10.25" r="2.4" stroke="currentColor" stroke-width="1.5"/>
</svg>`,
);

// 3D Depth: two frames offset, one before the other (the two eyes' views), as grid-game-threejs draws it
const stereoDepth = `<svg width="1.25em" height="1.25em" viewBox="0 0 24 24" fill="none" aria-hidden="true" xmlns="http://www.w3.org/2000/svg">
<path d="M4.57 7.87H14.48V17.78H4.57Z" stroke="currentColor" stroke-width="1.5" stroke-linejoin="round"/>
<path d="M9.52 7.87V5.4H19.43V15.3H14.48" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round" stroke-opacity="0.55"/>
</svg>`;

// 3D Convergence: two eyes' lines of sight meeting at a point, as grid-game-threejs draws it
const stereoConvergence = `<svg width="1.25em" height="1.25em" viewBox="0 0 24 24" fill="none" aria-hidden="true" xmlns="http://www.w3.org/2000/svg">
<circle cx="6.63" cy="18.19" r="1.44" stroke="currentColor" stroke-width="1.5"/>
<circle cx="17.37" cy="18.19" r="1.44" stroke="currentColor" stroke-width="1.5"/>
<path d="M7.25 16.54 12 5.81l4.75 10.73" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round"/>
<circle cx="12" cy="5.81" r="1.03" fill="currentColor"/>
</svg>`;

const phone = `<svg width="1.25em" height="1.25em" viewBox="0 0 24 24" fill="none" aria-hidden="true" xmlns="http://www.w3.org/2000/svg">
<rect x="6.75" y="2.75" width="10.5" height="18.5" rx="2" stroke="currentColor" stroke-width="1.5"/>
<path d="M10.75 18.25h2.5" stroke="currentColor" stroke-width="1.5" stroke-linecap="round"/>
</svg>`;

const phoneViewer = `<svg width="1.25em" height="1.25em" viewBox="0 0 24 24" fill="none" aria-hidden="true" xmlns="http://www.w3.org/2000/svg">
<rect x="2.75" y="6.75" width="18.5" height="10.5" rx="2" stroke="currentColor" stroke-width="1.5"/>
<path d="M12 6.75v10.5" stroke="currentColor" stroke-width="1.5"/>
<circle cx="7.4" cy="12" r="2.1" stroke="currentColor" stroke-width="1.5"/>
<circle cx="16.6" cy="12" r="2.1" stroke="currentColor" stroke-width="1.5"/>
</svg>`;

// Edges: a wire frame, a ball at each corner
const edges = `<svg width="1.25em" height="1.25em" viewBox="0 0 24 24" fill="none" aria-hidden="true" xmlns="http://www.w3.org/2000/svg">
<path d="M5 5h14v14H5z" stroke="currentColor" stroke-width="1.5" stroke-linejoin="round"/>
<circle cx="5" cy="5" r="2" fill="currentColor"/>
<circle cx="19" cy="5" r="2" fill="currentColor"/>
<circle cx="5" cy="19" r="2" fill="currentColor"/>
<circle cx="19" cy="19" r="2" fill="currentColor"/>
</svg>`;

// XR unavailable: the headset, struck through
const headsetOff = headset.replace(
  '</svg>',
  `<path d="M3.5 3.5 20.5 20.5" stroke="currentColor" stroke-width="1.5" stroke-linecap="round"/>
</svg>`,
);

// Controls: a gamepad, as grid-game-threejs's (its outline, D-pad and two buttons)
const controls = `<svg width="1.25em" height="1.25em" viewBox="0 0 24 24" fill="none" aria-hidden="true" xmlns="http://www.w3.org/2000/svg">
<path d="M7.2 7.2h9.6l3.84 1.44 1.92 7.2-2.4 2.88-4.32-3.36H8.16l-4.32 3.36-2.4-2.88 1.92-7.2Z" stroke="currentColor" stroke-width="1.5" stroke-linejoin="round"/>
<path d="M7.2 9.6v3.36M5.52 11.28h3.36" stroke="currentColor" stroke-width="1.5" stroke-linecap="round"/>
<circle cx="15.84" cy="10.32" r="1" fill="currentColor"/>
<circle cx="17.76" cy="12.48" r="1" fill="currentColor"/>
</svg>`;

// Accessibility: a figure with open arms, in a circle (grid-game-threejs's, drawn on this grid; the same in every project)
const accessibility = `<svg width="1.25em" height="1.25em" viewBox="0 0 24 24" fill="none" aria-hidden="true" xmlns="http://www.w3.org/2000/svg">
<circle cx="12" cy="12" r="9.6" stroke="currentColor" stroke-width="1.5"/>
<circle cx="12" cy="6.5" r="1.5" fill="currentColor"/>
<path d="M6.25 9.6h11.5M12 9.6v4.3M9.1 18.7l2.9-4.8 2.9 4.8" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round"/>
</svg>`;

// About: an i in a circle (the circle as Accessibility's; the same in every project)
const about = `<svg width="1.25em" height="1.25em" viewBox="0 0 24 24" fill="none" aria-hidden="true" xmlns="http://www.w3.org/2000/svg">
<circle cx="12" cy="12" r="9.6" stroke="currentColor" stroke-width="1.5"/>
<circle cx="12" cy="7.5" r="1" fill="currentColor"/>
<path d="M12 11.1v5.9" stroke="currentColor" stroke-width="1.5" stroke-linecap="round"/>
</svg>`;

// Text Size: a big A beside a small one (the same in every project)
const textSize = `<svg width="1.25em" height="1.25em" viewBox="0 0 24 24" fill="none" aria-hidden="true" xmlns="http://www.w3.org/2000/svg">
<path d="M2.75 19.25 8 4.75l5.25 14.5M4.6 14.25h6.8" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round"/>
<path d="M14.25 19.25 17.75 10l3.5 9.25M15.5 16.25h4.5" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round"/>
</svg>`;

// VSync, as in grid-game-threejs: a display with a frame edge running
// straight down it, or, off, torn: the edge jumping sideways halfway down
const vsyncOn = monitor.replace(
  '</svg>',
  `<path d="M10.5 6.75v7" stroke="currentColor" stroke-width="1.5" stroke-linecap="round"/>
</svg>`,
);
const vsyncOff = monitor.replace(
  '</svg>',
  `<path d="M9.5 6.75v3.5M13.5 10.25v3.5" stroke="currentColor" stroke-width="1.5" stroke-linecap="round"/>
<path d="M6 10.25h12" stroke="currentColor" stroke-width="1" stroke-opacity="0.45" stroke-linecap="round"/>
</svg>`,
);

// XR Resolution: a pixel grid, its cells finer toward one corner (as in grid-game-threejs)
const xrResolution = `<svg width="1.25em" height="1.25em" viewBox="0 0 24 24" fill="none" aria-hidden="true" xmlns="http://www.w3.org/2000/svg">
<rect x="3.75" y="3.75" width="16.5" height="16.5" rx="1.5" stroke="currentColor" stroke-width="1.5"/>
<path d="M12 3.75v16.5M3.75 12h16.5" stroke="currentColor" stroke-width="1.5"/>
<path d="M7.9 3.75V12M3.75 7.9H12" stroke="currentColor" stroke-width="1" stroke-opacity="0.6"/>
</svg>`;

// XR Control Guides: a gamepad, struck through when off
const controllerGuideOn = recolour(gamepad);
const controllerGuideOff = recolour(gamepad).replace(
  '</svg>',
  `<path d="M3.5 3.5 20.5 20.5" stroke="currentColor" stroke-width="1.5" stroke-linecap="round"/>
</svg>`,
);

// Controls → Gyro Turning: a gamepad, an arc above it turning (physics-sandbox-threejs's); off, struck through
const gyro = `<svg width="1.25em" height="1.25em" viewBox="0 0 24 24" fill="none" aria-hidden="true" xmlns="http://www.w3.org/2000/svg"><path d="M7.2 11.2h9.6l3.84 1.44 1.92 5.2-2.4 2.4-4.32-2.6H8.16l-4.32 2.6-2.4-2.4 1.92-5.2ZM6 6.5a8.5 5 0 0 1 12 0M18 6.5l.4-2.6M18 6.5l-2.6-.2" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round"/></svg>`;

// the input last touched, in the Header Label (threejs-ui ICONS.md): a tapping finger, a pair of controllers
const inputIcon = (d) => `<svg width="1.25em" height="1.25em" viewBox="0 0 24 24" fill="none" aria-hidden="true" xmlns="http://www.w3.org/2000/svg"><path d="${d}" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round"/></svg>`;
const inputTouch = inputIcon('M9.5 14.75V8.5a1.5 1.5 0 0 1 3 0v4.75l4.4.9a2 2 0 0 1 1.6 2.3l-.5 2.9a3 3 0 0 1-3 2.4h-2.6a3 3 0 0 1-2.4-1.2l-3.3-4.3a1.4 1.4 0 0 1 2.1-1.85ZM6.75 9.9a4.5 4.5 0 1 1 8.5 0');
const inputXR = inputIcon('M10 7.25a3.75 3.75 0 1 1-7.5 0 3.75 3.75 0 0 1 7.5 0ZM6.25 7.25h.01M4.5 10.6l1.15 8.2a1.8 1.8 0 0 0 3.55-.5l-1-7.85M21.5 7.25a3.75 3.75 0 1 1-7.5 0 3.75 3.75 0 0 1 7.5 0ZM17.75 7.25h.01M19.5 10.6l-1.15 8.2a1.8 1.8 0 0 1-3.55-.5l1-7.85');

const ICONS = {
  ...cameraIcons, // (Camera Tracking's: eye/icons.js)
  theme: recolour(themeSvg),
  themeLight: recolour(themeLightSvg),
  themeDark: recolour(themeDarkSvg),
  themeGreen: recolour(themeGreenSvg),
  themePink: recolour(themePinkSvg),
  inputMouse: recolour(mouse),
  inputTouch,
  inputPad: controls,
  inputXR,
  load: recolour(gauge), // the Performance panel (LI gauge-1)
  orbitUser, // Controls → Orbit: User
  orbitObject, // Controls → Orbit: Object
  soundOn: recolour(volume),
  soundOff: recolour(volumeMute),
  mono: recolour(eye),
  stereo: eyes,
  vr: headset,
  vrOff: headsetOff,
  on: recolour(sun),
  off: recolour(ban),
  solid,
  gear: recolour(gear),
  skybox: recolour(globe),
  passthrough: recolour(picture),
  rotate: recolour(rotate),
  pause: recolour(pause),
  shape: cube,
  shape3D: cube,
  shape4D: tesseract,
  edges,
  monitor,
  display,
  monitorSbs,
  monitorSbsFull,
  stereoDepth,
  stereoConvergence,
  phone,
  phoneViewer,
  truncate,
  color: recolour(bucket),
  wBrightness,
  rotationPlane,
  resetRotation,
  faces: recolour(diamond),
  // a dropdown, closed and open, and the chosen option in its list
  dropdown: recolour(chevronDown),
  dropdownOpen: recolour(chevronUp),
  check: recolour(check),
  accessibility,
  about,
  controls,
  textSize,
  xrResolution,
  vsyncOn,
  vsyncOff,
  controllerGuideOn,
  controllerGuideOff,
  gyroOn: gyro,
  gyroOff: gyro.replace('</svg>', '<path d="M3.5 3.5 20.5 20.5" stroke="currentColor" stroke-width="1.5" stroke-linecap="round"/></svg>'),
};

/** An icon as a standalone SVG in a fixed colour, for drawing onto a canvas. */
export function iconSvg(name, color = '#ffffff') {
  return (ICONS[name] ?? '')
    .replace(/currentColor/g, color)
    .replace(/width="1\.25em" height="1\.25em"/, 'width="96" height="96"');
}

export default function Icon({ name }) {
  return <span className="icon" dangerouslySetInnerHTML={{ __html: ICONS[name] }} />;
}
