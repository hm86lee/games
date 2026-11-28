import * as THREE from './vendor/three.module.min.js';

const unitBox = new THREE.BoxGeometry();
const unitBall = new THREE.SphereGeometry(1, 16, 12);
const materials = new Map();

export function primitive(parent, geometry, x, y, z, w, h, d, color) {
  if (!materials.has(color)) materials.set(color, new THREE.MeshStandardMaterial({ color, roughness: 0.86 }));
  const mesh = new THREE.Mesh(geometry, materials.get(color));
  mesh.position.set(x, y, z);
  mesh.scale.set(w, h, d);
  parent.add(mesh);
  return mesh;
}

export const box = (parent, ...args) => primitive(parent, unitBox, ...args);
export const ball = (parent, ...args) => primitive(parent, unitBall, ...args);
