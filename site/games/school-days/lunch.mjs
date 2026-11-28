import { dialogue } from './dialogue.mjs';

export const menus = [
  [{ name: '달걀말이', picture: 'egg', reply: '달걀말이가 말랑말랑해요.' },
    { name: '당근 볶음', picture: 'carrot', reply: '당근에서 달콤한 냄새가 나요.' }],
  [{ name: '깍두기', picture: 'radish', reply: '깍두기가 아삭아삭해요.' },
    { name: '김구이', picture: 'seaweed', reply: '김이 바삭하고 고소해요.' }],
];

const ingredients = ['달걀과 당근이 들어갔단다.', '깍두기는 무로 만들고, 김을 바삭하게 구웠단다.'];
export const lunchDialogue = menus.map((menu, index) => ({
  serve: '해솔 선생님 · ' + menu.map(({ name }) => name).join(', ') + ' 반찬이 있는 식판이란다. 식탁에 놓아 보자.',
  ingredients: '해솔 선생님 · ' + ingredients[index],
}));
export const QUEUE_WAIT = 0.85;
export const trayIds = ['lunchTray1', 'lunchTray2'];
export const trail = [[0.15, -1.65], [-1.75, -0.7], [-3.4, -2.4]];
export const lunchProps = {
  foodBook: { room: 'library', start: [-2.7, 1.05, -2.69], table: [3.05, 0.89, 1.17], open: [3.05, 0.88, 1.17] },
  lunchTray1: { room: 'cafeteria', ready: [-2, 0.98, -1.32], table: [-2.25, 0.855, 2.06], returned: [1.78, 0.695, 1.49] },
  lunchTray2: { room: 'cafeteria', ready: [-2, 0.98, -1.32], table: [-2.25, 0.855, 2.06], returned: [2.01, 0.775, 1.47] },
};

const target = (id, room, name, point, range = 0.9) => ({ id, room, name, point, range });
export const lunchTargets = [
  target('tap', 'restroom', '🚰 수도 레버', [2.56, -0.73], 0.76),
  target('soap', 'restroom', '🫧 비누통', [3.36, -0.73], 0.69),
  target('dryer', 'restroom', '손 말리기', [3.31, 0.47], 0.76),
  target('line', 'cafeteria', '줄 끝의 바닥선', [-2, 0.35], 0.46),
  target('serve', 'cafeteria', '해솔 선생님과 배식대', [-2, -0.76], 0.72),
  target('ingredients', 'cafeteria', '해솔 선생님', [-1.6, -0.78], 0.86),
  target('menu', 'cafeteria', '오늘의 메뉴판', [-2.63, -0.78], 0.89),
  target('lunchTable', 'cafeteria', '몽이의 식탁 자리', [-2.25, 1.46], 0.74),
  target('dish0', 'cafeteria', '왼쪽 반찬', [-2.49, 1.46], 0.68),
  target('dish1', 'cafeteria', '오른쪽 반찬', [-2.01, 1.46], 0.68),
  target('classSeat', 'classroom', '몽이 의자', [2.55, 2.18], 0.85),
  target('foodBook', 'library', '식재료 그림책 선반', [-2.7, -2.13], 1.06),
  target('readingTable', 'library', '읽는 탁자', [3.05, 0.5], 0.95),
  target('bori', 'playground', '보리', [2.53, 0.03], 0.95),
  target('lunchBench', 'playground', '보리 옆 벤치', [1.8, 0.02], 0.9),
  ...trail.map((point, index) => target('flag' + index, 'playground', '산책로 깃발', point, 0.48)),
];

export function createLunch() {
  return {
    hands: 'dry', meals: [{ state: 'queue', tasted: [], asked: false }, { state: 'locked', tasted: [], asked: false }],
    book: 'start', walk: 0, outing: 'ready', seat: null,
  };
}

export function mealIndex(lunch) {
  return lunch.meals[0].state === 'returned' && lunch.meals[1].state !== 'locked' ? 1 : 0;
}

export const currentMeal = (lunch) => lunch.meals[mealIndex(lunch)];

export function lunchItemState(lunch, id) {
  if (id === 'foodBook') return lunch.book;
  const state = lunch.meals[trayIds.indexOf(id)].state;
  if (state === 'packed') return 'hand';
  if (state === 'seated' || state === 'finished') return 'table';
  return state;
}

export const seatedAt = (lunch) => lunch?.seat ?? (lunch?.meals.some(({ state }) => state === 'seated') ? 'lunch' : null);

export function recessBoriPose(world) {
  const { lunch, restroom, player: { x, z } } = world;
  const meeting = ['bori', 'sign'].includes(restroom?.phase) && seatedAt(lunch) !== 'playground';
  const resting = lunch?.outing === 'bench' && !meeting;
  const walking = !meeting && lunch?.outing === 'invited' && (lunch.walk > 0 || Math.hypot(x - 2.53, z - 0.03) < 1.8);
  const [endX, endZ] = trail.at(-1);
  const atFinish = lunch?.outing === 'trail' && !meeting;
  const point = walking ? [x + 0.62, z + 0.36] : atFinish ? [endX + 0.62, endZ + 0.36] : [resting ? 2.30 : 2.53, 0.03];
  return { point, resting, walking };
}

