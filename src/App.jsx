import Well from './Well.jsx';
import { LINK_PREFIX, openLink } from './about.js';
import { Fragment, Suspense, useDeferredValue, useEffect, useLayoutEffect, useMemo, useRef, useState, useSyncExternalStore } from 'react';
import { createPortal } from 'react-dom';
import { Canvas } from '@react-three/fiber';
import { XR, createXRStore, useXRSessionModeSupported } from '@react-three/xr';
import Scene from './Scene.jsx';
import { useTheme } from './useTheme.js';
import Icon from './Icon.jsx';
import { headerIcons, shiftHeld } from './headerLabel.js';
import { HeaderLabel } from './HeaderLabel.jsx';
import { PERFORMANCE_TOGGLE, setPerf } from './perf.js';
import { usePerformance } from './usePerformance.js';
import { getLastInput, subscribeLastInput, watchXRInput } from './controlsGuide.js';
import { gyroName, gyroSupported, requestGyro, restoreGyro, subscribeGyro } from './gyro.js';
import { gyroUse, orbitMode } from './Gamepad.jsx';
import { phoneARSessionInit } from './PhoneStereo.jsx';
import { XR_RESOLUTION, setXRViewportScale } from './xrResolution.js';
import { initSound, playTick, setVolume, wakeSoundInXR } from './sound.js';
import { isToggle, switchState, toggleProps } from './toggle.js';
import { useViewKeys } from './viewKeys.js';
import CameraPanel from './eye/CameraPanel.jsx';
import HeadGuide from './eye/HeadGuide.jsx';
import { useCameraTracking } from './eye/useCameraTracking.js';
import { cameraPanel, useCameraKey } from './cameraPanel.js';
import { ALLOW_CAMERAS, CAMERA_DEFAULTS, CAMERA_SLIDERS, CAMERA_TOGGLES } from './eye/options.js';
import { AUTO, choosePad, useGamepads } from './gamepads.js';
import { CardboardOverlay, canUseCardboard, enterCardboard, exitCardboard } from './Cardboard.jsx';
import { DEFAULT_SHAPE_INDEX, SHAPES, buildPolytope } from './polytopeGeometry.js';
import { NO_ROTATION, orientation } from './orientation.js';
import { truncatedShape } from './truncate.js';
import {
  GYRO_SENSITIVITY,
  MENU_TOGGLE,
  PICK_PREFIX,
  VIEW_TOGGLE,
  TEXT_SIZE,
  VOLUME,
  STEREO_CONVERGENCE,
  STEREO_DEPTH,
  SCREEN_STEREO_VIEWS,
  splitLabel,
  XR_VIEWS,
  availableViews,
  menuItems,
  optionsPanel,
  parseSlide,
  parseSlideEnd,
  pickedChoice,
  ROTATION,
  TRUNCATION,
  possibleLabels,
  possibleSliderNames,
  settingItems,
  slideEndId,
  slideId,
  shapeLabel,
  snapToSlider,
  viewPanel,
  VIEW_ICONS,
} from './menu.js';

// How the display settings work:
//   Background (Solid / Skybox / Passthrough): what is behind the model. Changes live.
//   View: picks from the views this device supports (see menu.js):
//     Normal and 3D: SBS (Half, for 3D TVs; Full, for phone viewers like
//     Cardboard) are windowed; 3D Depth and 3D Convergence set their eyes.
//     The XR views start a session, only from a tap, as browsers require.
//
// XR: HMD Stereo (headsets) starts an AR session where supported (so every
// background, passthrough included, can be switched live), otherwise VR.
// XR: Phone AR / Phone Viewer start one AR session (tracked by ARCore) that
// the app draws as one view, or two lens-corrected eyes for a phone viewer;
// switching between the two is live. Phones without AR get a view steered by
// the motion sensors instead, with the rear camera for passthrough.

// kept as a reference: the store reads it whenever a session starts
const xrOptions = {
  // controllers and hands get ray / touch pointers by default
  frameRate: 'high',
  // headset emulator on localhost during development only
  emulate: import.meta.env.DEV ? 'metaQuest3' : false,
  foveation: 0.5,
  frameBufferScaling: undefined, // Options → Display → XR Resolution, set as each session starts (see enterXR)
};
const store = createXRStore(xrOptions);

/**
 * The phone AR session: the library's defaults plus raw camera access, for
 * passthrough in stereo, and the store's DOM overlay, for the menu in Phone AR.
 */
function enterPhoneAR() {
  xrOptions.customSessionInit = phoneARSessionInit(store.getState().domOverlayRoot);
  try {
    return store.enterAR(); // session options are built synchronously here
  } finally {
    xrOptions.customSessionInit = undefined;
  }
}

/**
 * Phones and tablets, whose WebXR shows a single view. Detected by the
 * device rather than by WebXR support: some phone browsers also report VR.
 */
function isPhone() {
  if (isHeadsetBrowser()) return false;
  return /Android|iPhone|iPad|Mobile/i.test(navigator.userAgent) && canUseCardboard();
}

/** A headset's own browser (Quest, Pico, Wolvic). */
function isHeadsetBrowser() {
  return /OculusBrowser|Quest|Pico|Wolvic/i.test(navigator.userAgent);
}

const wrap = (i, n) => (i + n) % n;
// `list` with `id` added, or taken out if it was there
/** `id` added to the list, or taken out if there; added, it closes the others at its level (`siblings`), to save the panel's height (threejs-ui). */
const toggleAlone = (id, siblings) => (list) => (list.includes(id) ? list.filter((x) => x !== id) : [...list.filter((x) => !siblings.includes(x)), id]);

// Accessibility settings and XR Resolution are remembered in this browser
const ACCESSIBILITY_KEY = '4d-viewer.accessibility';
const XR_RESOLUTION_KEY = '4d-viewer.xrResolution';
const VSYNC_KEY = '4d-viewer.vsync';

function loadVSync() {
  try {
    return JSON.parse(localStorage.getItem(VSYNC_KEY)) !== false;
  } catch {
    return true;
  }
}

const ROTATION_FOLLOW_MS = 100; // how often Rotation's sliders are moved along with Automatic
const CONTROLS_KEY = '4d-viewer.controls'; // Controls → Orbit, Gyro Turning, Gyro Sensitivity, and the camera's (eye/options.js)

