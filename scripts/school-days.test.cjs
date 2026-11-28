const { before, test } = require('node:test');
const assert = require('node:assert/strict');
const { stat } = require('node:fs/promises');
const { join } = require('node:path');

let worldRules;
let saves;
before(async () => {
  [worldRules, saves] = await Promise.all([
    import('../site/games/school-days/world.mjs'),
    import('../site/games/school-days/save.mjs'),
  ]);
});

test('every spoken school line has a bundled clip', async () => {
  const [{ dialogue }, { lunchDialogue }, { voiceClips }] = await Promise.all([
    import('../site/games/school-days/dialogue.mjs'),
    import('../site/games/school-days/lunch.mjs'),
    import('../site/games/school-days/voice-clips.mjs'),
  ]);
  assert.deepEqual(Object.keys(voiceClips).sort(), [...Object.values(dialogue), ...lunchDialogue.flatMap(Object.values)].sort());
  const tracks = new Set();
  for (const [track, offset, duration] of Object.values(voiceClips)) {
    assert.ok(Number.isFinite(offset) && offset >= 0 && Number.isFinite(duration) && duration > 0);
    tracks.add(track);
  }
  await Promise.all([...tracks].map(async (track) => {
    const file = await stat(join(__dirname, '../site/games/school-days/voices', `${track}.mp3`));
    assert.ok(file.isFile() && file.size > 0, track);
  }));
});

function walk(world, x, z, ticks) {
  for (let i = 0; i < ticks; i += 1) {
    const effect = worldRules.move(world, x, z);
    if (effect) return effect;
  }
}

function approach(world, id, dx = 0, dz = 0) {
  const { room, point } = worldRules.targets.find((target) => target.id === id);
  const [x, z] = typeof point === 'function' ? point(world) : point;
  Object.assign(world.player, { room, x: x + dx, z: z + dz });
  return worldRules.interact(world, id);
}

test('classroom collision is fixed-step and blocks interaction beyond furniture', () => {
  const { createWorld, interact, itemPosition, nearby, props, SPEED, STEP } = worldRules;
  const world = createWorld();
  assert.equal(interact(world, 'daon'), null);
  walk(world, 0, -1, 160);
  assert.ok(world.player.z > 0.929 && world.player.z < 1);
  assert.equal(world.player.moving, false);
  walk(world, 0, 1, 170);
  assert.equal(world.player.room, 'classroom');
  assert.ok(world.player.z > 5.9 && world.player.z <= 6);
  walk(world, 0, -1, 18);
  walk(world, 1, 0, 180);
  assert.ok(world.player.x > 5 && world.player.x < 5.1);

  approach(world, 'daon');
  Object.assign(world.player, { x: -2.55, z: 3.45 });
  assert.ok(4.69 - world.player.z < 1.28);
  assert.ok(!nearby(world).some((target) => target.id === 'bag'));
  assert.equal(interact(world, 'bag'), null);
  assert.deepEqual(itemPosition(world, 'bag'), props.bag.start);
  approach(world, 'bag', 0, 0.12);
  const before = itemPosition(world, 'bag');
  walk(world, 1, 0, 6);
  const after = itemPosition(world, 'bag');
  assert.notDeepEqual(after, before);
  const start = { ...world.player };
  walk(world, 1, -1, 1);
  assert.ok(Math.abs(Math.hypot(world.player.x - start.x, world.player.z - start.z) - SPEED * STEP) < 1e-9);
  approach(world, 'wrongDesk');
  assert.equal(world.items.bag, 'hand');
  approach(world, 'desk');
  assert.deepEqual(itemPosition(world, 'bag'), props.bag.destination);
  assert.equal(interact(world, 'desk'), null);
});

