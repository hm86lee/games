import { blocked, createWorld, props, rooms, targets } from './world.mjs';
import { createLunch, handStates, seatedAt, trail } from './lunch.mjs';
import { validRestroom } from './restroom.mjs';
import { friendItems, validFriends } from './friends.mjs';
import { discoveryIds } from './explore.mjs';
import { validNpcChats } from './npc.mjs';

const DATABASE = 'tiny-playground.school-days';
const STORE = 'progress';
const KEY = 'school';
const DISCOVERY_SCHEMA = 5;
const NPC_CHAT_SCHEMA = 7;
const SCHEMA = NPC_CHAT_SCHEMA;
const recessStates = ['ready', 'seated', 'bell', 'stood', 'returned', 'complete'];

export class SaveError extends Error {
  constructor(code) {
    super(code);
    this.code = code;
  }
}

export function checkpoint(world) {
  const { room, x, z, angle } = world.player;
  return {
    player: { room, x, z, angle },
    items: { ...world.items },
    greeted: world.greeted,
    libraryStamped: world.libraryStamped,
    restroomRead: world.restroomRead,
    recess: world.recess,
    stickers: [...world.stickers],
    stage: world.stage,
    discoveries: [...world.discoveries],
    npcChats: { ...world.npcChats },
    ...(world.lunch && { lunch: structuredClone(world.lunch) }),
    ...(world.restroom && { restroom: { ...world.restroom } }),
    ...(world.friends && { friends: { ...world.friends } }),
  };
}

function validRevision(value) {
  return Number.isSafeInteger(value) && value > 0 && value < Number.MAX_SAFE_INTEGER;
}

export function validSave(record) {
  if (!Number.isInteger(record?.schemaVersion) || record.schemaVersion < 1 || record.schemaVersion > SCHEMA ||
      !validRevision(record.revision)) return false;
  const data = record.data;
  const player = data?.player;
  if (!player || !Object.hasOwn(rooms, player.room)) return false;
  const { room, x, z, angle } = player;
  const { discoveries } = data;
  if (record.schemaVersion >= DISCOVERY_SCHEMA) {
    if (!Array.isArray(discoveries) || discoveries.length > discoveryIds.length ||
        new Set(discoveries).size !== discoveries.length || ![...discoveries].every((id) => discoveryIds.includes(id))) return false;
  } else if (room === 'infirmary') return false;
  if (record.schemaVersion >= NPC_CHAT_SCHEMA && !validNpcChats(data.npcChats)) return false;
  if (![x, z, angle].every(Number.isFinite) || Math.abs(x) > rooms[room].width / 2 ||
      Math.abs(z) > rooms[room].depth / 2 || Math.abs(angle) > Math.PI || blocked(room, x, z)) return false;
  const keys = Object.keys(props);
  const items = data.items;
  if (!items || Object.keys(items).length !== keys.length ||
    !keys.every((id) => ['start', 'hand', 'destination'].includes(items[id])) ||
    keys.filter((id) => items[id] === 'hand').length > 1) return false;
  if (![data.greeted, data.libraryStamped, data.restroomRead].every((value) => typeof value === 'boolean') ||
      !recessStates.includes(data.recess) || ![1, 2, 3, 4].includes(data.stage) ||
      !validFriends(data)) return false;
  if ((!data.greeted && items.bag !== 'start') ||
      (items.bag !== 'destination' &&
        (room !== 'classroom' || data.restroomRead || items.book !== 'start' || items.tray !== 'start')) ||
      data.libraryStamped !== (items.book === 'destination') || (!data.libraryStamped && data.recess !== 'ready')) return false;
  if (data.recess === 'seated' || data.recess === 'bell') {
    const bench = targets.find(({ id }) => id === 'bench');
    if (room !== bench.room || x !== bench.point[0] || z !== bench.point[1] || keys.some((id) => items[id] === 'hand')) return false;
  }
  if (data.stage >= 2 && data.recess !== 'complete') return false;
  if (data.stage >= 3) return record.schemaVersion >= data.stage && validRestroom(data) && validLunch(data);
  if (data.restroom !== undefined) return false;
  if (data.stage === 2 && record.schemaVersion >= 2) return validLunch(data);
  return data.lunch === undefined && validStickers(data, false);
}

function validStickers({ stickers, recess, restroom, friends }, lunchEarned) {
  const expected = recess === 'complete' ? ['SD1'] : [];
  if (lunchEarned) expected.push('SD2');
  if (restroom?.phase === 'complete') expected.push('SD3');
  if (friends?.turn === 2) expected.push('SD4');
  return Array.isArray(stickers) && stickers.length === expected.length && expected.every((id, index) => stickers[index] === id);
}

