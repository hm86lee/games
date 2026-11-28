import { dialogue } from './dialogue.mjs';

const target = (id, room, name, point, range = 0.9) => ({ id, room, name, point, range });
export const friendTargets = [
  target('startFriends', 'classroom', '몽이 의자', [2.55, 2.18]),
  target('friendIntro', 'classroom', '다온 선생님', [0, -3.7], 1.32),
  target('friendHello', 'classroom', '단추', [-3.94, -2]),
  target('friendInterest', 'classroom', '동물 그림책', [-3.94, 0.75]),
  target('readGureum', 'library', '구름', [-3.4, -1.59]),
  target('friendBook', 'library', '동물 그림책 선반', [-3.12, 1.2]),
  target('friendTable', 'library', '읽는 탁자', [2.78, 0.49]),
  target('friendReadSeat', 'library', '구름 옆 의자', [2.35, 0.46], 0.68),
  target('playBall', 'playground', '공 바구니', [-2.58, 0.3]),
  target('playChalk', 'playground', '분필 상자', [3.5, -2.3]),
  target('playBori', 'playground', '보리', [-1.78, -1.13]),
  target('playGureum', 'playground', '구름', [3.4, -1.26]),
  target('ballLine', 'playground', '공 굴리기 시작선', [-3.4, -1.15], 0.69),
  target('chalkBoard', 'playground', '그림판', [3.75, 1.4], 0.85),
  target('friendBench', 'playground', '쉬는 벤치', [1.8, 0.02]),
  target('eatDanchu', 'cafeteria', '단추', [-3.58, 2.3]),
  target('friendEatSeat', 'cafeteria', '빈 의자', [-2.3, 1.36], 0.74),
  target('hallBori', 'hall', '보리', [3.8, 0.45]),
  target('friendSign', 'hall', '화장실 입구 표지', [4, -2.35]),
  target('friendEnding', 'classroom', '학급 그림판', [0, -4.65], 1.12),
];

export const friendTarget = Object.fromEntries(friendTargets.map((entry) => [entry.id, entry]));
export const friendProps = {
  friendBook: { room: 'library', start: [-3.12, 1.05, 0.64], table: [3.08, 0.92, 0.98] },
  playBall: { room: 'playground', start: [-2.58, 0.31, 0.3], line: [-3.4, 0.21, -1.32], received: [-3.4, 0.21, -3.66] },
  playChalk: { room: 'playground', start: [3.5, 0.57, -2.3], board: [3.75, 0.51, 1.7] },
};
const paths = {
  intro: [[-3.94, -2], [-4.03, -0.8], [-3.94, 0.75]],
  reader: [[-3.4, -1.59], [-1.4, -1.34], [-1.4, 0.37], [3.05, 0.36]],
  sign: [[3.8, 0.45], [4, -2.35]],
};
const next = (title, target = null) => ({ title, target });
const changed = (message, extra) => ({ message, changed: true, ...extra });
export const friendSticker = '같이 놀자';
export const friendItems = Object.keys(friendProps);

export function createFriends() {
  return {
    hello: 'ready', reading: 'ready', friendBook: 'start', playBall: 'start', playChalk: 'start',
    game: null, turn: 0, seat: null, lunchVisit: 'ready', sign: 'ready', suggestion: false,
  };
}

