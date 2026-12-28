# 4D Polytope Viewer

Rotating 3D and 4D regular polytopes, from the tetrahedron to the 120-cell and 600-cell, viewed on a desktop, in stereo 3D, or in WebXR (VR, passthrough AR, phone viewers).

Live: https://lindblum.github.io/4d-viewer-threejs/

![4D Polytope Viewer: a tesseract with Frosted faces and Chrome edges over the skybox](docs/screenshot.png)

Built with [three.js](https://threejs.org), React, [@react-three/fiber](https://r3f.docs.pmnd.rs), [@react-three/xr](https://pmndrs.github.io/xr/) and Vite.

## Run

```sh
npm install
npm run dev        # http://localhost:5173, with a Quest 3 emulator on localhost
npm run dev:xr     # HTTPS on your LAN, for a real headset or phone
npm run build      # static site in dist/ (relative paths, any host)
```

## Options

| Setting | Choices |
| --- | --- |
| Shape | The 5 Platonic solids, the 6 convex regular 4D polytopes, and the first stellations of the 7 that have one (octahedron, icosahedron, dodecahedron, 16-, 24-, 600- and 120-cell) |
| Background | Solid, Skybox, Passthrough (XR) |
| View Mode | Normal, 3D: SBS (3D TVs), XR: HMD Stereo, XR: Phone AR, XR: Phone Viewer |
| Color | Spectral (by the way each cell faces: neighbours alike), Paired (parallel cells on opposite sides share a color), Random |
| Faces | Glow, Glass, Water, Soap, Obsidian, Frosted |
| Edges | Off, Glow, Glass, Chrome |
| 2D Shadow | On / Off |
| Automatic Rotation | On / Off: the shape turns by itself, through all six planes at once, and the sliders follow |
| XY, XZ, YZ, XW, YW, ZW Rotation | The shape's orientation, -180° to 180° in each plane (the W ones for 4D shapes). Reset Rotation puts them all at 0° |

- **Performance** (`Alt+P`): the gauge button (top left, above the VR button; in XR on the left controller, above View) shows frame rate, CPU and GPU load, draw calls, triangles, resolution and cache; it never pauses anything, and starts closed.
- **Header Label**, top middle (in XR, low in front of your chest): the view, orbit and input icons, then the shape's name and Schläfli symbol.

## Controls

| | Desktop | XR |
| --- | --- | --- |
| Next / previous shape | Click the shape, `Space`, `←` `→` | Trigger or pinch on the shape |
| Orbit / zoom | Drag / scroll | Walk; left stick moves, right stick turns |
| Move, scale, turn the model | — | One grip moves it; both grips scale and turn |
| Move the menu | — | Point at the panel and hold the grip |
| Menu | `Enter` / `Esc` toggles it; `2` shadow, `P` automatic rotation, `1` hide; `Alt+2` View Mode: Normal, `Alt+3` 3D: SBS (Half); `Alt+C` Camera Tracking | Look at a button for 1 s to press it hands-free |

### Camera Tracking

The webcam as a control, windowed (`src/eye/`, threejs-ui's shared files; read on this device with MediaPipe's face landmarker, never sent). Options → Controls: **Camera** picks it; **Camera Tracking** (`Alt+C`) opens its panel, with the picture, Set Home Position and the finer settings; **Head Tracking** leans the view the way your head moves from home; **Head Turning** turns it with your face, and back, on top of where the controls point it. Home is set in the panel.

## Layout

- `src/polytope.js`, `src/polytopeGeometry.js`: polytope data and projection
- `src/orientation.js`: the 4D rotation, as six angles
- `src/stellate.js`: makes the first stellations from the convex shapes
- `src/Scene.jsx`, `src/App.jsx`: the scene, app state, keyboard and windowed menu
- `src/menu.js`, `src/XRMenuPanel.jsx`: the shared options menu and its XR (canvas) panel
- `src/cellColors.js`: the Color modes
- `src/faceLooks.js`, `src/Edges.jsx`: the Faces and Edges looks
- `src/SideBySide.jsx`: the windowed stereo view
- `src/PhoneStereo.jsx`, `src/Cardboard.jsx`, `src/CardboardLens.js`: phone XR and phone viewers
- `src/Grab.jsx`, `src/grip.js`, `src/Gaze.jsx`: grip controls and gaze dwell-to-click
