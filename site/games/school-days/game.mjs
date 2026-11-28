import { actionFor, blocked, createWorld, DOOR_HALF, doors, heldItem, interact, move, nearby, objective, RADIUS, reachable, rooms, routeTarget, SPEED, STEP,
  targets, tickWorld } from './world.mjs';
import { lunchDiary, QUEUE_WAIT, trayIds } from './lunch.mjs';
import { restroomDiary, restroomGoal, restroomSticker } from './restroom.mjs';
import { makeProgress } from './progress.mjs';
import { friendItems, friendsDiary, friendSticker } from './friends.mjs';
import { mergeDiary, replayChapter } from './replay.mjs';
import { connectOffline } from './offline.mjs';
import { schoolAudio } from './audio.mjs';
import { explorationDiary } from './explore.mjs';

const animationSounds = { water: 'water', soap: 'soap', dryer: 'dryer', taste: 'taste', stamp: 'stamp', sit: 'seat', ball: 'ball', chalk: 'chalk' };
const actionSounds = { busyStall: 'latch', freeStall: 'latch', bench: 'seat', classSeat: 'seat', lunchBench: 'seat',
  lunchTable: 'seat', friendBench: 'seat', friendEatSeat: 'seat', readingTable: 'book', restroomPages: 'book',
  classSchedule: 'book', libraryShelf: 'book', seasonalCard: 'book', washPictures: 'book', heightChart: 'stamp' };

const byId = (id) => document.getElementById(id);
const canvas = byId('school');
const action = byId('action');
const hint = byId('hint');
const goal = byId('goal');
const switchTarget = byId('switch');
const status = byId('status');
const map = byId('map');
const diary = byId('diary');
const storage = byId('storage');
const ending = byId('ending');
const conversation = byId('conversation');
const settings = byId('settings');
const mapButton = byId('open-map');
const diaryButton = byId('open-diary');
const places = [...map.querySelectorAll('[data-route]')];
let world = createWorld();
let latest;
const keys = new Map([
  ['arrowup', 'up'], ['w', 'up'], ['arrowdown', 'down'], ['s', 'down'],
  ['arrowleft', 'left'], ['a', 'left'], ['arrowright', 'right'], ['d', 'right'],
]);
const keyboard = new Set();
const dragThreshold = 8;
const destinationGrid = 0.4;
let activeId;
let hintKey;
let footsteps = [];
let view;
let suspended = false;
let needsDraw = true;
let animationTime = 0;
let carryTime = 0;
let previousTime;
let accumulator = 0;
let destination;
let walkTarget;
let gesture;
let guide;
const sound = schoolAudio();
let progress;
let opening;
let assets;
let buildView;
const prefetched = new Set();
const preference = matchMedia('(prefers-reduced-motion: reduce)');
const textSize = byId('text-size');
const motion = byId('reduce-motion');
const freeExplore = byId('free-explore');
const effects = byId('sound-effects');
const voices = byId('character-voices');
const paused = () => suspended || [map, diary, storage, ending, conversation, settings].some((panel) => panel.open);

try {
  const stored = JSON.parse(localStorage.getItem('tiny-playground.school-days.settings') ?? '{}');
  if (['1', '1.5', '2'].includes(stored.text)) textSize.value = stored.text;
  motion.checked = stored.motion ?? preference.matches;
  freeExplore.checked = stored.freeExplore === true;
  effects.checked = stored.effects !== false;
  voices.checked = stored.voices !== false;
} catch {
  motion.checked = preference.matches;
}
function applySettings() {
  document.documentElement.style.setProperty('--text-factor', textSize.value);
  document.documentElement.dataset.largeText = textSize.value;
  goal.hidden = hint.hidden = freeExplore.checked;
  byId('exploring').hidden = !freeExplore.checked;
  goal.parentElement.setAttribute('aria-label', freeExplore.checked ? '탐색 모드' : '현재 목표');
  for (const button of places) button.disabled = freeExplore.checked;
  byId('map-help').textContent = freeExplore.checked ? '지도를 보고 가고 싶은 곳으로 걸어가요.' :
    '장소를 고르면 바닥에 발자국이 나타나요.';
  sound.settings(effects.checked, voices.checked);
  needsDraw = true;
}
function saveSettings() {
  applySettings();
  try {
    localStorage.setItem('tiny-playground.school-days.settings', JSON.stringify({
      text: textSize.value, motion: motion.checked, effects: effects.checked, voices: voices.checked,
      freeExplore: freeExplore.checked,
    }));
  } catch {
    // These settings still apply for the current visit.
  }
}
applySettings();
textSize.addEventListener('change', saveSettings);
motion.addEventListener('change', saveSettings);
freeExplore.addEventListener('change', saveSettings);
for (const option of [effects, voices]) {
  option.addEventListener('change', () => {
    saveSettings();
    if (option.checked) {
      unlockAudio();
      if (option === effects) sound.cue('tap');
    }
  });
}
preference.addEventListener('change', () => { motion.checked = preference.matches; applySettings(); });
byId('open-settings').addEventListener('click', (event) => openPanel(settings, event.currentTarget));
const offline = connectOffline({
  settings: byId('open-settings'),
  save() {
    if (!view || suspended || storage.open) return false;
    save();
    return progress.settled();
  },
});