export function friendsAction(world, id, hand) {
  if (id === 'startFriends') return world.stage === 3 && world.restroom.phase === 'complete' &&
    !hand && !world.lunch.seat && !world.replay ? '4단계 시작하기' : '';
  const f = world.friends;
  if (!f) return '';
  if (f.seat) return id === f.seat ? '일어나기' : '';
  if (!friendTarget[id] || world.lunch.seat) return '';
  switch (id) {
    case 'friendIntro': return f.hello === 'ready' && !hand ? '친구가 있는 곳 물어보기' : '';
    case 'friendHello': return f.hello === 'ready' && !hand ? '인사하기' : '';
    case 'readGureum': return f.hello === 'done' && f.reading === 'ready' && !hand ? '말 걸기' : '';
    case 'friendBook': return f.reading === 'invited' && !hand ? '동물 그림책 꺼내기' : '';
    case 'friendTable': return hand === 'friendBook' ? '동물 그림책 놓기' : '';
    case 'friendReadSeat': return f.reading === 'waiting' && !hand ? '구름 옆에 앉기' : '';
    case 'playBall':
    case 'playChalk':
      if (f.reading !== 'done' || f.game) return '';
      if (hand === id) return id === 'playBall' ? '공 바구니에 놓기' : '분필 상자에 놓기';
      return !hand ? (id === 'playBall' ? '공 들기' : '분필 들기') : '';
    case 'playBori': return hand === 'playBall' ? '공 놀이 제안하기' : '';
    case 'playGureum': return hand === 'playChalk' ? '그림 놀이 제안하기' :
      hand === 'playBall' ? '공 놀이 제안하기' : '';
    case 'ballLine':
      if (f.game !== 'ball' || world.playMotion) return '';
      if (hand === 'playBall') return '시작선에 공 놓기';
      return f.turn < 2 ? (f.turn ? '보리에게 차례 넘기기' : '공 굴리기') : '';
    case 'chalkBoard':
      if (f.game !== 'chalk' || world.playMotion) return '';
      if (hand === 'playChalk') return '그림판에 분필 놓기';
      return f.turn < 2 ? (f.turn ? '구름에게 차례 넘기기' : '선 긋기') : '';
    case 'friendBench': return !hand ? '벤치에서 쉬기' : '';
    case 'eatDanchu': return f.lunchVisit === 'ready' && !hand ? '함께 앉아도 되는지 묻기' : '';
    case 'friendEatSeat': return f.lunchVisit === 'asked' && !hand ? '빈 의자에 앉기' : '';
    case 'hallBori': return f.sign === 'ready' && !hand ? '보리에게 말 걸기' : '';
    case 'friendEnding': return f.turn === 2 && !hand ? '성장 일기 열기' : '';
    default: return '';
  }
}

function sit(world, id) {
  const [x, z] = friendTarget[id].point;
  world.friends.seat = id;
  Object.assign(world.player, { x, z, angle: id === 'friendEatSeat' ? 0 : Math.PI, moving: false });
}

export function useFriends(world, id) {
  if (id === 'startFriends') {
    world.stage = 4;
    world.restroom.seated = false;
    world.friends = createFriends();
    const [x, z] = friendTarget.startFriends.point;
    Object.assign(world.player, { x, z, angle: Math.PI, moving: false });
    return changed(dialogue.startFriends, { hint: true });
  }
  const f = world.friends;
  if (f.seat) {
    f.seat = null;
    return changed('자리에서 일어났어요.');
  }
  switch (id) {
    case 'friendIntro': return { message: dialogue.findDanchu, guide: 'friendHello' };
    case 'friendHello':
      f.hello = 'walking';
      return changed(dialogue.animalBooks, { animation: 'wave', guide: 'friendInterest' });
    case 'readGureum':
      f.reading = 'invited';
      return changed(dialogue.chooseBook);
    case 'friendBook':
      f.friendBook = 'hand';
      return changed('그림책을 들었어요. 읽는 탁자로 가져가요.');
    case 'friendTable':
      f.friendBook = 'table';
      f.reading = 'walking';
      return changed('그림책을 놓았어요. 구름이 옆자리로 걸어와요.');
    case 'friendReadSeat':
      sit(world, id);
      f.reading = 'done';
      return changed('구름과 나란히 앉아 그림책을 읽었어요. 운동장에 함께 놀 친구가 있어요.', { animation: 'sit' });
    case 'playBall':
    case 'playChalk':
      f[id] = f[id] === 'hand' ? 'start' : 'hand';
      return changed(f[id] === 'hand' ? '소품을 들었어요. 가까운 친구에게 놀이를 제안해요.' : '제자리에 놓았어요. 이어서 놀고 싶은 곳으로 걸어가요.',
        { clearGuide: true });
    case 'playGureum':
      if (f.playBall === 'hand') {
        f.suggestion = true;
        return changed(dialogue.preferChalk, { dialogue: true, guide: 'playBall' });
      }
      f.game = 'chalk';
      return changed(dialogue.acceptChalk);
    case 'playBori':
      f.game = 'ball';
      return changed(dialogue.acceptBall);
    case 'ballLine':
    case 'chalkBoard': {
      const item = id === 'ballLine' ? 'playBall' : 'playChalk';
      if (f[item] === 'hand') {
        f[item] = f.game === 'ball' ? 'line' : 'board';
        return changed('준비됐어요. 몽이 차례예요.');
      }
      world.playMotion = 0.85;
      return { message: f.turn ? '친구 차례예요.' : '몽이 차례예요.', animation: f.turn ? 'friendTurn' : f.game };
    }
    case 'friendBench':
      sit(world, id);
      return changed('벤치에서 잠깐 쉬어요.', { animation: 'sit' });
    case 'eatDanchu':
      f.lunchVisit = 'asked';
      return changed(dialogue.lunchSeat, { guide: 'friendEatSeat' });
    case 'friendEatSeat':
      sit(world, id);
      f.lunchVisit = 'done';
      return changed('단추와 식탁에 나란히 앉았어요. 오늘 좋아한 놀이를 이야기했어요.', { animation: 'sit', clearGuide: true });
    case 'hallBori':
      f.sign = 'walking';
      return changed(dialogue.walkToSign, { guide: 'friendSign' });
    case 'friendEnding': return { message: dialogue.growthDiary, ending: true };
  }
}

