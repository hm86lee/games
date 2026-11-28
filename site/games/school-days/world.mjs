import { createLunch, currentMeal, lunchAction, lunchGoal, lunchItemState, lunchProps, lunchTargets, mealIndex, menus,
  QUEUE_WAIT, seatedAt, trail, trayIds, useLunch } from './lunch.mjs';
import { canStartRestroom, findRestroomSign, restroomAction, restroomArrival, restroomGoal, restroomProps,
  restroomTargets, stallCenters, startRestroom, useRestroom } from './restroom.mjs';
import { friendItems, friendProps, friendsAction, friendsGoal, friendsTick, friendTargets, useFriends } from './friends.mjs';
import { dialogue } from './dialogue.mjs';
import { explore, explorationAction, explorationTargets } from './explore.mjs';
import { npcReaction, npcTargets } from './npc.mjs';

export const STEP = 1 / 60;
export const SPEED = 3.8;
export const RADIUS = 0.28;

export const block = (x, z, w, d, type, details) => ({ x, z, w, d, type, ...details });
export const desk = block(2.55, 1.08, 1.38, 0.87, 'desk', { label: '몽이', target: 'desk' });

export const rooms = {
  classroom: {
    name: '교실', icon: '🎒', color: 0xeabf94, width: 11, depth: 12,
    blocks: [
      block(0, 0, 2.25, 1.3, 'desk', { label: '보리', target: 'wrongDesk' }),
      desk,
      block(-3, -1.9, 1.4, 1.0, 'desk', { label: '단추', target: 'danchuDesk' }),
      block(2.55, -2.05, 1.38, 0.86, 'desk', { label: '구름', target: 'gureumDesk' }),
      block(-2.55, 4.15, 1.35, 0.65, 'shelf'),
      block(-2.55, 2.46, 2.15, 0.26, 'divider'),
      block(3.1, -4.8, 2.2, 0.85, 'teacherDesk'),
    ],
  },
  hall: {
    name: '복도', color: 0xd6bca2, width: 13, depth: 6, blocks: [],
  },
  library: {
    name: '도서관', icon: '📖', color: 0xc6acf0, width: 9, depth: 8,
    blocks: [
      block(-2.7, 0.55, 1.6, 0.58, 'bookshelf', { target: 'book' }),
      block(-2.7, -2.8, 1.65, 0.65, 'bookshelf', { target: 'foodBook' }),
      block(1.8, -1.75, 1.85, 0.85, 'counter', { label: '대출대', target: 'loan' }),
      block(3.05, 1.17, 1.26, 0.76, 'desk', { target: 'readingTable' }),
    ],
  },
  cafeteria: {
    name: '급식실', icon: '🍽', color: 0xf4c5a1, width: 10, depth: 8,
    blocks: [
      block(-2, -1.4, 1.7, 0.72, 'counter', { target: 'serve' }),
      block(2, 1.5, 1.65, 0.78, 'return', { label: '반납대', target: 'return' }),
      block(-2.25, 2.3, 1.8, 1.1, 'desk', { target: 'lunchTable' }),
    ],
  },
  restroom: {
    name: '화장실', icon: '🚰', color: 0xb7dfdf, width: 8, depth: 7,
    blocks: [
      ...stallCenters.map((x, index) => block(x, -2.5, 1.65, 1.4, 'stall',
        { target: index ? 'freeStall' : 'busyStall' })),
      block(2.8, -1.35, 1.35, 0.72, 'sink', { target: 'tap' }),
    ],
  },
  playground: {
    name: '운동장', icon: '🚩', color: 0xb2ce8b, width: 11, depth: 9,
    blocks: [
      block(1.8, 0.65, 1.6, 0.65, 'bench', { target: 'bench' }),
      block(-2.7, 1.7, 1.2, 0.72, 'planter'),
    ],
  },
  infirmary: {
    name: '양호실', icon: '✚', color: 0xc7e0d3, width: 8, depth: 7,
    blocks: [
      block(-2.56, -2.25, 1.48, 1.76, 'clinicBed'),
      block(-2.35, 0.69, 1.6, 0.65, 'bench', { target: 'restBench' }),
      block(2.45, -2.37, 0.78, 0.62, 'clinicChart', { target: 'heightChart' }),
    ],
  },
};

