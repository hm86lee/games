const assert = require('node:assert/strict');
const { readFileSync } = require('node:fs');
const { resolve } = require('node:path');
const { test } = require('node:test');
const { createContext, runInContext } = require('node:vm');

function loadGame() {
  const context = createContext();
  for (const file of ['data.js', 'engine.js']) {
    const filename = resolve(__dirname, '../site/games/rabbit-defense', file);
    runInContext(readFileSync(filename, 'utf8'), context, { filename });
  }
  return context.RabbitDefense;
}

function playWave(game, run) {
  assert.equal(game.startWave(run), true);
  for (let step = 0; run.phase === 'active' && step < 120 * 60; step++) {
    game.tick(run, 1 / 60);
  }
  assert.notEqual(run.phase, 'active', 'the wave should terminate in two minutes');
}

function monster(kind, x, hp = 100) {
  return { kind, x, y: 164, distance: x + 35, hp, maxHp: 100, slow: 1, slowFor: 0 };
}

function tick(game, run, steps = 1) {
  for (let step = 0; step < steps; step++) game.tick(run, 1 / 60);
}

test('placement, upgrades and refunds preserve the carrot budget', () => {
  const game = loadGame();
  const run = game.openRun();
  assert.equal(game.startWave(run), false);
  assert.equal(game.place(run, 0, 'cannon'), false);
  assert.equal(game.place(run, -1, 'archer'), false);
  assert.equal(run.coins, 125);
  assert.equal(game.place(run, 0, 'archer'), true);
  assert.equal(game.place(run, 0, 'archer'), false);
  assert.equal(game.upgrade(run, 0), true);
  assert.equal(run.coins, 31);
  assert.equal(game.upgrade(run, 0), false);
  assert.equal(game.refund(run.towers[0]), 61);
  assert.equal(game.sell(run, 0), true);
  assert.equal(run.coins, 92);
  assert.equal(game.place(run, 0, 'archer'), true);
  run.coins = 0;
  assert.equal(game.sell(run, 0), false, 'the last affordable defense stays in place');
  run.wave = 10;
  run.coins = 500;
  assert.equal(game.place(run, 1, 'princess'), true);
  assert.equal(game.place(run, 2, 'princess'), false);
  assert.equal(game.upgrade(run, 1), true);
  assert.equal(game.upgrade(run, 1), false);
  run.coins = 500;
  assert.equal(game.upgrade(run, 1), true);
  assert.equal(game.upgrade(run, 1), false);
});

test('projectiles apply damage on impact, and flames and lightning hit nearby targets', () => {
  const game = loadGame();
  for (const kind of ['archer', 'cannon', 'mage', 'princess']) {
    const run = game.openRun();
    run.wave = 10;
    run.coins = 500;
    assert.equal(game.place(run, 0, kind), true);
    assert.equal(game.startWave(run), true);

    const [outer, inner, front] = [70, 100, 145].map((x) => monster('slime', x));
    run.enemies.push(outer, inner, front);
    tick(game, run);
    const shot = run.effects[0];
    assert.equal(shot.targetX, front.x, 'targets the monster closer to the gate');
    if (game.units[kind].flight) {
      assert.equal(shot.target, front);
      assert.equal(front.hp, 100, 'the shot is still in flight');
      tick(game, run, Math.ceil(game.units[kind].flight * 60));
      assert.equal(shot.targetX, front.x, 'tracks the moving target to impact');
    }
    assert.equal(shot.target, null);
    assert.equal(front.hp, 100 - game.units[kind].damage);
    assert.equal(inner.hp < 100, kind !== 'archer');
    assert.equal(outer.hp < 100, kind === 'mage');
    assert.equal(inner.slowFor > 0, kind === 'mage');
    if (kind === 'princess') assert.equal(shot.hits.length, 2);
  }
  assert.ok(game.units.princess.damage > game.units.mage.damage);
});

test('armor, magic resistance and slow resistance change each match-up', () => {
  const game = loadGame();
  for (const kind of ['cannon', 'mage']) {
    const run = game.openRun();
    run.wave = 9;
    run.coins = 500;
    game.place(run, 0, kind);
    game.startWave(run);
    const armor = monster('tank', 135);
    const ward = monster('ward', 135);
    const burrower = monster('burrower', 135);
    run.enemies.push(armor, ward, burrower);
    tick(game, run, 18);
    assert.equal(100 - armor.hp, kind === 'cannon' ? 20 : 34);
    assert.equal(100 - ward.hp, kind === 'mage' ? 15 : 34);
    assert.equal(burrower.slow, kind === 'mage' ? .915 : 1);
  }
});

test('a healer helps nearby living allies and caps healing at their maximum health', () => {
  const game = loadGame();
  const run = game.openRun();
  game.place(run, 11, 'archer');
  game.startWave(run);
  const healer = { ...monster('healer', 100, 60), healIn: 0 };
  const close = monster('slime', 110, 95);
  const distant = monster('slime', 10, 40);
  const defeated = monster('slime', 100, 0);
  run.enemies.push(healer, close, distant, defeated);
  tick(game, run);
  assert.equal(close.hp, 100);
  assert.equal(healer.hp, 60);
  assert.equal(distant.hp, 40);
  assert.equal(defeated.hp, 0);
  assert.equal(run.effects[0].kind, 'heal');
  assert.equal(run.effects[0].hits.length, 1);
});