function clearInput() {
  keyboard.clear();
  gesture = undefined;
  stopWalking();
  sound.walk(world.player.room, 0);
}

function stopWalking() {
  if (!walkTarget) return;
  walkTarget = undefined;
  needsDraw = true;
}

function message(text) {
  status.textContent = text;
  void sound.speak(text);
}

function unlockAudio() {
  sound.unlock();
  if (!world.greeted) sound.loadFirstVoice();
}

function focusTarget(preferred) {
  const choices = nearby(world);
  const selected = choices.find(({ id }) => id === (preferred ?? activeId));
  const keepSelection = preferred !== undefined || !selected?.npc || !world.player.moving;
  const active = (keepSelection ? selected : undefined) ?? choices[0];
  activeId = active?.id;
  action.disabled = !active || suspended;
  byId('target-name').textContent = active?.name ?? '가까운 대상 없음';
  byId('action-name').textContent = active ? actionFor(world, active.id) : '다가가기';
  switchTarget.hidden = choices.length < 2;
  return active;
}

function showGoal() {
  byId('room').textContent = rooms[world.player.room].name;
  const title = (latest ? '다시 체험 중 · ' : '') + objective(world).title;
  if (goal.textContent !== title) goal.textContent = title;
  mapButton.disabled = world.items.bag !== 'destination';
  diaryButton.disabled = !world.greeted;
  if (latest) diaryButton.disabled = false;
}

function save() {
  if (!latest) progress.save(world);
  else if (mergeDiary(latest, world)) progress.save(latest);
}

function showEnding() {
  byId('ending-play').textContent = friendsDiary(world.friends)[2].title;
  openPanel(ending, action);
}

function act() {
  if (paused() || !view) return;
  const priorHand = heldItem(world);
  const priorStickers = world.stickers.length;
  const priorStage = world.stage;
  const result = interact(world, activeId);
  if (!result) return;
  unlockAudio();
  stopWalking();
  message(result.message);
  if (result.hint) hint.setAttribute('aria-pressed', 'true');
  if (result.clearGuide) guide = undefined;
  if (result.startedRestroom || result.closed || world.restroom?.seated) clearInput();
  if (result.startedRestroom) {
    destination = guide = undefined;
    hint.setAttribute('aria-pressed', 'false');
  }
  if (result.guide) {
    destination = undefined;
    guide = result.guide;
    hint.setAttribute('aria-pressed', 'true');
  }
  const hand = heldItem(world);
  const animation = result.animation;
  if (animation) animationTime = view.animate(animation);
  else if (priorHand !== hand) animationTime = view.animate('reach');
  if (animation === 'sit') clearInput();
  const cue = animation === 'friendTurn' ? world.friends.game : animationSounds[animation];
  if (cue) sound.cue(cue);
  else if (priorHand !== hand) sound.carry(hand ?? priorHand);
  else sound.cue(actionSounds[activeId] ?? 'tap');
  if (world.stickers.length > priorStickers) sound.cue('sticker');
  if (world.stage !== priorStage) sound.cue('chapter');
  if (result.changed) save();
  if (result.dialogue) {
    byId('conversation-title').textContent = result.speaker ?? '친구의 제안';
    byId('conversation-text').textContent = result.message;
    openPanel(conversation, action);
  }
  if (result.ending) showEnding();
  focusTarget();
  showGoal();
  needsDraw = true;
}