export const props = {
  bag: { name: '분홍 가방', room: 'classroom', start: [-2.55, 0.8, 4.15], destination: [1.72, 0.52, 1.08] },
  book: { name: '그림책', room: 'library', start: [-2.7, 1.05, 0.64], destination: [1.64, 0.98, -1.65] },
  tray: { name: '연습 식판', room: 'cafeteria', start: [-2, 0.98, -1.32], destination: [2, 0.68, 1.42] },
};

export const targets = [
  { id: 'daon', room: 'classroom', name: '다온 선생님', point: [0, -3.7], range: 1.32 },
  { id: 'bag', room: 'classroom', name: '분홍 가방', point: [-2.55, 4.69], range: 1.28 },
  { id: 'desk', room: 'classroom', name: '몽이 책상', point: [1.58, 1.08], range: 0.95 },
  { id: 'wrongDesk', room: 'classroom', name: '보리 책상', point: [0, 0.94], range: 1.15 },
  { id: 'danchuDesk', room: 'classroom', name: '단추 책상', point: [-3, -1.1], range: 1.05 },
  { id: 'gureumDesk', room: 'classroom', name: '구름 책상', point: [2.55, -1.35], range: 1.05 },
  { id: 'book', room: 'library', name: '그림책 선반', point: [-2.7, 1.2], range: 1.24 },
  { id: 'loan', room: 'library', name: '여울 선생님과 대출대', point: [1.8, -1.1], range: 1.28 },
  { id: 'tray', room: 'cafeteria', name: '연습 식판', point: [-2, -0.76], range: 1.3 },
  { id: 'return', room: 'cafeteria', name: '식판 반납대', point: [2, 0.84], range: 1.24 },
  { id: 'sign', room: 'restroom', name: '화장실 안내판', point: [0, 1.65], range: 1.13 },
  { id: 'bench', room: 'playground', name: '보리 옆 벤치', point: [1.8, 0.02], range: 1.18 },
  { id: 'exit', room: 'hall', name: '학교 현관', point: [0, 2.38], range: 0.68 },
  ...restroomTargets,
  ...lunchTargets,
  ...friendTargets,
  ...explorationTargets,
  ...npcTargets,
];
const targetById = Object.fromEntries(targets.map((target) => [target.id, target]));

export const doors = {
  classroom: [{ x: 0, edge: 1, to: 'hall' }],
  hall: [
    { x: -4, edge: -1, to: 'classroom' },
    { x: 0, edge: -1, to: 'library' },
    { x: 4, edge: -1, to: 'restroom' },
    { x: -3, edge: 1, to: 'cafeteria' },
    { x: 3, edge: 1, to: 'playground' },
    { x: 5.28, edge: 1, to: 'infirmary' },
  ],
  library: [{ x: 0, edge: 1, to: 'hall' }],
  cafeteria: [{ x: 0, edge: -1, to: 'hall' }],
  restroom: [{ x: 0, edge: 1, to: 'hall' }],
  playground: [{ x: 0, edge: -1, to: 'hall' }],
  infirmary: [{ x: 0, edge: -1, to: 'hall' }],
};
export const DOOR_HALF = 0.92;

function roomWalls(id, { width, depth }) {
  const walls = [
    block(-width / 2, 0, 0.26, depth, 'side'),
    block(width / 2, 0, 0.26, depth, 'side'),
  ];
  for (const edge of [-1, 1]) {
    const sideDoors = doors[id].filter((door) => door.edge === edge).sort((a, b) => a.x - b.x);
    let left = -width / 2;
    for (const right of [...sideDoors.map(({ x }) => x - DOOR_HALF), width / 2]) {
      walls.push(block((left + right) / 2, edge * depth / 2, right - left, 0.26, edge === -1 ? 'back' : 'front'));
      left = right + DOOR_HALF * 2;
    }
  }
  return walls;
}

export const obstacles = Object.fromEntries(Object.entries(rooms).map(([id, room]) =>
  [id, [...roomWalls(id, room), ...room.blocks]]));

