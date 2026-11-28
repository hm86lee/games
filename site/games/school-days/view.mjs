import * as THREE from './vendor/three.module.min.js';
import { DOOR_HALF, doors, heldItem, itemPosition, itemState, LUNCH_TRAY_GRIP, obstacles, props, rooms } from './world.mjs';
import { lunchProps, mealIndex, menus, QUEUE_WAIT, seatedAt, trail, trayIds } from './lunch.mjs';
import { restroomPictures, restroomProps, restroomTargets, stallCenters, stallFront } from './restroom.mjs';
import { ball, box, primitive } from './mesh.mjs';
import { friendPose, friendProps, friendTarget } from './friends.mjs';

function label(parent, text, x, y, z, width = 1.05, height = 0.37, background = '#fff4de') {
  const canvas = document.createElement('canvas');
  canvas.width = 384;
  canvas.height = 128;
  const pen = canvas.getContext('2d');
  pen.fillStyle = background;
  pen.beginPath();
  pen.roundRect(4, 4, 376, 120, 22);
  pen.fill();
  pen.fillStyle = '#294639';
  pen.font = 'bold 62px "Malgun Gothic", system-ui, sans-serif';
  pen.textAlign = 'center';
  pen.textBaseline = 'middle';
  pen.fillText(text, 192, 66, 350);
  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  const plate = new THREE.Mesh(new THREE.PlaneGeometry(width, height),
    new THREE.MeshBasicMaterial({ map: texture, transparent: true, side: THREE.DoubleSide }));
  plate.position.set(x, y, z);
  parent.add(plate);
  return plate;
}

function bagModel() {
  const bag = new THREE.Group();
  ball(bag, 0, 0.02, 0, 0.21, 0.25, 0.13, 0xc9578b);
  ball(bag, 0, -0.065, 0.101, 0.159, 0.112, 0.064, 0xf5a7be);
  primitive(bag, new THREE.TorusGeometry(0.077, 0.018, 8, 16), 0, 0.238, 0, 1, 1, 1, 0x7d3b62);
  box(bag, 0, -0.028, 0.164, 0.063, 0.044, 0.018, 0xffdc97);
  return bag;
}

function itemModel(id) {
  if (id === 'bag') return bagModel();
  const item = new THREE.Group();
  if (id === 'playBall') {
    ball(item, 0, 0, 0, 0.21, 0.21, 0.21, 0xe78a5b);
    primitive(item, new THREE.TorusGeometry(0.20, 0.016, 8, 18), 0, 0, 0, 1, 1, 1, 0xffdea8);
  } else if (id === 'playChalk') {
    box(item, 0, 0, 0, 0.21, 0.06, 0.06, 0xffedb8);
  } else if (id === 'book' || id === 'foodBook' || id === 'restroomBook' || id === 'friendBook') {
    box(item, 0, 0, 0, 0.39, 0.075, 0.48, 0x735593);
    box(item, 0.018, 0.002, 0, 0.35, 0.049, 0.45, 0xfff2d4);
    box(item, 0, 0.038, 0, 0.39, 0.018, 0.48, id === 'restroomBook' ? 0x589c98 : 0xa57ed0);
    if (id === 'restroomBook') {
      const cover = label(item, '🚪 화장실', 0.022, 0.05, 0.023, 0.33, 0.23, '#ffebad');
      cover.rotation.x = -Math.PI / 2;
    } else box(item, 0.022, 0.049, 0.023, 0.2, 0.004, 0.23, 0xfbd687);
  } else {
    box(item, 0, 0, 0, 0.58, 0.045, 0.39, 0x6fa7a3);
    for (const x of [-0.27, 0.27]) box(item, x, 0.034, 0, 0.035, 0.07, 0.38, 0x86bdb5);
    for (const z of [-0.18, 0.18]) box(item, 0, 0.034, z, 0.56, 0.07, 0.035, 0x86bdb5);
    box(item, -0.06, 0.032, 0, 0.035, 0.05, 0.33, 0x86bdb5);
  }
  return item;
}

function food(parent, index) {
  return [0, 1].map((dish) => {
    const group = new THREE.Group();
    const center = dish === 0 ? -0.15 : 0.12;
    parent.add(group);
    for (let i = 0; i < 4; i += 1) {
      const x = center + (i % 2 - 0.5) * 0.088;
      const z = (Math.floor(i / 2) - 0.5) * 0.124;
      if (index === 0 && dish === 0) {
        box(group, x, 0.063, z, 0.082, 0.06, 0.102, 0xf8ce66);
        ball(group, x + 0.007, 0.094, z, 0.023, 0.005, 0.026, 0xffeaba);
      } else {
        const color = index === 0 ? 0xee7d3a : dish === 0 ? 0xd65f4f : 0x355741;
        const shape = index === 0 ? [0.045, 0.037, 0.118] : dish === 0 ? [0.07, 0.067, 0.072] : [0.075, 0.018, 0.117];
        box(group, x, 0.052, z, ...shape, color).rotation.y = i * 0.29;
      }
    }
    return group;
  });
}