function switchFocus() {
  if (paused()) return;
  const choices = nearby(world);
  if (choices.length < 2) return;
  const index = choices.findIndex(({ id }) => id === activeId);
  focusTarget(choices[(index + 1) % choices.length].id);
  needsDraw = true;
}

function hintPath() {
  const { room, x, z } = world.player;
  const phase = world.restroom?.phase;
  if ((guide === 'entrance' && !['report', 'entrance'].includes(phase)) ||
      (guide === 'freeStall' && phase !== 'stall') || (guide === 'sinkSign' && world.restroom.sinkSign !== 'asked')) guide = undefined;
  if (freeExplore.checked || world.stallTime || hint.getAttribute('aria-pressed') === 'false') return [];
  const nextId = guide === 'entrance' ? 'entranceSign' : guide === 'objective' ? restroomGoal(world, false).target :
    guide ?? objective(world).target;
  const next = destination ? { room: destination } :
    phase === 'entrance' && nextId === 'entranceSign' ? { room: 'restroom' } :
      targets.find(({ id }) => id === nextId);
  const target = routeTarget(room, next);
  if (!target?.point) return [];
  const startX = Math.round(x / destinationGrid);
  const startZ = Math.round(z / destinationGrid);
  const key = [room, target.id, ...target.point, startX, startZ].join('/');
  if (key === hintKey) return footsteps;
  hintKey = key;
  const queue = [{ gx: startX, gz: startZ }];
  const visited = new Set([startX + ',' + startZ]);
  let end;
  for (let i = 0; i < queue.length; i += 1) {
    const step = queue[i];
    const sx = step.gx * destinationGrid;
    const sz = step.gz * destinationGrid;
    if (reachable({ player: { room, x: sx, z: sz } }, target)) {
      end = step;
      break;
    }
    for (const [dx, dz] of [[0, -1], [1, 0], [0, 1], [-1, 0]]) {
      const gx = step.gx + dx;
      const gz = step.gz + dz;
      const nx = gx * destinationGrid;
      const nz = gz * destinationGrid;
      const visitedKey = gx + ',' + gz;
      if (Math.abs(nx) > rooms[room].width / 2 || Math.abs(nz) > rooms[room].depth / 2 ||
          visited.has(visitedKey) || blocked(room, nx, nz) ||
          blocked(room, (i === 0 ? x : sx) / 2 + nx / 2, (i === 0 ? z : sz) / 2 + nz / 2)) continue;
      visited.add(visitedKey);
      queue.push({ gx, gz, last: step });
    }
  }
  const path = [];
  for (let step = end; step?.last; step = step.last) path.push([step.gx * destinationGrid, step.gz * destinationGrid]);
  footsteps = path.reverse();
  return footsteps;
}

function walkingDirection(keyX, keyZ) {
  if (keyboard.size) return [keyX, keyZ];
  if (gesture?.direction) return gesture.direction;
  if (walkTarget) {
    const dx = walkTarget[0] - world.player.x;
    const dz = walkTarget[1] - world.player.z;
    if (Math.hypot(dx, dz) > SPEED * STEP) return [dx, dz];
    stopWalking();
  }
  return [0, 0];
}

