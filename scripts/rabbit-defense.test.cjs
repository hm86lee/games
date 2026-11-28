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

test('the mage reaches a wider group than the cannon and slows enemies', () => {
  const game = loadGame();
  for (const kind of ['archer', 'cannon', 'mage']) {
    const run = game.openRun();
    run.wave = 6;
    run.coins = 500;
    assert.equal(game.place(run, 0, kind), true);
    assert.equal(game.startWave(run), true);

    const [near, far] = [70, 145].map((x) => ({
      kind: 'slime', x, y: 164, distance: x + 35, hp: 100, maxHp: 100, slow: 1, slowFor: 0,
    }));
    run.enemies.push(near, far);
    game.tick(run, 1 / 60);
    assert.ok(far.hp < 100, 'targets the monster closer to the gate');
    assert.equal(near.hp < 100, kind === 'mage');
    assert.equal(near.slowFor > 0, kind === 'mage');
  }
  assert.ok(game.units.princess.damage > game.units.mage.damage);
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

test('a campaign using all four unit types can clear all twenty waves', () => {
  const game = loadGame();
  const run = game.openRun();
  const place = 'place';
  const upgrade = 'upgrade';
  const plans = [
    [[place, 2, 'archer'], [place, 6, 'archer']],
    [[upgrade, 2]],
    [[place, 4, 'cannon']],
    [[upgrade, 4], [upgrade, 6]],
    [[upgrade, 2]],
    [[place, 9, 'mage']],
    [[upgrade, 9], [upgrade, 4]],
    [[place, 0, 'cannon']],
    [[place, 7, 'mage']],
    [[place, 8, 'princess']],
    [[upgrade, 8]],
    [[upgrade, 8]],
    [[place, 11, 'archer'], [upgrade, 11], [upgrade, 11]],
    [[place, 10, 'mage'], [upgrade, 10]],
    [[upgrade, 10], [upgrade, 9]],
    [[place, 5, 'cannon'], [upgrade, 5]],
    [[upgrade, 5], [upgrade, 7], [upgrade, 6]],
    [[place, 3, 'mage'], [upgrade, 3], [upgrade, 3]],
    [[upgrade, 0], [place, 1, 'cannon'], [upgrade, 1]],
    [[upgrade, 1]],
  ];

  assert.equal(game.waves.length, 20);
  for (const [index, plan] of plans.entries()) {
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
  assert.equal(game.startWave(run), false);
});
