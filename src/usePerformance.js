import { useEffect, useState, useSyncExternalStore } from 'react';
import { addAfterEffect, addEffect } from '@react-three/fiber';
import { getPerf, perfFrameEnd, perfFrameStart, performancePanel, setPerf, subscribePerf, watchPerf } from './perf.js';

const read = (key, ok) => {
  try {
    const v = JSON.parse(localStorage.getItem(key));
    return ok(v) ? v : null;
  } catch {
    return null;
  }
};
const write = (key, value) => {
  try {
    localStorage.setItem(key, JSON.stringify(value));
  } catch {
    // (storage blocked: it's forgotten)
  }
};

/**
 * The Performance panel (threejs-ui README → Performance, perf.js) of an app drawn with @react-three/fiber: closed at
 * first, then as it was left in this browser, by `app`'s name. It never pauses or dims anything, nor takes the
 * controls' focus. → { panel (the menu template's), toggle() (its button, PERFORMANCE_TOGGLE), size, setSize
 * ({ width, height } dragged to, or null; remembered too) }. The Canvas gives the renderer: `onCreated`, setPerf.
 */
export function usePerformance(app, { vsync = true } = {}) {
  const [open, setOpen] = useState(() => read(`${app}.performance`, (v) => typeof v === 'boolean') ?? false);
  const [size, setSize] = useState(() => read(`${app}.performance-size`, (v) => Number.isFinite(v?.width) && Number.isFinite(v?.height)));
  useEffect(() => write(`${app}.performance`, open), [app, open]);
  useEffect(() => write(`${app}.performance-size`, size), [app, size]);
  // round everything a frame does
  useEffect(() => {
    const undo = [addEffect(perfFrameStart), addAfterEffect(perfFrameEnd)];
    return () => undo.forEach((f) => f());
  }, []);
  useEffect(() => setPerf({ vsync }), [vsync]);
  useEffect(() => {
    watchPerf(open);
    return () => watchPerf(false);
  }, [open]);
  const perf = useSyncExternalStore(subscribePerf, getPerf);
  return { panel: performancePanel({ open, perf }), toggle: () => setOpen((v) => !v), size, setSize };
}
