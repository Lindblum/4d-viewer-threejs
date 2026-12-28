import * as THREE from 'three';

const ABOVE = new THREE.Color(0.75, 0.8, 0.9);
const BELOW = new THREE.Color(0.12, 0.12, 0.15);

/**
 * What the lit face looks reflect where there's no sky: light from all round, fading smoothly
 * from above to below. No lamps: a flat face reflects one spot of its surroundings all over, so
 * it would flash as it turned past each. Dispose it once it's been captured.
 */
export function createSoftStudio() {
  const geometry = new THREE.SphereGeometry(10, 32, 32);
  const position = geometry.attributes.position;
  const colors = new Float32Array(position.count * 3);
  const color = new THREE.Color();
  for (let i = 0; i < position.count; i++) {
    const up = THREE.MathUtils.smootherstep(position.getY(i), -10, 10);
    color.lerpColors(BELOW, ABOVE, up).toArray(colors, i * 3);
  }
  geometry.setAttribute('color', new THREE.BufferAttribute(colors, 3));
  const material = new THREE.MeshBasicMaterial({ vertexColors: true, side: THREE.BackSide });
  const scene = new THREE.Scene();
  scene.add(new THREE.Mesh(geometry, material));
  return {
    scene,
    dispose() {
      geometry.dispose();
      material.dispose();
    },
  };
}
