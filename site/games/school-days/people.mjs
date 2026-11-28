import * as THREE from './vendor/three.module.min.js';
import { ball, box, primitive } from './mesh.mjs';
import { HAND } from './world.mjs';

const outfits = {
  mong: {
    skin: 0xf0ae8d, hair: 0x4b2a24, fringe: 0x58342b, style: 'bob',
    shirt: 0xffefd9, bottom: 0xe5759c, shoes: 0xc45a84,
  },
  daon: {
    skin: 0xe6a97f, hair: 0x372e29, fringe: 0x493b30, style: 'part',
    shirt: 0x578a72, bottom: 0x665451, shoes: 0x4c3c37,
  },
  yeoul: {
    skin: 0xe8b18e, hair: 0x5b3d35, fringe: 0x6b493c, style: 'bun',
    shirt: 0x9980b0, bottom: 0x695573, shoes: 0x524158,
  },
  haesol: {
    skin: 0xcf9169, hair: 0x3a302c, fringe: 0x4c3b35, style: 'bun',
    shirt: 0xffe5b7, bottom: 0x3b6564, shoes: 0x354f55,
  },
  narae: {
    skin: 0xeab58e, hair: 0x372e2e, fringe: 0x53403d, style: 'pony',
    shirt: 0xe8f5ea, bottom: 0x54897c, shoes: 0x3d645f,
  },
  bori: {
    skin: 0xbf835c, hair: 0x472d23, fringe: 0x583824, style: 'crop',
    shirt: 0x6695bc, bottom: 0x424e6a, shoes: 0x4778a4,
  },
  danchu: {
    skin: 0xf1bc9b, hair: 0x763d2b, fringe: 0x864a31, style: 'pony',
    shirt: 0x88ad85, bottom: 0x5c736d, shoes: 0xd19344,
  },
  gureum: {
    skin: 0xd79a7d, hair: 0x312928, fringe: 0x493733, style: 'crop',
    shirt: 0x9582b0, bottom: 0x586485, shoes: 0x665477,
  },
};

const collarWhite = 0xfff2de;
const glassesFrame = new THREE.TorusGeometry(0.073, 0.01, 8, 20);
const skirtGeometry = new THREE.CylinderGeometry(0.22, 0.29, 0.32, 28);
const hairMeshes = new Map();

function hairCap(style) {
  if (hairMeshes.has(style)) return hairMeshes.get(style);
  // The hem rises at the forehead and sits lower around the back of the bob.
  const around = 32;
  const down = 14;
  const points = [];
  const indices = [];
  const hem = { bob: 2.26, part: 1.83, bun: 1.95, crop: 1.83, pony: 1.92 }[style];
  for (let row = 0; row <= down; row += 1) {
    for (let col = 0; col < around; col += 1) {
      const turn = 2 * Math.PI * col / around;
      const opening = Math.max(0, Math.cos(turn)) ** 3.5;
      const polar = (hem + (1.24 - hem) * opening) * row / down;
      const span = Math.sin(polar);
      points.push(Math.sin(turn) * span, Math.cos(polar), Math.cos(turn) * span);
      if (row < down) {
        const a = row * around + col;
        const b = row * around + (col + 1) % around;
        indices.push(a, a + around, b, b, a + around, b + around);
      }
    }
  }
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute('position', new THREE.Float32BufferAttribute(points, 3));
  geometry.setIndex(indices);
  geometry.computeVertexNormals();
  hairMeshes.set(style, geometry);
  return geometry;
}

function smile(parent, z) {
  const curve = new THREE.QuadraticBezierCurve3(
    new THREE.Vector3(-0.055, 1.187, z),
    new THREE.Vector3(0, 1.132, z + 0.018),
    new THREE.Vector3(0.055, 1.187, z));
  primitive(parent, new THREE.TubeGeometry(curve, 10, 0.011, 6, false),
    0, 0, 0, 1, 1, 1, 0x80423d);
}

