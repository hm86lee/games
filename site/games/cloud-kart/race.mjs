import { LAPS, ROAD, STEP, clamp, pointAt, rivals, wrap } from './courses.mjs';

export const items = {
  gust: { name: '돌풍', icon: '»', detail: '잠깐 더 빠르게 달려요.' },
  bubble: { name: '보호방울', icon: '◉', detail: '충돌을 한 번 막아요.' },
  wake: { name: '바람고리', icon: '◎', detail: '뒤따라오는 카트를 느리게 해요.' },
};

const neutral = { steer: 0, gas: false, brake: false, drift: false, item: false };
const itemOrder = Object.keys(items);
const boxCooldown = 4.6;
const finishLine = (race) => race.course.length * LAPS;

function kart(driver, z, lane) {
  return {
    driver, z, lane, speed: 0, turn: 0, drift: 0, charge: 0, boost: 0, slow: 0, shield: 0, item: null,
    lastItem: false, contact: 0, wall: 0, finished: null, notice: '', noticeTime: 0,
  };
}

export function createRace(course, driver, mode, autoGas = false) {
  const race = {
    course, mode, autoGas, phase: 'countdown', countdown: 3.2, time: 0, random: 982451653,
    boxes: course.boxes.map((box) => ({ ...box, ready: 0 })), wakes: [], racers: [],
    player: kart(driver, -94, 0), event: 0,
  };
  race.racers.push(race.player);
  if (mode === 'race') {
    rivals.filter((rival) => rival !== driver && rival.name !== driver.name).forEach((rival, i) => {
      const bot = kart(rival, -23 - 29 * i + (i === 4 ? -23 : 0), i % 2 ? .47 : -.47);
      bot.pace = [820, 885, 849, 905, 864][i];
      bot.targetLane = bot.lane;
      bot.index = i + 1;
      race.racers.push(bot);
    });
  }
  return race;
}

function random(race) {
  race.random = (Math.imul(1664525, race.random) + 1013904223) >>> 0;
  return race.random / 4294967296;
}

function notify(race, racer, message) {
  if (racer !== race.player) return;
  racer.notice = message;
  racer.noticeTime = 1.5;
  race.event++;
}

function boost(race, racer, duration, message) {
  racer.boost = Math.max(racer.boost, duration);
  notify(race, racer, message);
}

function useItem(race, racer) {
  const item = racer.item;
  if (!item) return;
  racer.item = null;
  if (item === 'gust') {
    boost(race, racer, 1.65, '돌풍 부스트!');
  } else if (item === 'bubble') {
    racer.shield = 6;
    notify(race, racer, '보호방울 작동!');
  } else {
    race.wakes.push({ at: wrap(racer.z - 48, race.course.length), lane: racer.lane, owner: racer, until: race.time + 8 });
    notify(race, racer, '바람고리 놓기!');
  }
}

function impact(race, racer, duration, message) {
  if (racer.shield > 0) {
    racer.shield = 0;
    notify(race, racer, '보호방울이 막았어요!');
    return;
  }
  racer.slow = Math.max(racer.slow, duration);
  racer.boost = 0;
  racer.speed *= .81;
  notify(race, racer, message);
}

function passed(course, previous, current, target) {
  const distance = wrap(target - previous, course.length);
  return distance > 0 && distance <= current - previous;
}

function crosses(race, racer, previous) {
  const course = race.course;
  for (const pad of course.pads) {
    if (Math.abs(racer.lane - pad.lane) < .29 && passed(course, previous, racer.z, pad.at)) {
      boost(race, racer, .9, '노면 부스트!');
    }
  }
  for (const box of race.boxes) {
    if (!racer.item && box.ready <= race.time && Math.abs(racer.lane - box.lane) < .33 && passed(course, previous, racer.z, box.at)) {
      if (race.mode === 'trial') {
        racer.item = 'gust';
      } else {
        racer.item = itemOrder[Math.floor(random(race) * itemOrder.length)];
      }
      racer.useAt = race.time + 1 + random(race) * 2;
      box.ready = race.time + boxCooldown;
      notify(race, racer, items[racer.item].name + ' 획득!');
    }
  }
  for (const wake of race.wakes) {
    if (wake.owner !== racer && wake.until > race.time && Math.abs(wake.lane - racer.lane) < .29 && passed(course, previous, racer.z, wake.at)) {
      wake.until = 0;
      impact(race, racer, 1.04, '바람고리에 걸렸어요!');
    }
  }
}

