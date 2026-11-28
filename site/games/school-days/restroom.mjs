import { handStates, washAction, washGoal, washHands } from './lunch.mjs';

export const stallCenters = [-2.25, -0.45];
export const stallFront = -1.8;
export const stallPause = 1.15;
export const restroomSticker = '스스로 하고 도움도 청해요';
export const restroomProps = {
  restroomBook: { room: 'library', start: [-2.19, 1.05, 0.59], table: [3.31, 0.89, 1.17], open: [3.31, 0.88, 1.17] },
};

const target = (id, room, name, point, range) => ({ id, room, name, point, range });
export const restroomTargets = [
  target('startRestroom', 'classroom', '몽이 의자', [2.55, 2.18], 0.85),
  target('restroomHelp', 'classroom', '다온 선생님', [0, -3.7], 1.32),
  target('entranceSign', 'hall', '화장실 입구 표지', [4, -2.35], 0.92),
  target('restroomExit', 'restroom', '복도 문', [0, 3.25], 0.47),
  target('busyStall', 'restroom', '사용 중인 칸', [stallCenters[0], stallFront + 0.4], 0.72),
  target('freeStall', 'restroom', '빈 칸', [stallCenters[1], stallFront + 0.4], 0.72),
  target('restroomBori', 'playground', '보리', [2.53, 0.03], 0.95),
  target('boriHelp', 'playground', '보리', [2.53, 0.03], 0.95),
  target('restroomBook', 'library', '화장실 그림책 선반', [-2.19, 1.2], 1.08),
  target('restroomPages', 'library', '읽는 탁자', [3.31, 0.5], 0.93),
  target('haesolHelp', 'cafeteria', '해솔 선생님', [-1.6, -0.78], 0.94),
  target('sinkSign', 'hall', '복도 세면대 표지', [-2, 1.1], 0.62),
];
export const stallExitPoint = [stallCenters[1], stallFront + 0.6];
const phases = ['report', 'entrance', 'stall', 'wash', 'exit', 'class', 'bori', 'sign', 'return', 'complete'];

export function canStartRestroom(world, hand) {
  return world.stage === 2 && !hand && world.stickers.includes('SD2') &&
    world.lunch.meals.every(({ state }) => state === 'returned') &&
    (!world.lunch.seat || world.lunch.seat === 'classroom');
}

export function startRestroom(world) {
  world.stage = 3;
  world.lunch.seat = null;
  Object.assign(world.player, { x: 2.55, z: 2.18, angle: Math.PI, moving: false });
  world.restroom = { phase: 'report', hands: 'dry', book: 'start', sinkSign: 'ready', seated: false };
  return { changed: true, startedRestroom: true, message: '나도 할 수 있어 · 다온 선생님께 다가가 화장실에 다녀오겠다고 말해요.' };
}

export function restroomAction(world, id, hand) {
  const { restroom, stallTime } = world;
  const { phase, hands, book, sinkSign, seated } = restroom;
  if (stallTime || seated) return seated && id === 'classSeat' ? '일어나기' : '';
  switch (id) {
    case 'daon': return phase === 'report' && !hand ? '화장실에 다녀오겠다고 말하기' : '';
    case 'restroomHelp': return !hand && (['report', 'entrance', 'stall', 'wash', 'exit', 'return'].includes(phase)) ?
      (phase === 'stall' || phase === 'wash' ? '도와주세요' : '길 묻기') : '';
    case 'busyStall': return phase === 'stall' && !hand ? '손잡이 조작하기' : '';
    case 'freeStall': return phase === 'stall' && !hand ? '손잡이 조작하기' : '';
    case 'tap':
    case 'soap':
    case 'dryer': return phase === 'wash' ? washAction(hands, id, hand) : '';
    case 'restroomBori': return phase === 'bori' && !hand ? '보리 만나기' : '';
    case 'boriHelp': return phase === 'sign' && !hand ? '길 묻기' : '';
    case 'classSeat': return phase === 'return' && !hand ? '몽이 자리에 앉기' : '';
    case 'restroomBook': return book === 'start' && !hand ? '화장실 그림책 꺼내기' : '';
    case 'restroomPages': return hand === 'restroomBook' ? '화장실 그림책 놓기' :
      book === 'table' && !hand ? '화장실 그림책 펼치기' : '';
    case 'haesolHelp': return sinkSign !== 'found' && !hand ? '세면대 길 묻기' : '';
    default: return '';
  }
}

