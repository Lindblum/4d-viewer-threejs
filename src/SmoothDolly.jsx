// The wheel's zoom, eased. OrbitControls (drei's, from three-stdlib) applies each
// wheel notch's zoom whole, so the view jumps. Here the wheel is caught before the
// controls see it (a capture listener on their element), each notch's zoom kept,
// and handed to the controls a part a frame (gone by about 3 × DOLLY_EASE_S), so
// the view glides to where the wheel says. Pinches are left as OrbitControls does them.
import { useEffect, useRef } from 'react';
import { useFrame, useThree } from '@react-three/fiber';

const DOLLY_EASE_S = 0.1; // seconds: the time constant of the glide
const NOTCH_PX = 100; // a wheel notch's deltaY (pixel mode); finer wheels and touchpads zoom by their share of it

/** Inside the Canvas, after the default OrbitControls (`makeDefault`). */
export function SmoothDolly() {
  const controls = useThree((s) => s.controls);
  const gl = useThree((s) => s.gl);
  const pending = useRef(0); // log of the zoom still to go (> 0: out)

  useEffect(() => {
    if (!controls?.dollyIn) return undefined;
    const el = controls.domElement ?? gl.domElement;
    const onWheel = (e) => {
      if (!controls.enabled || !controls.enableZoom || !e.deltaY) return;
      e.stopImmediatePropagation(); // (before OrbitControls' own listener on this element)
      e.preventDefault();
      const px = e.deltaY * (e.deltaMode === 1 ? 33 : e.deltaMode === 2 ? NOTCH_PX : 1);
      const notches = Math.min(Math.abs(px) / NOTCH_PX, 3);
      // as OrbitControls: 0.95 ^ zoomSpeed a notch; toward you: out
      pending.current -= Math.log(0.95) * controls.zoomSpeed * notches * Math.sign(px);
    };
    el.addEventListener('wheel', onWheel, { capture: true, passive: false });
    return () => {
      el.removeEventListener('wheel', onWheel, { capture: true });
      pending.current = 0;
    };
  }, [controls, gl]);

  useFrame((_, dt) => {
    const p = pending.current;
    if (!p || !controls?.dollyIn) return;
    if (Math.abs(p) < 1e-4) { pending.current = 0; return; }
    const step = p * (1 - Math.exp(-dt / DOLLY_EASE_S));
    pending.current -= step;
    controls.dollyIn(Math.exp(step)); // (scale × e^step: > 1 moves out)
  });

  return null;
}