function tick(time) {
  requestAnimationFrame(tick);
  if (paused()) {
    previousTime = undefined;
    accumulator = 0;
    return;
  }
  const dt = previousTime === undefined ? 0 : Math.min((time - previousTime) / 1000, 0.1);
  previousTime = time;
  accumulator += dt;
  const wanted = new Set(Array.from(keyboard, (key) => keys.get(key)));
  const keyX = Number(wanted.has('right')) - Number(wanted.has('left'));
  const keyZ = Number(wanted.has('down')) - Number(wanted.has('up'));
  const { moving, angle, x: oldX, z: oldZ } = world.player;
  while (accumulator >= STEP) {
    const [x, z] = walkingDirection(keyX, keyZ);
    const beforeX = world.player.x;
    const beforeZ = world.player.z;
    const transition = move(world, x, z);
    sound.walk(world.player.room, world.player.moving && !transition?.entered ?
      Math.hypot(world.player.x - beforeX, world.player.z - beforeZ) : 0);
    if (walkTarget && !transition?.entered &&
        Math.hypot(x, z) - Math.hypot(walkTarget[0] - world.player.x, walkTarget[1] - world.player.z) < 0.001) stopWalking();
    accumulator -= STEP;
    const inStall = world.stallTime > 0;
    const playMotion = world.playMotion;
    const priorStickers = world.stickers.length;
    const timed = tickWorld(world);
    if (!playMotion && world.playMotion) sound.cue('chalk');
    if (timed) {
      clearInput();
      if (timed.message) message(timed.message);
      else {
        message('🔔 종이 울렸어요! 일어나서 교실로 돌아가요.');
        sound.cue('bell');
      }
      if (inStall) sound.cue('latch');
      if (world.stickers.length > priorStickers) sound.cue('sticker');
      showGoal();
      if (timed.clearGuide) guide = undefined;
      save();
      if (timed.ending) showEnding();
      needsDraw = true;
    }
    if (transition) {
      if (transition.entered) {
        sound.stopVoice();
        sound.cue('door');
        const name = rooms[transition.entered].name;
        const feedback = transition.message ?? (transition.entered === destination ? name + '에 도착했어요.' :
          name + (freeExplore.checked ? '에 왔어요.' : '에 왔어요. 문과 바닥의 발자국을 살펴봐요.'));
        enterScene(feedback);
        if (transition.entered === destination) destination = undefined;
        clearInput();
        activeId = undefined;
      } else if (transition.dismissed) {
        sound.cue('chapter');
        message('오늘의 급식 일과를 시작해요. 화장실 세면대에서 손을 씻어요.');
        destination = undefined;
        hint.setAttribute('aria-pressed', 'true');
      } else {
        message(transition.message);
        sound.cue('tap');
      }
      showGoal();
      save();
      needsDraw = true;
      break;
    }
  }
  if (savingWhileCarrying()) {
    if (world.player.moving) carryTime += dt;
    if (carryTime >= 0.75 || (moving && !world.player.moving)) {
      save();
      carryTime = 0;
    }
  } else {
    carryTime = 0;
  }
  const animation = animationTime > 0;
  animationTime = Math.max(0, animationTime - dt);
  const liningUp = world.player.room === 'cafeteria' && world.queueTime > 0 && world.queueTime < QUEUE_WAIT;
  const social = world.friends && (world.playMotion || world.friends.hello === 'walking' && world.player.room === 'classroom' ||
    world.friends.reading === 'walking' && world.player.room === 'library' ||
    world.friends.sign === 'walking' && world.player.room === 'hall');
  if (world.player.moving) preloadDoor();
  if (!suspended && (needsDraw || animation || liningUp || social ||
      moving !== world.player.moving || angle !== world.player.angle ||
      oldX !== world.player.x || oldZ !== world.player.z)) {
    view.render(world, focusTarget(), hintPath(), dt, walkTarget);
    needsDraw = false;
  }
}

function savingWhileCarrying() {
  const hand = heldItem(world);
  return trayIds.includes(hand) || hand === 'restroomBook' || friendItems.includes(hand);
}

