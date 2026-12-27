import { useEffect, useMemo } from 'react';
import { useFrame, useThree } from '@react-three/fiber';
import * as THREE from 'three';
import { getLastInput } from './controlsGuide.js';
import { drawHeaderLabel, headerIcons } from './headerLabel.js';
import { ui } from './theme.js';

// The Header Label in XR (threejs-ui README → Header Label), as archery-threejs's: a small plaque low in front of
// the chest, swinging round after the way the head faces, turned to the eyes. Nothing points at it.
const AHEAD = 0.3; // m before the head...
const DOWN = 0.5; // ...m below the eyes...
const FOLLOW = 4; // ...swinging round this much per second
const SIZE = [0.36, 0.05]; // m, at most: the panel's as wide as its one line needs
const PX = 2560; // canvas px a metre
const TEXT_PX = 46;
const _head = new THREE.Vector3();
const _dir = new THREE.Vector3();

/**
 * `view`: the View Mode's icon, `parts` ([text, …]) after the mode icons (Orbit and Gyro Turning are windowed only),
 * `textSize`: Accessibility → Text Size. Mounted in the scene (not in the player's origin) while in XR.
 */
export function HeaderPlaque({ view, parts, textSize = 1 }) {
  const gl = useThree((s) => s.gl);
  const plaque = useMemo(() => {
    const canvas = document.createElement('canvas');
    canvas.width = Math.round(PX * SIZE[0]);
    canvas.height = Math.round(PX * SIZE[1]);
    const texture = new THREE.CanvasTexture(canvas);
    texture.colorSpace = THREE.SRGBColorSpace;
    texture.anisotropy = 8;
    const mesh = new THREE.Mesh(new THREE.PlaneGeometry(...SIZE), new THREE.MeshBasicMaterial({ map: texture, transparent: true, depthWrite: false, toneMapped: false }));
    mesh.name = 'xr-header-label';
    mesh.renderOrder = 10;
    mesh.raycast = () => {};
    return { canvas, texture, mesh, drawn: null, yaw: null };
  }, []);
  useEffect(
    () => () => {
      plaque.texture.dispose();
      plaque.mesh.geometry.dispose();
      plaque.mesh.material.dispose();
    },
    [plaque],
  );
  useFrame(({ camera }, delta) => {
    const icons = headerIcons({ view, input: getLastInput() });
    const key = [ui.id, icons.join(), ...parts].join('|');
    if (key !== plaque.drawn) {
      plaque.drawn = key;
      drawHeaderLabel(plaque.canvas, { icons, parts, mainPx: TEXT_PX }, () => (plaque.drawn = null)); // (an icon loaded: drawn again)
      plaque.texture.needsUpdate = true;
    }
    const cam = gl.xr.isPresenting ? gl.xr.getCamera() : camera; // (a phone's motion-sensor view: the page's own)
    cam.getWorldPosition(_head);
    cam.getWorldDirection(_dir);
    const yaw = Math.atan2(-_dir.x, -_dir.z);
    if (plaque.yaw == null) plaque.yaw = yaw;
    else plaque.yaw += Math.atan2(Math.sin(yaw - plaque.yaw), Math.cos(yaw - plaque.yaw)) * Math.min(1, delta * FOLLOW);
    plaque.mesh.scale.setScalar(textSize);
    plaque.mesh.position.set(_head.x - Math.sin(plaque.yaw) * AHEAD, _head.y - DOWN, _head.z - Math.cos(plaque.yaw) * AHEAD);
    plaque.mesh.lookAt(_head);
  });
  return <primitive object={plaque.mesh} />;
}