/** Controls, as last left: { orbit ('user' | 'object'), gamepad, gyroTurning, gyroSensitivity, and CAMERA_DEFAULTS' }. */
function loadControls() {
  let saved = {};
  try {
    saved = JSON.parse(localStorage.getItem(CONTROLS_KEY)) ?? {};
  } catch {
    // (storage blocked or unreadable: the defaults)
  }
  const camera = { ...CAMERA_DEFAULTS, ...(typeof saved.camera === 'string' && { camera: saved.camera }) };
  for (const id of CAMERA_TOGGLES) camera[id] = saved[id] === true;
  for (const [id, spec] of Object.entries(CAMERA_SLIDERS)) camera[id] = snapToSlider(spec, saved[id]);
  return { orbit: saved.orbit === 'user' ? 'user' : 'object', gamepad: typeof saved.gamepad === 'string' ? saved.gamepad : AUTO, gyroTurning: saved.gyroTurning === true, gyroSensitivity: snapToSlider(GYRO_SENSITIVITY, saved.gyroSensitivity), ...camera };
}

const STEREO_KEY = '4d-viewer.stereo';

/** Display → 3D Depth and 3D Convergence: { stereoDepth, stereoConvergence }. */
function loadStereo() {
  let saved = {};
  try {
    saved = JSON.parse(localStorage.getItem(STEREO_KEY)) ?? {};
  } catch {
    // (storage blocked or unreadable: the defaults)
  }
  return {
    stereoDepth: snapToSlider(STEREO_DEPTH, saved.stereoDepth),
    stereoConvergence: snapToSlider(STEREO_CONVERGENCE, saved.stereoConvergence),
  };
}

function loadXRResolution() {
  try {
    return snapToSlider(XR_RESOLUTION, JSON.parse(localStorage.getItem(XR_RESOLUTION_KEY)));
  } catch {
    return XR_RESOLUTION.default;
  }
}

function loadAccessibility() {
  let saved = {};
  try {
    saved = JSON.parse(localStorage.getItem(ACCESSIBILITY_KEY)) ?? {};
  } catch {
    // (storage blocked or unreadable: the defaults)
  }
  return {
    volume: snapToSlider(VOLUME, saved.volume),
    textSize: snapToSlider(TEXT_SIZE, saved.textSize),
    controllerGuide: saved.controllerGuide === true,
  };
}