function face(body, id, style, skin, hair, fringe, grown) {
  const breadth = grown ? 0.295 : 0.337;
  ball(body, 0, 1.027, 0, 0.106, 0.138, 0.098, skin);
  ball(body, 0, 1.302, 0.022, breadth, 0.344, 0.301, skin);
  primitive(body, hairCap(style), 0, 1.302, -0.013, breadth + 0.045, 0.385, 0.355, hair);

  if (style === 'bob') {
    for (const side of [-1, 1]) {
      ball(body, side * 0.3, 1.23, 0.048, 0.085, 0.246, 0.202, hair).rotation.z = side * 0.05;
    }
    ball(body, -0.119, 1.514, 0.237, 0.205, 0.081, 0.118, fringe).rotation.z = 0.24;
    ball(body, 0.144, 1.508, 0.237, 0.155, 0.075, 0.112, hair).rotation.z = -0.38;
    for (let i = 0; i < 5; i += 1) {
      const angle = 2 * Math.PI * i / 5;
      ball(body, 0.245 + 0.037 * Math.cos(angle), 1.485 + 0.037 * Math.sin(angle),
        0.325, 0.031, 0.031, 0.018, 0xffd986);
    }
    ball(body, 0.245, 1.485, 0.343, 0.027, 0.027, 0.014, 0xfff2b2);
  } else {
    ball(body, -0.094, 1.55, 0.217, 0.183, 0.09, 0.12, fringe).rotation.z = 0.32;
    ball(body, 0.13, 1.531, 0.222, 0.147, 0.073, 0.109, hair).rotation.z = -0.32;
    if (style === 'bun') ball(body, 0, 1.6, -0.304, 0.16, 0.167, 0.147, hair);
    if (style === 'pony') {
      ball(body, 0.14, 1.483, -0.315, 0.106, 0.104, 0.11, 0xf5c565);
      ball(body, 0.179, 1.384, -0.364, 0.145, 0.222, 0.135, hair).rotation.z = 0.25;
    }
  }

  for (const side of [-1, 1]) {
    ball(body, side * breadth * 0.97, 1.268, 0.018, 0.067, 0.087, 0.063, skin);
    const x = side * breadth * 0.385;
    ball(body, x, 1.293, 0.301, grown ? 0.029 : 0.038, grown ? 0.041 : 0.056, 0.019, 0x3a2729);
    ball(body, x - 0.009, 1.312, 0.319, 0.010, 0.012, 0.004, 0xfffbf1);
    ball(body, x, 1.389, 0.294, 0.048, 0.013, 0.012, hair).rotation.z = side * -0.10;
    const cheek = id === 'mong' ? 0xe88985 : 0xd48c78;
    ball(body, side * breadth * 0.61, 1.212, 0.252, 0.046, 0.025, 0.016, cheek).rotation.y = side * 0.6;
    if (id === 'daon') primitive(body, glassesFrame, x, 1.29, 0.334, 1.27, 0.97, 1, 0x594d48);
  }
  ball(body, 0, 1.235, 0.324, 0.034, 0.032, 0.025, skin);
  smile(body, 0.304);

  if (id === 'daon') box(body, 0, 1.296, 0.347, 0.051, 0.019, 0.018, 0x594d48);
  if (id === 'yeoul') {
    for (const side of [-1, 1]) {
      box(body, 0.204 + side * 0.033, 1.491, 0.311, 0.064, 0.061, 0.027, 0xf8d284).rotation.z = side * 0.12;
    }
  }
  if (id === 'haesol') {
    const band = new THREE.QuadraticBezierCurve3(
      new THREE.Vector3(-0.255, 1.516, 0.18),
      new THREE.Vector3(0, 1.661, 0.442),
      new THREE.Vector3(0.255, 1.516, 0.18));
    primitive(body, new THREE.TubeGeometry(band, 14, 0.025, 8, false),
      0, 0, 0, 1, 1, 1, 0x568eab);
  }
}

function clothes(body, id, bottom) {
  if (id === 'mong') {
    primitive(body, skirtGeometry, 0, 0.493, 0, 1, 1, 0.76, bottom);
    ball(body, 0, 0.663, 0.067, 0.201, 0.188, 0.136, bottom);
    for (const side of [-1, 1]) {
      box(body, side * 0.115, 0.783, 0.144, 0.063, 0.212, 0.037, bottom).rotation.z = side * 0.12;
      ball(body, side * 0.113, 0.705, 0.207, 0.026, 0.026, 0.01, 0xffd291);
    }
    box(body, 0, 0.56, 0.202, 0.154, 0.105, 0.021, 0xf3a0b6);
  } else if (id === 'daon' || id === 'yeoul') {
    ball(body, 0, 0.818, 0.164, 0.113, 0.144, 0.037, collarWhite);
    box(body, 0, 0.655, 0.186, 0.042, 0.191, 0.028, id === 'daon' ? 0x487b68 : 0x7b6593);
    box(body, -0.13, 0.777, 0.188, 0.095, 0.057, 0.019, 0xf6cf82).rotation.z = 0.06;
  } else if (id === 'haesol') {
    ball(body, 0, 0.638, 0.094, 0.243, 0.248, 0.137, 0x568eab);
    box(body, 0.052, 0.579, 0.23, 0.142, 0.111, 0.025, 0x78adc1);
    box(body, -0.105, 0.755, 0.206, 0.086, 0.052, 0.02, 0xffdc8b);
  } else if (id === 'narae') {
    box(body, -0.14, 0.76, 0.174, 0.13, 0.11, 0.035, 0x80b9aa);
    box(body, 0, 0.61, 0.183, 0.025, 0.23, 0.027, 0xa7cbb9);
  } else if (id === 'bori') {
    for (const y of [0.607, 0.683, 0.761]) {
      ball(body, 0, y, 0.038, 0.247, 0.026, 0.162, 0xd3e7f1);
    }
  } else if (id === 'danchu') {
    ball(body, 0, 0.669, -0.208, 0.216, 0.239, 0.111, 0xe9b451);
    ball(body, 0, 0.599, -0.29, 0.161, 0.105, 0.046, 0xf8cc70);
    for (const side of [-1, 1]) box(body, side * 0.145, 0.752, 0.161, 0.052, 0.221, 0.034, 0xe9b451);
  }
}

