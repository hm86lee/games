const assert = require('node:assert/strict');
const { test } = require('node:test');

const courseModule = import('../site/games/cloud-kart/courses.mjs');
const raceModule = import('../site/games/cloud-kart/race.mjs');
const dt = 1 / 60;
const neutral = { steer: 0, gas: false, brake: false, drift: false, item: false };

function run(race, updateRace, steps, input = neutral) {
  for (let i = 0; i < steps; i++) updateRace(race, dt, input);
}

test('three original courses can be finished in both modes with fixed-step steering', async () => {
  const { courses, drivers, pointAt, clamp, LAPS } = await courseModule;
  const { createRace, raceOrder, updateRace, currentLap } = await raceModule;
  for (const course of courses) {
    for (const mode of ['race', 'trial']) {
      const simulate = () => {
        const race = createRace(course, drivers[0], mode, true);
        for (let i = 0; i < 3600 && race.phase !== 'finished'; i++) {
          const curve = pointAt(course, race.player.z + 45).curve;
          const steer = clamp(curve * .45 - race.player.lane * .8, -1, 1);
          updateRace(race, dt, { ...neutral, steer, item: Boolean(race.player.item) && i % 2 === 0 });
        }
        assert.equal(race.phase, 'finished', course.id + ' ' + mode);
        assert.equal(currentLap(race), LAPS);
        assert.equal(race.racers.length, mode === 'race' ? 6 : 1);
        assert.equal(race.player.z, course.length * LAPS);
        assert.ok(raceOrder(race).indexOf(race.player) >= 0);
        return race.player.finished;
      };
      assert.equal(simulate(), simulate());
    }
  }
});

test('boost pads, drift charge, held items and shields affect the race', async () => {
  const { courses, drivers } = await courseModule;
  const { createRace, updateRace } = await raceModule;
  const course = courses[0];
  const race = createRace(course, drivers[0], 'trial', true);
  const player = race.player;
  run(race, updateRace, 200);
  assert.equal(race.phase, 'running');

  const placeBefore = ({ at, lane }) => Object.assign(player, { z: at - 6, lane, turn: 0, speed: 630, boost: 0 });
  const box = race.boxes[1];
  placeBefore(box);
  updateRace(race, dt, neutral);
  assert.equal(player.item, 'gust');
  assert.ok(box.ready > race.time);
  updateRace(race, dt, { ...neutral, item: true });
  assert.equal(player.item, null);
  assert.ok(player.boost > 1);
  placeBefore(box);
  updateRace(race, dt, neutral);
  assert.equal(player.item, null);

  placeBefore(course.pads[0]);
  updateRace(race, dt, neutral);
  assert.equal(player.notice, '노면 부스트!');
  assert.ok(player.boost > .7);

  Object.assign(player, { z: 350, lane: -.65, turn: 0, boost: 0, speed: 670 });
  run(race, updateRace, 37, { ...neutral, steer: .35, drift: true });
  assert.ok(player.charge > .52);
  updateRace(race, dt, neutral);
  assert.ok(player.boost > .6);
  assert.equal(player.drift, 0);

  player.item = 'bubble';
  updateRace(race, dt, { ...neutral, item: true });
  assert.ok(player.shield > 5);
  const trap = { at: player.z + 5, lane: player.lane, owner: {}, until: race.time + 1 };
  race.wakes.push(trap);
  updateRace(race, dt, neutral);
  assert.equal(player.shield, 0);
  assert.equal(player.slow, 0);
  assert.equal(trap.until, 0);

  player.item = 'wake';
  updateRace(race, dt, { ...neutral, item: true });
  assert.equal(player.item, null);
  assert.ok(race.wakes.some((wake) => wake.owner === player));
});