function validLunch(data) {
  const { lunch, player, items, stickers } = data;
  if (!lunch || !Array.isArray(lunch.meals) || lunch.meals.length !== 2 ||
      !handStates.includes(lunch.hands) ||
      !['start', 'hand', 'table', 'open'].includes(lunch.book) ||
      !['ready', 'invited', 'trail', 'bench'].includes(lunch.outing) ||
      !Number.isInteger(lunch.walk) || lunch.walk < 0 || lunch.walk > trail.length ||
      (lunch.walk === trail.length) !== (lunch.outing === 'trail') ||
      (lunch.outing === 'ready' && lunch.walk !== 0) ||
      ![null, 'classroom', 'playground'].includes(lunch.seat)) return false;
  const tastingStates = ['seated', 'finished', 'packed', 'returned'];
  const states = ['locked', 'queue', 'waiting', 'ready', 'hand', 'table', ...tastingStates];
  if (!lunch.meals.every((meal) => meal && states.includes(meal.state) && typeof meal.asked === 'boolean' &&
      Array.isArray(meal.tasted) && meal.tasted.length === new Set(meal.tasted).size &&
      meal.tasted.every((dish) => dish === 0 || dish === 1) &&
      (!meal.tasted.length || tastingStates.includes(meal.state)) && (meal.state !== 'locked' || !meal.asked))) return false;
  const [first, second] = lunch.meals;
  if (first.state === 'locked' || (first.state !== 'returned' && second.state !== 'locked') ||
      (lunch.hands !== 'clean' && (first.state !== 'queue' || first.asked))) return false;
  const held = Number(lunch.book === 'hand') + Number(lunch.meals.some(({ state }) => ['hand', 'packed'].includes(state))) +
    Object.values(items).filter((state) => state === 'hand').length + Number(data.restroom?.book === 'hand') +
    friendItems.filter((id) => data.friends?.[id] === 'hand').length;
  const earned = Array.isArray(stickers) && stickers.includes('SD2');
  if (data.stage >= 3 && (!earned || (data.restroom.seated || data.friends?.seat) && held)) return false;
  if (held > 1 || (earned && second.state !== 'returned') || !validStickers(data, earned)) return false;
  const seat = seatedAt(lunch);
  if (!seat) return true;
  const id = { classroom: 'classSeat', playground: 'lunchBench', lunch: 'lunchTable' }[seat];
  const target = targets.find((target) => target.id === id);
  return !held && player.room === target.room && player.x === target.point[0] && player.z === target.point[1] &&
    (seat !== 'classroom' || earned) && (seat !== 'playground' || lunch.outing === 'bench');
}

export function restore(record) {
  if (!record) return createWorld();
  const data = structuredClone(record.data);
  if (record.schemaVersion < DISCOVERY_SCHEMA) data.discoveries = [];
  if (record.schemaVersion < NPC_CHAT_SCHEMA) data.npcChats = {};
  if (data.stage === 2 && !data.lunch) data.lunch = createLunch();
  return { ...data, player: { ...data.player, moving: false }, seatTime: 0 };
}

export function openStorage(factory = indexedDB) {
  return new Promise((resolve, reject) => {
    const request = factory.open(DATABASE, 1);
    request.onupgradeneeded = () => request.result.createObjectStore(STORE);
    request.onerror = () => reject(request.error);
    request.onblocked = () => reject(new SaveError('blocked'));
    request.onsuccess = () => {
      request.result.onversionchange = () => request.result.close();
      resolve(request.result);
    };
  });
}

function transact(db, update) {
  return new Promise((resolve, reject) => {
    const tx = db.transaction(STORE, 'readwrite');
    const store = tx.objectStore(STORE);
    const request = store.get(KEY);
    let result;
    let failure;
    request.onsuccess = () => {
      try {
        result = update(request.result, (value) => store.put(value, KEY), () => store.delete(KEY));
      } catch (error) {
        failure = error;
        tx.abort();
      }
    };
    tx.onabort = () => reject(failure ?? tx.error ?? new SaveError('aborted'));
    tx.oncomplete = () => resolve(result);
  });
}

function newerFormat(envelope) {
  return envelope?.current?.schemaVersion > SCHEMA || envelope?.previous?.schemaVersion > SCHEMA;
}

export function readCheckpoint(db) {
  return transact(db, (envelope, put) => {
    if (envelope === undefined) return { record: null, recovered: false };
    if (newerFormat(envelope)) throw new SaveError('newer');
    if (validSave(envelope?.current)) return { record: envelope.current, recovered: false };
    if (!validSave(envelope?.previous)) throw new SaveError('corrupt');
    const revision = Math.max(
      validRevision(envelope.current?.revision) ? envelope.current.revision : 0, envelope.previous.revision);
    const record = { ...envelope.previous, revision: revision + 1 };
    if (!validSave(record)) throw new SaveError('corrupt');
    put({ current: record, previous: envelope.previous });
    return { record, recovered: true };
  });
}

export function writeCheckpoint(db, revision, data) {
  return transact(db, (envelope, put) => {
    if (newerFormat(envelope)) throw new SaveError('newer');
    const previous = envelope?.current ?? null;
    if (envelope !== undefined && !validSave(previous)) throw new SaveError('stale');
    if (revision !== (previous?.revision ?? 0)) throw new SaveError('stale');
    const current = { schemaVersion: SCHEMA, revision: revision + 1, data };
    if (!validSave(current)) throw new SaveError('invalid');
    put({ current, previous });
    return current;
  });
}

export function clearDamagedCheckpoint(db) {
  return transact(db, (envelope, put, remove) => {
    if (newerFormat(envelope)) throw new SaveError('newer');
    if (validSave(envelope?.current) || validSave(envelope?.previous)) throw new SaveError('stale');
    remove();
  });
}