function openBook(parent, position, captions, color = 0x735593) {
  const book = new THREE.Group();
  parent.add(book);
  box(book, 0, 0, 0, 0.74, 0.034, 0.49, color);
  for (const side of [-1, 1]) {
    box(book, side * 0.178, 0.028, 0, 0.348, 0.05, 0.46, 0xfff2d4).rotation.z = side * 0.08;
    const page = label(book, captions[Number(side === 1)], side * 0.178, 0.061, 0, 0.32, 0.24);
    page.rotation.x = -Math.PI / 2;
  }
  book.position.fromArray(position);
  return book;
}

function floorLabel(parent, name, x, z, width = 1.1, background = '#fff4de') {
  const badge = label(parent, name, x, 0.041, z, width, 0.35, background);
  badge.rotation.x = -Math.PI / 2;
  return badge;
}

function chair(parent, x, z, facing) {
  const seat = new THREE.Group();
  parent.add(seat);
  seat.position.set(x, 0, z);
  seat.rotation.y = facing;
  box(seat, 0, 0.375, 0, 0.56, 0.085, 0.51, 0x87a898);
  box(seat, 0, 0.59, -0.23, 0.57, 0.36, 0.075, 0x729787);
  for (const dx of [-0.21, 0.21]) for (const dz of [-0.18, 0.18]) {
    box(seat, dx, 0.18, dz, 0.075, 0.36, 0.075, 0x886950);
  }
  return seat;
}

function furnitureLabels(parent, { x, z, d, type, label: name }) {
  if (!name) return;
  if (type === 'desk') {
    const plate = label(parent, name === '몽이' ? '♥ 몽이' : name, x, 0.83, z + 0.03, 0.83, 0.32,
      name === '몽이' ? '#ffc8dd' : '#fff1d6');
    plate.rotation.x = -Math.PI / 2;
  } else if (type === 'counter' || type === 'return') {
    label(parent, name, x, type === 'return' ? 0.4 : 0.55, z + d / 2 + 0.025, 1.15);
  }
}

function doorways(parent, id) {
  const { depth } = rooms[id];
  const frontFrames = [];
  for (const { x, edge, to } of doors[id]) {
    const z = edge * depth / 2;
    const frame = new THREE.Group();
    parent.add(frame);
    if (edge === 1) frontFrames.push({ frame, x, z });
    for (const side of [-1, 1]) box(frame, x + side * (DOOR_HALF + 0.06), 0.86, z, 0.13, 1.72, 0.31, 0xa98461);
    box(frame, x, 1.73, z, DOOR_HALF * 2 + 0.24, 0.15, 0.35, 0xd9af7b);
    box(parent, x, 0.014, z - edge * 0.31, DOOR_HALF * 1.64, 0.024, 0.67, 0x729782);
    const destination = rooms[to];
    label(frame, to === 'hall' ? '복도' : destination.icon + ' ' + destination.name, x, 1.74, z + 0.198, 1.35, 0.33);
    if (id === 'hall' || edge === 1) {
      const floorLabel = label(parent, to === 'hall' ? '복도' : destination.icon,
        x, 0.035, z - edge * 0.77, 1.12, 0.36, '#eff1d9');
      floorLabel.rotation.x = -Math.PI / 2;
    }
  }
  return frontFrames;
}