export const handStates = ['dry', 'wet', 'soapy', 'rinsed', 'clean'];
const washing = {
  dry: ['tap', '수도 틀기', '화장실 세면대에서 수도 틀기', '손을 물에 적셨어요. 옆의 비누통을 써요.', 'water', Math.PI],
  wet: ['soap', '비누로 문지르기', '비누로 손 문지르기', '손바닥과 손등을 문질러 거품을 냈어요. 수도에서 헹궈요.', 'soap', Math.PI],
  soapy: ['tap', '헹구기', '수도로 거품 헹구기', '거품을 헹궜어요. 손을 말려요.', 'water', Math.PI],
  rinsed: ['dryer', '손 말리기', '손 말리기', '손이 보송보송해요.', 'dryer', Math.PI / 2],
};

export function washAction(hands, id, hand) {
  const step = washing[hands];
  return !hand && step?.[0] === id ? step[1] : '';
}

export function washGoal(hands) {
  const [target, , title] = washing[hands];
  return { target, title };
}

export function washHands(state, player, afterDrying) {
  const [, , , message, animation, angle] = washing[state.hands];
  state.hands = handStates[handStates.indexOf(state.hands) + 1];
  player.angle = angle;
  return { changed: true, message: state.hands === 'clean' ? message + ' ' + afterDrying : message, animation };
}

export function lunchAction(lunch, id, hand) {
  const meal = currentMeal(lunch);
  switch (id) {
    case 'tap':
    case 'soap':
    case 'dryer': return washAction(lunch.hands, id, hand);
    case 'line': return !hand && lunch.hands === 'clean' && meal.state === 'queue' && '줄 서기';
    case 'serve': return !hand && meal.state === 'ready' && '식판 받기';
    case 'menu': return lunch.hands === 'clean' && meal.state !== 'returned' && '메뉴 살펴보기';
    case 'ingredients': return lunch.hands === 'clean' && meal.state !== 'returned' && !meal.asked && '재료 묻기';
    case 'lunchTable':
      if (meal.state === 'hand') return '식판 놓기';
      if (hand) return '';
      return { table: '앉기', seated: '일어나기', finished: '식판 들기' }[meal.state];
    case 'dish0':
    case 'dish1': return meal.state === 'seated' && !meal.tasted.includes(Number(id.at(-1))) && '맛보기';
    case 'return': return meal.state === 'packed' && '식판 넣기';
    case 'classSeat':
      if (lunch.seat === 'classroom') return '일어나기';
      return !hand && lunch.meals[1].state === 'returned' && '의자 당겨 앉기';
    case 'foodBook': return !hand && lunch.book === 'start' && '그림책 꺼내기';
    case 'readingTable':
      if (hand === 'foodBook') return '그림책 놓기';
      return !hand && lunch.book === 'table' && '그림책 펼치기';
    case 'bori': return !hand && lunch.outing === 'ready' && '인사하기';
    case 'lunchBench':
      if (lunch.seat === 'playground') return '일어나기';
      return !hand && lunch.outing === 'invited' && '보리와 앉기';
    default: return '';
  }
}

function sit(player, point, angle) {
  [player.x, player.z] = point;
  player.angle = angle;
  player.moving = false;
}

