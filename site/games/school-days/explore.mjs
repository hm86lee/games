import { npcReaction } from './npc.mjs';

const discoveries = [
  { id: 'classSchedule', room: 'classroom', point: [-4.15, -4.72], name: '교실 시간표', action: '시간표 읽기',
    message: '시간표에 책 읽기와 쉬는 시간이 그려져 있어요.', entry: '교실 · 시간표에서 쉬는 시간을 찾아봤어요.' },
  { id: 'libraryShelf', room: 'library', point: [-2.7, -2.14], name: '책 추천 카드', action: '추천 카드 읽기',
    message: '여울 선생님의 추천 책은 《별을 세는 고양이》예요.', entry: '도서관 · 여울 선생님의 추천 책을 찾아봤어요.' },
  { id: 'yardFlag', room: 'playground', point: [-3.4, -2.4], name: '운동장 깃발', action: '깃발 흔들기',
    message: '깃발을 흔들어 운동장에 인사했어요.', entry: '운동장 · 빨간 깃발을 흔들었어요.', animation: 'yardFlag' },
  { id: 'seasonalCard', room: 'cafeteria', point: [2.25, -1.95], name: '제철 채소 카드', action: '채소 카드 읽기',
    message: '가을에 나는 무로 아삭아삭한 깍두기를 만들어요.', entry: '급식실 · 제철 채소 카드에서 가을 무를 찾아봤어요.' },
  { id: 'washPictures', room: 'restroom', point: [-2.3, 0.54], name: '손 씻기 그림판', action: '손 씻기 그림 보기',
    message: '그림 속 토끼는 손바닥과 손등, 손가락 사이까지 비누로 씻어요.',
    entry: '화장실 · 손 씻기 그림판에서 손가락 사이 씻기를 찾아봤어요.' },
  { id: 'nurse', room: 'infirmary', point: [-0.6, -1.42], name: '나래 선생님', action: '인사하기',
    entry: '양호실 · 나래 선생님께 인사했어요.', animation: 'nurse' },
  { id: 'restBench', room: 'infirmary', point: [-2.35, 0.05], name: '휴식 벤치', action: '잠깐 쉬기',
    message: '몽이가 벤치에 앉아 잠깐 쉬어요.', entry: '양호실 · 휴식 벤치에서 쉬었어요.', animation: 'sit' },
  { id: 'heightChart', room: 'infirmary', point: [2.45, -1.6], name: '키 재는 판', action: '키 재기',
    message: '오늘 몽이의 키는 병아리 표시까지 닿았어요!',
    entry: '양호실 · 키 재는 판에서 병아리 표시를 찾았어요.', animation: 'reach' },
];

export const explorationTargets = discoveries.map((target) => ({ ...target, range: 1.28 }));
export const discoveryIds = discoveries.map(({ id }) => id);

export function explorationAction(world, target, hand) {
  if (world.resting) return target.id === 'restBench' ? '일어나기' : '';
  if (target.id === 'restBench' && hand) return '';
  return target.action;
}

export function explore(world, target) {
  const { id, point: [x, z], message, animation } = target;
  if (world.resting) {
    world.resting = false;
    return { message: '몽이가 벤치에서 일어났어요.' };
  }
  if (id === 'restBench' || id === 'heightChart') {
    Object.assign(world.player, { x, z, angle: Math.PI, moving: false });
    world.resting = id === 'restBench';
  } else {
    world.player.angle = Math.atan2(x - world.player.x, z - world.player.z);
  }
  const reaction = id === 'nurse' ? npcReaction(world, 'narae') : undefined;
  const changed = !world.discoveries.includes(id);
  if (changed) world.discoveries.push(id);
  return reaction ? { message: reaction.message, animation, changed: changed || reaction.changed, dialogue: true, speaker: target.name } :
    { message, animation, changed };
}

export function explorationDiary(found) {
  return discoveries.filter(({ id }) => found.includes(id)).map(({ entry }) => ({ title: entry }));
}
