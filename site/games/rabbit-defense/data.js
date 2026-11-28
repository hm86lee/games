(() => {
  'use strict';

  const board = { width: 900, height: 520 };
  const route = [
    [-35, 164], [172, 164], [172, 368], [377, 368], [377, 150],
    [598, 150], [598, 365], [746, 365], [746, 257], [860, 257],
  ];
  const pads = [
    [108, 88], [249, 106], [254, 241], [95, 308], [269, 443], [452, 420],
    [468, 231], [508, 76], [670, 98], [674, 283], [673, 434], [811, 177],
  ];

  const units = {
    archer: { name: '토끼궁수', role: '빠른 단일 공격', icon: '↗', color: '#9fdb9a', cost: 55, damage: 12, delay: .58, range: 128, splash: 0, unlock: 1, description: '한 마리씩 빠르게 공격해 달리는 몬스터를 막아요.' },
    cannon: { name: '토끼포병', role: '작은 범위 공격', icon: '✹', color: '#ffb87c', cost: 95, damage: 34, delay: 1.5, range: 142, splash: 59, unlock: 3, description: '도토리탄이 터지면서 가까이 모인 몬스터를 함께 공격해요.' },
    mage: { name: '토끼마법사', role: '넓은 범위 · 감속', icon: '✧', color: '#d7b8ff', cost: 140, damage: 34, delay: 1.75, range: 160, splash: 91, slow: .66, unlock: 6, description: '넓은 별빛 마법으로 몬스터 무리를 1.4초 동안 느리게 만들어요.' },
    princess: { name: '토끼공주', role: '최강의 왕실 공격', icon: '♛', color: '#ffdf87', cost: 225, damage: 110, delay: 1.25, range: 182, splash: 72, limit: 1, unlock: 10, description: '높은 위력과 긴 사정거리를 지녔어요. 전장에 한 명만 배치할 수 있어요.' },
  };

  const enemies = {
    slime: { name: '젤리몹', hp: 49, speed: 67, reward: 5, breach: 1, color: '#c197e8' },
    runner: { name: '바람몹', hp: 39, speed: 111, reward: 5, breach: 1, color: '#f1b877' },
    tank: { name: '바위몹', hp: 160, speed: 46, reward: 9, breach: 2, color: '#8ad1bf' },
    boss: { name: '대장몹', hp: 555, speed: 39, reward: 26, breach: 4, color: '#f09ca6' },
  };

  // Each group supplies one monster at a time in rotation. Bosses enter last.
  const waves = [
    ['숲길의 첫 소동', 1.05, { slime: 7 }],
    ['바람을 탄 발자국', .87, { slime: 7, runner: 4 }],
    ['도토리탄 준비', .57, { slime: 14 }],
    ['숲길 경주', .63, { runner: 14 }],
    ['첫 번째 대장', .74, { slime: 10, boss: 1 }],
    ['돌무더기가 움직여', .69, { slime: 10, tank: 4 }],
    ['별빛이 필요한 밤', .43, { slime: 14, runner: 8 }],
    ['무거운 발걸음', .67, { tank: 9, runner: 5 }],
    ['숲길 굽이의 소란', .48, { slime: 11, runner: 8, tank: 4 }],
    ['왕실의 지원군', .58, { runner: 12, tank: 6, boss: 1 }],
    ['젤리 행진', .34, { slime: 28, tank: 4 }],
    ['쏜살같은 무리', .37, { runner: 26, tank: 5 }],
    ['바위 울타리', .49, { tank: 16, slime: 9 }],
    ['마법 숲의 혼전', .38, { slime: 14, runner: 13, tank: 8 }],
    ['두 대장의 협공', .49, { runner: 13, tank: 10, boss: 2 }],
    ['밤하늘의 물결', .31, { slime: 22, runner: 13, tank: 9 }],
    ['숲길을 가득 메운 바위', .38, { tank: 22, runner: 13 }],
    ['바람보다 빠르게', .32, { runner: 31, tank: 11, boss: 1 }],
    ['성문 앞의 마지막 밤', .34, { slime: 15, runner: 16, tank: 14, boss: 2 }],
    ['당근 왕국의 최후 방어', .38, { slime: 13, runner: 18, tank: 17, boss: 3 }],
  ].map(([name, interval, groups], index) => ({
    name, interval, groups, number: index + 1, reward: 26 + (index + 1) * 4,
  }));

  globalThis.RabbitDefense = { board, route, pads, units, enemies, waves, startingCoins: 125, maxLives: 15 };
})();