function walkFriend(world, key, step, follow) {
  const path = paths[key];
  const walkers = world.friendWalk ??= {};
  const walker = walkers[key] ??= { point: [...path[0]], index: 1, angle: 0, moving: false };
  const [x, z] = walker.point;
  const to = path[walker.index];
  walker.moving = false;
  if (!to || (follow && Math.hypot(world.player.x - x, world.player.z - z) > 2.1)) return !to;
  const dx = to[0] - x;
  const dz = to[1] - z;
  const distance = Math.hypot(dx, dz);
  const stride = 3.3 * step;
  if (distance <= stride) {
    walker.point = [...to];
    walker.index += 1;
  } else {
    walker.point = [x + dx * stride / distance, z + dz * stride / distance];
  }
  walker.angle = Math.atan2(dx, dz);
  walker.moving = true;
  return walker.index === path.length;
}

export function friendsTick(world, step, at) {
  const f = world.friends;
  if (!f) return;
  const { room } = world.player;
  if (room === 'classroom' && f.hello === 'walking' && walkFriend(world, 'intro', step, true) && at('friendInterest')) {
    f.hello = 'done';
    return changed('단추와 동물 그림책까지 함께 걸었어요. 도서관의 구름에게도 말을 걸어 봐요.', { clearGuide: true });
  }
  if (room === 'library' && f.reading === 'walking' && walkFriend(world, 'reader', step, false)) {
    f.reading = 'waiting';
    return changed('구름이 자리에 앉았어요. 옆 의자에 앉아 같이 읽어요.');
  }
  if (room === 'hall' && f.sign === 'walking' && walkFriend(world, 'sign', step, true) && at('friendSign')) {
    f.sign = 'done';
    return changed(dialogue.signThanks, { clearGuide: true });
  }
  if (room === 'playground' && f.playChalk === 'board' && f.turn === 0 && !world.playMotion) {
    world.chalkMotion = world.player.moving && at('chalkBoard') ? (world.chalkMotion ?? 0) + step : 0;
    if (world.chalkMotion >= 0.11) world.playMotion = 0.85;
  }
  if (!world.playMotion) return;
  world.playMotion = Math.max(0, world.playMotion - step);
  if (world.playMotion) return;
  f.turn += 1;
  if (f.turn === 1) {
    if (f.game === 'ball') f.playBall = 'received';
    return changed(f.game === 'ball' ? '공이 보리에게 도착했어요. 보리에게 차례를 넘겨요.' : '몽이의 선을 그렸어요. 구름에게 차례를 넘겨요.');
  }
  if (f.game === 'ball') f.playBall = 'line';
  world.stickers.push('SD4');
  return changed('두 사람 모두 차례를 마쳤어요. ‘같이 놀자’ 스티커를 받았어요!', { ending: true });
}

export function friendPose(world, key) {
  const f = world.friends;
  const phase = { intro: f.hello, reader: f.reading, sign: f.sign }[key];
  if (phase === 'walking' && world.friendWalk?.[key]) return world.friendWalk[key];
  const seated = key === 'reader' && ['waiting', 'done'].includes(phase);
  const arrived = phase === 'done' || seated;
  return { point: arrived ? paths[key].at(-1) : paths[key][0], angle: seated ? 0 : 0.3, seated };
}

export function playFriendPose(friends, game) {
  if (game === 'ball') return friends.game === game && friends.playBall !== 'hand'
    ? { point: [-3.4, -3.83], angle: 0 } : { point: friendTarget.playBori.point, angle: -0.35 };
  return friends.game === game && friends.playChalk !== 'hand'
    ? { point: [4.37, 1.35], angle: 0.8 } : { point: friendTarget.playGureum.point };
}