export function createWorld() {
  return {
    player: { room: 'classroom', x: 0, z: 4.95, angle: -0.25, moving: false },
    items: { bag: 'start', book: 'start', tray: 'start' },
    greeted: false,
    libraryStamped: false,
    restroomRead: false,
    recess: 'ready',
    seatTime: 0,
    stickers: [],
    stage: 1,
    discoveries: [],
    npcChats: {},
  };
}

export function blocked(room, x, z) {
  return obstacles[room].some((box) => {
    const dx = Math.max(0, Math.abs(x - box.x) - box.w / 2);
    const dz = Math.max(0, Math.abs(z - box.z) - box.d / 2);
    return dx * dx + dz * dz < RADIUS * RADIUS;
  });
}

export function move(world, x, z) {
  const player = world.player;
  player.moving = false;
  if ((!x && !z) || world.recess === 'seated' || world.recess === 'bell' || seatedAt(world.lunch) ||
      world.stallTime || world.restroom?.seated || world.friends?.seat || world.playMotion || world.resting) return;
  if (player.room === 'cafeteria' && world.lunch && currentMeal(world.lunch).state === 'waiting') return;
  const distance = SPEED * STEP / Math.hypot(x, z);
  const nextX = player.x + x * distance;
  const nextZ = player.z + z * distance;
  player.angle = Math.atan2(x, z);
  if (!blocked(player.room, nextX, player.z)) {
    player.x = nextX;
    player.moving ||= x !== 0;
  }
  if (!blocked(player.room, player.x, nextZ)) {
    const halfDepth = rooms[player.room].depth / 2;
    if (Math.abs(nextZ) <= halfDepth) {
      player.z = nextZ;
      player.moving ||= z !== 0;
    } else {
      const door = doors[player.room].find(({ x, edge }) =>
        edge === Math.sign(nextZ) && Math.abs(player.x - x) <= DOOR_HALF - RADIUS);
      if (door && (world.items.bag === 'destination' || player.room !== 'classroom')) {
        const from = player.room;
        const entry = doors[door.to].find(({ to }) => to === from);
        player.x = entry.x + player.x - door.x;
        player.z = entry.edge * (rooms[door.to].depth / 2 - 0.56);
        player.room = door.to;
        player.angle = entry.edge === 1 ? Math.PI : 0;
        if (world.recess === 'stood' && door.to === 'classroom') world.recess = 'returned';
        const meals = world.lunch?.meals;
        if (door.to === 'classroom' && meals?.[0].state === 'returned' && meals[1].state === 'locked') {
          meals[1].state = 'queue';
          return { entered: door.to, message: dialogue.secondLunch };
        }
        const message = world.restroom && restroomArrival(world, from, door.to);
        return message ? { entered: door.to, message } : { entered: door.to };
      }
    }
  }
  if (world.restroom && !world.friends) {
    const sign = findRestroomSign(world, (id) => reachable(world, targets.find((target) => target.id === id)));
    if (sign) return sign;
  }
  if (!world.replay && world.stage === 1 && world.recess === 'complete' && reachable(world, targetById.exit)) {
    world.stage = 2;
    world.lunch = createLunch();
    return { dismissed: true };
  }
  if (!world.friends && player.room === 'playground' && world.lunch?.outing === 'invited') {
    const [tx, tz] = trail[world.lunch.walk];
    if (Math.hypot(player.x - tx, player.z - tz) <= 0.48) {
      world.lunch.walk += 1;
      const done = world.lunch.walk === trail.length;
      if (done) world.lunch.outing = 'trail';
      return { message: done ? '보리와 마지막 깃발까지 걸었어요. 일기에 산책을 기록했어요.' : '다음 깃발까지 걸어가요.' };
    }
  }
}

export function itemState(world, id) {
  if (Object.hasOwn(friendProps, id)) return world.friends?.[id];
  if (id === 'restroomBook') return world.restroom?.book;
  return Object.hasOwn(lunchProps, id) ? world.lunch && lunchItemState(world.lunch, id) : world.items[id];
}