export function useRestroom(world, { id, point }) {
  const { restroom, player } = world;
  const change = (message, extra) => ({ message, changed: true, ...extra });
  switch (id) {
    case 'daon':
      restroom.phase = 'entrance';
      return change('다온 선생님 · 그래, 다녀오렴. 복도에서 화장실 표지를 찾아보자.', {
        animation: 'teacher',
      });
    case 'restroomHelp':
      return { message: {
        report: '다온 선생님 · 복도 오른쪽에 화장실이 있단다. 먼저 다녀오겠다고 말해 줘.',
        entrance: '다온 선생님 · 교실 문을 나가 복도 오른쪽의 발자국을 따라가 보렴.',
        stall: '다온 선생님 · 발자국을 따라 화장실의 빈 칸으로 가 보렴.',
        wash: '다온 선생님 · 화장실의 세면대까지 발자국을 따라가 보렴.',
        exit: '다온 선생님 · 손을 다 씻었다면 화장실 문을 지나 복도로 나와 보렴.',
        return: '다온 선생님 · 몽이 이름표가 있는 자리까지 발자국을 따라가 보렴.',
      }[restroom.phase], guide: restroom.phase === 'report' ? 'entrance' : 'objective', animation: 'teacher' };
    case 'busyStall':
      return { message: '사용 중이에요. 옆의 빈 칸까지 걸어가요.', guide: 'freeStall' };
    case 'freeStall':
      [player.x, player.z] = stallExitPoint;
      player.angle = Math.PI;
      player.moving = false;
      world.stallTime = stallPause;
      return change('문이 닫혔어요. 밖에서 잠깐 기다려요.', { closed: true });
    case 'tap':
    case 'soap':
    case 'dryer': {
      const result = washHands(restroom, player, '화장실 문으로 나가요.');
      if (restroom.hands === 'clean') restroom.phase = 'exit';
      return result;
    }
    case 'restroomBori':
      restroom.phase = 'sign';
      return change('보리 · 반가워! 우리가 나온 복도에서 화장실 입구 표지를 찾아볼래?', { animation: 'bori' });
    case 'boriHelp':
      return { message: '보리 · 운동장 문으로 나가서 복도 건너편의 발자국을 따라가 봐!', guide: 'objective', animation: 'bori' };
    case 'classSeat':
      if (restroom.seated) {
        restroom.seated = false;
        return change('몽이 자리에서 일어났어요.');
      }
      [player.x, player.z] = point;
      player.angle = Math.PI;
      player.moving = false;
      restroom.phase = 'complete';
      restroom.seated = true;
      if (!world.stickers.includes('SD3')) world.stickers.push('SD3');
      return change('다온 선생님 · 잘 돌아왔구나! ‘' + restroomSticker + '’ 스티커를 받았어요.', { animation: 'teacher' });
    case 'restroomBook':
      restroom.book = 'hand';
      return change('화장실 그림책을 들었어요. 읽는 탁자로 가져가요.');
    case 'restroomPages':
      restroom.book = restroom.book === 'hand' ? 'table' : 'open';
      return change(restroom.book === 'table' ? '읽는 탁자에 화장실 그림책을 놓았어요.' :
        '문 표시와 손 씻기 그림을 봤어요. 일기에도 담았어요.');
    case 'haesolHelp':
      restroom.sinkSign = 'asked';
      return change('해솔 선생님 · 급식실 문을 나가 복도의 세면대 표지까지 발자국을 따라가 보렴.', { guide: 'sinkSign' });
  }
}

export function restroomArrival(world, from, to) {
  const { restroom } = world;
  if (restroom.phase === 'entrance' && to === 'restroom') {
    restroom.phase = 'stall';
    return '화장실 입구에 도착했어요. 문에 붙은 표시를 보고 빈 칸을 찾아요.';
  }
  if (restroom.phase === 'exit' && from === 'restroom') {
    restroom.phase = 'class';
    return '손을 씻고 나왔어요. 교실로 돌아가요.';
  }
  if (restroom.phase === 'class' && to === 'classroom') {
    restroom.phase = 'bori';
    return '교실에 돌아왔어요. 쉬는 시간에 운동장으로 가서 보리를 만나요.';
  }
}