function updatePlayer(race, control, dt) {
  const racer = race.player;
  const previous = racer.z;
  const offRoad = Math.abs(racer.lane) > 1;
  const canDrift = racer.speed > 355 && !offRoad && !control.brake;
  if (control.drift && control.steer && canDrift && !racer.drift) racer.drift = Math.sign(control.steer);
  if (racer.drift && (!control.drift || !canDrift)) {
    if (canDrift && racer.charge >= .52) {
      const strong = racer.charge >= 1.24;
      boost(race, racer, strong ? 1.35 : .68, strong ? '강력한 드리프트 부스트!' : '드리프트 부스트!');
    }
    racer.charge = 0;
    racer.drift = 0;
  }
  if (racer.drift) racer.charge = Math.min(1.8, racer.charge + dt);
  if (control.item && !racer.lastItem) useItem(race, racer);
  racer.lastItem = control.item;

  const accelerating = (control.gas || race.autoGas) && !control.brake;
  const boosted = racer.boost > 0 && !control.brake;
  const maximum = racer.driver.speed * (offRoad ? .58 : 1) * (racer.slow > 0 ? .59 : 1) * (boosted ? 1.27 : 1);
  const thrust = control.brake ? -790 : boosted ? 780 : accelerating ? racer.driver.accel : -205;
  racer.speed = clamp(racer.speed + thrust * dt, 0, Math.max(maximum, racer.speed - 1050 * dt));
  const speedRatio = Math.min(1.14, racer.speed / racer.driver.speed);
  const steer = racer.drift ? racer.drift * .51 + control.steer * .75 : control.steer;
  const turnTarget = steer * (.93 + speedRatio * .55) * racer.driver.grip;
  racer.turn += (turnTarget - racer.turn) * Math.min(1, dt * 11);
  const curve = pointAt(race.course, racer.z).curve;
  const pull = curve * speedRatio * speedRatio * (racer.drift ? .37 : .56);
  racer.lane += (racer.turn * speedRatio - pull) * dt;
  if (Math.abs(racer.lane) > 1.46) {
    racer.lane = Math.sign(racer.lane) * 1.46;
    if (racer.wall <= 0) {
      racer.wall = .8;
      impact(race, racer, .55, '가장자리에 닿았어요!');
      racer.lane *= .89;
    }
  }
  racer.z += racer.speed * dt;
  crosses(race, racer, previous);
}

function updateRival(race, racer, dt) {
  const previous = racer.z;
  const curve = pointAt(race.course, racer.z + STEP * 3).curve;
  const target = (racer.pace - Math.min(158, Math.abs(curve) * 40)) * (racer.slow > 0 ? .59 : 1) * (racer.boost > 0 ? 1.2 : 1);
  racer.speed += clamp(target - racer.speed, -485 * dt, (racer.boost > 0 ? 630 : 440) * dt);
  const swing = racer.targetLane * .65 + Math.sin(racer.z / 620 + racer.index * 2.4) * .36 - curve * .08;
  racer.turn = (clamp(swing, -.82, .82) - racer.lane) * 1.9;
  racer.lane += racer.turn * dt;
  if (racer.item && race.time > racer.useAt) useItem(race, racer);
  racer.z += racer.speed * dt;
  crosses(race, racer, previous);
}

function touchRivals(race) {
  const player = race.player;
  if (player.contact > 0 || player.finished !== null) return;
  for (const racer of race.racers.slice(1)) {
    if (racer.finished !== null || Math.abs(player.z - racer.z) > 24 || Math.abs(player.lane - racer.lane) > .21) continue;
    const side = player.lane > racer.lane ? 1 : -1;
    player.lane = clamp(player.lane + side * .115, -1.46, 1.46);
    racer.lane -= side * .12;
    player.contact = .68;
    if (player.shield > 0) {
      player.shield = 0;
      notify(race, player, '보호방울이 막았어요!');
    } else {
      player.speed *= .92;
    }
    racer.speed *= .95;
    break;
  }
}

export function updateRace(race, dt, control = neutral) {
  if (race.phase === 'countdown') {
    race.countdown -= dt;
    if (race.countdown <= 0) {
      race.phase = 'running';
      if (control.gas || race.autoGas) race.player.speed = 180;
    }
    return;
  }
  if (race.phase !== 'running') return;
  race.time += dt;
  race.wakes = race.wakes.filter((wake) => wake.until > race.time);
  for (const racer of race.racers) {
    if (racer.finished !== null) continue;
    for (const timer of ['boost', 'slow', 'shield', 'contact', 'wall', 'noticeTime']) {
      racer[timer] = Math.max(0, racer[timer] - dt);
    }
    const before = racer.z;
    if (racer === race.player) updatePlayer(race, control, dt);
    else updateRival(race, racer, dt);
    const line = finishLine(race);
    if (racer.z >= line) {
      racer.finished = race.time - dt * (racer.z - line) / (racer.z - before);
      racer.z = line;
    }
  }
  touchRivals(race);
  if (race.player.finished !== null) race.phase = 'finished';
}

export function raceOrder(race) {
  return [...race.racers].sort((a, b) => {
    if (a.finished !== null || b.finished !== null) return (a.finished ?? Infinity) - (b.finished ?? Infinity);
    return b.z - a.z;
  });
}

export function currentLap(race) {
  return clamp(Math.floor(race.player.z / race.course.length) + 1, 1, LAPS);
}

export function displaySpeed(racer) {
  return Math.round(racer.speed * .195);
}

export { ROAD };
