import { LAPS, courses, drivers } from './courses.mjs';
import { createRace, currentLap, displaySpeed, items, raceOrder, updateRace } from './race.mjs';
import { makeView } from './view.mjs';

const byId = (id) => document.getElementById(id);
const setup = byId('setup');
const lobby = byId('lobby');
const raceView = byId('race-view');
const pauseButton = byId('pause');
const pauseOverlay = byId('paused');
const resultOverlay = byId('results');
const soundButton = byId('sound');
const itemButton = document.querySelector('[data-control="item"]');
const motion = matchMedia('(prefers-reduced-motion: reduce)');
const view = makeView(byId('track'), byId('map'), motion);
const storageKey = 'tiny-playground.cloud-kart.v1';
const fixedStep = 1 / 60;
let race;
let paused = false;
let lastFrame = 0;
let lastRank;
let lastLap;
let lastSignal;
let lastEvent;
let accumulator = 0;
let frameId = 0;

function readSave() {
  try {
    const value = JSON.parse(localStorage.getItem(storageKey));
    if (value && typeof value === 'object') return value;
  } catch {
    // Play remains available when storage is disabled or damaged.
  }
  return {};
}

let save = readSave();
let selection = {
  course: courses.some(({ id }) => id === save.course) ? save.course : courses[0].id,
  driver: Number.isInteger(save.driver) && drivers[save.driver] ? save.driver : 0,
  mode: save.mode === 'trial' ? 'trial' : 'race',
  auto: save.auto === true,
};
let sound = save.sound !== false;

function bestTime(course, mode) {
  const value = save.records?.[course + '/' + mode];
  return Number.isFinite(value) && value > 0 ? value : null;
}

function persist(recordKey, time) {
  const latest = readSave();
  const records = { ...save.records, ...latest.records };
  if (recordKey) {
    const previous = records[recordKey];
    records[recordKey] = Number.isFinite(previous) && previous > 0 ? Math.min(previous, time) : time;
  }
  save = { ...selection, sound, records };
  try {
    localStorage.setItem(storageKey, JSON.stringify(save));
  } catch {
    // Keep records in memory for the current visit.
  }
}

function timeText(time) {
  const centiseconds = Math.floor(time * 100);
  const minutes = Math.floor(centiseconds / 6000);
  const seconds = String(Math.floor(centiseconds / 100) % 60).padStart(2, '0');
  return minutes + ':' + seconds + '.' + String(centiseconds % 100).padStart(2, '0');
}

function option(name, value, label, detail, chip, checked) {
  return '<input type="radio" name="' + name + '" id="' + name + '-' + value + '" value="' + value + '"' +
    (checked ? ' checked' : '') + '><label for="' + name + '-' + value + '" style="--chip:' + chip + '">' + label + '<small>' + detail + '</small></label>';
}

byId('courses').innerHTML = courses.map((course) => (
  option('course', course.id, course.name, course.difficulty, 'linear-gradient(90deg,' + course.accent + ',' + course.sky[0] + ')', selection.course === course.id)
)).join('');
byId('drivers').innerHTML = drivers.map((driver, index) => (
  option('driver', index, driver.name, driver.style, driver.color, selection.driver === index)
)).join('');
byId(selection.mode + '-mode').checked = true;
byId('auto').checked = selection.auto;

function refreshSetup() {
  const course = courses.find(({ id }) => id === selection.course);
  const record = bestTime(course.id, selection.mode);
  byId('course-detail').textContent = course.detail + ' · ' + LAPS + '랩' + (record ? ' · 최고 ' + timeText(record) : '');
}

function readSelection() {
  const options = new FormData(setup);
  selection = { course: options.get('course'), driver: Number(options.get('driver')), mode: options.get('mode'), auto: byId('auto').checked };
}

function refreshSound() {
  soundButton.textContent = sound ? '소리 켜짐' : '소리 꺼짐';
  soundButton.setAttribute('aria-pressed', String(sound));
}

let audio;
let motor;
let motorVolume;
function enableAudio() {
  if (!sound) return;
  if (!audio) {
    const Audio = window.AudioContext || window.webkitAudioContext;
    if (!Audio) return;
    try {
      audio = new Audio();
      motor = audio.createOscillator();
      motor.type = 'triangle';
      motorVolume = audio.createGain();
      motorVolume.gain.value = 0;
      motor.connect(motorVolume).connect(audio.destination);
      motor.start();
    } catch {
      audio = null;
      return;
    }
  }
  if (audio.state === 'suspended') audio.resume().catch(() => {});
}

function engineNoise(speed, boost = false) {
  if (!audio || !motorVolume) return;
  const time = audio.currentTime;
  motor.frequency.setTargetAtTime(46 + speed * .139 + (boost ? 21 : 0), time, .056);
  motorVolume.gain.setTargetAtTime(sound && speed > 0 ? .017 + speed * .000016 : 0, time, .045);
}

