(() => {
  'use strict';

  const game = globalThis.RabbitDefense;
  const { route, pads, units, enemies, waves, maxLives, startingCoins } = game;
  const attackEffectDuration = .34;
  const segments = [];
  let routeLength = 0;

  for (let index = 1; index < route.length; index++) {
    const [x, y] = route[index - 1];
    const [endX, endY] = route[index];
    const dx = endX - x;
    const dy = endY - y;
    const length = Math.hypot(dx, dy);
    segments.push({ x, y, dx, dy, length, start: routeLength });
    routeLength += length;
  }

  function pointAt(distance) {
    const segment = segments.findLast((part) => part.start <= distance) ?? segments[0];
    const progress = Math.min(1, Math.max(0, (distance - segment.start) / segment.length));
    return { x: segment.x + segment.dx * progress, y: segment.y + segment.dy * progress };
  }

  function inRange(x, y, target, range) {
    return (target.x - x) ** 2 + (target.y - y) ** 2 <= range ** 2;
  }

  function waveQueue(groups) {
    const counts = Object.entries(groups).filter(([kind]) => kind !== 'boss');
    const queue = [];
    while (counts.some(([, count]) => count > 0)) {
      for (const group of counts) {
        if (group[1] > 0) {
          queue.push(group[0]);
          group[1]--;
        }
      }
    }
    return queue.concat(Array(groups.boss ?? 0).fill('boss'));
  }

  function openRun(checkpoint) {
    return {
      phase: 'ready',
      wave: checkpoint?.wave ?? 1,
      lives: checkpoint?.lives ?? maxLives,
      coins: checkpoint?.coins ?? startingCoins,
      towers: Array.from({ length: pads.length }, (_, index) => {
        const tower = checkpoint?.towers[index];
        return tower ? { ...tower, cooldown: 0 } : null;
      }),
      enemies: [],
      effects: [],
      queue: [],
      spawned: 0,
      untilSpawn: 0,
    };
  }

  function stats(kind, level) {
    const base = units[kind];
    return {
      damage: Math.round(base.damage * [1, 1.58, 2.35][level - 1]),
      range: base.range + (level - 1) * 12,
      delay: base.delay * [1, .94, .87][level - 1],
      upgrade: level < 3 ? Math.ceil(base.cost * (level === 1 ? .7 : 1.1)) : null,
      splash: base.splash ? base.splash + (level - 1) * 5 : 0,
    };
  }

  function canEdit(run) {
    return run.phase === 'ready' || run.phase === 'active';
  }

  function place(run, pad, kind) {
    const unit = Object.hasOwn(units, kind) ? units[kind] : null;
    if (!canEdit(run) || !unit || !pads[pad] || run.towers[pad] || run.wave < unit.unlock || run.coins < unit.cost) return false;
    if (unit.limit && run.towers.filter((tower) => tower?.kind === kind).length >= unit.limit) return false;
    run.coins -= unit.cost;
    run.towers[pad] = { kind, level: 1, cooldown: 0 };
    return true;
  }

  function upgrade(run, pad) {
    const tower = run.towers[pad];
    if (!canEdit(run) || !tower) return false;
    const price = stats(tower.kind, tower.level).upgrade;
    if (price === null || run.coins < price) return false;
    run.coins -= price;
    tower.level++;
    return true;
  }

  function refund(tower) {
    let invested = units[tower.kind].cost;
    for (let level = 1; level < tower.level; level++) invested += stats(tower.kind, level).upgrade;
    return Math.floor(invested * .65);
  }

  function canSell(run, pad) {
    const tower = run.towers[pad];
    if (!canEdit(run) || !tower) return false;
    return run.coins + refund(tower) >= units.archer.cost || run.towers.filter(Boolean).length > 1;
  }

  function sell(run, pad) {
    if (!canSell(run, pad)) return false;
    const tower = run.towers[pad];
    run.coins += refund(tower);
    run.towers[pad] = null;
    return true;
  }

  function startWave(run) {
    if (run.phase !== 'ready' || !run.towers.some(Boolean)) return false;
    run.queue = waveQueue(waves[run.wave - 1].groups);
    run.spawned = 0;
    run.untilSpawn = .65;
    run.phase = 'active';
    return true;
  }

  function spawn(run, kind) {
    const type = enemies[kind];
    const scaling = 1 + (run.wave - 1) * .074 + Math.max(0, run.wave - 10) ** 2 * .023;
    const hp = Math.round(type.hp * scaling);
    run.enemies.push({ kind, ...pointAt(0), hp, maxHp: hp, distance: 0, slow: 1, slowFor: 0 });
  }

  function attack(run, tower, pad, elapsed) {
    tower.cooldown = Math.max(0, tower.cooldown - elapsed);
    if (tower.cooldown > 0) return;
    const [x, y] = pads[pad];
    const { damage, range, splash, delay } = stats(tower.kind, tower.level);
    let target;
    for (const enemy of run.enemies) {
      if (enemy.hp > 0 && inRange(x, y, enemy, range) && (!target || target.distance < enemy.distance)) target = enemy;
    }
    if (!target) return;
    const unit = units[tower.kind];
    for (const enemy of splash ? run.enemies : [target]) {
      if (enemy.hp <= 0 || (splash && !inRange(target.x, target.y, enemy, splash))) continue;
      enemy.hp -= damage;
      if (unit.slow) {
        enemy.slow = unit.slow;
        enemy.slowFor = 1.4;
      }
      if (enemy.hp <= 0) run.coins += enemies[enemy.kind].reward;
    }
    run.effects.push({ kind: tower.kind, x, y, targetX: target.x, targetY: target.y, color: unit.color, splash, time: attackEffectDuration });
    tower.cooldown = delay;
  }

  function tick(run, elapsed) {
    if (run.phase !== 'active' || elapsed <= 0) return;
    const wave = waves[run.wave - 1];
    run.untilSpawn -= elapsed;
    while (run.untilSpawn <= 0 && run.spawned < run.queue.length) {
      spawn(run, run.queue[run.spawned++]);
      run.untilSpawn += wave.interval;
    }

    for (const enemy of run.enemies) {
      enemy.slowFor = Math.max(0, enemy.slowFor - elapsed);
      const speed = enemies[enemy.kind].speed * (enemy.slowFor > 0 ? enemy.slow : 1);
      enemy.distance += speed * elapsed;
      if (enemy.distance >= routeLength) {
        run.lives = Math.max(0, run.lives - enemies[enemy.kind].breach);
      } else {
        Object.assign(enemy, pointAt(enemy.distance));
      }
    }
    run.enemies = run.enemies.filter((enemy) => enemy.distance < routeLength);
    if (run.lives === 0) {
      run.phase = 'lost';
      run.effects = [];
      return;
    }

    for (const effect of run.effects) effect.time -= elapsed;
    run.effects = run.effects.filter((effect) => effect.time > 0);
    run.towers.forEach((tower, pad) => { if (tower) attack(run, tower, pad, elapsed); });
    run.enemies = run.enemies.filter((enemy) => enemy.hp > 0);

    if (run.spawned === run.queue.length && run.enemies.length === 0) {
      run.coins += wave.reward;
      run.effects = [];
      if (run.wave === waves.length) {
        run.phase = 'won';
      } else {
        run.wave++;
        run.phase = 'ready';
        run.towers.forEach((tower) => { if (tower) tower.cooldown = 0; });
      }
    }
  }

  function snapshot(run) {
    return {
      wave: run.wave,
      lives: run.lives,
      coins: run.coins,
      towers: run.towers.map((tower) => tower ? { kind: tower.kind, level: tower.level } : null),
    };
  }

  function validCheckpoint(checkpoint) {
    if (!checkpoint || !integerBetween(checkpoint.wave, 1, waves.length)
      || !integerBetween(checkpoint.lives, 1, maxLives) || !integerBetween(checkpoint.coins, 0, 100000)
      || !Array.isArray(checkpoint.towers) || checkpoint.towers.length !== pads.length) return false;
    const validTowers = checkpoint.towers.every((tower) => tower === null || (
      tower && Object.hasOwn(units, tower.kind) && integerBetween(tower.level, 1, 3)
      && units[tower.kind].unlock <= checkpoint.wave
    ));
    return validTowers && checkpoint.towers.filter((tower) => tower?.kind === 'princess').length <= units.princess.limit
      && (checkpoint.coins >= units.archer.cost || checkpoint.towers.some(Boolean));
  }

  function integerBetween(value, min, max) {
    return Number.isInteger(value) && value >= min && value <= max;
  }

  Object.assign(game, {
    openRun, stats, canEdit, place, upgrade, refund, canSell, sell, startWave, tick, snapshot, validCheckpoint, attackEffectDuration,
  });
})();
