// Middle-drag zoom, eased. OrbitControls applies a middle drag's zoom whole, on the
// pointer move, so a mouse's coarse steps jump the view. Here each move's zoom is
// kept instead, and handed to the controls a part a frame (gone by about
// 3 × DOLLY_EASE_S), so the view glides to where the drag says. The wheel and
// pinches are left as OrbitControls does them.
import { useEffect, useRef } from 'react';
import { useFrame, useThree } from '@react-three/fiber';

const DOLLY_EASE_S = 0.1; // seconds: the time constant of the glide

/** Inside the Canvas, after the default OrbitControls (`makeDefault`). */
export function SmoothDolly() {
  const controls = useThree((s) => s.controls);
  const pending = useRef(0); // log of the zoom still to go (> 0: out)

  useEffect(() => {
    if (!controls?._handleMouseMoveDolly) return undefined;
    const own = controls._handleMouseMoveDolly;
    controls._handleMouseMoveDolly = function (event) {
      this._dollyEnd.set(event.clientX, event.clientY);
      const dy = this._dollyEnd.y - this._dollyStart.y;
      if (dy) pending.current -= Math.log(this._getZoomScale(dy)) * Math.sign(dy); // down: out
      this._dollyStart.copy(this._dollyEnd);
    };
    return () => {
      controls._handleMouseMoveDolly = own;
      pending.current = 0;
    };
  }, [controls]);

  // the controls' own update (each frame) takes the part handed over here
  useFrame((_, dt) => {
    const p = pending.current;
    if (!p || !controls) return;
    if (Math.abs(p) < 1e-4) { pending.current = 0; return; }
    const step = p * (1 - Math.exp(-dt / DOLLY_EASE_S));
    pending.current -= step;
    controls._scale *= Math.exp(step);
  });

  return null;
}