export function heldItem(world) {
  return Object.keys(world.items).find((id) => world.items[id] === 'hand') ??
    (world.restroom?.book === 'hand' ? 'restroomBook' : undefined) ??
    (world.lunch && Object.keys(lunchProps).find((id) => itemState(world, id) === 'hand')) ??
    friendItems.find((id) => itemState(world, id) === 'hand');
}

export function tickWorld(world) {
  const social = friendsTick(world, STEP, (id) => reachable(world, targetById[id]));
  if (social) return social;
  if (world.stallTime) {
    world.stallTime = Math.max(0, world.stallTime - STEP);
    if (world.stallTime) return false;
    world.restroom.phase = 'wash';
    return { message: '몽이가 문 밖으로 나왔어요. 세면대까지 걸어가 손을 씻어요.' };
  }
  if (world.lunch) {
    const meal = currentMeal(world.lunch);
    if (meal.state !== 'waiting' || world.player.room !== 'cafeteria') return false;
    world.queueTime = (world.queueTime ?? 0) + STEP;
    if (world.queueTime < QUEUE_WAIT) return false;
    meal.state = 'ready';
    return { message: '단추가 식판을 받았어요. 해솔 선생님이 있는 배식대로 가요.' };
  }
  if (world.recess !== 'seated') return false;
  world.seatTime += STEP;
  if (world.seatTime < 1.45) return false;
  world.recess = 'bell';
  return true;
}

function intersects(x, z, tx, tz, box) {
  let near = 0;
  let far = 1;
  for (const [start, delta, center, size] of [[x, tx - x, box.x, box.w], [z, tz - z, box.z, box.d]]) {
    if (!delta) {
      if (Math.abs(start - center) > size / 2) return false;
      continue;
    }
    const a = (center - size / 2 - start) / delta;
    const b = (center + size / 2 - start) / delta;
    near = Math.max(near, Math.min(a, b));
    far = Math.min(far, Math.max(a, b));
    if (near > far) return false;
  }
  return near < 1 && far > 0;
}

export function reachable(world, target) {
  const { room, x, z } = world.player;
  const [tx, tz] = target.point;
  return room === target.room && Math.hypot(x - tx, z - tz) <= target.range &&
    !obstacles[room].some((box) => intersects(x, z, tx, tz, box));
}

function routineAction(world, id, hand) {
  const target = targetById[id];
  if (target?.entry) {
    if (world.stallTime || world.restroom?.seated || world.friends?.seat || world.playMotion || seatedAt(world.lunch) ||
        ['seated', 'bell'].includes(world.recess)) return '';
    return explorationAction(world, target, hand);
  }
  if (world.resting) return '';
  if (id === 'startRestroom') return !world.replay && canStartRestroom(world, hand) ? '3단계 시작하기' : '';
  if (id === 'startFriends' || world.friends) return world.playMotion ? '' : friendsAction(world, id, hand);
  if (world.lunch) {
    const seat = seatedAt(world.lunch);
    if ((seat === 'classroom' && id !== 'classSeat') || (seat === 'playground' && id !== 'lunchBench') ||
        (seat === 'lunch' && !['lunchTable', 'dish0', 'dish1'].includes(id))) return '';
    if (world.restroom) {
      const action = restroomAction(world, id, hand);
      if (action || world.stallTime || world.restroom.seated || (id === 'classSeat' && !seat)) return action;
    }
    if (hand === 'tray' && id === 'return') return '연습 식판 넣기';
    return lunchAction(world.lunch, id, hand) || '';
  }
  if (id === 'daon') return world.recess !== 'complete' ? '인사하기' : '';
  if (hand === 'bag') {
    if (id === 'desk') return '가방 걸기';
    if (id.endsWith('Desk')) return '이름표 보기';
  }
  if (hand === 'book' && id === 'loan') return '책 건네기';
  if (hand === 'tray' && id === 'return') return '식판 넣기';
  if (!hand && id === 'bag' && world.greeted && world.items.bag === 'start') return '가방 들기';
  if (world.items.bag !== 'destination') return '';
  if (!hand && id === 'book' && world.items.book === 'start') return '그림책 꺼내기';
  if (!hand && id === 'tray' && world.items.tray === 'start') return '식판 들기';
  if (id === 'sign' && !world.restroomRead) return '안내판 살펴보기';
  if (id === 'bench' && world.libraryStamped && !hand) {
    if (world.recess === 'ready') return '벤치에 앉기';
    if (world.recess === 'bell') return '일어나기';
  }
  return '';
}