function localDetails(parent, id, makePerson) {
  if (id === 'hall') {
    const badge = label(parent, '학교 현관', 0, 0.035, 2.34, 1.7, 0.58, '#d3e6c7');
    badge.rotation.x = -Math.PI / 2;
    const restroomSigns = new THREE.Group();
    parent.add(restroomSigns);
    const [signX, signZ] = restroomTargets.find(({ id }) => id === 'entranceSign').point;
    const [sinkX, sinkZ] = restroomTargets.find(({ id }) => id === 'sinkSign').point;
    floorLabel(restroomSigns, '↑ 화장실 입구', signX, signZ, 1.76, '#e3f4eb');
    floorLabel(restroomSigns, '→ 화장실', 0.5, -1.63, 1.46, '#e3f4eb');
    floorLabel(restroomSigns, '↑ 화장실', 3.55, 0.99, 1.46, '#e3f4eb');
    floorLabel(restroomSigns, '🚰 세면대', sinkX, sinkZ, 1.42, '#d9edf7');
    return { restroomSigns };
  }
  if (id === 'library') {
    const librarian = makePerson(parent, 'yeoul');
    librarian.root.position.set(1.8, 0, -2.49);
    label(parent, '여울 선생님', 1.8, 2.25, -2.49, 1.45);
    const gureum = makePerson(parent, 'gureum');
    gureum.root.position.set(-3.4, 0, -1.59);
    gureum.root.rotation.y = Math.PI / 8;
    label(gureum.root, '구름', 0, 1.89, 0, 0.72);
    const stamp = new THREE.Group();
    stamp.position.set(2.15, 1.02, -1.64);
    parent.add(stamp);
    ball(stamp, 0, 0.13, 0, 0.077, 0.07, 0.077, 0xb36183);
    box(stamp, 0, 0.035, 0, 0.18, 0.07, 0.15, 0xc97b99);
    const seal = label(parent, '대출 확인', 1.61, 1.045, -1.67, 0.29, 0.12, '#f1bfce');
    seal.rotation.x = -Math.PI / 2;
    const reading = new THREE.Group();
    parent.add(reading);
    floorLabel(reading, '읽는 탁자', 3.05, 0.50);
    const pages = openBook(reading, lunchProps.foodBook.open, ['🍳 달걀', '🥕 당근']);
    const restroomPages = openBook(reading, restroomProps.restroomBook.open,
      restroomPictures.map(({ icon, name }) => icon + ' ' + name), 0x589c98);
    restroomPages.scale.set(0.66, 1, 0.9);
    return { stamp, seal, stampArm: librarian.rightArm, reading, pages, restroomPages, gureum };
  }
  if (id === 'restroom') {
    box(parent, 0, 0.55, 1.24, 0.09, 1.1, 0.09, 0x6c9893);
    label(parent, '화장실 · 세면대', 0, 1.15, 1.30, 1.72, 0.51, '#d9efed');
    const soap = box(parent, 3.31, 0.92, -1.23, 0.16, 0.22, 0.14, 0xdc86ab);
    box(parent, 3.31, 1.045, -1.19, 0.09, 0.04, 0.16, 0xf6dce6);
    box(parent, 3.72, 1.08, 0.44, 0.26, 0.43, 0.43, 0xddece6);
    box(parent, 3.65, 0.89, 0.44, 0.15, 0.045, 0.24, 0x577d78);
    const stallSigns = stallCenters.map((x, index) =>
      label(parent, index ? '빈 칸' : '사용 중', x, 1.39, stallFront + 0.055, 1.15, 0.42, index ? '#d7f2cd' : '#f9d1c7'));
    const closedSign = label(parent, '문 닫힘', stallCenters[1], 1.39, stallFront + 0.057, 1.15, 0.42, '#f7e5bd');
    return { soap, stallSigns, closedSign, water: box(parent, 2.58, 0.918, -1.35, 0.043, 0.18, 0.043, 0x8ad9eb) };
  }
  if (id === 'cafeteria') {
    const cook = makePerson(parent, 'haesol');
    cook.root.position.set(-2, 0, -2.23);
    label(parent, '해솔 선생님', -2, 2.29, -2.23, 1.35);
    const lunch = new THREE.Group();
    parent.add(lunch);
    const practiceLabel = label(parent, '연습 식판', -2, 0.55, -1.015, 1.15);
    floorLabel(lunch, '줄 끝', -2, 0.35, 1.24, '#fbe0a6');
    floorLabel(lunch, '반납대', 2, 0.84, 1.24, '#e4efda');
    const lunchChair = chair(lunch, -2.25, 1.39, 0);
    const menu = menus.map((dishes, index) => label(lunch, dishes.map(({ name }) => name).join(' · '),
      -2.63, 1.19, -1.27, 1.68, 0.32, index ? '#e4efda' : '#fff4de'));
    const danchu = makePerson(lunch, 'danchu');
    label(danchu.root, '단추', 0, 1.91, 0, 0.72);
    return { lunch, menu, lunchChair, danchu, practiceLabel };
  }
  if (id === 'playground') {
    box(parent, -3.4, 1.18, -2.4, 0.07, 2.36, 0.07, 0xdabad0);
    box(parent, -3.03, 2.035, -2.4, 0.74, 0.39, 0.065, 0xe88b82);
    const practiceBall = ball(parent, -2.58, 0.25, 0.3, 0.25, 0.25, 0.25, 0xeaa26c);
    const bori = makePerson(parent, 'bori');
    bori.root.position.set(2.53, 0, 0.03);
    bori.root.rotation.y = -Math.PI / 8;
    label(bori.root, '보리', 0, 1.9, 0, 0.72);
    const flags = trail.map(([x, z], index) => {
      const flag = new THREE.Group();
      parent.add(flag);
      floorLabel(flag, '🚩', x, z, 0.57, '#f7dca0');
      if (index < trail.length - 1) {
        box(flag, x, 0.42, z, 0.044, 0.84, 0.044, 0xdabad0);
        box(flag, x + 0.15, 0.74, z, 0.32, 0.18, 0.04, 0xe88b82);
      }
      return flag;
    });
    return { bori, flags, practiceBall };
  }
  return {};
}