export function friendsGoal(world) {
  const f = world.friends;
  if (f.seat) return next('준비되면 자리에서 일어나기', f.seat);
  if (world.playMotion) return next(f.turn ? '친구 차례' : '몽이 차례');
  if (f.hello !== 'done') return f.hello === 'ready'
    ? next('교실에서 단추에게 다가가 인사하기', 'friendHello')
    : next('단추와 동물 그림책까지 함께 걷기', 'friendInterest');
  switch (f.reading) {
    case 'ready': return next('도서관의 구름에게 말 걸기', 'readGureum');
    case 'invited': return f.friendBook === 'hand' ? next('읽는 탁자로 그림책 나르기', 'friendTable')
      : next('선반에서 동물 그림책 꺼내기', 'friendBook');
    case 'walking': return next('구름이 탁자 옆에 앉기를 기다리기', 'friendReadSeat');
    case 'waiting': return next('구름 옆 의자에 앉아 같이 읽기', 'friendReadSeat');
  }
  if (f.turn === 2) return next('성장 일기 · 학급 그림판에서 다시 보기', 'friendEnding');
  if (f.game) {
    const ball = f.game === 'ball';
    const carrying = (ball ? f.playBall : f.playChalk) === 'hand';
    return next(carrying ? (ball ? '시작선까지 공 가져가기' : '그림판까지 분필 가져가기') :
      f.turn ? '친구 차례 · 차례 넘기기' : '몽이 차례 · ' + (ball ? '공 굴리기' : '선 긋기'),
    ball ? 'ballLine' : 'chalkBoard');
  }
  if (f.playBall === 'hand') return f.suggestion ? next('보리에게 가거나 공을 놓고 그림 놀이 고르기', 'playBall') :
    next('공을 들고 보리에게 제안하기', 'playBori');
  if (f.playChalk === 'hand') return next('분필을 들고 구름에게 제안하기', 'playGureum');
  return next(f.suggestion ? '분필 상자까지 걸어가 분필 들기' : '운동장에서 공이나 분필을 골라 들기',
    f.suggestion ? 'playChalk' : 'playBall');
}

export function friendsDiary(f) {
  if (!f) return [];
  return [
    f.hello === 'done' && '단추에게 인사하고 동물 그림책까지 함께 걸었어요.',
    f.reading === 'done' && '구름에게 말을 걸고 그림책을 탁자로 날라 함께 읽었어요.',
    f.turn === 2 && (f.game === 'ball' ? '보리와 차례로 공을 굴려 서로에게 보냈어요.' : '구름과 차례로 그림판에 두 사람의 선을 그렸어요.'),
    f.lunchVisit === 'done' && '단추에게 물어보고 급식실 빈 의자에 앉았어요.',
    f.sign === 'done' && '보리와 복도의 화장실 표지까지 함께 걸었어요.',
  ].filter(Boolean).map((title) => ({ title }));
}

export function validFriends({ stage, friends: f, player, restroom, lunch }) {
  if (stage !== 4) return f === undefined;
  if (restroom?.phase !== 'complete' || restroom.seated || !f ||
      !['ready', 'walking', 'done'].includes(f.hello) ||
      !['ready', 'invited', 'walking', 'waiting', 'done'].includes(f.reading) ||
      !['ready', 'asked', 'done'].includes(f.lunchVisit) || !['ready', 'walking', 'done'].includes(f.sign) ||
      ![null, 'friendReadSeat', 'friendEatSeat', 'friendBench'].includes(f.seat) ||
      typeof f.suggestion !== 'boolean' || ![0, 1, 2].includes(f.turn) ||
      ![null, 'ball', 'chalk'].includes(f.game)) return false;
  if (f.hello !== 'done' && f.reading !== 'ready' || f.reading !== 'done' &&
      (f.game || f.playBall !== 'start' || f.playChalk !== 'start')) return false;
  if (!(f.reading === 'ready' ? ['start'] : f.reading === 'invited' ? ['start', 'hand'] : ['table']).includes(f.friendBook)) return false;
  const ball = f.game === 'ball' ? (f.turn === 1 ? ['received'] : f.turn === 2 ? ['line'] : ['hand', 'line'])
    : f.game ? ['start'] : ['start', 'hand'];
  const chalk = f.game === 'chalk' ? (f.turn ? ['board'] : ['hand', 'board']) : f.game ? ['start'] : ['start', 'hand'];
  if (!ball.includes(f.playBall) || !chalk.includes(f.playChalk) || !f.game && f.turn) return false;
  if (!f.seat) return true;
  const { point, room } = friendTarget[f.seat];
  return !lunch.seat && player.room === room && player.x === point[0] && player.z === point[1] &&
    (f.seat !== 'friendEatSeat' || f.lunchVisit === 'done') && (f.seat !== 'friendReadSeat' || f.reading === 'done');
}