export function actionFor(world, id) {
  const hand = heldItem(world);
  const target = targetById[id];
  if (!target?.npc) return routineAction(world, id, hand);
  if ((target.requiresFriends && !world.friends) || world.resting || world.stallTime || world.restroom?.seated ||
      world.friends?.seat || world.playMotion ||
      seatedAt(world.lunch) || ['seated', 'bell'].includes(world.recess) ||
      target.routine.some((routine) => routineAction(world, routine, hand))) return '';
  return '말 걸기';
}

export function nearby(world) {
  const { x, z, angle } = world.player;
  const score = ({ point: [tx, tz] }) => Math.hypot(tx - x, tz - z) -
    0.35 * (Math.sin(angle) * (tx - x) + Math.cos(angle) * (tz - z));
  return targets.filter((target) => target.room === world.player.room && actionFor(world, target.id))
    .map((target) => target.npc ? { ...target, point: target.point(world) } : target)
    .filter((target) => reachable(world, target))
    .sort((a, b) => Number(Boolean(a.npc)) - Number(Boolean(b.npc)) ||
      Number(Boolean(a.entry)) - Number(Boolean(b.entry)) || score(a) - score(b))
    .map((target) => {
      if (!world.lunch || !['dish0', 'dish1'].includes(target.id)) return target;
      return { ...target, name: menus[mealIndex(world.lunch)][Number(target.id.at(-1))].name };
    });
}

export function interact(world, id) {
  const entry = targetById[id];
  if (!entry || entry.room !== world.player.room || !actionFor(world, id)) return null;
  const target = entry.npc ? { ...entry, point: entry.point(world) } : entry;
  if (!reachable(world, target)) return null;
  if (target.npc) {
    const [x, z] = target.point;
    world.player.angle = Math.atan2(x - world.player.x, z - world.player.z);
    const { message, changed } = npcReaction(world, target.npc);
    return { message: target.name + ' · ' + message, changed, animation: 'wave' };
  }
  if (target.entry) return explore(world, target);
  if (friendsAction(world, id, heldItem(world))) return useFriends(world, id);
  if (id === 'startRestroom') return startRestroom(world);
  if (world.restroom && !seatedAt(world.lunch) && restroomAction(world, id, heldItem(world))) return useRestroom(world, target);
  if (world.lunch && !(id === 'return' && world.items.tray === 'hand')) return useLunch(world, target);
  if (id === 'daon') {
    const [x, z] = target.point;
    world.player.angle = Math.atan2(x - world.player.x, z - world.player.z);
    if (world.recess === 'returned') {
      world.recess = 'complete';
      world.stickers.push('SD1');
      return { message: dialogue.firstSticker, animation: 'wave', changed: true };
    }
    if (world.greeted) {
      return { message: dialogue.checkIn, animation: 'wave' };
    }
    world.greeted = true;
    return { message: dialogue.morningHello, animation: 'wave', changed: true };
  }
  if (id === 'bag' || id === 'book' || id === 'tray') {
    world.items[id] = 'hand';
    const messages = {
      bag: '가방을 들었어요. 몽이 이름표가 붙은 책상으로 가요.',
      book: '그림책을 들었어요. 여울 선생님이 계신 대출대로 가요.',
      tray: '식판을 들었어요. 반납대로 가져가요.',
    };
    return { message: messages[id], changed: true };
  }
  if (id === 'desk') {
    world.items.bag = 'destination';
    return { message: '몽이 책상 걸이에 가방을 걸었어요! 학교 지도가 열렸어요.', changed: true };
  }
  if (id === 'loan') {
    world.items.book = 'destination';
    world.libraryStamped = true;
    return { message: dialogue.libraryLoan, changed: true, animation: 'stamp' };
  }
  if (id === 'return') {
    world.items.tray = 'destination';
    return { message: '식판을 반납대에 넣었어요. 급식실 동선이 일기에 기록됐어요!', changed: true };
  }
  if (id === 'sign') {
    world.restroomRead = true;
    return { message: '화장실 표지를 살펴봤어요. 위치가 일기에 기록됐어요!', changed: true };
  }
  if (id === 'bench') {
    if (world.recess === 'ready') {
      world.recess = 'seated';
      world.seatTime = 0;
      world.player.x = target.point[0];
      world.player.z = target.point[1];
      world.player.angle = Math.PI;
      world.player.moving = false;
      return { message: dialogue.recessBench, changed: true, animation: 'sit' };
    }
    world.recess = 'stood';
    return { message: '일어났어요. 운동장 문을 지나 다온 선생님께 돌아가요.', changed: true };
  }
  return { message: '분홍 하트가 있는 몽이 이름표를 찾아봐요.', hint: true };
}

