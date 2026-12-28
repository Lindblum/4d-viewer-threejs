// The mouse's turns, windowed, done here rather than by OrbitControls (whose orbit stops at
// the poles; see viewTurns.js):
// - left drag, Controls → Orbit: Object (Gamepad.jsx's orbitMode): you orbit the point the controls look
//   at (`orbit`), on over the poles, eased (as OrbitControls' damping did); Orbit: User: the view turns
//   where you stand (`look`, as the gamepad's right stick): the camera stays put. Dragged right, the view
//   turns right; up, it looks up. Left clicks still reach the scene (the shape: the next one).
// - right drag: the other of the two.
// - Shift + right drag: the shape swings round you (`swing`), on over your head and under your
//   feet; the camera stays where it is and turns with it.
import { useEffect, useRef } from 'react';
import * as THREE from 'three';
import { useFrame, useThree } from '@react-three/fiber';
import { look, orbit, swing } from './viewTurns.js';
import { orbitMode } from './Gamepad.jsx';
import { unleaned } from './HeadCamera.jsx';

const LOOK_TURN = Math.PI / 2; // radians a right drag the view's height turns it (as xr-music-threejs's mouse look)
const ORBIT_EASE_S = 0.06; // seconds: the time constant of a left drag's glide

const _center = new THREE.Vector3();

/** Inside the Canvas, with the default OrbitControls (`makeDefault`); `model`: the shape's group. */
export function MouseTurns({ model }) {
  const controls = useThree((s) => s.controls);
  const camera = useThree((s) => s.camera);
  const gl = useThree((s) => s.gl);
  const pending = useRef({ yaw: 0, pitch: 0 }); // a left drag's orbit still to go

  useEffect(() => {
    const el = gl.domElement;
    let drag = null; // { id, x, y, kind: 'orbit' | 'look' | 'swing' }

    const onDown = (e) => {
      if (e.pointerType === 'touch' || !controls?.enabled) return; // (fingers: OrbitControls')
      let kind;
      const main = orbitMode.on ? 'orbit' : 'look'; // (Controls → Orbit: the left drag's; the right drag's, the other)
      if (e.button === 0) kind = main;
      else if (e.button === 2) kind = e.shiftKey && model.current ? 'swing' : main === 'orbit' ? 'look' : 'orbit';
      else return;
      if (e.button !== 0) {
        e.stopImmediatePropagation(); // (before OrbitControls' own listener)
        e.preventDefault();
      }
      el.setPointerCapture(e.pointerId); // (left: not stopped, so its clicks still reach the scene)
      drag = { id: e.pointerId, x: e.clientX, y: e.clientY, kind };
    };

    const onMove = (e) => {
      if (!drag || e.pointerId !== drag.id) return;
      const dx = e.clientX - drag.x;
      const dy = e.clientY - drag.y;
      drag.x = e.clientX;
      drag.y = e.clientY;
      if (!dx && !dy) return;
      const k = (2 * Math.PI * controls.rotateSpeed) / el.clientHeight; // (as OrbitControls turns per pixel)
      if (drag.kind === 'orbit') {
        // dragged right, you go left round it (it turns right); up, you go under it
        pending.current.yaw -= dx * k;
        pending.current.pitch -= dy * k;
        return;
      }
      unleaned(camera, () => {
        if (drag.kind === 'swing' && model.current) swing(camera, controls, model.current.position, -dx * k, -dy * k);
        else look(camera, controls, (-dx * LOOK_TURN) / el.clientHeight, (-dy * LOOK_TURN) / el.clientHeight);
        controls.update();
      });
    };
    const onUp = (e) => {
      if (!drag || e.pointerId !== drag.id) return;
      drag = null;
      if (el.hasPointerCapture(e.pointerId)) el.releasePointerCapture(e.pointerId);
    };

    el.addEventListener('pointerdown', onDown, true);
    el.addEventListener('pointermove', onMove);
    el.addEventListener('pointerup', onUp);
    el.addEventListener('pointercancel', onUp);
    return () => {
      el.removeEventListener('pointerdown', onDown, true);
      el.removeEventListener('pointermove', onMove);
      el.removeEventListener('pointerup', onUp);
      el.removeEventListener('pointercancel', onUp);
      pending.current = { yaw: 0, pitch: 0 };
    };
  }, [controls, camera, gl, model]);

  // a left drag's orbit handed over a part a frame
  useFrame((_, dt) => {
    const p = pending.current;
    if (!controls || (!p.yaw && !p.pitch)) return;
    if (Math.abs(p.yaw) < 1e-5 && Math.abs(p.pitch) < 1e-5) {
      p.yaw = p.pitch = 0;
      return;
    }
    const f = 1 - Math.exp(-dt / ORBIT_EASE_S);
    const yaw = p.yaw * f, pitch = p.pitch * f;
    p.yaw -= yaw;
    p.pitch -= pitch;
    unleaned(camera, () => {
      orbit(camera, controls, _center.copy(controls.target), yaw, pitch);
      controls.update();
    });
  });

  return null;
}