function useViewerState() {
  const [shapeIndex, setShapeIndex] = useState(DEFAULT_SHAPE_INDEX);
  const [truncation, setTruncation] = useState(TRUNCATION.default); // how much is cut off the shape's corners (truncate.js)
  const [background, setBackground] = useState('skybox'); // 'solid' | 'skybox' | 'passthrough'
  const [screenView, setScreenView] = useState('normal'); // outside XR: 'normal' | 'sbs' | 'sbsFull'
  const [phoneStereo, setPhoneStereo] = useState(true); // phone XR: two lens-corrected eyes
  const [handheld, setHandheld] = useState(false); // the motion-sensor view is showing (phones without AR)
  const [showPolytope, setShowPolytope] = useState(true);
  const [showShadow, setShowShadow] = useState(true);
  const [color, setColor] = useState('spectral'); // see cellColors.js
  const [wBrightness, setWBrightness] = useState(false); // the colors brighter or darker by w
  const [rotation, setRotation] = useState(NO_ROTATION); // the six planes' angles, as Rotation's sliders show them (orientation.js has them)
  const [faces, setFaces] = useState('glow'); // see faceLooks.js
  const [edges, setEdges] = useState('off'); // see Edges.jsx
  const [paused, setPaused] = useState(false);
  const [keepXRPose, setKeepXRPose] = useState(false); // the XR session is starting again (XR Resolution): the model stays put
  const [menuOpen, setMenuOpen] = useState(true); // shared by the windowed and XR panels
  const [groups, setGroups] = useState([]); // the groups (Model / Display / Accessibility) whose settings are open, likewise
  const [dropdowns, setDropdowns] = useState([]); // the dropdowns whose lists are open, likewise
  const [accessibility, setAccessibility] = useState(loadAccessibility); // { volume, textSize, controllerGuide }
  useEffect(() => {
    try {
      localStorage.setItem(ACCESSIBILITY_KEY, JSON.stringify(accessibility));
    } catch {
      // (not remembered)
    }
  }, [accessibility]);
  const [vsync, setVSync] = useState(loadVSync); // Options → Display → VSync (see FramePacing)
  useEffect(() => {
    try {
      localStorage.setItem(VSYNC_KEY, JSON.stringify(vsync));
    } catch {
      // (not remembered)
    }
  }, [vsync]);
  const [controls, setControls] = useState(loadControls); // { orbit, gyroTurning, gyroSensitivity }
  useEffect(() => {
    try {
      localStorage.setItem(CONTROLS_KEY, JSON.stringify(controls));
    } catch {
      // (not remembered)
    }
  }, [controls]);
  const [stereo, setStereo] = useState(loadStereo); // { stereoDepth, stereoConvergence }
  useEffect(() => {
    try {
      localStorage.setItem(STEREO_KEY, JSON.stringify(stereo));
    } catch {
      // (not remembered)
    }
  }, [stereo]);
  const [xrResolution, setXRResolution] = useState(loadXRResolution);
  const [xrResolutionActive, setXRResolutionActive] = useState(null); // the XR session's own (fixed when it starts), while in one
  useEffect(() => {
    try {
      localStorage.setItem(XR_RESOLUTION_KEY, JSON.stringify(xrResolution));
    } catch {
      // (not remembered)
    }
  }, [xrResolution]);
  // turned down during a session: shown at once, each eye drawn into less of the framebuffer
  useEffect(() => setXRViewportScale(xrResolution, xrResolutionActive), [xrResolution, xrResolutionActive]);
  // Volume: every interface sound (the menu tick)
  useEffect(() => setVolume(accessibility.volume), [accessibility.volume]);
  // Text Size being dragged: only its label shows the new size, until it's let go (the panels
  // growing under the pointer as it moved would move the slider under it too), as in physics-sandbox-threejs
  const [textSizeDragged, setTextSizeDragged] = useState(null);
  const dragged = useRef(null);
  const dragTextSize = (v) => setTextSizeDragged((dragged.current = snapToSlider(TEXT_SIZE, v)));
  const commitTextSize = () => {
    const v = dragged.current;
    if (v == null) return;
    dragged.current = null;
    setTextSizeDragged(null);
    setAccessibility((a) => ({ ...a, textSize: v }));
  };
  useEffect(() => {
    if (textSizeDragged == null) return;
    // (let go anywhere: the slider may not hear it)
    window.addEventListener('pointerup', commitTextSize);
    window.addEventListener('pointercancel', commitTextSize);
    return () => {
      window.removeEventListener('pointerup', commitTextSize);
      window.removeEventListener('pointercancel', commitTextSize);
    };
  }, [textSizeDragged != null]); // eslint-disable-line react-hooks/exhaustive-deps
  // Rotation's sliders follow Automatic, while they're in view
  const showsRotation = menuOpen && groups.includes('rotation');
  useEffect(() => {
    if (!showsRotation) return;
    const follow = () =>
      setRotation((was) => {
        const now = orientation.rounded();
        return Object.keys(now).some((id) => now[id] !== was[id]) ? now : was;
      });
    follow();
    if (paused) return;
    const timer = setInterval(follow, ROTATION_FOLLOW_MS);
    return () => clearInterval(timer);
  }, [showsRotation, paused]);
  useEffect(() => {
    // (a slider let go anywhere: it may not hear it)
    const letGo = () => (orientation.held = false);
    window.addEventListener('pointerup', letGo);
    window.addEventListener('pointercancel', letGo);
    return () => {
      window.removeEventListener('pointerup', letGo);
      window.removeEventListener('pointercancel', letGo);
    };
  }, []);
  // Text Size: the windowed panel's text and icons (styles.css --text-scale)
  useEffect(() => {
    document.documentElement.style.setProperty('--text-scale', String(accessibility.textSize));
  }, [accessibility.textSize]);

  const actions = useMemo(
    () => ({
      setShape: setShapeIndex,
      nextShape: () => setShapeIndex((i) => wrap(i + 1, SHAPES.length)),
      prevShape: () => setShapeIndex((i) => wrap(i - 1, SHAPES.length)),
      setTruncation: (v) => setTruncation(snapToSlider(TRUNCATION, v)),
      setBackground,
      setScreenView,
      setPhoneStereo,
      setHandheld,
      togglePolytope: () => setShowPolytope((v) => !v),
      toggleShadow: () => setShowShadow((v) => !v),
      setRotation: (id, v) => {
        orientation.held = true;
        orientation.set(id, snapToSlider(ROTATION, v));
        setRotation(orientation.rounded());
      },
      resetRotation: () => {
        orientation.reset();
        setRotation(NO_ROTATION);
      },
      setColor,
      toggleWBrightness: () => setWBrightness((v) => !v),
      setFaces,
      setEdges,
      togglePause: () => setPaused((v) => !v),
      toggleMenu: () => {
        setMenuOpen((v) => !v);
        setGroups([]);
        setDropdowns([]);
      },
      // one group open at a time, and one dropdown in each: opening one closes the others beside it
      // (`items`: the panel's, to find them); a group closed takes its open dropdowns with it
      toggleGroup: (id, items) => {
        const groups = items.filter((item) => item.group);
        setGroups(toggleAlone(id, groups.map((g) => g.id)));
        const hidden = settingItems(groups.filter((g) => g.id !== id)).map((item) => item.id);
        setDropdowns((list) => list.filter((x) => !hidden.includes(x)));
      },
      toggleDropdown: (id, items) => {
        const home = items.find((item) => item.group && settingItems([item]).some((s) => s.id === id));
        const siblings = settingItems(home ? [home] : items.filter((item) => !item.group)).filter((item) => item.dropdown).map((item) => item.id);
        setDropdowns(toggleAlone(id, siblings));
      },
      closeDropdown: (id) => setDropdowns((list) => list.filter((x) => x !== id)),
      setVolume: (v) => setAccessibility((a) => ({ ...a, volume: snapToSlider(VOLUME, v) })),
      dragTextSize,
      commitTextSize,
      toggleControllerGuide: () => setAccessibility((a) => ({ ...a, controllerGuide: !a.controllerGuide })),
      setXRResolution: (v) => setXRResolution(snapToSlider(XR_RESOLUTION, v)),
      toggleVSync: () => setVSync((v) => !v),
      toggleOrbit: () => setControls((c) => ({ ...c, orbit: c.orbit === 'object' ? 'user' : 'object' })),
      setGamepad: (gamepad) => setControls((c) => ({ ...c, gamepad })),
      toggleGyroTurning: () => setControls((c) => ({ ...c, gyroTurning: !c.gyroTurning })),
      setCamera: (change) => setControls((c) => ({ ...c, ...change })), // (Camera Tracking's settings: eye/options.js)
      setGyroSensitivity: (v) => setControls((c) => ({ ...c, gyroSensitivity: snapToSlider(GYRO_SENSITIVITY, v) })),
      setStereoDepth: (v) => setStereo((s) => ({ ...s, stereoDepth: snapToSlider(STEREO_DEPTH, v) })),
      setStereoConvergence: (v) => setStereo((s) => ({ ...s, stereoConvergence: snapToSlider(STEREO_CONVERGENCE, v) })),
      setXRResolutionActive,
      setKeepXRPose,
    }),
    [],
  );

  const state = {
    shapeIndex,
    shape: SHAPES[shapeIndex],
    truncation,
    wBrightness,
    background,
    passthrough: background === 'passthrough',
    screenView,
    stereo: phoneStereo,
    handheld,
    showPolytope,
    showShadow,
    rotation,
    color,
    faces,
    edges,
    paused,
    menuOpen,
    groups,
    dropdowns,
    ...accessibility,
    textSizeDragged,
    ...stereo,
    ...controls,
    vsync,
    xrResolution,
    xrResolutionActive,
    keepXRPose,
  };
  return [state, actions];
}