test('directions through doors, prop destinations and NPC actions drive first-day milestones', () => {
  const { createWorld, interact, itemPosition, objective, props, routeTarget, targets, tickWorld } = worldRules;
  const world = createWorld();
  for (const id of ['daon', 'bag', 'desk']) assert.ok(approach(world, id));
  const originalPlayer = { ...world.player };
  const library = targets.find(({ id }) => id === 'book');
  assert.equal(routeTarget('classroom', library).id, 'door-hall');
  assert.equal(routeTarget('hall', library).id, 'door-library');
  assert.deepEqual(world.player, originalPlayer);

  Object.assign(world.player, { x: 3.8, z: 5.25 });
  walk(world, 0, 1, 80);
  assert.equal(world.player.room, 'classroom');
  Object.assign(world.player, { x: 0, z: 5.25 });
  assert.deepEqual(walk(world, 0, 1, 20), { entered: 'hall' });
  assert.equal(world.player.x, -4);
  walk(world, 1, 0, 63);
  assert.deepEqual(walk(world, 0, -1, 20), { entered: 'library' });
  assert.equal(interact(world, 'loan'), null);
  approach(world, 'book');
  assert.equal(world.items.book, 'hand');
  assert.equal(approach(world, 'tray'), null);
  assert.equal(world.items.tray, 'start');
  approach(world, 'loan');
  assert.equal(world.libraryStamped, true);
  assert.deepEqual(itemPosition(world, 'book'), props.book.destination);
  approach(world, 'tray');
  approach(world, 'return');
  assert.deepEqual(itemPosition(world, 'tray'), props.tray.destination);
  assert.ok(approach(world, 'sign'));
  assert.equal(world.restroomRead, true);

  approach(world, 'bench');
  assert.equal(world.recess, 'seated');
  walk(world, 0, -1, 70);
  assert.equal(world.player.z, 0.02);
  for (let i = 0; i < 100; i += 1) tickWorld(world);
  assert.equal(world.recess, 'bell');
  approach(world, 'bench');
  assert.equal(world.recess, 'stood');
  approach(world, 'daon');
  assert.deepEqual(world.stickers, []);
  Object.assign(world.player, { room: 'hall', x: -4, z: -2.44 });
  assert.deepEqual(walk(world, 0, -1, 20), { entered: 'classroom' });
  approach(world, 'daon');
  Object.assign(world.player, { room: 'hall', x: -4, z: -2.44 });
  walk(world, 0, -1, 20);
  approach(world, 'daon');
  assert.deepEqual(world.stickers, ['SD1']);
  assert.equal(objective(world).target, 'exit');
});

test('a checkpoint restores one held prop and rejects inconsistent or unsupported states', () => {
  const { createWorld, itemPosition } = worldRules;
  const { checkpoint, restore, validSave } = saves;
  const world = createWorld();
  approach(world, 'daon');
  approach(world, 'bag', 0, 0.12);
  const record = { schemaVersion: 1, revision: 2, data: checkpoint(world) };
  assert.ok(validSave(record));
  const reopened = restore(record);
  assert.deepEqual(itemPosition(reopened, 'bag'), itemPosition(world, 'bag'));
  assert.deepEqual(reopened.items, { bag: 'hand', book: 'start', tray: 'start' });
  assert.equal(reopened.player.moving, false);
  assert.equal(validSave({ ...record, schemaVersion: 8 }), false);
  record.data.items.book = 'hand';
  assert.equal(validSave(record), false);
  record.data.items.book = 'start';
  record.data.player.z = Infinity;
  assert.equal(validSave(record), false);
  record.data.player.z = 0;
  record.data.player.x = 0;
  assert.equal(validSave(record), false);
});