test('two projectiles aimed at the same enemy grant the reward only once', () => {
  const game = loadGame();
  const run = game.openRun();
  run.wave = 3;
  run.coins = 500;
  game.place(run, 0, 'cannon');
  game.place(run, 1, 'cannon');
  game.startWave(run);
  const target = monster('slime', 155, 20);
  const coins = run.coins;
  run.enemies.push(target);
  tick(game, run, 19);
  assert.equal(run.effects.length, 2);
  assert.equal(run.enemies.length, 0);
  assert.equal(run.coins - coins, game.enemies.slime.reward);
});

test('a loss restores the pre-wave resources and towers without combat state', () => {
  const game = loadGame();
  const run = game.openRun();
  run.wave = 20;
  assert.equal(game.place(run, 11, 'archer'), true);
  const checkpoint = game.snapshot(run);
  assert.equal(game.validCheckpoint(checkpoint), true);
  assert.equal(game.validCheckpoint({ ...checkpoint, lives: 0 }), false);
  playWave(game, run);
  assert.equal(run.phase, 'lost');
  assert.equal(run.lives, 0);
  assert.equal(run.wave, 20);

  const retry = game.openRun(checkpoint);
  assert.deepEqual(game.snapshot(retry), checkpoint);
  assert.equal(retry.phase, 'ready');
  assert.equal(retry.enemies.length, 0);
  assert.equal(retry.towers[11].cooldown, 0);
});

function playCampaign(planByWave, expectedLives) {
  const game = loadGame();
  const run = game.openRun();
  assert.equal(game.waves.length, 20);
  for (const [index, plan] of planByWave.entries()) {
    const wave = index + 1;
    assert.equal(run.wave, wave);
    assert.equal(game.waves[index].number, wave);
    for (const [action, pad, kind] of plan) {
      assert.equal(game[action](run, pad, kind), true, `wave ${wave}, ${action} at pad ${pad}`);
    }
    playWave(game, run);
    assert.equal(run.phase, wave === 20 ? 'won' : 'ready', `wave ${wave}`);
    assert.ok(run.lives > 0, `wave ${wave}`);
  }
  assert.equal(run.lives, expectedLives);
  assert.equal(game.startWave(run), false);
}

test('two mixed defenses can clear all twenty waves with different placements and timing', () => {
  const place = 'place';
  const upgrade = 'upgrade';
  const centralDefense = [
    [[place, 2, 'archer'], [place, 6, 'archer']],
    [[upgrade, 2]],
    [[place, 4, 'cannon']],
    [[upgrade, 6], [upgrade, 4]],
    [[place, 11, 'archer']],
    [[place, 9, 'mage'], [upgrade, 11]],
    [[place, 0, 'cannon']],
    [[place, 7, 'mage'], [upgrade, 0]],
    [],
    [[place, 8, 'princess'], [upgrade, 9]],
    [[place, 10, 'mage'], [place, 5, 'cannon']],
    [[place, 3, 'mage'], [place, 1, 'cannon'], [upgrade, 5]],
    [[upgrade, 7], [upgrade, 8]],
    [[upgrade, 10], [upgrade, 3], [upgrade, 1], [upgrade, 2]],
    [[upgrade, 6], [upgrade, 4], [upgrade, 9]],
    [[upgrade, 0], [upgrade, 7], [upgrade, 11]],
    [[upgrade, 8], [upgrade, 5]],
    [[upgrade, 10], [upgrade, 3], [upgrade, 1]],
    [],
    [],
  ];
  const entranceDefense = [
    [[place, 0, 'archer'], [place, 2, 'archer']],
    [[upgrade, 0]],
    [[place, 4, 'cannon']],
    [[place, 11, 'archer'], [upgrade, 2]],
    [[place, 7, 'cannon']],
    [[upgrade, 4], [upgrade, 11]],
    [[place, 6, 'mage']],
    [[place, 1, 'cannon'], [upgrade, 7]],
    [[place, 8, 'mage'], [upgrade, 0]],
    [[upgrade, 6], [upgrade, 1]],
    [[place, 9, 'princess']],
    [[place, 5, 'cannon'], [place, 10, 'mage'], [upgrade, 2]],
    [[place, 3, 'mage'], [upgrade, 8]],
    [[upgrade, 9], [upgrade, 5], [upgrade, 10]],
    [[upgrade, 3], [upgrade, 4], [upgrade, 6]],
    [[upgrade, 11], [upgrade, 7], [upgrade, 1]],
    [[upgrade, 9], [upgrade, 8]],
    [[upgrade, 5], [upgrade, 10]],
    [[upgrade, 3]],
    [],
  ];
  playCampaign(centralDefense, 12);
  playCampaign(entranceDefense, 8);
});