function classroom(parent, makePerson) {
  box(parent, 0, 1.68, -5.8, 4.4, 1.48, 0.15, 0xc38e5e);
  box(parent, 0, 1.69, -5.71, 4.14, 1.22, 0.08, 0x2a5b4e);
  label(parent, '1학년 교실', 0, 1.72, -5.65, 2.2, 0.64, '#e1edce');
  box(parent, 0, 1, -5.6, 3.4, 0.1, 0.22, 0xffd6a7);
  for (const x of [-3.65, 3.65]) {
    box(parent, x, 1.75, -5.76, 1.66, 1.31, 0.15, 0xffe5bd);
    box(parent, x, 1.75, -5.67, 1.42, 1.1, 0.075, 0x8dc6df);
    box(parent, x, 1.75, -5.61, 0.08, 1.1, 0.04, 0xfff2cd);
    box(parent, x, 1.81, -5.61, 1.42, 0.07, 0.04, 0xfff2cd);
  }
  const mat = box(parent, 0, 0.014, 4.86, 2.4, 0.026, 1.38, 0x89a987);
  mat.rotation.y = 0.012;
  const teacher = makePerson(parent, 'daon');
  teacher.root.position.set(0, 0, -3.7);
  label(parent, '다온 선생님', 0, 2.22, -3.7, 1.52, 0.38);
  const danchu = makePerson(parent, 'danchu');
  danchu.root.position.set(-3.94, 0, -2.0);
  danchu.root.rotation.y = Math.PI / 7;
  label(danchu.root, '단추', 0, 1.89, 0, 0.72);
  return { teacher, classFriend: danchu };
}

function friendDetails(root, id, makePerson) {
  const group = new THREE.Group();
  root.add(group);
  function person(name, text) {
    const actor = makePerson(group, name);
    label(actor.root, text, 0, 1.91, 0, 0.72);
    return actor;
  }
  if (id === 'hall') return { group, signFriend: person('bori', '보리') };
  if (id === 'classroom') {
    const [x, z] = friendTarget.friendInterest.point;
    box(group, x - 0.42, 0.30, z, 0.29, 0.6, 0.56, 0xb17a56);
    openBook(group, [x - 0.42, 0.61, z], ['🐱', '🐶']);
    floorLabel(group, '동물 그림책', x, z, 1.3);
    return { group };
  }
  if (id === 'library') {
    chair(group, 2.35, 0.38, 0);
    chair(group, 3.05, 0.36, 0);
    return { group };
  }
  if (id === 'cafeteria') return { group };
  if (id !== 'playground') return { group };
  const playReader = person('gureum', '구름');
  const [cx, cz] = friendTarget.playChalk.point;
  box(group, cx, 0.23, cz, 0.53, 0.46, 0.46, 0x9872aa);
  box(group, cx, 0.48, cz, 0.44, 0.04, 0.34, 0xf5d4db);
  const [bx, bz] = friendTarget.playBall.point;
  box(group, bx, 0.10, bz, 0.52, 0.20, 0.50, 0xa48363);
  const [x, z] = friendTarget.chalkBoard.point;
  box(group, x, 0.56, z + 0.37, 1.92, 1.12, 0.12, 0x6a4c51);
  box(group, x, 0.61, z + 0.296, 1.75, 0.94, 0.05, 0x365958);
  const marks = [box(group, x - 0.34, 0.64, z + 0.263, 0.58, 0.061, 0.016, 0xffdc8f),
    box(group, x + 0.36, 0.65, z + 0.263, 0.56, 0.061, 0.016, 0xf3b0c1)];
  marks[0].rotation.z = 0.33;
  marks[1].rotation.z = -0.45;
  const [lineX, lineZ] = friendTarget.ballLine.point;
  floorLabel(group, '시작선', lineX, lineZ, 1.1);
  floorLabel(group, '받는 곳', lineX, -3.6, 1.08);
  const turnMarker = floorLabel(group, '차례', 0, 0, 0.75, '#ffdb83');
  return { group, playReader, marks, turnMarker };
}

function poseFriend(actor, { point, angle = 0, seated, moving }, dt) {
  actor.root.position.set(point[0], 0, point[1]);
  actor.root.rotation.y = angle;
  if (moving && !actor.walk.isRunning()) actor.walk.play();
  if (!moving && actor.walk.isRunning()) actor.walk.stop();
  if (!moving) actor.legs.forEach((leg) => { leg.rotation.x = seated ? -1.2 : 0; });
  actor.mixer.update(dt);
}