test('optional discoveries are independent of chapters and merge safely into the current diary', async () => {
  const { mergeDiary, replayChapter } = await import('../site/games/school-days/replay.mjs');
  const { createWorld, interact, move, objective, routeTarget, targets } = worldRules;
  const { checkpoint, restore, validSave } = saves;
  const start = createWorld();
  assert.equal(interact(start, 'classSchedule'), null);
  assert.ok(approach(start, 'classSchedule').changed);
  assert.equal(objective(start).target, 'daon');
  for (const id of ['daon', 'bag', 'desk']) assert.ok(approach(start, id));
  Object.assign(start.player, { x: 0, z: 4.95 });

  const entry = checkpoint(start);
  delete entry.discoveries;
  const legacy = { schemaVersion: 4, revision: 1, data: entry };
  assert.ok(validSave(legacy));
  const world = restore(legacy);
  assert.deepEqual(world.discoveries, []);
  const goal = objective(world);
  const nurse = targets.find(({ id }) => id === 'nurse');
  assert.equal(routeTarget('hall', nurse).id, 'door-infirmary');
  Object.assign(world.player, { room: 'hall', x: 5.28, z: 2.45 });
  assert.deepEqual(walk(world, 0, 1, 20), { entered: 'infirmary' });
  assert.equal(interact(world, 'nurse'), null);
  assert.ok(approach(world, 'heightChart').changed);
  assert.ok(approach(world, 'nurse').dialogue);
  assert.equal(approach(world, 'restBench', 1.095, 0.69), null); // Within range, behind the corner of the bench.
  assert.ok(approach(world, 'restBench').changed);
  const atBench = checkpoint(world);
  move(world, 1, 0);
  assert.deepEqual(checkpoint(world), atBench);
  const current = { schemaVersion: 5, revision: 2, data: atBench };
  assert.ok(validSave(current));
  assert.equal(restore(current).resting, undefined);
  assert.deepEqual(restore(current).discoveries, ['heightChart', 'nurse', 'restBench']);
  assert.equal(interact(world, 'restBench').changed, undefined);
  assert.match(approach(world, 'nurse').message, /양호실을 둘러봤구나/);
  assert.equal(approach(world, 'nurse').changed, false);
  assert.deepEqual(objective(world), goal);
  assert.deepEqual(world.stickers, []);
  const duplicate = { ...current, data: { ...atBench, discoveries: ['nurse', 'nurse'] } };
  assert.equal(validSave(duplicate), false);

  const replay = replayChapter(world, 1);
  assert.ok(approach(replay, 'classSchedule').changed);
  const progress = checkpoint(world);
  assert.ok(mergeDiary(world, replay));
  assert.equal(mergeDiary(world, replay), false);
  assert.deepEqual(checkpoint(world), { ...progress, discoveries: ['heightChart', 'nurse', 'restBench', 'classSchedule'] });

  const olderSchool = require('./browser/school-days-sd104.json');
  const discoveriesByRoom = ['classSchedule', 'libraryShelf', 'yardFlag', 'seasonalCard', 'washPictures', 'heightChart'];
  for (const order of [discoveriesByRoom, [...discoveriesByRoom].reverse()]) {
    const visit = restore(olderSchool.current);
    assert.ok(approach(visit, 'classSeat').changed);
    const before = checkpoint(visit);
    const routine = objective(visit);
    for (const id of order) {
      assert.ok(approach(visit, id)?.changed, id);
      assert.equal(approach(visit, id)?.changed, false, id);
    }
    assert.deepEqual(objective(visit), routine);
    const after = checkpoint(visit);
    assert.deepEqual(after, { ...before, player: after.player, discoveries: order });
    const savedVisit = { schemaVersion: 6, revision: 1, data: after };
    assert.ok(validSave(savedVisit));
    assert.deepEqual(restore(savedVisit).discoveries, order);
  }
});

test('NPC reactions follow the loan routine and persist across visits and save formats', () => {
  const { createWorld, objective } = worldRules;
  const { checkpoint, restore, validSave } = saves;
  const world = createWorld();
  for (const id of ['daon', 'bag', 'desk']) assert.ok(approach(world, id));
  const goal = objective(world);
  const talk = (visit) => approach(visit, 'chatYeoul', 0, 0.2);
  assert.match(talk(world).message, /마음에 드는 그림책/);
  assert.match(talk(world).message, /또 만나서 반가워/);
  assert.deepEqual(objective(world), goal);
  assert.ok(approach(world, 'book'));
  assert.equal(talk(world), null);
  assert.match(approach(world, 'loan').message, /대출 도장/);
  assert.match(talk(world).message, /그림책을 빌렸구나/);
  assert.deepEqual(objective(world).target, 'bench');
  const record = { schemaVersion: 7, revision: 1, data: checkpoint(world) };
  assert.ok(validSave(record));
  assert.deepEqual(restore(record).npcChats, { yeoul: 'after' });
  assert.match(talk(restore(record)).message, /또 만나서 반가워/);
  assert.equal(validSave({ ...record, data: { ...record.data, npcChats: { yeoul: 'unknown' } } }), false);
  const legacy = { ...record, schemaVersion: 6, data: { ...record.data, discoveries: ['libraryShelf'] } };
  delete legacy.data.npcChats;
  assert.ok(validSave(legacy));
  const older = restore(legacy);
  assert.deepEqual(older.discoveries, ['libraryShelf']);
  assert.match(talk(older).message, /그림책을 빌렸구나/);
});