function chirp(...notes) {
  if (!sound || audio?.state !== 'running') return;
  notes.forEach((frequency, i) => {
    const start = audio.currentTime + i * .10;
    const tone = audio.createOscillator();
    const volume = audio.createGain();
    tone.type = 'sine';
    tone.frequency.value = frequency;
    volume.gain.setValueAtTime(.09, start);
    volume.gain.exponentialRampToValueAtTime(.001, start + .19);
    tone.connect(volume).connect(audio.destination);
    tone.start(start);
    tone.stop(start + .2);
  });
}

refreshSetup();
refreshSound();

const controls = {
  ArrowLeft: 'left', KeyA: 'left', ArrowRight: 'right', KeyD: 'right',
  ArrowUp: 'gas', KeyW: 'gas', ArrowDown: 'brake', KeyS: 'brake', Space: 'drift', KeyX: 'item',
};
const keys = new Set();
const pointers = new Map();
let itemQueued = false;
const announce = (message) => { byId('announcement').textContent = message; };
const isDriving = () => race && !paused && race.phase !== 'finished';

function resetInput() {
  keys.clear();
  for (const { button } of pointers.values()) button.removeAttribute('data-held');
  pointers.clear();
  itemQueued = false;
}

function getControl() {
  const values = new Set([...keys].map((key) => controls[key]));
  for (const { control } of pointers.values()) values.add(control);
  const item = itemQueued;
  if (race.phase === 'running') itemQueued = false;
  return {
    steer: Number(values.has('right')) - Number(values.has('left')),
    gas: values.has('gas'), brake: values.has('brake'), drift: values.has('drift'), item,
  };
}

window.addEventListener('keydown', (event) => {
  if (event.ctrlKey || event.altKey || event.metaKey || !race || race.phase === 'finished') return;
  if (event.code === 'Escape' && !event.repeat) {
    event.preventDefault();
    setPaused(!paused);
    return;
  }
  if (!isDriving() || !controls[event.code]) return;
  if (event.code === 'Space' && event.target.closest?.('button, a, input')) return;
  event.preventDefault();
  keys.add(event.code);
  if (event.code === 'KeyX' && !event.repeat) itemQueued = true;
});

window.addEventListener('keyup', (event) => { keys.delete(event.code); });

function release(event) {
  const entry = pointers.get(event.pointerId);
  if (!entry) return;
  pointers.delete(event.pointerId);
  if (![...pointers.values()].some(({ button }) => button === entry.button)) entry.button.removeAttribute('data-held');
}

document.querySelectorAll('[data-control]').forEach((button) => {
  button.addEventListener('pointerdown', (event) => {
    if (!isDriving() || button.disabled || event.button !== 0) return;
    event.preventDefault();
    const control = button.dataset.control;
    if (control === 'item') itemQueued = true;
    pointers.set(event.pointerId, { control, button });
    button.setAttribute('data-held', '');
    button.setPointerCapture(event.pointerId);
  });
  for (const type of ['pointerup', 'pointercancel', 'lostpointercapture']) button.addEventListener(type, release);
});
itemButton.addEventListener('click', (event) => { if (event.detail === 0 && isDriving()) itemQueued = true; });

window.addEventListener('blur', resetInput);
document.addEventListener('visibilitychange', () => {
  if (document.hidden && isDriving()) setPaused(true);
});

function setPaused(value) {
  resetInput();
  paused = value;
  pauseOverlay.hidden = !paused;
  byId('touch').inert = paused;
  pauseButton.textContent = paused ? '계속 달리기' : '일시 정지';
  if (paused) {
    cancelAnimationFrame(frameId);
    frameId = 0;
    engineNoise(0);
    byId('resume').focus();
  } else {
    lastFrame = 0;
    raceView.focus({ preventScroll: true });
    frameId = requestAnimationFrame(frame);
  }
}

function display(el, value) {
  const label = String(value);
  if (el.textContent !== label) el.textContent = label;
}