window.addEventListener('keydown', (event) => {
  if (!view || paused() || event.altKey || event.ctrlKey || event.metaKey) return;
  const key = event.key.toLowerCase();
  if (keys.has(key)) {
    event.preventDefault();
    gesture = undefined;
    stopWalking();
    if (!event.repeat) {
      unlockAudio();
      keyboard.add(key);
    }
    if (event.target !== canvas && event.target !== document.body) canvas.focus({ preventScroll: true });
  } else if (key === 'enter' && [action, document.body, canvas].includes(event.target)) {
    event.preventDefault();
    if (!event.repeat) act();
  } else if (key === 'q' && !event.repeat) {
    event.preventDefault();
    switchFocus();
    if (event.target !== action) canvas.focus({ preventScroll: true });
  }
});
window.addEventListener('keyup', (event) => keyboard.delete(event.key.toLowerCase()));
window.addEventListener('blur', clearInput);
document.addEventListener('visibilitychange', () => {
  sound.visibility();
  clearInput();
  if (document.hidden && !paused() && world.player.moving && savingWhileCarrying()) save();
});
window.addEventListener('orientationchange', clearInput);
window.addEventListener('resize', clearInput);
screen.orientation?.addEventListener('change', clearInput);
action.addEventListener('click', act);
switchTarget.addEventListener('click', switchFocus);
hint.addEventListener('click', () => {
  if (paused() || !view) return;
  unlockAudio();
  sound.cue('tap');
  const enabled = hint.getAttribute('aria-pressed') !== 'true';
  hint.setAttribute('aria-pressed', String(enabled));
  if (enabled) message(destination || objective(world).target ? '바닥의 발자국을 따라가요.' : '지금 할 일을 화면에서 확인해요.');
  if (!enabled) destination = guide = undefined;
  needsDraw = true;
});
// Let pointer events handle the canvas so browser gestures cannot consume the next button tap.
canvas.addEventListener('touchstart', (event) => event.preventDefault(), { passive: false });
canvas.addEventListener('pointerdown', (event) => {
  if (paused() || !view || !event.isPrimary || event.button !== 0) return;
  event.preventDefault();
  if (event.pointerType === 'mouse' || navigator.userActivation?.hasBeenActive) unlockAudio();
  stopWalking();
  gesture = { id: event.pointerId, x: event.clientX, y: event.clientY };
  canvas.setPointerCapture(event.pointerId);
});

canvas.addEventListener('pointermove', (event) => {
  if (gesture?.id !== event.pointerId) return;
  const dx = event.clientX - gesture.x;
  const dz = event.clientY - gesture.y;
  if (Math.hypot(dx, dz) > dragThreshold) gesture.direction = [dx, dz];
  else if (gesture.direction) gesture.direction = [0, 0];
});

for (const type of ['pointercancel', 'lostpointercapture']) {
  canvas.addEventListener(type, (event) => {
    if (gesture?.id === event.pointerId) gesture = undefined;
  });
}

canvas.addEventListener('pointerup', (event) => {
  if (gesture?.id !== event.pointerId) return;
  unlockAudio();
  const { direction, x: startX, y: startY } = gesture;
  gesture = undefined;
  if (direction || paused() || Math.hypot(event.clientX - startX, event.clientY - startY) > dragThreshold) return;
  const choices = nearby(world);
  const hit = view.pickObject(event.clientX, event.clientY);
  const matches = choices.filter(({ id }) => hit.includes(id));
  const target = matches.find(({ id }) => id === activeId) ?? matches[0];
  if (target) {
    canvas.focus({ preventScroll: true });
    focusTarget(target.id);
    act();
    return;
  }
  const outOfReach = targets.find(({ id }) => hit.includes(id) && actionFor(world, id));
  if (outOfReach) {
    message(outOfReach.name + ' 가까이로 걸어가요. 바닥을 누르거나 방향키를 써요.');
    return;
  }
  if (keyboard.size) return;
  const point = view.floorPoint(event.clientX, event.clientY);
  if (!point) return;
  const [x, z] = point;
  const { room } = world.player;
  const { width, depth } = rooms[room];
  const halfDepth = depth / 2;
  const door = doors[room].find(({ x: center, edge }) =>
    Math.abs(center - x) < DOOR_HALF - RADIUS && edge * z > halfDepth - 0.65 && edge * z < halfDepth + 0.35);
  if (door) walkTarget = [door.x, door.edge * (halfDepth + 0.15)];
  else if (Math.abs(x) < width / 2 && Math.abs(z) < halfDepth && !blocked(room, x, z)) walkTarget = [x, z];
  needsDraw = true;
});

function openPanel(panel, trigger) {
  clearInput();
  previousTime = undefined;
  accumulator = 0;
  panel.showModal();
  panel.addEventListener('close', () => {
    if (!paused()) (trigger.disabled ? canvas : trigger).focus();
  }, { once: true });
}