export function makeView(canvas, assets, reduceMotion) {
  const gl = canvas.getContext('webgl2', { antialias: true, alpha: false });
  if (!gl) throw new Error('WebGL 2 is unavailable.');
  const renderer = new THREE.WebGLRenderer({ canvas, context: gl });
  renderer.setPixelRatio(Math.min(window.devicePixelRatio, 1.5));
  const scene = new THREE.Scene();
  scene.background = new THREE.Color(0xdbe8db);
  scene.add(new THREE.HemisphereLight(0xfff7ec, 0xd5ab9c, 1.8));
  const sun = new THREE.DirectionalLight(0xffecd5, 1.8);
  sun.position.set(-5, 11, 7);
  scene.add(sun);

  const camera = new THREE.OrthographicCamera(-4, 4, 4, -4, 0.1, 100);
  const makePerson = assets.person;
  const child = makePerson(scene, 'mong');
  const itemMeshes = Object.fromEntries([...Object.keys(props), ...Object.keys(lunchProps), ...Object.keys(restroomProps), ...Object.keys(friendProps)]
    .map((id) => [id, itemModel(id)]));
  const meals = trayIds.map((id, index) => food(itemMeshes[id], index));
  const bubbles = new THREE.Group();
  child.root.add(bubbles);
  for (let i = 0; i < 9; i += 1) {
    ball(bubbles, (i % 3 - 1) * 0.19, 0.70 + Math.floor(i / 3) * 0.07, 0.42 + (i % 2) * 0.08,
      0.042, 0.044, 0.039, 0xf9ffff);
  }
  const drops = new THREE.Group();
  child.root.add(drops);
  for (const dx of [-0.21, 0.21]) for (const y of [0.60, 0.72]) ball(drops, dx, y, 0.35, 0.026, 0.039, 0.026, 0x8ad9eb);
  const spoon = new THREE.Group();
  child.rightArm.add(spoon);
  box(spoon, 0, -0.29, 0.063, 0.032, 0.032, 0.16, 0x759599);
  ball(spoon, 0, -0.29, 0.157, 0.047, 0.013, 0.063, 0xa3bebf);
  const roomViews = {};
  const shadow = ball(scene, 0, 0.017, 0, 0.35, 0.013, 0.25, 0x937d66);
  const marker = new THREE.Mesh(new THREE.RingGeometry(0.29, 0.35, 32),
    new THREE.MeshBasicMaterial({ color: 0xf6d068, side: THREE.DoubleSide }));
  marker.rotation.x = -Math.PI / 2;
  scene.add(marker);
  const walkMarker = new THREE.Mesh(new THREE.RingGeometry(0.16, 0.23, 24),
    new THREE.MeshBasicMaterial({ color: 0x315d47, side: THREE.DoubleSide }));
  walkMarker.rotation.x = -Math.PI / 2;
  scene.add(walkMarker);
  const floor = new THREE.Plane(new THREE.Vector3(0, 1, 0));
  const raycaster = new THREE.Raycaster();
  const footMaterial = new THREE.MeshBasicMaterial({ color: 0x487457 });
  const footGeometry = new THREE.CircleGeometry(1, 10);
  const feet = [];
  let drawnRoom;
  let stampTime = 0;
  let effect;
  let effectTime = 0;
  let activeClip;
  let playingFriend;
  let width = 0;
  let height = 0;

  function showRoom(id) {
    if (drawnRoom) roomViews[drawnRoom].root.visible = false;
    drawnRoom = id;
    if (!roomViews[id]) {
      const root = assets.shell(id);
      scene.add(root);
      for (const obstacle of obstacles[id]) furnitureLabels(root, obstacle);
      const frontFrames = doorways(root, id);
      const classRoom = id === 'classroom' ? classroom(root, makePerson) : {};
      const classChair = classRoom.teacher ? chair(root, 2.55, 1.91, Math.PI) : null;
      roomViews[id] = { root, ...classRoom, classChair, frontFrames, ...localDetails(root, id, makePerson),
        social: friendDetails(root, id, makePerson) };
    }
    roomViews[id].root.visible = true;
  }

  function render(world, active, path, dt, walkTarget) {
    const { room, x, z, angle, moving } = world.player;
    if (room !== drawnRoom) showRoom(room);
    if (canvas.clientWidth !== width || canvas.clientHeight !== height) {
      width = canvas.clientWidth;
      height = canvas.clientHeight;
      if (!width || !height) return;
      renderer.setSize(width, height, false);
      const aspect = width / height;
      const vertical = Math.min(4.65, Math.max(3.15, 3.75 / aspect));
      camera.left = -vertical * aspect;
      camera.right = vertical * aspect;
      camera.top = vertical;
      camera.bottom = -vertical;
      camera.updateProjectionMatrix();
    }
    child.root.position.set(x, 0, z);
    child.root.rotation.y = angle;
    const carrying = heldItem(world);
    const { lunch, restroom, friends } = world;
    const closed = Boolean(world.stallTime);
    const seat = restroom?.seated ? 'classroom' : friends?.seat ?? seatedAt(lunch);
    const hands = restroom ? restroom.hands : lunch?.hands;
    child.root.visible = shadow.visible = !closed;
    const onBench = seat === 'playground' || seat === 'friendBench' || world.recess === 'seated' || world.recess === 'bell';
    const seated = Boolean(seat || onBench);
    const twoHands = trayIds.includes(carrying);
    const reduced = reduceMotion();
    if (world.playMotion && friends.turn === 0 && !reduced && activeClip !== child.actions[friends.game]) {
      activeClip?.stop();
      activeClip = child.actions[friends.game].reset().play();
    }
    for (const name of ['walk', 'carry']) {
      const clip = child.actions[name];
      const playing = moving && !reduced && name === (twoHands ? 'carry' : 'walk');
      if (playing && !clip.isRunning()) clip.play();
      if (!playing && clip.isRunning()) clip.stop();
    }
    if (activeClip && (moving || reduced)) {
      activeClip.stop();
      activeClip = undefined;
    }
    child.mixer.update(dt);
    const previousEffectTime = effectTime;
    effectTime = Math.max(0, effectTime - dt);
    const washing = !moving && ['water', 'soap', 'dryer'].includes(effect) && previousEffectTime > 0;
    const tasting = seat === 'lunch' && effect === 'taste' && previousEffectTime > 0;
    child.leftArm.rotation.x = washing ? -1.35 : twoHands ? -1.48 : carrying === 'bag' ? -1.58 : carrying ? -0.88 : 0;
    if (!activeClip?.isRunning() && (twoHands || washing || tasting || !moving)) {
      child.rightArm.rotation.x = washing ? -1.35 : tasting ? -1.8 : twoHands ? -1.48 : 0;
    }
    child.body.position.set(0, seated ? 0.02 : 0, onBench ? -0.43 : 0);
    if ((seated || !moving || reduced) && !(activeClip === child.actions.sit && activeClip.isRunning())) {
      for (const leg of child.legs) leg.rotation.x = seated ? -1.2 : 0;
    }
    spoon.visible = tasting;
    bubbles.visible = room === 'restroom' && hands === 'soapy';
    bubbles.position.y = washing && !reduced ? Math.sin(effectTime * 17) * 0.035 : 0;
    drops.visible = room === 'restroom' && ['wet', 'rinsed'].includes(hands);
    drops.position.y = washing && !reduced ? -0.08 * (effectTime % 0.35) / 0.35 : 0;
    const roomView = roomViews[room];
    if (roomView.restroomSigns) roomView.restroomSigns.visible = Boolean(restroom);
    for (const { frame, x: doorX, z: doorZ } of roomView.frontFrames) {
      frame.visible = doorZ - z > 2.15 || Math.abs(doorX - x) > 1.2;
    }
    roomView.teacher?.mixer.update(dt);
    if (roomView.classChair) {
      roomView.classChair.visible = Boolean(lunch);
      roomView.classChair.position.z = seat === 'classroom' ? 2.18 : 1.91;
    }
    if (roomView.stamp) {
      stampTime = Math.max(0, stampTime - dt);
      const reach = 1 - Math.abs(stampTime * 2 / 0.62 - 1);
      roomView.stamp.position.set(2.15 - 0.51 * THREE.MathUtils.smoothstep(reach, 0, 1),
        1.035 + 0.18 * Math.sin(Math.PI * reach), -1.64);
      roomView.stampArm.rotation.x = -1.55 * reach;
      roomView.stampArm.rotation.z = 0.45 - 0.65 * reach;
      roomView.seal.visible = world.libraryStamped && stampTime <= 0.31;
    }
    if (roomView.reading) {
      roomView.reading.visible = Boolean(lunch);
      roomView.pages.visible = lunch?.book === 'open';
      roomView.restroomPages.visible = restroom?.book === 'open';
      const bothBooks = ['table', 'open'].includes(restroom?.book);
      roomView.pages.position.x = bothBooks ? 2.79 : lunchProps.foodBook.open[0];
      roomView.pages.scale.set(bothBooks ? 0.66 : 1, 1, 1);
      if (friends) poseFriend(roomView.gureum, friendPose(world, 'reader'), dt);
      else poseFriend(roomView.gureum, { point: [-3.4, -1.59], angle: Math.PI / 8 }, dt);
    }
    if (roomView.water) {
      roomView.water.visible = washing && effect === 'water';
      roomView.soap.scale.y = washing && effect === 'soap' ? 0.88 : 1;
      roomView.stallSigns[0].visible = Boolean(restroom);
      roomView.stallSigns[1].visible = Boolean(restroom) && !closed;
      roomView.closedSign.visible = closed;
    }
    if (roomView.lunch) {
      roomView.lunch.visible = Boolean(lunch);
      roomView.practiceLabel.visible = !lunch;
      if (lunch) {
        const index = mealIndex(lunch);
        const state = lunch.meals[index].state;
        const advance = state === 'queue' || state === 'locked' ? 0 : state === 'waiting' ? (world.queueTime ?? 0) / QUEUE_WAIT : 1;
        roomView.menu.forEach((board, i) => { board.visible = i === index; });
        roomView.lunchChair.position.z = seat === 'lunch' ? 1.46 : 1.62;
        if (friends) poseFriend(roomView.danchu, { point: [-3.58, 2.3], angle: Math.PI / 2, seated: true }, dt);
        else poseFriend(roomView.danchu, { point: [-2 + advance * 1.1, -0.55 + advance * 0.42], angle: Math.PI + advance * 1.8 }, dt);
      }
    }
    if (roomView.bori) {
      const { bori, flags } = roomView;
      const meeting = ['bori', 'sign'].includes(restroom?.phase) && !onBench;
      const resting = lunch?.outing === 'bench' && !meeting;
      const walking = !meeting && lunch?.outing === 'invited' && (lunch.walk > 0 || Math.hypot(x - 2.53, z - 0.03) < 1.8);
      const atFinish = lunch?.outing === 'trail' && !meeting;
      const [endX, endZ] = trail.at(-1);
      bori.root.position.set(resting ? 2.30 : walking ? x + 0.62 : atFinish ? endX + 0.62 : 2.53,
        0, walking ? z + 0.36 : atFinish ? endZ + 0.36 : 0.03);
      bori.root.rotation.y = resting ? Math.PI : walking ? angle : -Math.PI / 8;
      bori.body.position.z = resting ? -0.40 : 0;
      const stride = walking && moving && !reduced ? Math.sin(bori.mixer.time * 10) * 0.34 : 0;
      bori.legs.forEach((leg, index) => { leg.rotation.x = resting ? -1.2 : index ? stride : -stride; });
      bori.mixer.update(dt);
      flags.forEach((flag, i) => { flag.visible = !friends && lunch?.outing === 'invited' && i >= lunch.walk; });
      roomView.practiceBall.visible = !friends;
    }
    const social = roomView.social;
    social.group.visible = Boolean(friends);
    if (roomView.classFriend) poseFriend(roomView.classFriend, friends ? friendPose(world, 'intro') :
      { point: [-3.94, -2], angle: Math.PI / 7 }, dt);
    if (friends && social.signFriend) poseFriend(social.signFriend, friendPose(world, 'sign'), dt);
    if (friends && social.playReader) {
      const bori = friends.game === 'ball' && friends.playBall !== 'hand'
        ? { point: [-3.4, -3.83], angle: 0 } : { point: friendTarget.playBori.point, angle: -0.35 };
      const gureum = friends.game === 'chalk' && friends.playChalk !== 'hand'
        ? { point: [4.37, 1.35], angle: 0.8 } : { point: friendTarget.playGureum.point };
      poseFriend(roomView.bori, bori, dt);
      poseFriend(social.playReader, gureum, dt);
      const friend = friends.game === 'ball' ? roomView.bori : social.playReader;
      if (world.playMotion && friends.turn === 1 && !reduced && !playingFriend) {
        playingFriend = friend.actions[friends.game].reset().play();
      } else if (!world.playMotion && playingFriend) {
        playingFriend.stop();
        playingFriend = undefined;
      }
      social.marks.forEach((mark, index) => { mark.visible = friends.game === 'chalk' && friends.turn > index; });
      social.turnMarker.visible = Boolean(friends.game) && friends.turn < 2 &&
        friends.playBall !== 'hand' && friends.playChalk !== 'hand';
      const point = friends.turn ? (friends.game === 'ball' ? bori.point : gureum.point) :
        friends.game === 'ball' ? friendTarget.ballLine.point : friendTarget.chalkBoard.point;
      social.turnMarker.position.set(point[0], 0.043, point[1]);
    }
    shadow.position.set(x, 0.017, z);
    for (const [id, mesh] of Object.entries(itemMeshes)) {
      const state = itemState(world, id);
      if (state === 'hand') {
        const grip = trayIds.includes(id) ? child.root : child.grip;
        if (mesh.parent !== grip) grip.add(mesh);
        mesh.position.set(...(grip === child.root ? LUNCH_TRAY_GRIP : [0, 0, 0]));
        mesh.rotation.y = 0;
        mesh.visible = true;
      } else {
        if (mesh.parent !== scene) scene.add(mesh);
        const position = itemPosition(world, id);
        if (position) mesh.position.fromArray(position);
        mesh.rotation.x = 0;
        if (id === 'playBall' && world.playMotion && friends.game === 'ball' && !reduced) {
          const fraction = world.playMotion / 0.85;
          const [start, end] = friends.turn ? ['line', 'received'] : ['received', 'line'];
          mesh.position.z = THREE.MathUtils.lerp(friendProps.playBall[start][2], friendProps.playBall[end][2], fraction);
          mesh.rotation.x = (1 - fraction) * (friends.turn ? -8 : 8);
        }
        if (id === 'foodBook' && state === 'table' && ['table', 'open'].includes(restroom?.book)) mesh.position.x = 2.79;
        mesh.rotation.y = 0;
        mesh.visible = Boolean(position) && (props[id] ?? lunchProps[id] ?? restroomProps[id] ?? friendProps[id]).room === room &&
          !(lunch && id === 'tray') && state !== 'open';
      }
    }
    if (lunch) meals.forEach((dishes, i) => dishes.forEach((dish, j) => {
      const { state, tasted } = lunch.meals[i];
      dish.visible = state !== 'returned';
      dish.scale.y = tasted.includes(j) ? 0.63 : 1;
    }));

    marker.visible = Boolean(active);
    if (active) marker.position.set(active.point[0], 0.027, active.point[1]);
    walkMarker.visible = Boolean(walkTarget);
    if (walkTarget) {
      const edge = rooms[room].depth / 2 - 0.15;
      walkMarker.position.set(walkTarget[0], 0.034, THREE.MathUtils.clamp(walkTarget[1], -edge, edge));
    }
    while (feet.length < path.length) {
      const foot = new THREE.Mesh(footGeometry, footMaterial);
      foot.rotation.x = -Math.PI / 2;
      foot.scale.set(0.076, 0.119, 1);
      scene.add(foot);
      feet.push(foot);
    }
    feet.forEach((foot, index) => {
      foot.visible = index < path.length;
      if (foot.visible) foot.position.set(path[index][0], 0.024, path[index][1]);
    });
    const centerX = closed ? -1.15 : x * 0.75;
    const centerZ = closed ? stallFront : z * 0.48 - 1.85;
    const zoom = closed ? 1.48 : 1;
    if (camera.zoom !== zoom) {
      camera.zoom = zoom;
      camera.updateProjectionMatrix();
    }
    camera.position.set(centerX, 10, centerZ + 14);
    camera.lookAt(centerX, closed ? 0.85 : 0, centerZ);
    renderer.render(scene, camera);
  }

  function pick(clientX, clientY, candidates) {
    const bounds = canvas.getBoundingClientRect();
    return candidates.find(({ id, point: [x, z] }) => {
      const y = id === 'daon' ? 1.42 : id === 'sign' ? 1.15 : id === 'bag' || id === 'book' || id === 'tray' ? 0.8 : 0.55;
      const p = new THREE.Vector3(x, y, z).project(camera);
      return Math.hypot(bounds.left + (p.x + 1) * width / 2 - clientX,
        bounds.top + (1 - p.y) * height / 2 - clientY) < 34;
    });
  }

  function floorPoint(clientX, clientY) {
    const bounds = canvas.getBoundingClientRect();
    raycaster.setFromCamera(new THREE.Vector2(
      (clientX - bounds.left) * 2 / bounds.width - 1,
      1 - (clientY - bounds.top) * 2 / bounds.height,
    ), camera);
    const point = raycaster.ray.intersectPlane(floor, new THREE.Vector3());
    return point && [point.x, point.z];
  }

  return { render, pick, floorPoint, resetAnimation() {
    stampTime = effectTime = 0;
    child.mixer.stopAllAction();
    playingFriend?.stop();
    activeClip = playingFriend = undefined;
  }, animate(animation) {
    effect = animation;
    effectTime = ['taste', 'soap', 'ball', 'chalk'].includes(animation) ? 0.9 : 0.7;
    if (reduceMotion()) return effectTime;
    if (animation === 'stamp') stampTime = 0.62;
    if (animation === 'wave' || animation === 'teacher') roomViews.classroom?.teacher?.wave.reset().play();
    if (animation === 'bori') roomViews.playground?.bori.wave.reset().play();
    const clip = { bori: 'wave', water: 'wash', soap: 'wash', dryer: 'wash', stamp: 'reach' }[animation] ?? animation;
    activeClip?.stop();
    activeClip = child.actions[clip]?.reset().play();
    return effectTime + 0.04;
  } };
}