function updateHud() {
  const player = race.player;
  const rank = raceOrder(race).indexOf(player) + 1;
  const lap = currentLap(race);
  const signal = race.phase === 'countdown' ? Math.min(3, Math.ceil(race.countdown)) : race.time < .62 ? '출발!' : '';
  const item = items[player.item];
  display(byId('rank'), rank);
  display(byId('lap'), lap + ' / ' + LAPS);
  display(byId('time'), timeText(player.finished ?? race.time));
  display(byId('speed'), displaySpeed(player));
  display(byId('item-icon'), item?.icon ?? '·');
  display(byId('item-name'), item?.name ?? '아이템 없음');
  byId('held-item').classList.toggle('ready', Boolean(item));
  itemButton.disabled = !item;
  if (item) itemButton.title = item.detail;
  else itemButton.removeAttribute('title');
  display(byId('signal'), signal);
  display(byId('notice'), player.noticeTime ? player.notice : '');
  const driftMeter = byId('drift-meter');
  driftMeter.hidden = !player.drift;
  driftMeter.classList.toggle('strong', player.charge >= 1.24);
  if (player.drift) driftMeter.style.setProperty('--fill', Math.round(Math.min(1, player.charge / 1.24) * 100) + '%');
  if (signal && signal !== lastSignal) {
    chirp(...(typeof signal === 'number' ? [440] : [660, 885]));
    announce(String(signal));
  } else if (race.event !== lastEvent && player.noticeTime) {
    chirp(...(player.boost > 0 ? [523, 784] : [640]));
    announce(player.notice);
  } else if (lap !== lastLap) {
    announce(lap + '번째 랩');
  } else if (race.mode === 'race' && rank !== lastRank) {
    announce(rank + '위');
  }
  lastSignal = signal;
  lastEvent = race.event;
  lastLap = lap;
  lastRank = rank;
  engineNoise(race.phase === 'running' ? player.speed : 0, player.boost > 0);
}

function finish() {
  resetInput();
  engineNoise(0);
  chirp(523, 659, 784);
  pauseButton.hidden = true;
  byId('touch').inert = true;
  const time = race.player.finished;
  save = { ...save, records: { ...save.records, ...readSave().records } };
  const previous = bestTime(race.course.id, race.mode);
  const record = previous === null || time < previous;
  persist(race.course.id + '/' + race.mode, time);
  const order = raceOrder(race);
  const standing = order.indexOf(race.player) + 1;
  const title = race.mode === 'race' ? (standing === 1 ? '우승!' : standing + '위로 완주!') : '타임어택 완주!';
  byId('result-course').textContent = race.course.name + ' · ' + (race.mode === 'race' ? '스프린트' : '타임어택');
  byId('result-title').textContent = title;
  byId('finish-time').textContent = timeText(time);
  byId('record').textContent = record ? '새 최고 기록!' : '최고 기록 ' + timeText(previous);
  const standings = byId('standings');
  standings.hidden = race.mode !== 'race';
  standings.replaceChildren();
  if (race.mode === 'race') {
    order.forEach((racer, index) => {
      const row = document.createElement('li');
      const place = document.createElement('span');
      const name = document.createElement('span');
      place.textContent = (index + 1) + '위';
      name.textContent = racer.driver.name;
      if (racer === race.player) row.className = 'player';
      row.append(place, name);
      standings.append(row);
    });
  }
  resultOverlay.hidden = false;
  byId('retry').focus();
  announce(title + ' ' + timeText(time));
}

function frame(now) {
  const elapsed = lastFrame ? Math.min(.12, (now - lastFrame) / 1000) : 0;
  lastFrame = now;
  accumulator += elapsed;
  while (accumulator >= fixedStep) {
    updateRace(race, fixedStep, getControl());
    accumulator -= fixedStep;
  }
  updateHud();
  view.draw(race, elapsed);
  if (race.phase === 'finished') {
    frameId = 0;
    finish();
  } else {
    frameId = requestAnimationFrame(frame);
  }
}

function start() {
  resetInput();
  enableAudio();
  cancelAnimationFrame(frameId);
  race = createRace(courses.find(({ id }) => id === selection.course), drivers[selection.driver], selection.mode, selection.auto);
  paused = false;
  lobby.hidden = true;
  raceView.hidden = false;
  resultOverlay.hidden = true;
  pauseOverlay.hidden = true;
  pauseButton.hidden = false;
  pauseButton.textContent = '일시 정지';
  byId('touch').inert = false;
  byId('rank-box').hidden = selection.mode === 'trial';
  raceView.tabIndex = -1;
  window.scrollTo(0, 0);
  raceView.focus({ preventScroll: true });
  lastFrame = accumulator = 0;
  lastSignal = lastLap = lastRank = lastEvent = null;
  frameId = requestAnimationFrame(frame);
}

function showMenu() {
  cancelAnimationFrame(frameId);
  frameId = 0;
  race = null;
  resetInput();
  engineNoise(0);
  raceView.hidden = true;
  pauseButton.hidden = true;
  lobby.hidden = false;
  refreshSetup();
  setup.querySelector('button').focus();
}

setup.addEventListener('change', () => {
  readSelection();
  persist();
  refreshSetup();
});
setup.addEventListener('submit', (event) => {
  event.preventDefault();
  readSelection();
  persist();
  start();
});
soundButton.addEventListener('click', () => {
  sound = !sound;
  persist();
  refreshSound();
  if (sound) {
    enableAudio();
    chirp(640);
  } else engineNoise(0);
});
pauseButton.addEventListener('click', () => setPaused(!paused));
byId('resume').addEventListener('click', () => setPaused(false));
for (const id of ['retry', 'pause-retry']) byId(id).addEventListener('click', start);
for (const id of ['menu', 'pause-menu']) byId(id).addEventListener('click', showMenu);