mapButton.addEventListener('click', () => {
  const { room } = world.player;
  byId('map-here').textContent = '지금 있는 곳 · ' + rooms[room].name;
  for (const button of places) {
    if (button.dataset.route === room) button.setAttribute('aria-current', 'location');
    else button.removeAttribute('aria-current');
  }
  const hall = map.querySelector('.map-hall');
  if (room === 'hall') hall.setAttribute('aria-current', 'location');
  else hall.removeAttribute('aria-current');
  openPanel(map, mapButton);
});

for (const button of places) {
  button.querySelector('span').textContent = rooms[button.dataset.route].icon;
  button.addEventListener('click', () => {
    const room = button.dataset.route;
    const name = rooms[room].name;
    destination = room === world.player.room ? undefined : room;
    guide = undefined;
    hint.setAttribute('aria-pressed', 'true');
    message(destination ? name + ' 길 안내 · 문까지 발자국을 따라가요.' : '이미 ' + name + '에 와 있어요.');
    map.close();
    needsDraw = true;
  });
}

function openDiary(trigger) {
  const record = latest ?? world;
  const { items, recess, libraryStamped, restroomRead, lunch, restroom, friends, stickers, discoveries } = record;
  const entries = [
    recess === 'complete' ? '가방을 걸고, 책을 빌리고, 교실로 돌아왔어요.' :
      items.bag === 'destination' && '교실에서 몽이 이름표를 찾고 가방을 걸었어요.',
    libraryStamped && '도서관 · 여울 선생님께 그림책을 건네고 대출 도장을 받았어요.',
    items.tray === 'destination' && '급식실 · 연습 식판을 들고 반납대에 넣었어요.',
    restroomRead && '화장실 · 복도에서 세면대 표지를 따라 입구 안내판을 찾았어요.',
  ].filter(Boolean);
  const log = [...entries.map((title) => ({ title })), ...lunchDiary(lunch),
    ...restroomDiary(restroom), ...friendsDiary(friends), ...explorationDiary(discoveries)];
  byId('diary-entries').replaceChildren(...log.map(({ title, pictures }) => {
    const item = document.createElement('li');
    item.textContent = title;
    if (pictures) {
      const menu = document.createElement('span');
      menu.className = 'diary-menu';
      for (const { picture, name, icon } of pictures) {
        const dish = document.createElement('span');
        if (icon) {
          const illustration = document.createElement('span');
          illustration.setAttribute('aria-hidden', 'true');
          illustration.textContent = icon;
          dish.append(illustration, ' ');
        } else dish.dataset.dish = picture;
        dish.append(name);
        menu.append(dish);
      }
      item.append(menu);
    }
    return item;
  }));
  byId('diary-empty').hidden = log.length > 0;
  byId('tray-record').hidden = items.tray !== 'destination';
  byId('restroom-record').hidden = !restroomRead;
  byId('sticker-count').textContent = '첫 학교생활 스티커 ' + Number(stickers.includes('SD1')) + '장' +
    (stickers.includes('SD2') ? ' · 급식 스티커 1장' : '') +
    (stickers.includes('SD3') ? ' · ‘' + restroomSticker + '’ 스티커 1장' : '') +
    (stickers.includes('SD4') ? ' · ‘' + friendSticker + '’ 스티커 1장' : '');
  byId('replay-chapters').hidden = Boolean(latest) || !stickers.includes('SD4');
  for (const button of document.querySelectorAll('[data-chapter]')) button.disabled = Boolean(heldItem(record));
  byId('end-replay').hidden = !latest;
  openPanel(diary, trigger);
}
diaryButton.addEventListener('click', () => openDiary(diaryButton));
byId('ending-diary').addEventListener('click', () => {
  ending.close();
  openDiary(diaryButton);
});

function resetScene() {
  sound.stopVoice();
  destination = guide = activeId = hintKey = undefined;
  animationTime = 0;
  view.resetAnimation();
  hint.setAttribute('aria-pressed', 'true');
  showGoal();
  needsDraw = true;
  if (!assets.isReady(world.player.room)) enterScene('학교생활을 이어서 해요.');
}