export const HAND = [-0.47, 0.58, 0.24];
export const LUNCH_TRAY_GRIP = [0, 0.70, 0.42];
export function itemPosition(world, id) {
  const location = itemState(world, id);
  if (location !== 'hand') return (props[id] ?? lunchProps[id] ?? restroomProps[id] ?? friendProps[id])[location];
  const { x, z, angle } = world.player;
  const [dx, y, dz] = trayIds.includes(id) ? LUNCH_TRAY_GRIP : HAND;
  return [x + dx * Math.cos(angle) + dz * Math.sin(angle), y,
    z - dx * Math.sin(angle) + dz * Math.cos(angle)];
}

export function objective(world) {
  if (world.friends) return friendsGoal(world);
  if (world.restroom) {
    if (heldItem(world) === 'foodBook' || heldItem(world) === 'tray' || world.lunch.seat) return lunchGoal(world, heldItem(world));
    if (!world.replay && world.restroom.phase === 'complete' && !heldItem(world) && world.restroom.sinkSign !== 'asked') {
      return { title: '화장실 일과를 마쳤어요! · 4단계 시작하기', target: 'startFriends' };
    }
    return restroomGoal(world);
  }
  if (!world.replay && world.lunch?.seat === 'classroom' && canStartRestroom(world)) return {
    title: '급식 스티커를 받았어요 · 3단계 시작하기', target: 'startRestroom',
  };
  if (world.lunch) return lunchGoal(world, heldItem(world));
  if (!world.greeted) return { title: '다온 선생님께 인사하기', target: 'daon' };
  if (world.items.bag === 'start') return { title: '입구 선반에서 가방 들기', target: 'bag' };
  if (world.items.bag === 'hand') return { title: '내 책상에 가방 걸기', target: 'desk' };
  if (world.items.tray === 'hand') return { title: '연습 식판을 반납대에 넣기', target: 'return' };
  if (!world.libraryStamped) return world.items.book === 'hand'
    ? { title: '대출대에 그림책 건네기', target: 'loan' }
    : { title: '도서관에서 그림책 꺼내기', target: 'book' };
  if (world.recess === 'ready') return { title: '운동장에서 보리 옆에 앉기', target: 'bench' };
  if (world.recess === 'seated') return { title: '벤치에서 종소리 기다리기', target: null };
  if (world.recess === 'bell') return { title: '종이 울렸어요! 벤치에서 일어나기', target: 'bench' };
  if (world.recess !== 'complete') return { title: '교실로 돌아가 다온 선생님께 인사하기', target: 'daon' };
  if (world.stage === 1 && !world.replay) return { title: '하교 · 현관으로 걸어가기', target: 'exit' };
  return { title: '첫 학교생활을 마쳤어요!', target: null };
}

export function routeTarget(room, destination) {
  if (!destination || room === destination.room) return destination;
  const door = room === 'hall' ? doors.hall.find(({ to }) => to === destination.room) : doors[room][0];
  return {
    id: 'door-' + door.to, room, point: [door.x, door.edge * (rooms[room].depth / 2 - 0.25)], range: 0.45,
  };
}