export function findRestroomSign(world, reachable) {
  const { restroom } = world;
  if (world.player.room !== 'hall') return;
  if (restroom.phase === 'sign' && reachable('entranceSign')) {
    restroom.phase = 'return';
    return { message: '운동장 쪽 복도에서 화장실 입구 표지를 찾았어요. 교실의 몽이 자리로 돌아가요.' };
  }
  if (restroom.sinkSign === 'asked' && reachable('sinkSign')) {
    restroom.sinkSign = 'found';
    return { message: '해솔 선생님이 알려 준 세면대 표지를 찾았어요. 일기에 기록했어요.' };
  }
}

export function restroomGoal(world, includeEvents = true) {
  const { restroom, stallTime } = world;
  if (stallTime) return { title: '문 밖에서 잠깐 기다리기', target: null };
  if (restroom.seated) return { title: '화장실 일과를 마쳤어요!', target: 'classSeat' };
  if (includeEvents && (restroom.book === 'hand' || (restroom.book === 'table' && world.player.room === 'library'))) return {
    title: restroom.book === 'hand' ? '읽는 탁자에 화장실 그림책 놓기' : '탁자에서 화장실 그림책 펼치기', target: 'restroomPages',
  };
  if (includeEvents && restroom.phase === 'complete' && restroom.sinkSign === 'asked') return {
    title: '선택 · 복도 세면대 표지 찾기', target: 'sinkSign',
  };
  if (restroom.phase === 'wash') return washGoal(restroom.hands);
  const [title, target] = {
    report: ['다온 선생님께 화장실에 다녀오겠다고 말하기', 'daon'],
    entrance: ['복도 표지를 따라 화장실 입구까지 걷기', 'entranceSign'],
    stall: ['비어 있는 칸을 찾아 손잡이 조작하기', 'freeStall'],
    exit: ['화장실 문을 지나 복도로 나가기', 'restroomExit'],
    class: ['화장실에서 교실로 돌아가기', 'classSeat'],
    bori: ['쉬는 시간 · 운동장에서 보리 만나기', 'restroomBori'],
    sign: ['운동장 쪽 복도에서 화장실 입구 표지 다시 찾기', 'entranceSign'],
    return: ['교실의 몽이 자리로 돌아가 앉기', 'classSeat'],
    complete: ['화장실 일과를 마쳤어요!', null],
  }[restroom.phase];
  return { title, target };
}

export function validRestroom({ restroom, player, lunch }) {
  if (!lunch || !restroom || !phases.includes(restroom.phase) || !handStates.includes(restroom.hands) ||
      !['start', 'hand', 'table', 'open'].includes(restroom.book) ||
      !['ready', 'asked', 'found'].includes(restroom.sinkSign) || typeof restroom.seated !== 'boolean') return false;
  const phase = phases.indexOf(restroom.phase);
  if (phase < 3 && restroom.hands !== 'dry' || phase === 3 && restroom.hands === 'clean' ||
      phase > 3 && restroom.hands !== 'clean') return false;
  return !restroom.seated || restroom.phase === 'complete' && !lunch.seat &&
    player.room === 'classroom' && player.x === 2.55 && player.z === 2.18 && restroom.book !== 'hand';
}

export const restroomPictures = [{ name: '문 표시', picture: 'door', icon: '🚪' }, { name: '손 씻기', picture: 'wash', icon: '🫧' }];

export function restroomDiary(restroom) {
  if (!restroom) return [];
  const entries = [{ title: '나도 할 수 있어' }];
  const phase = phases.indexOf(restroom.phase);
  if (phase >= 2) entries.push({ title: '다온 선생님께 말하고 복도 표지를 따라 화장실에 갔어요.' });
  if (phase >= 5) entries.push({ title: '빈 칸을 이용하고 수도와 비누로 손을 씻고 말렸어요.' });
  if (phase >= 9) entries.push({ title: '보리를 만나고 화장실 입구 표지를 다시 찾은 뒤 몽이 자리로 돌아왔어요.' });
  if (restroom.book === 'open') entries.push({ title: '화장실 그림책', pictures: restroomPictures });
  if (restroom.sinkSign === 'found') entries.push({ title: '해솔 선생님께 길을 물어 복도 세면대 표지를 찾았어요.' });
  return entries;
}
