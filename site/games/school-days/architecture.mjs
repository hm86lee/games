import * as THREE from './vendor/three.module.min.js';
import { obstacles, props, rooms } from './world.mjs';
import { ball, box, primitive } from './mesh.mjs';

function furniture(parent, { x, z, w, d, type, label: name }) {
  if (type === 'desk' || type === 'teacherDesk') {
    const top = type === 'teacherDesk' ? 0.92 : 0.76;
    for (const dx of [-1, 1]) for (const dz of [-1, 1]) {
      box(parent, x + dx * (w / 2 - 0.12), top / 2, z + dz * (d / 2 - 0.12), 0.10, top, 0.1, 0x886950);
    }
    box(parent, x, top, z, w, 0.12, d, 0xffd59f);
    box(parent, x, top - 0.155, z - d / 2 + 0.075, w - 0.14, 0.23, 0.075, 0xc09970);
    if (name === '몽이') {
      primitive(parent, new THREE.TorusGeometry(0.08, 0.017, 8, 16),
        props.bag.destination[0], 0.76, z, 1, 1, 1, 0x775145);
    }
  } else if (type === 'shelf') {
    box(parent, x, 0.25, z, w, 0.5, d, 0x66917b);
    box(parent, x, 0.51, z, w, 0.14, d, 0xffd6a4);
    for (let i = -1; i <= 1; i += 1) box(parent, x + i * 0.38, 0.29, z + d / 2, 0.32, 0.28, 0.035, 0x456f62);
  } else if (type === 'divider') {
    box(parent, x, 0.78, z, w, 1.56, d, 0x96b8a1);
    box(parent, x, 1.55, z, w + 0.08, 0.09, d + 0.06, 0xf6d5a8);
  } else if (type === 'bookshelf') {
    box(parent, x, 0.47, z - 0.25, w, 0.94, 0.08, 0x795c8f);
    for (const side of [-1, 1]) box(parent, x + side * (w / 2 - 0.06), 0.47, z, 0.12, 0.94, d, 0x9876a7);
    for (const y of [0.15, 0.52, 0.98]) box(parent, x, y, z, w, 0.075, d, 0xad89bb);
    for (let i = 0; i < 8; i += 1) {
      box(parent, x - 0.63 + i * 0.13, 0.31, z + 0.09, 0.105, 0.24 + (i % 3) * 0.025, 0.26,
        [0xdeb270, 0x84ae98, 0xdb85a1][i % 3]);
    }
  } else if (type === 'counter' || type === 'return') {
    const isReturn = type === 'return';
    box(parent, x, isReturn ? 0.3 : 0.41, z, w, isReturn ? 0.6 : 0.82, d, isReturn ? 0x679a83 : 0x8a7da1);
    box(parent, x, isReturn ? 0.62 : 0.91, z, w, 0.1, d + 0.04, 0xffdba8);
    if (isReturn) {
      for (const side of [-1, 1]) box(parent, x + side * 0.44, 0.78, z, 0.065, 0.24, d, 0x477e71);
      box(parent, x, 0.92, z - 0.08, 0.95, 0.10, d - 0.18, 0x477e71);
    }
  } else if (type === 'bench') {
    box(parent, x, 0.37, z, w, 0.11, d, 0xf0bc79);
    box(parent, x, 0.67, z + d / 2, w, 0.32, 0.09, 0xd99b65);
    for (const side of [-1, 1]) box(parent, x + side * 0.65, 0.18, z, 0.1, 0.36, d - 0.13, 0x6c8668);
  } else if (type === 'stall') {
    box(parent, x, 0.91, z, w, 1.82, d, 0x74a3a4);
    box(parent, x, 0.94, z + d / 2, w - 0.25, 1.68, 0.07, 0x9dcaca);
    box(parent, x + 0.48, 0.88, z + d / 2 + 0.065, 0.08, 0.05, 0.06, 0xfbe1a6);
  } else if (type === 'sink') {
    box(parent, x, 0.35, z, w, 0.7, d, 0x88b9b2);
    box(parent, x, 0.73, z, w, 0.16, d, 0xfff5de);
    ball(parent, x, 0.82, z, 0.42, 0.022, 0.26, 0x9ecfd1);
    box(parent, x - 0.22, 0.95, z - 0.23, 0.08, 0.24, 0.08, 0x758f9b);
    box(parent, x - 0.22, 1.05, z - 0.12, 0.08, 0.065, 0.25, 0x758f9b);
  } else if (type === 'planter') {
    box(parent, x, 0.2, z, w, 0.4, d, 0xb68560);
    for (let i = -1; i <= 1; i += 1) ball(parent, x + i * 0.35, 0.49, z, 0.24, 0.16, 0.24, 0x5e936d);
  } else if (type === 'clinicBed') {
    box(parent, x, 0.29, z, w, 0.21, d, 0x648c83);
    box(parent, x, 0.48, z, w - 0.04, 0.24, d - 0.04, 0xfff6dc);
    box(parent, x, 0.62, z + 0.22, w - 0.01, 0.11, d - 0.43, 0x91bbb0);
    box(parent, x, 0.65, z - 0.52, 0.72, 0.13, 0.37, 0xffffff);
    box(parent, x, 0.54, z - d / 2 + 0.07, w, 0.88, 0.12, 0xca9f78);
    for (const offset of [-1, 1]) box(parent, x + offset * 0.56, 0.12, z, 0.12, 0.24, d - 0.14, 0x648c83);
  } else if (type === 'clinicChart') {
    box(parent, x, 0.06, z, w, 0.12, d, 0x6f9b8f);
    box(parent, x, 1.17, z - 0.1, 0.65, 2.2, 0.13, 0xffe3ac);
    for (let i = 0; i < 11; i += 1) {
      box(parent, x - 0.14, 0.51 + i * 0.14, z - 0.029, i % 2 ? 0.13 : 0.22, 0.024, 0.018, 0x6d846f);
    }
  } else {
    const height = type === 'back' ? 2.65 : type === 'side' && x < 0 ? 1.1 : 0.32;
    box(parent, x, height / 2, z, w, height, d, type === 'back' ? 0xb9d8bd : 0x8cb5a2);
    box(parent, x, height, z, w + 0.04, 0.08, d + 0.04, 0xffeed0);
  }
}

export function makeRoomShell(id) {
  const { width: w, depth: d, color } = rooms[id];
  const root = new THREE.Group();
  root.name = id;
  box(root, 0, -0.2, 0, w + 0.24, 0.39, d + 0.24, 0x9c795a);
  const accent = { classroom: 0xf1cea2, hall: 0xe6c9ad, library: 0xd3bdf2,
    cafeteria: 0xf4d3b5, restroom: 0xc7e7e4, playground: 0xb9d399, infirmary: 0xd9ebe3 }[id];
  for (let row = 0; row < 18; row += 1) {
    box(root, 0, -0.038, (row - 8.5) * d / 18, w, 0.07, d / 18 - 0.012,
      row % 3 === 0 ? accent : color);
  }
  for (const obstacle of obstacles[id]) {
    if (obstacle.target) {
      const group = new THREE.Group();
      group.name = obstacle.target;
      root.add(group);
      furniture(group, obstacle);
    } else furniture(root, obstacle);
  }
  return root;
}