for (const button of document.querySelectorAll('[data-chapter]')) {
  button.addEventListener('click', () => {
    latest = world;
    world = replayChapter(latest, Number(button.dataset.chapter));
    diary.close();
    resetScene();
    message('이전 장을 다시 체험해요. 일기에서 최신 진행으로 돌아갈 수 있어요.');
  });
}
byId('end-replay').addEventListener('click', () => {
  world = latest;
  latest = undefined;
  diary.close();
  resetScene();
  message('최신 학교생활로 돌아왔어요.');
});

const unavailable = byId('unavailable');
const retry = byId('retry');
function preloadDoor() {
  const { room, x, z } = world.player;
  for (const door of doors[room]) {
    if (prefetched.has(door.to) || Math.abs(x - door.x) > 1.55 ||
        rooms[room].depth / 2 - z * door.edge > 1.65 ||
        room === 'classroom' && world.items.bag !== 'destination') continue;
    prefetched.add(door.to);
    assets.prepare(door.to).catch(() => {});
  }
}

function enterScene(feedback) {
  const { room } = world.player;
  if (view && assets.isReady(room)) {
    message(feedback);
    return;
  }
  opening = { room, feedback };
  suspended = true;
  clearInput();
  action.disabled = true;
  canvas.setAttribute('aria-busy', 'true');
  message(rooms[room].name + '을 여는 중이에요.');
  retry.hidden = true;
  unavailable.hidden = true;
  void openAssets(opening);
}

async function openAssets(request) {
  try {
    await assets.prepare(request.room);
    if (opening !== request) return;
    view ??= buildView(canvas, assets, () => motion.checked);
    view.resetAnimation();
    view.render(world, focusTarget(), hintPath(), 0);
    if (!performance.getEntriesByName('school-first-frame').length) performance.mark('school-first-frame');
    opening = undefined;
    suspended = false;
    canvas.removeAttribute('aria-busy');
    focusTarget();
    message(request.feedback);
    needsDraw = true;
    offline.boot();
  } catch (error) {
    if (opening !== request) return;
    console.warn('School model load failed', error);
    retry.hidden = false;
    unavailableMessage(rooms[request.room].name + ' 모델을 내려받지 못했어요. 연결을 확인하고 다시 열어 주세요.');
  }
}

function unavailableMessage(text) {
  suspended = true;
  clearInput();
  action.disabled = true;
  byId('error-message').textContent = text;
  unavailable.hidden = false;
}

retry.addEventListener('click', () => {
  if (opening) enterScene(opening.feedback);
  else location.reload();
});
canvas.addEventListener('webglcontextlost', (event) => {
  event.preventDefault();
  unavailableMessage('3D 화면 연결이 끊겼어요. 복구를 기다리거나 다시 열어 주세요.');
});
canvas.addEventListener('webglcontextrestored', () => {
  if (opening) return;
  unavailable.hidden = true;
  suspended = false;
  needsDraw = true;
});
try {
  const { makeView } = await import('./view.mjs');
  if (!canvas.getContext('webgl2', { antialias: true, alpha: false })) throw new Error('WebGL 2 is unavailable.');
  const { schoolAssets } = await import('./assets.mjs');
  assets = schoolAssets();
  buildView = makeView;
  new ResizeObserver(() => { needsDraw = true; }).observe(canvas);
  progress = makeProgress(storage, {
    pause() {
      clearInput();
      sound.stopVoice();
      for (const panel of [map, diary, ending, conversation, settings]) if (panel.open) panel.close();
    },
    load(next, feedback) {
      world = next;
      latest = undefined;
      carryTime = 0;
      activeId = undefined;
      destination = undefined;
      guide = world.restroom?.sinkSign === 'asked' ? 'sinkSign' : undefined;
      animationTime = 0;
      view?.resetAnimation();
      const showFootsteps = !world.greeted || (world.lunch && !world.restroom) || world.restroom?.sinkSign === 'asked';
      hint.setAttribute('aria-pressed', String(Boolean(showFootsteps)));
      showGoal();
      enterScene(feedback);
      needsDraw = true;
    },
  });
  await progress.load();
  requestAnimationFrame(tick);
} catch (error) {
  console.error(error);
  unavailableMessage('3D 교실을 열 수 없어요. WebGL 2를 지원하는 브라우저에서 다시 열어 주세요.');
}