function useKeyboard(actions) {
  useEffect(() => {
    const keymap = {
      Space: actions.togglePause,
      ArrowRight: actions.nextShape,
      ArrowLeft: actions.prevShape,
      Digit1: actions.togglePolytope,
      Digit2: actions.toggleShadow,
      KeyP: actions.togglePause,
      Enter: actions.toggleMenu,
      NumpadEnter: actions.toggleMenu,
      Escape: actions.toggleMenu,
    };
    const onKey = (e) => {
      // (Alt + 2: viewKeys.js; a slider last dragged has no use for Space itself)
      const field = e.code === 'Space' ? 'input:not([type="range"]), select, textarea' : 'input, select, textarea';
      if (e.repeat || e.altKey || e.target.closest?.(field)) return;
      const action = keymap[e.code];
      if (!action) return;
      e.preventDefault();
      action();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [actions]);
}

function useXRSupport() {
  const vr = useXRSessionModeSupported('immersive-vr');
  const ar = useXRSessionModeSupported('immersive-ar');
  return { vr, ar, checked: vr !== undefined || ar !== undefined };
}

const getSessionActive = () => store.getState().session != null;
const getSessionMode = () => store.getState().mode ?? null;
// the browser granted the session's DOM overlay (some don't)
const getDomOverlay = () => store.getState().session?.domOverlayState != null;

const describe = (e) => `${e?.name ?? 'Error'}${e?.message ? ` - ${e.message}` : ''}`;

/** "Name: Value": the name on the left, the value against the right edge; `toggle`: an On or Off as a switch (toggle.js). */
function Label({ text, toggle }) {
  const { name, value } = splitLabel(text);
  return (
    <span className="label">
      <span className="name">{value ? `${name}:` : name}</span>
      {value && (
        <span className="value" data-switch={toggle ? switchState(value) : undefined}>
          {value}
        </span>
      )}
    </span>
  );
}

function MenuButtons({ items, labels, sliderNames = [], onSelect }) {
  return (
    <div className="menu-items">
      <MenuList items={items} onSelect={onSelect} />
      {/* invisible, zero-height copies of every possible label and dropdown
          choice, indented like the settings in a group: they set the panel's width */}
      <div className="menu-sizer menu-group" aria-hidden="true">
        {labels.map((label) =>
          sliderNames.includes(splitLabel(label).name) ? (
            <div key={label} className="menu-btn menu-slider">
              <Icon name="shape" />
              <Label text={label} toggle />
              <input type="range" tabIndex={-1} />
            </div>
          ) : (
            <div key={label} className="menu-btn">
              <Icon name="shape" />
              <Label text={label} toggle />
              <Icon name="dropdown" />
            </div>
          ),
        )}
        <div className="menu-options">
          {settingItems(items).flatMap((item) =>
            (item.dropdown?.options ?? []).map((option) => (
              <div key={option.id} className="menu-option">
                {option.icon && <Icon name={option.icon} />}
                <span className="option-label">{option.label}</span>
                <Icon name="check" />
              </div>
            )),
          )}
        </div>
      </div>
    </div>
  );
}

/** Buttons, each followed when open by its group's settings or its dropdown's choices. */
function MenuList({ items, onSelect }) {
  return items.map((item) => {
    const open = (item.group ?? item.dropdown)?.open;
    if (item.well) return <Well key={item.id} rows={item.well} links={item.links} />;
    if (item.slider) {
      // a slider: its button's look, the track beneath the label when there's no room beside it
      const { min, max, step, value } = item.slider;
      return (
        <label key={item.id} className={`menu-btn menu-slider${item.disabled ? ' disabled' : ''}`} title={item.title} data-menu-id={item.id}>
          <Icon name={item.icon} />
          <Label text={item.label} />
          <input
            type="range"
            min={min}
            max={max}
            step={step}
            value={value}
            disabled={item.disabled}
            aria-label={splitLabel(item.label).name}
            onChange={(e) => onSelect(slideId(item.id, Number(e.target.value)))}
            onPointerUp={() => onSelect(slideEndId(item.id))}
            onKeyUp={() => onSelect(slideEndId(item.id))}
          />
        </label>
      );
    }
    return (
      <Fragment key={item.id}>
        <button
          className="menu-btn"
          disabled={item.disabled}
          title={item.title}
          aria-expanded={item.group || item.dropdown ? open : undefined}
          {...toggleProps(item)}
          data-menu-id={item.id}
          onClick={() => onSelect(item.id)}
        >
          <Icon name={item.icon} />
          <Label text={item.label} toggle={isToggle(item)} />
          {(item.group || item.dropdown) && <Icon name={open ? 'dropdownOpen' : 'dropdown'} />}
          {item.more && <Icon name="more" />}
        </button>
        {item.group?.open && (
          <div className="menu-group">
            <MenuList items={item.group.items} onSelect={onSelect} />
            {/* Controls: a drawing of what the input last touched does (controlsGuide.js) */}
            {item.group.guide && <div className="controls-guide" dangerouslySetInnerHTML={{ __html: item.group.guide.svg }} />}
          </div>
        )}
        {item.dropdown?.open && (
          <div className="menu-options" role="listbox">
            {item.dropdown.options.map((option) => (
              <button
                key={option.id}
                className={`menu-option${option.selected ? ' selected' : ''}`}
                role="option"
                aria-selected={option.selected}
                disabled={option.disabled}
                title={option.title}
                data-menu-id={option.id}
                onClick={() => onSelect(option.id)}
              >
                {option.icon && <Icon name={option.icon} />}
                <span className="option-label">{option.label}</span>
                {option.selected && <Icon name="check" />}
              </button>
            ))}
          </div>
        )}
      </Fragment>
    );
  });
}

/**
 * Calls `onOutside` for a click or tap outside `ref`'s element while
 * `active`. A drag (orbiting the view) isn't a click, so it leaves the
 * menu open. The click still reaches what was under it.
 */
function useClickOutside(ref, active, onOutside) {
  const latest = useRef(onOutside);
  latest.current = onOutside;
  useEffect(() => {
    if (!active) return;
    let down = null;
    const onDown = (e) => {
      down = ref.current?.contains(e.target) ? null : { x: e.clientX, y: e.clientY };
    };
    const onUp = (e) => {
      if (down && Math.hypot(e.clientX - down.x, e.clientY - down.y) < 6) latest.current();
      down = null;
    };
    document.addEventListener('pointerdown', onDown, true);
    document.addEventListener('pointerup', onUp, true);
    return () => {
      document.removeEventListener('pointerdown', onDown, true);
      document.removeEventListener('pointerup', onUp, true);
    };
  }, [ref, active]);
}

/**
 * Page elements shown over a phone's AR session, in the store's DOM overlay
 * (the rest of the page is hidden while it runs). A tap on them stays with
 * them: it doesn't also select in the scene.
 */
function XROverlay({ children }) {
  const wrapper = useRef(null);
  useEffect(() => {
    const el = wrapper.current;
    const keep = (e) => e.preventDefault();
    el?.addEventListener('beforexrselect', keep);
    return () => el?.removeEventListener('beforexrselect', keep);
  }, []);
  const root = store.getState().domOverlayRoot;
  return root ? createPortal(<div ref={wrapper}>{children}</div>, root) : null;
}

/**
 * 3D: SBS draws each panel twice, a copy for each eye: scrolling either
 * copy's body (wheel, drag, keys) scrolls the other's to match, so both
 * eyes see the same. `ref`: the element round both copies (.sbs-eyes).
 */
function useMirroredScroll(ref, active) {
  useEffect(() => {
    const root = ref.current;
    if (!active || !root) return;
    let mirroring = false;
    const onScroll = (e) => {
      const el = e.target;
      if (mirroring || !(el instanceof Element) || !el.classList.contains('hud-body')) return;
      const eye = el.closest('.sbs-eye');
      const index = [...eye.querySelectorAll('.hud-body')].indexOf(el);
      mirroring = true;
      for (const other of root.querySelectorAll('.sbs-eye')) {
        if (other === eye) continue;
        const body = other.querySelectorAll('.hud-body')[index];
        if (body) body.scrollTop = el.scrollTop;
      }
      requestAnimationFrame(() => (mirroring = false));
    };
    // (scroll events don't bubble: caught on the way down)
    root.addEventListener('scroll', onScroll, true);
    return () => root.removeEventListener('scroll', onScroll, true);
  }, [ref, active]);
}

const FIELDS = ['button', 'input', '.menu-btn', '.menu-well a', '.hud-resize'].map((field) => `${field}:not(.menu-sizer *)`).join(', ');
/**
 * ...and what's lit in one eye's copy (pointed at, or stepped to by the keys; the gamepad's lights both itself: Gamepad.jsx) is lit in the
 * other's: `data-twin`, `hover` and / or `lit` (styles.css). Looked at each frame, as the panels are drawn anew.
 */
function useMirroredLight(ref, active) {
  useEffect(() => {
    if (!active) return;
    let frame = 0;
    const look = () => {
      frame = requestAnimationFrame(look);
      const eyes = [...(ref.current?.querySelectorAll('.sbs-eye') ?? [])].map((eye) => [...eye.querySelectorAll(FIELDS)]);
      if (eyes.length !== 2) return;
      eyes.forEach((fields, k) => {
        fields.forEach((field, i) => {
          const twin = eyes[1 - k][i];
          const light = twin ? [twin.matches(':hover') && 'hover', twin.matches(':focus-visible') && 'lit'].filter(Boolean).join(' ') : '';
          if (light === (field.dataset.twin ?? '')) return;
          if (light) field.dataset.twin = light;
          else delete field.dataset.twin;
        });
      });
    };
    look();
    return () => cancelAnimationFrame(frame); // (out of 3D: SBS, both copies go)
  }, [ref, active]);
}

/**
 * The windowed panels: draws the panels' template (menu.js optionsPanel,
 * viewPanel; see XRMenuPanel for XR), stacked in the top-left corner.
 * In 3D: SBS each eye gets its own copy in its half: in Half squeezed like
 * the scene, so the display stretches both back into one panel at screen
 * depth; in Full as it is, cut off at the half's edge.
 * `sbs`: null, 'half' or 'full'.
 * `resizable`: a handle at the bottom-right corner sets its width and the
 * height it may grow to (double-click it to fit the buttons again).
 * `sizes`: { panel id: { size, onResize } } for the other resizable panels.
 * `panels`: the template's panels, Options first; `onSelect(id)` for their
 * buttons. A click outside them closes Options.
 */
function Hud({ panels, onSelect, error, sbs, resizable, sizes = {} }) {
  const panel = useRef(null);
  const [size, setSize] = useState(null); // { width, height } dragged to, in px
  useClickOutside(panel, panels[0].open, () => onSelect(MENU_TOGGLE));
  useMirroredScroll(panel, Boolean(sbs));
  useMirroredLight(panel, Boolean(sbs));
  // open as the page starts: its button (top left) lit (threejs-ui). In 3D: SBS, the left eye's copy.
  useEffect(() => {
    if (panels[0].open) panel.current?.querySelector('button.collapse')?.focus({ focusVisible: true });
  }, []); // eslint-disable-line react-hooks/exhaustive-deps
  const panelProps = { panels, onSelect, error, sizes: resizable ? { options: { size, onResize: setSize }, ...sizes } : {} };
  if (!sbs) return <HudPanel {...panelProps} panelRef={panel} />;
  return (
    // one element around both copies: a click in either is inside the menu
    <div className={`sbs-eyes ${sbs}`} ref={panel}>
      {[0, 1].map((eye) => (
        <div key={eye} className="sbs-eye" aria-hidden={eye === 1 || undefined}>
          <HudPanel {...panelProps} stretch={sbs === 'half' ? 2 : 1} />
        </div>
      ))}
    </div>
  );
}

const HUD_MIN_WIDTH = 200;
const clamp = (v, lo, hi) => Math.min(hi, Math.max(lo, v));
const HUD_MIN_HEIGHT = 120;

/**
 * The bottom-right corner: dragging it resizes the panel. `stretch`: screen
 * px per panel px across, 2 for a copy squeezed into half the screen.
 */
function ResizeHandle({ stretch = 1, onResize }) {
  const onPointerDown = (e) => {
    if (e.button !== 0) return;
    e.preventDefault();
    const handle = e.currentTarget;
    const hud = handle.closest('.hud');
    const start = { x: e.clientX, y: e.clientY, width: hud.offsetWidth, height: hud.offsetHeight };
    handle.setPointerCapture(e.pointerId);
    const onMove = (m) =>
      onResize({
        width: clamp(start.width + (m.clientX - start.x) * stretch, HUD_MIN_WIDTH, window.innerWidth - 24),
        height: clamp(start.height + m.clientY - start.y, HUD_MIN_HEIGHT, window.innerHeight - 24),
      });
    const onEnd = () => {
      handle.removeEventListener('pointermove', onMove);
      handle.removeEventListener('pointerup', onEnd);
      handle.removeEventListener('pointercancel', onEnd);
    };
    handle.addEventListener('pointermove', onMove);
    handle.addEventListener('pointerup', onEnd);
    handle.addEventListener('pointercancel', onEnd);
  };
  return <div className="hud-resize" onPointerDown={onPointerDown} onDoubleClick={() => onResize(null)} title="Resize (double-click to fit)" />;
}

/** The panels, top to bottom; `panelRef` on them together. `sizes`: the resizable ones' (see Hud). Performance shows `error`, at its foot. */
function HudPanel({ panelRef, panels, onSelect, error, sizes, stretch }) {
  return (
    <div className="hud-stack" ref={panelRef}>
      {panels.map((panel, i) => (
        <Panel
          key={panel.id}
          panel={panel}
          onSelect={onSelect}
          error={panel.id === 'performance' ? error : null}
          {...sizes[i === 0 ? 'options' : panel.id]}
          stretch={stretch}
        />
      ))}
    </div>
  );
}

/** One panel of the template: its toggle button, top left; open, its title beside it and its items beneath. */
function Panel({ panel, onSelect, error, size, onResize, stretch }) {
  const { toggle, open } = panel;
  // (Performance never takes the keys' focus)
  const aside = { 'data-panel': panel.id, onMouseDown: panel.id === 'performance' ? (e) => e.preventDefault() : undefined };
  // (a panel with items opens and closes; one without is just its button)
  const button = (
    <button
      className="collapse"
      onClick={() => onSelect(toggle.id)}
      aria-label={toggle.label}
      aria-expanded={panel.items.length ? open : undefined}
      title={toggle.label}
      data-menu-id={toggle.id}
    >
      <Icon name={toggle.icon} />
    </button>
  );
  // collapsed, the panel keeps only its button, which stays where it was
  if (!open) {
    return (
      <aside className="hud collapsed" {...aside}>
        <header>{button}</header>
      </aside>
    );
  }
  return (
    <aside className="hud" {...aside} style={size ? { '--hud-width': `${size.width}px`, '--hud-height': `${size.height}px` } : undefined}>
      <header>
        {button}
        <h1>{panel.title}</h1>
      </header>

      <div className="hud-body">
        {panel.status && <p className="stats">{panel.status}</p>}
        <MenuButtons items={panel.items} labels={panel.labels} sliderNames={panel.sliderNames} onSelect={onSelect} />
        {error && (
          <p className="note error" role="alert">
            {error}
          </p>
        )}
      </div>
      {onResize && <ResizeHandle stretch={stretch} onResize={onResize} />}
    </aside>
  );
}

/**
 * The Header Label with the `modes`' icons (headerIcons). Orbit's is what turns now: a mouse drag's own
 * mode while there's one, Object while Shift's held (Shift + right-drag), else the setting.
 */
function WindowedHeader({ modes, ...props }) {
  const [orbit, setOrbit] = useState(orbitMode.on);
  useEffect(() => {
    let frame;
    const tick = () => {
      setOrbit(orbitMode.drag ?? (orbitMode.on || (getLastInput() === 'mk' && shiftHeld())));
      frame = requestAnimationFrame(tick);
    };
    tick();
    return () => cancelAnimationFrame(frame);
  }, []);
  return <HeaderLabel {...props} icons={headerIcons({ ...modes, orbit })} />;
}

export default function App() {
  const [viewerState, actions] = useViewerState();
  const [theme, setTheme] = useTheme('4d-viewer'); // Options → Display → Theme
  const perfMenu = usePerformance('4d-viewer', { vsync: viewerState.vsync });
  useKeyboard(actions);
  const truncation = useDeferredValue(viewerState.truncation); // (the biggest shapes take a while: the slider doesn't wait for them)
  const poly = useMemo(() => buildPolytope(viewerState.shapeIndex, truncation), [viewerState.shapeIndex, truncation]);
  useLayoutEffect(() => poly.setColors(viewerState.color, viewerState.wBrightness), [poly, viewerState.color, viewerState.wBrightness]);

  const support = useXRSupport();
  const phone = useMemo(isPhone, []);
  const headset = useMemo(isHeadsetBrowser, []);
  const sessionActive = useSyncExternalStore(store.subscribe, getSessionActive);
  const input = useSyncExternalStore(subscribeLastInput, getLastInput); // (the input last touched: Options → Controls shows it)
  // Controls → Gyro Turning: the pad picked before is found again by itself; Gyro Controller picks one (gyro.js)
  const gyro = useSyncExternalStore(subscribeGyro, gyroName);
  const [gyroStatus, setGyroStatus] = useState(null);
  useEffect(() => {
    restoreGyro();
  }, []);
  const sessionMode = useSyncExternalStore(store.subscribe, getSessionMode);
  const domOverlay = useSyncExternalStore(store.subscribe, getDomOverlay);
  const inXR = sessionActive || viewerState.handheld;
  const xrSupported = Boolean(support.vr || support.ar);
  const views = useMemo(() => availableViews({ phone, headset, xrSupported }), [phone, headset, xrSupported]);
  // derived from the session, so the panel can never disagree with what is showing
  const view = inXR ? (phone ? (viewerState.stereo ? 'phoneViewer' : 'phoneAR') : 'hmd') : viewerState.screenView;
  const state = { ...viewerState, theme, view };
  const passthroughAvailable = Boolean(support.ar) || phone;
  // Phone AR's single view shows the windowed panel over the scene rather than
  // a panel in it: the motion-sensor view is the page itself, an AR session
  // needs its DOM overlay
  const menuOverlay = phone && inXR && !viewerState.stereo && (viewerState.handheld || domOverlay);
  const [error, setError] = useState(null);

  // into an XR view, straight from the tap, at XR Resolution; whether it started
  const enterXR = async (stereo) => {
    setError(null);
    let label = 'AR';
    xrOptions.frameBufferScaling = state.xrResolution;
    try {
      if (phone && support.ar) await enterPhoneAR();
      else if (phone) {
        enterCardboard({ landscape: stereo }).then((sensors) => {
          if (!sensors) console.warn('[4d-viewer] motion sensor access denied; the view will not follow the phone');
        });
        actions.setHandheld(true);
      } else if (support.ar) await store.enterAR();
      else {
        label = 'VR';
        await store.enterVR();
      }
    } catch (e) {
      console.error(`[4d-viewer] could not start ${label}`, e);
      setError(`Couldn't start ${label}: ${describe(e)}`);
      return false;
    }
    if (store.getState().session) actions.setXRResolutionActive(state.xrResolution);
    return true;
  };
  // the page's first click or key lets the sound play; in XR (no clicks) the controllers' presses do
  useEffect(initSound, []);
  useEffect(() => {
    const session = sessionActive && store.getState().session;
    return session ? wakeSoundInXR(session) : undefined;
  }, [sessionActive]);
  // ...and count as the input last touched (see controlsGuide.js)
  useEffect(() => {
    const session = sessionActive && store.getState().session;
    return session ? watchXRInput(session) : undefined;
  }, [sessionActive]);
  // the session ended: no resolution of its own
  useEffect(() => {
    if (!sessionActive) actions.setXRResolutionActive(null);
  }, [sessionActive, actions]);

  /**
   * XR Resolution let go at a new value during a session: the session ends
   * and starts again at it, the model, the panels and where you stand kept.
   * If the browser won't start one without a fresh tap, the next tap or key
   * anywhere on the page goes back in.
   */
  const restartingXR = useRef(false);
  const [restartWanted, setRestartWanted] = useState(false);
  useEffect(() => {
    if (!restartWanted) return;
    setRestartWanted(false);
    restartXR();
  });
  const restartXR = async () => {
    const session = store.getState().session;
    if (!session || state.handheld || restartingXR.current || state.xrResolution === state.xrResolutionActive) return;
    restartingXR.current = true;
    actions.setKeepXRPose(true);
    try {
      const ended = new Promise((resolve) => session.addEventListener('end', resolve, { once: true }));
      session.end();
      await ended;
      if (await enterXR(state.stereo)) return;
      setError('XR Resolution changed: tap anywhere to go back into XR');
      const back = (e) => {
        window.removeEventListener('pointerup', back, true);
        window.removeEventListener('keydown', back, true);
        if (store.getState().session) return;
        e.preventDefault();
        e.stopPropagation();
        enterXR(state.stereo).finally(() => actions.setKeepXRPose(false));
      };
      window.addEventListener('pointerup', back, true);
      window.addEventListener('keydown', back, true);
    } finally {
      restartingXR.current = false;
      if (store.getState().session) actions.setKeepXRPose(false);
    }
  };
  // out of XR
  const exitXR = () => {
    if (state.handheld) {
      exitCardboard();
      actions.setHandheld(false);
    }
    store.getState().session?.end();
  };

  // the motion-sensor view: stereo wants landscape, mono can be held either way
  useEffect(() => {
    if (!state.handheld) return;
    if (state.stereo) screen.orientation?.lock?.('landscape').catch(() => {});
    else screen.orientation?.unlock?.();
  }, [state.handheld, state.stereo]);
  // leaving fullscreen (back gesture, Esc) also leaves the motion-sensor view
  useEffect(() => {
    if (!state.handheld) return;
    const onFullscreenChange = () => {
      if (!document.fullscreenElement) actions.setHandheld(false);
    };
    document.addEventListener('fullscreenchange', onFullscreenChange);
    return () => document.removeEventListener('fullscreenchange', onFullscreenChange);
  }, [state.handheld, actions]);

  // which XR path is running, shown on the panels
  const status = !inXR
    ? null
    : state.handheld
      ? `XR: motion sensors only (no walking), ${state.stereo ? 'stereo' : 'mono'}`
      : phone
        ? `XR: phone AR, tracked, ${state.stereo ? 'stereo' : 'mono'}`
        : `XR: headset ${sessionMode === 'immersive-ar' ? 'AR' : 'VR'}`;

  // Controls → Camera Tracking: the camera, its panel, home (eye/useCameraTracking.js; the view's: HeadCamera.jsx)
  const tracking = useCameraTracking({ app: '4d-viewer', settings: state, inXR });
  const gamepads = useGamepads(); // Controls → Gamepad's list
  cameraPanel.open = tracking.open && !inXR;
  const openCameraPanel = () => {
    if (state.menuOpen) actions.toggleMenu();
    tracking.setOpen(true);
  };
  useCameraKey(inXR || !state.camera || tracking.open ? null : openCameraPanel);

  const cameraTrouble = tracking.open ? null : tracking.error || tracking.cameraError; // (its panel, open, says it itself)
  // what's gone wrong, at the foot of the Performance panel (threejs-ui README, Errors): the app's own, then the camera's, one a line
  const menuError = [error, cameraTrouble && `Camera: ${cameraTrouble}`].filter(Boolean).join('\n') || null;
  const items = menuItems(state.textSizeDragged != null ? { ...state, textSize: state.textSizeDragged } : state, { inXR, passthroughAvailable, views, phone, input, checking: !support.checked && !phone, gyro: { supported: gyroSupported(), name: gyro, status: gyroStatus }, gamepads, cameras: tracking.cameras, cameraError: tracking.cameraError });
  choosePad(state.gamepad);
  gyroUse.on = state.gyroTurning && Boolean(gyro) && !inXR; // (the gamepad's frame reads it, Gamepad.jsx)
  orbitMode.on = state.orbit === 'object'; // Controls → Orbit (the gamepad and the mouse read it: Gamepad.jsx, MouseTurns.jsx)
  orbitMode.toggle = () => {
    orbitMode.on = !orbitMode.on; // (at once, for the frame before the menu's redrawn)
    actions.toggleOrbit();
  };
  gyroUse.sensitivity = state.gyroSensitivity;
  const onSelect = (id) => {
    const slide = parseSlide(id);
    // (the menu tick, as in grid-game-threejs: every press, but not each step of a slider's drag nor its release)
    if (!slide && !parseSlideEnd(id)) playTick();
    if (slide) slideTo(slide.id, slide.value);
    else if (parseSlideEnd(id) in NO_ROTATION) orientation.held = false; // (let go: Automatic goes on from there)
    else if (parseSlideEnd(id) === 'xrResolution') setRestartWanted(true); // (let go: the new resolution takes a new session)
    else if (parseSlideEnd(id) === 'textSize') actions.commitTextSize(); // (let go: the panels take the new size)
    else if (id.startsWith(PICK_PREFIX)) {
      // a choice from an open dropdown's list, which then closes
      const choice = pickedChoice(items, id);
      if (!choice) return;
      if (choice.value === ALLOW_CAMERAS) return tracking.allow(); // (the browser's prompt; the list stays open, to choose from once they're named)
      actions.closeDropdown(choice.id);
      choose(choice.id, choice.value);
    } else if (id === MENU_TOGGLE) actions.toggleMenu();
    else if (id === PERFORMANCE_TOGGLE) perfMenu.toggle();
    else if (id === VIEW_TOGGLE) {
      if (inXR) exitXR();
      else selectView('hmd');
    }
    else if (items.find((item) => item.id === id)?.group) actions.toggleGroup(id, items);
    else if (settingItems(items).find((item) => item.id === id)?.dropdown) actions.toggleDropdown(id, items);
    else if (id.startsWith(LINK_PREFIX)) openLink(id);
    else if (id === 'shadow') actions.toggleShadow();
    else if (id === 'wBrightness') actions.toggleWBrightness();
    else if (id === 'rotate') actions.togglePause();
    else if (id === 'resetRotation') actions.resetRotation();
    else if (id === 'controllerGuide') actions.toggleControllerGuide();
    else if (id === 'vsync') actions.toggleVSync();
    else if (id === 'orbit') orbitMode.toggle();
    else if (id === 'gyroTurning') actions.toggleGyroTurning();
    else if (CAMERA_TOGGLES.includes(id)) actions.setCamera({ [id]: !state[id] });
    else if (id === 'calibrate') openCameraPanel();
    else if (id === 'findGyro') {
      // the browser's device chooser (it needs this press: a gamepad's can't open it)
      setGyroStatus(null);
      requestGyro()
        .then((found) => setGyroStatus(found === '' ? 'No Gyro in It' : null))
        .catch(() => setGyroStatus('Not Found'));
    }
  };
  const slideTo = (id, value) => {
    if (id in NO_ROTATION) actions.setRotation(id, value);
    else if (id === 'truncate') actions.setTruncation(value);
    else if (id === 'volume') actions.setVolume(value);
    else if (id === 'textSize') actions.dragTextSize(value);
    else if (id === 'xrResolution') actions.setXRResolution(value);
    else if (id === 'stereoDepth') actions.setStereoDepth(value);
    else if (id === 'stereoConvergence') actions.setStereoConvergence(value);
    else if (id === 'gyroSensitivity') actions.setGyroSensitivity(value);
  };
  const choose = (id, value) => {
    if (id === 'shape3D' || id === 'shape4D') actions.setShape(value);
    else if (id === 'color') actions.setColor(value);
    else if (id === 'faces') actions.setFaces(value);
    else if (id === 'edges') actions.setEdges(value);
    else if (id === 'theme') setTheme(value);
    else if (id === 'gamepad') actions.setGamepad(value);
    else if (id === 'camera') actions.setCamera({ camera: value });
    else if (id === 'background') actions.setBackground(value);
    else if (id === 'view') selectView(value);
  };
  const selectView = (next) => {
    if (next === view) return;
    const toXR = XR_VIEWS.includes(next);
    if (toXR) actions.setPhoneStereo(next === 'phoneViewer');
    if (toXR && !inXR) {
      // if the session fails to start, the panel shows Normal
      actions.setScreenView('normal');
      enterXR(next === 'phoneViewer');
    } else if (!toXR) {
      if (inXR) exitXR();
      actions.setScreenView(next);
    }
  };
  // Alt + 2: Normal; Alt + 3: 3D: SBS (Half); Alt + P: Performance
  useViewKeys({
    view,
    views: cameraPanel.open ? [] : views,
    pick: (next) => {
      playTick();
      selectView(next);
    },
    performance: () => {
      playTick();
      perfMenu.toggle();
    },
  });
  const labels = useMemo(() => possibleLabels({ passthroughAvailable, views }), [passthroughAvailable, views]);
  const sliderNames = useMemo(() => possibleSliderNames({ passthroughAvailable, views }), [passthroughAvailable, views]);
  // the panels' template, shared by the windowed and XR renderers; the View
  // panel only where a headset can be used
  const panels = { options: optionsPanel({ open: state.menuOpen, status, items, labels, sliderNames }), view: views.includes('hmd') ? viewPanel(inXR) : null, performance: perfMenu.panel };
  const leftPanels = [panels.options, panels.performance, panels.view].filter(Boolean);
  const overlayPanels = [panels.options, panels.performance];
  const hudSizes = { performance: { size: perfMenu.size, onResize: perfMenu.setSize } };
  const sbs = SCREEN_STEREO_VIEWS.includes(state.view) ? (state.view === 'sbsFull' ? 'full' : 'half') : null;
  // the Header Label: the shape's name and Schläfli symbol
  const header = { view: VIEW_ICONS[state.view], parts: [shapeLabel(truncatedShape(state.shape, state.truncation, SHAPES))] };

  return (
    <>
      <Canvas flat dpr={[1, 2]} camera={{ position: [0, 1.9, 1.2], fov: 60, near: 0.05, far: 1000 }} onCreated={({ gl }) => setPerf({ renderer: gl })}>
        <XR store={store}>
          <Suspense fallback={null}>
            <Scene poly={poly} state={state} tracking={tracking} actions={actions} panels={panels} header={header} onSelect={onSelect} menuOverlay={menuOverlay} phone={phone} />
          </Suspense>
        </XR>
      </Canvas>
      {state.handheld ? (
        <>
          <CardboardOverlay split={state.stereo} onTap={actions.nextShape} onExit={exitXR} />
          {menuOverlay && <Hud panels={overlayPanels} onSelect={onSelect} error={menuError} />}
        </>
      ) : sessionActive ? (
        menuOverlay && (
          <XROverlay>
            <Hud panels={overlayPanels} onSelect={onSelect} error={menuError} />
          </XROverlay>
        )
      ) : (
        <>
          <WindowedHeader parts={header.parts} modes={{ view: header.view, input, gyro: gyroUse.on, headTurning: tracking.headTurning, headTracking: tracking.headTracking }} sbs={sbs} />
          <Hud panels={leftPanels} onSelect={onSelect} error={menuError} sbs={sbs} resizable sizes={hudSizes} />
          <HeadGuide guide={tracking.guide} sbs={sbs} />
          {tracking.open && (
            <CameraPanel key={state.camera} tracker={tracking.tracker} settings={state} onSetting={actions.setCamera} onClose={() => tracking.setOpen(false)} />
          )}
        </>
      )}
    </>
  );
}
