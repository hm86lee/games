export const STEP = 26;
export const ROAD = 126;
export const LAPS = 3;
export const wrap = (value, length) => ((value % length) + length) % length;
export const clamp = (value, low, high) => Math.min(high, Math.max(low, value));
export const mix = (a, b, t) => a + (b - a) * t;

export const drivers = [
  { name: '몽실', style: '균형형', color: '#ff735d', trim: '#ffe2a1', skin: '#fff3db', shape: 'cloud', speed: 1000, accel: 490, grip: 1 },
  { name: '초롱', style: '조향형', color: '#37cbb1', trim: '#ebff91', skin: '#a9eb91', shape: 'sprout', speed: 970, accel: 530, grip: 1.16 },
  { name: '반짝', style: '속도형', color: '#ffc546', trim: '#fff0bd', skin: '#ffe56d', shape: 'star', speed: 1040, accel: 445, grip: .95 },
];

export const rivals = [
  ...drivers,
  { name: '보라', color: '#a28bf5', trim: '#f9d5ff', skin: '#d5b5f9', shape: 'cloud' },
  { name: '물결', color: '#469eff', trim: '#bceff5', skin: '#a4dffd', shape: 'sprout' },
  { name: '노을', color: '#ee82b3', trim: '#ffdbaf', skin: '#ffb7cf', shape: 'star' },
];

const definitions = [
  {
    id: 'breeze', name: '바람초원', detail: '완만한 굽이와 풍차', difficulty: '입문', theme: 'mint',
    sky: ['#56c9dd', '#e1f5d8'], horizon: '#a2d7a8', hill: ['#62a688', '#98c898'],
    ground: ['#76ba78', '#81c483'], road: ['#344f5d', '#395766'], verge: ['#ede6b0', '#ff8068'],
    accent: '#b9f181', prop: 'tree', ticks: 325,
    points: [[0, 0, 0], [0, -185, 15], [76, -360, 34], [262, -399, 51], [407, -285, 27], [390, -134, 3], [254, -62, -11], [220, 96, 14], [65, 149, 3]],
    boxes: [31, 99, 206, 268], pads: [66, 168, 290],
  },
  {
    id: 'coral', name: '산호해안', detail: '물결 사이 연속 코너', difficulty: '보통', theme: 'coral',
    sky: ['#6dd3ec', '#ffebbc'], horizon: '#f2cfac', hill: ['#d6917c', '#eeb58e'],
    ground: ['#47bbbd', '#56c4c1'], road: ['#535671', '#595d78'], verge: ['#ffde9f', '#ec7c6c'],
    accent: '#ffb786', prop: 'palm', ticks: 355,
    points: [[0, 0, 0], [0, -175, -8], [86, -267, 9], [229, -243, 21], [321, -353, 17], [460, -326, 7], [523, -177, 15], [450, -57, 33], [319, -33, 8], [274, 128, -6], [94, 166, 3]],
    boxes: [35, 114, 216, 287], pads: [78, 171, 313],
  },
  {
    id: 'moon', name: '별빛고개', detail: '오르막과 가파른 S자', difficulty: '도전', theme: 'violet',
    sky: ['#32356e', '#a183b6'], horizon: '#aa8cb6', hill: ['#5d6091', '#8581ac'],
    ground: ['#555e82', '#606889'], road: ['#3f405c', '#454763'], verge: ['#ffdc93', '#9f81ca'],
    accent: '#e0c2ff', prop: 'crystal', ticks: 378,
    points: [[0, 0, 0], [1, -166, 33], [111, -304, 72], [253, -321, 101], [355, -225, 53], [505, -260, -39], [527, -103, -20], [414, -28, 15], [263, -55, 83], [220, 133, 53], [81, 148, 19]],
    boxes: [26, 117, 195, 306, 344], pads: [55, 146, 253, 327],
  },
];

function spline(a, b, c, d, t) {
  return .5 * ((2 * b) + (-a + c) * t + (2 * a - 5 * b + 4 * c - d) * t * t + (-a + 3 * b - 3 * c + d) * t * t * t);
}

function makeCourse(definition) {
  const { points, ticks } = definition;
  const control = (index) => points[wrap(index, points.length)];
  const smooth = [];
  let distance = 0;
  for (let i = 0; i <= points.length * 24; i++) {
    const segment = Math.floor(i / 24);
    const t = (i % 24) / 24;
    const [x, z, y] = [0, 1, 2].map((axis) => (
      spline(control(segment - 1)[axis], control(segment)[axis], control(segment + 1)[axis], control(segment + 2)[axis], t)
    ));
    const previous = smooth.at(-1);
    if (previous) distance += Math.hypot(x - previous.x, z - previous.z);
    smooth.push({ x, z, y, distance });
  }
  let cursor = 1;
  const scale = ticks * STEP / distance;
  const samples = Array.from({ length: ticks }, (_, i) => {
    const at = i / ticks * distance;
    while (smooth[cursor].distance < at) cursor++;
    const left = smooth[cursor - 1];
    const right = smooth[cursor];
    const t = (at - left.distance) / (right.distance - left.distance);
    return { x: mix(left.x, right.x, t) * scale, z: mix(left.z, right.z, t) * scale, y: mix(left.y, right.y, t) * 1.48 };
  });
  const sample = (i) => samples[wrap(i, ticks)];
  for (let i = 0; i < ticks; i++) {
    const behind = sample(i - 1);
    const ahead = sample(i + 1);
    sample(i).heading = Math.atan2(ahead.x - behind.x, behind.z - ahead.z);
  }
  for (let i = 0; i < ticks; i++) {
    const difference = sample(i + 2).heading - sample(i - 2).heading;
    sample(i).curve = Math.atan2(Math.sin(difference), Math.cos(difference)) * 13;
  }
  return {
    ...definition, samples, length: ticks * STEP,
    boxes: definition.boxes.flatMap((index) => [-.64, 0, .64].map((lane) => ({ at: index * STEP, lane }))),
    pads: definition.pads.map((index, i) => ({ at: index * STEP, lane: [-.51, .5, 0][i % 3] })),
  };
}

export const courses = definitions.map(makeCourse);

export function pointAt(course, at) {
  const segment = wrap(at / STEP, course.ticks);
  const index = Math.floor(segment);
  const a = course.samples[index];
  const b = course.samples[(index + 1) % course.ticks];
  const t = segment - index;
  const turn = b.heading - a.heading;
  return {
    x: mix(a.x, b.x, t), z: mix(a.z, b.z, t), y: mix(a.y, b.y, t),
    heading: a.heading + Math.atan2(Math.sin(turn), Math.cos(turn)) * t,
    curve: mix(a.curve, b.curve, t),
  };
}
