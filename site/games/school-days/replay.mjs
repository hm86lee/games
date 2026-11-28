import { createWorld } from './world.mjs';
import { createLunch } from './lunch.mjs';
import { startRestroom } from './restroom.mjs';

export function replayChapter(latest, stage) {
  if (stage === 1) return { ...createWorld(), replay: true };
  const world = structuredClone(latest);
  Object.assign(world, { stage, replay: true, items: { ...world.items, tray: 'start' },
    player: { room: 'classroom', x: 0, z: 4.95, angle: Math.PI, moving: false },
    restroomRead: false, stickers: latest.stickers.slice(0, stage - 1), npcChats: {} });
  delete world.friends;
  delete world.friendWalk;
  delete world.restroom;
  delete world.resting;
  if (stage === 2) world.lunch = createLunch();
  else {
    Object.assign(world.lunch, { book: 'start', walk: 0, outing: 'ready', seat: null });
    startRestroom(world);
  }
  return world;
}

export function mergeDiary(latest, replay) {
  let changed = false;
  function merge(record, key, value) {
    if (record[key] === value) return;
    record[key] = value;
    changed = true;
  }
  if (replay.items.tray === 'destination') merge(latest.items, 'tray', 'destination');
  if (replay.restroomRead) merge(latest, 'restroomRead', true);
  if (replay.lunch?.book === 'open') merge(latest.lunch, 'book', 'open');
  if (['bench', 'trail'].includes(replay.lunch?.outing) && !['bench', 'trail'].includes(latest.lunch.outing)) {
    merge(latest.lunch, 'outing', replay.lunch.outing);
    latest.lunch.walk = replay.lunch.walk;
  }
  if (replay.restroom?.book === 'open') merge(latest.restroom, 'book', 'open');
  if (replay.restroom?.sinkSign === 'found') merge(latest.restroom, 'sinkSign', 'found');
  for (const id of replay.discoveries) {
    if (latest.discoveries.includes(id)) continue;
    latest.discoveries.push(id);
    changed = true;
  }
  return changed;
}
