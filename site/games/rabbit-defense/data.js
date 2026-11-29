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
    archer: { name: '토끼궁수', role: '빠른 물리 공격', color: '#9fdb9a', cost: 55, damage: 12, damageType: 'physical', delay: .58, range: 128, splash: 0, flight: 0, unlock: 1, description: '한 마리씩 빠르게 공격해 달리는 몬스터와 마법 저항이 있는 적을 막아요.' },
    cannon: { name: '토끼포병', role: '물리 · 범위 폭발', color: '#ffb87c', cost: 95, damage: 34, damageType: 'physical', delay: 1.5, range: 142, splash: 59, flight: .28, unlock: 3, description: '포물선을 그리는 도토리 포탄이 착탄하면 주변 몬스터에게 물리 피해를 줘요.' },
    mage: { name: '토끼마법사', role: '화염 · 범위 감속', color: '#ffab7b', cost: 140, damage: 34, damageType: 'magic', delay: 1.75, range: 160, splash: 91, flight: .22, slow: .66, unlock: 6, description: '불덩이가 터지며 넓은 범위에 마법 피해를 주고, 맞은 적을 1.4초 동안 느리게 해요.' },
    princess: { name: '토끼공주', role: '번개 · 범위 폭격', color: '#ffdf87', cost: 225, damage: 110, damageType: 'magic', delay: 1.25, range: 182, splash: 72, flight: 0, limit: 1, unlock: 10, description: '왕실 번개가 표적에 떨어지고 주변 몬스터에게도 번져요. 전장에 한 명만 배치할 수 있어요.' },
  };

  const enemies = {
    slime: { name: '젤리몹', hp: 49, speed: 67, reward: 4, breach: 1, size: 13, color: '#c197e8', tip: '떼로 몰려와요. 길이 꺾이는 곳에 포병을 두면 여러 마리를 맞힐 수 있어요.' },
    runner: { name: '바람몹', hp: 42, speed: 115, reward: 4, breach: 1, size: 11, color: '#f1b877', tip: '이동이 빨라요. 궁수의 사정거리가 긴 길을 덮도록 배치해 보세요.' },
    tank: { name: '바위몹', hp: 145, speed: 48, reward: 8, breach: 2, size: 16, color: '#8ad1bf', resistance: { physical: .4 }, tip: '물리 피해 40% 감소. 마법사의 화염과 공주의 번개가 효과적이에요.' },
    ward: { name: '수정몹', hp: 90, speed: 77, reward: 6, breach: 1, size: 14, color: '#73c9f3', resistance: { magic: .55 }, tip: '마법 피해 55% 감소. 궁수와 포병이 효과적이에요.' },
    healer: { name: '새싹몹', hp: 105, speed: 65, reward: 8, breach: 1, size: 15, color: '#afdf87', heal: { range: 68, delay: 1.8, fraction: .12 }, tip: '가까운 아군의 체력을 주기적으로 회복시켜요. 범위 공격을 겹쳐 회복 속도를 앞서세요.' },
    burrower: { name: '두더지몹', hp: 88, speed: 105, reward: 6, breach: 2, size: 13, color: '#e7ab83', slowResistance: .75, tip: '감속 효과가 75% 줄어요. 궁수를 두고 사정거리가 겹치게 배치해 보세요.' },
    boss: { name: '대장몹', hp: 610, speed: 42, reward: 24, breach: 4, size: 25, color: '#f09ca6', tip: '체력이 높고 성문 피해가 4예요. 여러 부대가 같은 구간을 공격하도록 배치하세요.' },
  };

  // Each group supplies one monster at a time in rotation. Bosses enter last.
  const waves = [
    ['숲길의 첫 소동', 1.05, { slime: 7 }],
    ['바람을 탄 발자국', .75, { slime: 7, runner: 6 }],
    ['도토리탄 준비', .49, { slime: 17 }],
    ['숲길 경주', .54, { runner: 17 }],
    ['첫 번째 대장', .62, { slime: 11, runner: 4, boss: 1 }],
    ['돌무더기가 움직여', .60, { slime: 10, tank: 6 }],
    ['수정이 반짝이는 밤', .48, { slime: 12, runner: 6, ward: 7 }],
    ['새싹의 지원군', .53, { tank: 8, runner: 7, healer: 5 }],
    ['땅굴이 열린 숲길', .46, { slime: 9, tank: 5, burrower: 10 }],
    ['왕실의 지원군', .50, { tank: 9, ward: 8, burrower: 6, boss: 1 }],
    ['젤리 행진', .29, { slime: 31, ward: 6, healer: 5 }],
    ['쏜살같은 무리', .33, { runner: 22, burrower: 13, healer: 5 }],
    ['바위 울타리', .44, { tank: 19, ward: 9, healer: 6 }],
    ['마법 숲의 혼전', .33, { slime: 13, ward: 14, tank: 9, burrower: 9 }],
    ['두 대장의 협공', .43, { tank: 12, burrower: 11, healer: 8, boss: 2 }],
    ['밤하늘의 물결', .29, { slime: 20, runner: 13, ward: 11, healer: 9 }],
    ['숲길을 가득 메운 바위', .34, { tank: 23, ward: 11, healer: 8 }],
    ['바람보다 빠르게', .28, { runner: 24, burrower: 18, ward: 10, boss: 1 }],
    ['성문 앞의 마지막 밤', .29, { slime: 11, runner: 10, tank: 12, ward: 10, healer: 9, burrower: 10, boss: 2 }],
    ['당근 왕국의 최후 방어', .32, { slime: 10, runner: 12, tank: 15, ward: 13, healer: 10, burrower: 12, boss: 3 }],
  ].map(([name, interval, groups], index) => ({
    name, interval, groups, number: index + 1, reward: 26 + (index + 1) * 3,
  }));

  globalThis.RabbitDefense = { board, route, pads, units, enemies, waves, startingCoins: 125, maxLives: 15 };
})();