export function useLunch(world, { id, point }) {
  const { lunch, player } = world;
  const index = mealIndex(lunch);
  const meal = lunch.meals[index];
  const menu = menus[index];
  const change = (message, animation) => ({ changed: true, message, animation });
  switch (id) {
    case 'tap':
    case 'soap':
    case 'dryer': return washHands(lunch, player, '급식실로 가서 줄을 서요.');
    case 'line':
      meal.state = 'waiting';
      world.queueTime = 0;
      return change('단추 뒤에 섰어요. 앞 친구가 식판을 받을 때까지 기다려요.');
    case 'serve':
      meal.state = 'hand';
      return change(lunchDialogue[index].serve);
    case 'menu': return { message: '오늘의 메뉴 · ' + menu.map(({ name }) => name).join(', ') };
    case 'ingredients':
      meal.asked = true;
      return change(lunchDialogue[index].ingredients);
    case 'lunchTable': {
      const before = meal.state;
      meal.state = { hand: 'table', table: 'seated', seated: 'finished', finished: 'packed' }[before];
      if (before === 'table') sit(player, point, 0);
      return change({ hand: '식판을 식탁에 놓았어요.', table: '반찬을 살펴봐요. 맛보거나 바로 일어날 수 있어요.',
        seated: '자리에서 일어났어요. 식판을 들어요.', finished: '식판을 들었어요. 반납대에 직접 넣어요.' }[before]);
    }
    case 'dish0':
    case 'dish1': {
      const dish = Number(id.at(-1));
      meal.tasted.push(dish);
      return change(menu[dish].reply, 'taste');
    }
    case 'return':
      meal.state = 'returned';
      return change(index === 0 ? '첫 식판을 반납했어요. 교실로 돌아가 다음 점심 안내를 들어요.' :
        '두 번째 식판을 반납했어요. 교실에서 몽이 자리에 앉아요.');
    case 'classSeat': {
      if (lunch.seat === 'classroom') {
        lunch.seat = null;
        return change('의자에서 일어났어요.');
      }
      lunch.seat = 'classroom';
      sit(player, point, Math.PI);
      const fresh = !world.stickers.includes('SD2');
      if (fresh) world.stickers.push('SD2');
      return change(fresh ? dialogue.lunchSticker : dialogue.afternoonClass, 'teacher');
    }
    case 'foodBook':
      lunch.book = 'hand';
      return change('식재료 그림책을 들었어요. 읽는 탁자로 가져가요.');
    case 'readingTable':
      lunch.book = lunch.book === 'hand' ? 'table' : 'open';
      return change(lunch.book === 'table' ? '읽는 탁자에 그림책을 놓았어요.' : '달걀과 당근 그림이 나왔어요. 일기에서도 볼 수 있어요.');
    case 'bori':
      lunch.outing = 'invited';
      return change(dialogue.lunchRecess, 'bori');
    case 'lunchBench':
      if (lunch.seat === 'playground') {
        lunch.seat = null;
        return change('보리와 인사하고 벤치에서 일어났어요.');
      }
      lunch.outing = 'bench';
      lunch.seat = 'playground';
      sit(player, point, Math.PI);
      return change('보리와 나란히 앉았어요. 일기에 쉬는 시간을 기록했어요.');
  }
}

export function lunchGoal(world, hand) {
  const { lunch } = world;
  if (hand === 'tray') return { title: '연습 식판을 반납대에 넣기', target: 'return' };
  if (lunch.book === 'hand' || lunch.book === 'table') return {
    title: lunch.book === 'hand' ? '읽는 탁자에 그림책 놓기' : '탁자에서 그림책 펼치기', target: 'readingTable',
  };
  if (lunch.seat === 'playground') return { title: '보리와 쉬고 벤치에서 일어나기', target: 'lunchBench' };
  if (lunch.hands !== 'clean') return washGoal(lunch.hands);
  const index = mealIndex(lunch);
  const state = lunch.meals[index].state;
  if (state !== 'returned') {
    const [title, target] = {
      queue: ['급식실 줄 끝에 서기', 'line'], waiting: ['앞 친구가 식판을 받을 때까지 기다리기', 'line'],
      ready: ['배식대로 가서 식판 받기', 'serve'], hand: ['식탁까지 식판을 나르고 놓기', 'lunchTable'],
      table: ['식탁에 앉기', 'lunchTable'], seated: ['반찬 살펴보기 · 시식은 자유예요', 'lunchTable'],
      finished: ['일어나서 식판 들기', 'lunchTable'], packed: ['반납대에 식판 넣기', 'return'],
    }[state];
    return { title: (index === 0 ? '첫 점심 · ' : '두 번째 점심 · ') + title, target };
  }
  if (index === 0) return { title: '다음 점심 안내를 받으러 교실에 가기', target: 'classSeat' };
  if (!world.stickers.includes('SD2')) return { title: '교실에서 몽이 의자에 앉기', target: 'classSeat' };
  if (lunch.seat) return { title: '급식 스티커를 받았어요', target: null };
  if (lunch.book !== 'open') return { title: '선택 · 도서관 식재료 그림책 읽기', target: 'foodBook' };
  if (lunch.outing === 'ready') return { title: '선택 · 운동장에서 보리에게 인사하기', target: 'bori' };
  if (lunch.outing === 'invited') return { title: '선택 · 벤치에 앉거나 깃발 따라 걷기', target: 'flag' + lunch.walk };
  return { title: '급식 일과를 마쳤어요!', target: null };
}

export function lunchDiary(lunch) {
  if (!lunch) return [];
  const entries = lunch.meals.flatMap(({ state }, index) => ['seated', 'finished', 'packed', 'returned'].includes(state) ? [{
    title: (index === 0 ? '첫 점심' : '두 번째 점심') + (state === 'returned' ? ' · 식판을 반납했어요.' : ' · 식탁에서 만난 반찬'),
    pictures: menus[index],
  }] : []);
  if (lunch.hands === 'clean') entries.unshift({ title: '급식실에 가기 전에 손을 씻고 말렸어요.' });
  if (lunch.book === 'open') entries.push({ title: '식재료 그림책', pictures: [
    { name: '달걀', picture: 'egg' }, { name: '당근', picture: 'carrot' },
  ] });
  if (lunch.outing === 'trail') entries.push({ title: '보리에게 인사하고 산책로의 마지막 깃발까지 걸었어요.' });
  if (lunch.outing === 'bench') entries.push({ title: '보리와 운동장 벤치에 앉았어요.' });
  return entries;
}