export function modelPerson(id) {
  const { skin, hair, fringe, style, shirt, bottom, shoes } = outfits[id];
  const grown = ['daon', 'yeoul', 'haesol', 'narae'].includes(id);
  const root = new THREE.Group();
  const body = new THREE.Group();
  root.scale.setScalar(grown ? 1.17 : 1);
  root.name = id;
  body.name = 'body';
  root.add(body);

  ball(body, 0, 0.709, 0, grown ? 0.282 : 0.254, 0.279, 0.184, shirt);
  if (id !== 'mong') ball(body, 0, 0.464, 0, 0.222, 0.144, 0.146, bottom);
  face(body, id, style, skin, hair, fringe, grown);
  clothes(body, id, bottom);

  const arms = [];
  const legs = [];
  for (const [index, side] of [-1, 1].entries()) {
    const leg = new THREE.Group();
    leg.name = index ? 'rightLeg' : 'leftLeg';
    leg.position.set(side * 0.122, 0.399, 0);
    body.add(leg);
    ball(leg, 0, -0.13, 0, 0.088, 0.186, 0.092, grown ? bottom : skin);
    if (!grown && id !== 'mong') ball(leg, 0, -0.051, 0, 0.101, 0.106, 0.109, bottom);
    ball(leg, 0, -0.246, 0.012, 0.086, 0.092, 0.091, grown ? bottom : collarWhite);
    ball(leg, 0, -0.326, 0.05, 0.111, 0.064, 0.153, shoes);
    ball(leg, 0, -0.367, 0.055, 0.113, 0.032, 0.155, collarWhite);
    if (id === 'mong') box(leg, 0, -0.281, 0.112, 0.141, 0.025, 0.037, 0xf4b6ca);
    legs.push(leg);

    const arm = new THREE.Group();
    arm.name = index ? 'rightArm' : 'leftArm';
    arm.position.set(side * (grown ? 0.257 : 0.244), 0.791, 0.012);
    arm.rotation.z = side * 0.45;
    body.add(arm);
    ball(arm, 0, -0.117, 0, 0.069, 0.159, 0.073, grown ? shirt : skin);
    ball(arm, 0, -0.057, 0, 0.093, grown ? 0.124 : 0.086, 0.09, shirt);
    ball(arm, 0, -0.267, 0.011, 0.076, 0.083, 0.069, skin);
    arms.push(arm);
  }

  if (id === 'gureum') {
    arms[0].rotation.x = -0.86;
    box(body, -0.248, 0.624, 0.253, 0.244, 0.27, 0.059, 0x577b69).rotation.z = 0.15;
    box(body, -0.243, 0.631, 0.289, 0.213, 0.233, 0.016, 0xb3cd99).rotation.z = 0.15;
  }

  const grip = new THREE.Group();
  grip.name = 'grip';
  grip.position.fromArray(HAND);
  root.add(grip);
  function track(node, times, poses) {
    const values = poses.flatMap(([x, z]) => new THREE.Quaternion().setFromEuler(
      new THREE.Euler(node.rotation.x + x, 0, node.rotation.z + z)).toArray());
    return new THREE.QuaternionKeyframeTrack(node.name + '.quaternion', times, values);
  }
  const stride = (node, range) => track(node, [0, 0.15, 0.3, 0.45, 0.6],
    [[0, 0], [range, 0], [0, 0], [-range, 0], [0, 0]]);
  const right = arms[1];
  const reach = (name, amount, duration = 0.7) => new THREE.AnimationClip(name, duration, [
    track(right, [0, duration * 0.43, duration * 0.66, duration], [[0, 0], [amount, 0], [amount * 0.8, 0], [0, 0]]),
  ]);
  const clips = [
    new THREE.AnimationClip('walk', 0.6, [stride(legs[0], 0.5), stride(legs[1], -0.5), stride(right, 0.32)]),
    new THREE.AnimationClip('wave', 0.65, [track(right, [0, 0.13, 0.27, 0.43, 0.55, 0.65],
      [[0, 0], [0, 1.75], [0, 2.25], [0, 1.77], [0, 2.2], [0, 0]])]),
    reach('reach', -1.18),
    reach('ball', -1.8, 0.85),
    reach('chalk', -1.34, 0.85),
    new THREE.AnimationClip('sit', 0.36, legs.map((leg) => track(leg, [0, 0.36], [[0, 0], [-1.2, 0]]))),
    new THREE.AnimationClip('carry', 0.6, [stride(legs[0], 0.38), stride(legs[1], -0.38)]),
    new THREE.AnimationClip('wash', 0.9, [track(right, [0, 0.22, 0.44, 0.66, 0.9],
      [[-1.35, 0], [-1.64, 0], [-1.12, 0], [-1.52, 0], [-1.35, 0]])]),
    reach('taste', -2.4, 0.88),
  ];
  return { root, clips };
}
