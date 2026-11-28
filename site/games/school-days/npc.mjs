import { friendPose, playFriendPose } from './friends.mjs';
import { recessBoriPose } from './lunch.mjs';

const reactions = {
  daon: {
    met: (world) => world.greeted,
    finished: (world) => world.recess === 'complete',
    after: '첫 학교 일과를 마쳤구나. 몽이가 찾은 것들을 일기에서 보자꾸나.',
    revisit: '또 왔구나, 몽이야! 오늘은 교실에서 무엇을 살펴볼까?',
  },
  yeoul: {
    met: (world) => world.libraryStamped,
    finished: (world) => world.libraryStamped,
    first: '안녕, 몽이야. 마음에 드는 그림책이 있으면 대출대로 가져오렴.',
    after: '그림책을 빌렸구나. 다음에 읽고 싶은 책도 골라 보렴.',
    revisit: '또 만나서 반가워! 오늘의 추천 책은 선반 카드에 있단다.',
  },
  haesol: {
    met: (world) => world.lunch?.meals.some(({ state, asked }) => asked ||
      ['hand', 'table', 'seated', 'finished', 'packed', 'returned'].includes(state)) ||
      ['asked', 'found'].includes(world.restroom?.sinkSign),
    finished: (world) => world.stickers.includes('SD2'),
    first: '어서 오렴, 몽이야. 이곳은 함께 밥을 먹는 급식실이란다.',
    after: '두 번의 점심을 잘 마쳤구나. 식판도 스스로 반납했네!',
    revisit: '반가워, 몽이야! 저쪽 카드에서 제철 채소를 살펴봐도 좋단다.',
  },
  danchu: {
    met: (world) => Boolean(world.friends && world.friends.hello !== 'ready'),
    finished: (world) => world.friends?.hello === 'done',
    first: '안녕, 몽이야! 나는 단추야. 동물 그림책을 좋아해.',
    after: '같이 동물 그림책을 찾으러 가서 즐거웠어!',
    revisit: '몽이야, 또 만났네! 어떤 동물 이야기가 좋아?',
  },
  gureum: {
    met: (world) => Boolean(world.friends && world.friends.reading !== 'ready'),
    finished: (world) => world.friends?.reading === 'done',
    first: '안녕, 몽이야. 나는 구름이야. 여기서 책을 읽는 게 좋아.',
    after: '나란히 앉아 그림책을 읽으니까 더 재미있었어.',
    revisit: '또 만났네, 몽이야! 오늘은 어떤 그림이 눈에 들어왔어?',
  },
  bori: {
    met: (world) => world.recess !== 'ready' || Boolean(world.lunch && world.lunch.outing !== 'ready'),
    finished: (world) => ['stood', 'returned', 'complete'].includes(world.recess),
    first: '안녕, 몽이야! 나는 보리야. 쉬는 시간에는 여기서 놀아.',
    after: '몽이랑 벤치에 앉아서 쉬는 시간이 즐거웠어!',
    revisit: '또 왔네, 몽이야! 운동장에 빨간 깃발이 보이니?',
  },
  narae: {
    met: (world) => world.discoveries.includes('nurse'),
    finished: (world) => world.discoveries.some((id) => ['restBench', 'heightChart'].includes(id)),
    first: '안녕, 몽이야! 쉬고 싶거나 도움이 필요하면 언제든 말해 줘.',
    after: '양호실을 둘러봤구나. 필요할 때 벤치에서 잠깐 쉬어도 좋아.',
    revisit: '다시 왔구나, 몽이야! 오늘은 어떻게 지내고 있니?',
  },
};

const chat = (npc, id, room, name, range, routine, point) => ({ npc, id, room, name, range, routine, point });
const friendshipChats = [
  chat('danchu', 'chatDanchuLunch', 'cafeteria', '단추', 0.9, ['eatDanchu'], () => [-3.58, 2.3]),
  chat('gureum', 'chatGureumYard', 'playground', '구름', 0.9, ['playGureum'], (world) => playFriendPose(world.friends, 'chalk').point),
  chat('bori', 'chatBoriHall', 'hall', '보리', 0.9, ['hallBori'], (world) => friendPose(world, 'sign').point),
];
export const npcTargets = [
  chat('daon', 'chatDaon', 'classroom', '다온 선생님', 1.32, ['daon', 'restroomHelp', 'friendIntro'], () => [0, -3.7]),
  chat('yeoul', 'chatYeoul', 'library', '여울 선생님', 1.28, ['loan'], () => [1.8, -1.1]),
  chat('haesol', 'chatHaesol', 'cafeteria', '해솔 선생님', 0.94, ['serve'], () => [-1.6, -0.78]),
  chat('danchu', 'chatDanchu', 'classroom', '단추', 0.9, ['friendHello'], (world) =>
    world.friends ? friendPose(world, 'intro').point : [-3.94, -2]),
  chat('gureum', 'chatGureum', 'library', '구름', 0.9, ['readGureum'], (world) =>
    world.friends ? friendPose(world, 'reader').point : [-3.4, -1.59]),
  chat('bori', 'chatBori', 'playground', '보리', 0.95, ['restroomBori', 'boriHelp', 'playBori'], (world) =>
    world.friends ? playFriendPose(world.friends, 'ball').point : recessBoriPose(world).point),
  ...friendshipChats.map((target) => ({ ...target, requiresFriends: true })),
];

export function npcReaction(world, npc) {
  const lines = reactions[npc];
  const prior = world.npcChats[npc];
  const next = !prior && !lines.met(world) ? 'first' :
    prior !== 'after' && lines.finished(world) ? 'after' : 'revisit';
  const changed = next !== 'revisit';
  if (changed) world.npcChats[npc] = next === 'first' ? 'met' : 'after';
  return { message: lines[next], changed };
}

export function validNpcChats(chats) {
  return Boolean(chats) && Object.getPrototypeOf(chats) === Object.prototype &&
    Object.entries(chats).every(([npc, state]) => Object.hasOwn(reactions, npc) && ['met', 'after'].includes(state));
}