test('lunch actions enforce the sink order, the active tray and return distance', () => {
  const { interact, itemPosition, heldItem, move, tickWorld } = worldRules;
  const { checkpoint, restore, validSave } = saves;
  const legacy = require('./browser/school-days-sd102.json');
  assert.ok(validSave(legacy.current));
  const world = restore(legacy.current);
  assert.equal(approach(world, 'soap'), null);
  assert.equal(approach(world, 'line'), null);
  for (const id of ['tap', 'soap', 'tap', 'dryer']) assert.ok(approach(world, id));
  assert.equal(approach(world, 'serve'), null);
  assert.ok(approach(world, 'line'));
  assert.equal(approach(world, 'serve'), null);
  for (let i = 0; i < 60; i += 1) tickWorld(world);
  assert.equal(approach(world, 'return'), null);
  assert.ok(approach(world, 'serve'));
  assert.equal(heldItem(world), 'lunchTray1');
  assert.equal(approach(world, 'return'), null);
  for (let i = 0; i < 4; i += 1) assert.ok(approach(world, 'lunchTable'));
  assert.equal(interact(world, 'return'), null);
  assert.ok(approach(world, 'return'));
  assert.equal(interact(world, 'return'), null);
  assert.equal(world.lunch.meals[0].state, 'returned');
  assert.deepEqual(world.lunch.meals[0].tasted, []);
  assert.equal(approach(world, 'line'), null);
  assert.equal(approach(world, 'classSeat'), null);
  Object.assign(world.player, { room: 'hall', x: -4, z: -2.95 });
  assert.equal(move(world, 0, -1).entered, 'classroom');
  assert.ok(approach(world, 'line'));
  for (let i = 0; i < 60; i += 1) tickWorld(world);
  assert.ok(approach(world, 'serve'));
  walk(world, 0, 1, 20);
  const record = { schemaVersion: 2, revision: 25, data: checkpoint(world) };
  assert.ok(validSave(record));
  const resumed = restore(record);
  assert.equal(heldItem(resumed), 'lunchTray2');
  for (const id of ['lunchTray1', 'lunchTray2']) assert.deepEqual(itemPosition(resumed, id), itemPosition(world, id));
  record.data.lunch.book = 'hand';
  assert.equal(validSave(record), false);
});

test('closed stalls and the restroom wall block walking, and a closed transition saves only completed actions', () => {
  const { interact, nearby, tickWorld } = worldRules;
  const { checkpoint, restore, validSave } = saves;
  const legacy = require('./browser/school-days-sd103.json');
  assert.ok(validSave(legacy.current));
  const world = restore(legacy.current);
  assert.equal(approach(world, 'startRestroom').startedRestroom, true);
  const locked = restore(require('./browser/school-days-sd102.json').current);
  assert.equal(approach(locked, 'startRestroom'), null);
  assert.equal(approach(world, 'restroomHelp').guide, 'entrance');
  assert.equal(world.restroom.phase, 'report');
  approach(world, 'daon');
  Object.assign(world.player, { room: 'hall', x: 4, z: -2.94 });
  walk(world, 0, -1, 2);
  assert.equal(world.restroom.phase, 'stall');
  Object.assign(world.player, { x: -2.25, z: -0.5 });
  walk(world, 0, -1, 120);
  assert.ok(world.player.z > -1.53 && world.player.z < -1.44);
  assert.equal(interact(world, 'busyStall').guide, 'freeStall');
  assert.equal(world.restroom.phase, 'stall');
  assert.equal(interact(world, 'freeStall'), null);
  walk(world, -1, 0, 120);
  assert.ok(world.player.x > -3.61 && world.player.x < -3.51);
  assert.equal(world.player.room, 'restroom');
  walk(world, 1, 0, 49);
  assert.equal(interact(world, 'freeStall').closed, true);
  const atDoor = { ...world.player };
  walk(world, 0, -1, 60);
  assert.deepEqual(world.player, atDoor);
  assert.deepEqual(nearby(world), []);
  const record = { schemaVersion: 3, revision: legacy.current.revision + 1, data: checkpoint(world) };
  assert.ok(validSave(record));
  assert.equal(restore(record).stallTime, undefined);
  assert.equal(restore(record).restroom.phase, 'stall');
  assert.deepEqual(restore(record).player, atDoor);
  const invalid = structuredClone(record);
  Object.assign(invalid.data.player, { x: -0.45, z: -2.5 });
  assert.equal(validSave(invalid), false);
  for (let i = 0; i < 80; i += 1) tickWorld(world);
  assert.equal(world.restroom.phase, 'wash');
  assert.equal(approach(world, 'soap'), null);
  assert.ok(approach(world, 'tap', 0, 0.25));
  record.data = checkpoint(world);
  assert.ok(validSave(record));
  assert.equal(restore(record).restroom.hands, 'wet');
  assert.equal(restore(record).player.x, 2.56);
  assert.deepEqual(record.data.lunch, { ...legacy.current.data.lunch, seat: null });
});
