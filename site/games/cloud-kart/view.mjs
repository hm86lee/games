import { ROAD, STEP, mix, pointAt, wrap } from './courses.mjs';

const cameraBack = 220;
const viewDistance = STEP * 104;
const TAU = Math.PI * 2;

function polygon(ctx, color, ...points) {
  ctx.fillStyle = color;
  ctx.beginPath();
  ctx.moveTo(points[0], points[1]);
  for (let i = 2; i < points.length; i += 2) ctx.lineTo(points[i], points[i + 1]);
  ctx.closePath();
  ctx.fill();
}

function ellipse(ctx, color, x, y, rx, ry) {
  ctx.fillStyle = color;
  ctx.beginPath();
  ctx.ellipse(x, y, rx, ry, 0, 0, TAU);
  ctx.fill();
}

function round(ctx, color, x, y, w, h, r) {
  ctx.fillStyle = color;
  ctx.beginPath();
  ctx.roundRect(x, y, w, h, r);
  ctx.fill();
}

function sky(ctx, w, h, course, heading, time, horizon) {
  const gradient = ctx.createLinearGradient(0, 0, 0, horizon + h * .28);
  gradient.addColorStop(0, course.sky[0]);
  gradient.addColorStop(1, course.sky[1]);
  ctx.fillStyle = gradient;
  ctx.fillRect(0, 0, w, h);
  const orb = Math.min(w, h) * .076;
  ellipse(ctx, '#ffffff24', w * .77, h * .177, orb * 1.32, orb * 1.32);
  ellipse(ctx, course.theme === 'violet' ? '#fff3db' : '#ffefb3', w * .77, h * .177, orb, orb);
  if (course.theme === 'violet') {
    for (let i = 0; i < 25; i++) {
      const x = wrap(i * 73.4 + 22, w);
      const y = wrap(i * 37.2, horizon * .85);
      ellipse(ctx, i % 3 ? '#ffefd2a0' : '#ffffff', x, y, i % 3 ? 1.3 : 2, i % 3 ? 1.3 : 2);
    }
  }
  for (let i = 0; i < 6; i++) {
    const x = wrap(i * w * .26 - heading * w * .12 + time * (i % 2 ? 3 : 5), w * 1.65) - w * .26;
    const y = h * (.115 + (i * 31 % 13) * .014);
    const r = Math.max(14, Math.min(w, h) * (.034 + i % 3 * .013));
    const color = course.theme === 'violet' ? '#daccf285' : '#f7fff1bb';
    ellipse(ctx, color, x, y, r * 2.4, r * .44);
    ellipse(ctx, color, x + r * .43, y - r * .28, r * 1.26, r * .63);
    ellipse(ctx, color, x - r * .6, y - r * .25, r * .73, r * .55);
  }
  course.hill.forEach((color, layer) => {
    ctx.fillStyle = color;
    ctx.beginPath();
    ctx.moveTo(0, h);
    for (let x = 0; x <= w + 10; x += 8) {
      const shift = x / w * (layer + 2.8) + Math.sin(heading) * (layer + 1) * .6 + layer * 3;
      const wave = Math.sin(shift * 2.8) * .31 + Math.cos(shift * 6) * .15;
      const y = horizon + h * (layer * .043 - .034 + wave * .12);
      ctx.lineTo(x, y);
    }
    ctx.lineTo(w, h);
    ctx.fill();
  });
}

function strip(ctx, color, a, b, from, to) {
  polygon(ctx, color, a.x + a.sw * from, a.y, a.x + a.sw * to, a.y, b.x + b.sw * to, b.y, b.x + b.sw * from, b.y);
}

function roadRow(ctx, w, course, a, b, index) {
  const alternate = Math.floor(index / 3) % 2;
  ctx.fillStyle = course.ground[alternate];
  ctx.fillRect(0, b.y, w, a.y - b.y + 1);
  b = { ...b, y: b.y - .65 };
  if (course.theme === 'coral') strip(ctx, alternate ? '#f7cf97' : '#f5d59f', a, b, -1.39, 1.39);
  strip(ctx, '#162e3d', a, b, -1.112, 1.112);
  strip(ctx, course.verge[alternate], a, b, -1.095, 1.095);
  strip(ctx, course.road[alternate], a, b, -1, 1);
  strip(ctx, '#ffffff69', a, b, -.981, -.963);
  strip(ctx, '#ffffff69', a, b, .963, .981);
  if (index % 10 < 4) {
    for (const lane of [-.33, .33]) strip(ctx, '#f4f7ed4d', a, b, lane - .013, lane + .013);
  }
  if (index === course.ticks - 1 || index === 0) {
    for (let tile = 0; tile < 12; tile++) {
      const start = -1 + tile / 6;
      strip(ctx, (tile + Number(index === 0)) % 2 ? '#f9f4d7' : '#223849', a, b, start, start + 1 / 6);
    }
  }
}

function tree(ctx, course, variant) {
  ellipse(ctx, '#20324247', 2, -1, 32, 8);
  if (course.prop === 'palm') {
    polygon(ctx, '#af714e', -6, 0, 4, 0, -8, -68, -15, -71);
    for (let i = 0; i < 5; i++) {
      ctx.save();
      ctx.translate(-11, -68);
      ctx.rotate((i - 2) * .61);
      polygon(ctx, i % 2 ? '#267a76' : '#47a98b', 0, 0, -13, -9, -7, -31, 2, -43, 12, -26, 10, -13);
      ctx.restore();
    }
  } else if (course.prop === 'crystal') {
    polygon(ctx, '#695b9a', -24, -2, -30, -32, -14, -64, -2, -31, 3, 0);
    polygon(ctx, '#a991ee', -1, 0, -10, -49, 5, -88, 24, -61, 17, -5);
    polygon(ctx, '#e1c9ff', 5, -88, 24, -61, 6, -51, -10, -49);
    polygon(ctx, '#8266b9', 6, -51, 24, -61, 17, -5, 4, 0);
    polygon(ctx, '#dcc6ff', 16, -2, 25, -33, 38, -41, 40, -22, 31, 0);
  } else {
    round(ctx, '#805d48', -5, -53, 11, 53, 4);
    const colors = variant ? ['#387d67', '#54a16f', '#9bce78'] : ['#388776', '#52a98b', '#9ad4a0'];
    ellipse(ctx, colors[0], 0, -45, 29, 22);
    ellipse(ctx, colors[1], -5, -64, 30, 27);
    ellipse(ctx, colors[2], -10, -74, 17, 13);
    ellipse(ctx, colors[1], 11, -71, 14, 21);
  }
}

function windmill(ctx, time) {
  ellipse(ctx, '#23474945', 8, 0, 39, 8);
  polygon(ctx, '#f0dbac', -25, 0, 25, 0, 17, -88, -17, -88);
  polygon(ctx, '#c4866b', 7, 0, 25, 0, 17, -88, 10, -88);
  polygon(ctx, '#f07f66', -26, -83, 24, -83, 0, -118);
  round(ctx, '#6a6263', -6, -24, 15, 24, 3);
  ctx.save();
  ctx.translate(-1, -84);
  ctx.rotate(time * .7);
  for (let i = 0; i < 4; i++) {
    polygon(ctx, '#fff0c6', -3, 2, 5, 2, 14, -52, -6, -52);
    ctx.rotate(Math.PI / 2);
  }
  ellipse(ctx, '#f08b72', 0, 0, 8, 8);
  ctx.restore();
}

function arrow(ctx, side, course) {
  round(ctx, '#f3d7a4', -16, -46, 4, 46, 2);
  round(ctx, '#f3d7a4', 12, -46, 4, 46, 2);
  round(ctx, '#213649', -26, -54, 52, 29, 5);
  round(ctx, course.accent, -24, -52, 48, 25, 4);
  ctx.save();
  ctx.scale(side, 1);
  polygon(ctx, '#26384b', -13, -42, 6, -42, 6, -47, 16, -39.5, 6, -32, 6, -37, -13, -37);
  ctx.restore();
}

function gate(ctx, title) {
  for (const side of [-1, 1]) {
    const x = side * 133;
    round(ctx, '#293b43', x - 8, -135, 16, 135, 4);
    for (let i = 0; i < 5; i++) round(ctx, i % 2 ? '#f67769' : '#f1dfb5', x - 6, -126 + i * 25, 12, 20, 2);
  }
  round(ctx, '#263d48', -147, -146, 294, 41, 9);
  round(ctx, '#ffd783', -144, -143, 288, 4, 2);
  ctx.fillStyle = '#fff4d6';
  ctx.font = '900 22px system-ui, sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText(title, 0, -119);
}

function box(ctx, time, lane) {
  const y = -32 + Math.sin(time * 5 + lane * 6) * 4;
  ellipse(ctx, '#21384560', 0, 0, 18, 5);
  ctx.save();
  ctx.translate(0, y);
  ctx.scale(.72 + Math.abs(Math.cos(time * 1.8 + lane)) * .28, 1);
  ctx.rotate(Math.PI / 4);
  round(ctx, '#194861', -15, -15, 30, 30, 4);
  round(ctx, '#62eddd', -13, -13, 26, 26, 4);
  round(ctx, '#d6fff2', -10, -10, 20, 20, 3);
  ctx.restore();
  ctx.fillStyle = '#22435a';
  ctx.textAlign = 'center';
  ctx.font = '900 17px system-ui, sans-serif';
  ctx.fillText('?', 0, y + 6);
}

function kart(ctx, racer, time) {
  const { driver } = racer;
  ellipse(ctx, '#172c3d60', 0, -3, 58, 11);
  ctx.save();
  const lean = racer.drift ? racer.drift * -.15 : racer.turn * -.044;
  ctx.rotate(lean);
  const bounce = Math.sin(time * (20 + racer.speed * .016)) * Math.min(2.4, racer.speed * .003);
  ctx.translate(0, bounce);
  if (racer.boost > 0 || racer.charge >= .52) {
    const plume = (Math.sin(time * 71) + 1) * 4;
    for (const side of [-1, 1]) {
      const x = side * 35;
      const color = racer.charge >= 1.24 ? '#ffc55d' : '#77fff9';
      polygon(ctx, color, x - 9, -20, x + 9, -20, x + side * 8, 9 + plume, x - side * 4, 3);
      polygon(ctx, '#fff8cf', x - 4, -19, x + 5, -19, x + side * 4, 1 + plume);
    }
  }
  for (const side of [-1, 1]) {
    round(ctx, '#172937', side * 45 - 11, -31, 22, 30, 7);
    for (let i = 0; i < 3; i++) round(ctx, '#354654', side * 45 - 9, -26 + i * 8, 17, 2, 1);
  }
  round(ctx, '#273a4a', -38, -48, 76, 27, 11);
  if (driver.shape === 'star') {
    const points = [];
    for (let i = 0; i < 10; i++) {
      const rad = TAU * i / 10 - Math.PI / 2;
      const radius = i % 2 ? 19 : 28;
      points.push(Math.cos(rad) * radius, -62 + Math.sin(rad) * radius);
    }
    polygon(ctx, driver.skin, ...points);
  } else {
    ellipse(ctx, driver.skin, 0, -63, 24, 22);
    if (driver.shape === 'cloud') {
      ellipse(ctx, driver.skin, -15, -66, 14, 15);
      ellipse(ctx, '#fffbec', -3, -76, 17, 14);
      ellipse(ctx, driver.skin, 13, -68, 15, 15);
    } else {
      ellipse(ctx, '#53b57d', 8, -90, 15, 6);
      ellipse(ctx, '#7ad583', -5, -89, 10, 6);
      round(ctx, '#428569', -2, -92, 4, 10, 2);
    }
  }
  round(ctx, '#44657a', -22, -68, 44, 8, 4);
  round(ctx, driver.trim, -20, -57, 40, 9, 4);
  round(ctx, driver.color, -49, -41, 98, 32, 11);
  round(ctx, driver.trim, -43, -40, 86, 11, 5);
  round(ctx, '#293c4c', -44, -19, 88, 13, 6);
  round(ctx, '#6c818d', -20, -16, 40, 5, 2);
  round(ctx, '#ffe8a8', -43, -28, 15, 7, 3);
  round(ctx, '#ffe8a8', 28, -28, 15, 7, 3);
  if (racer.shield > 0) {
    ellipse(ctx, '#9efde92b', 0, -43, 65, 56);
    ctx.strokeStyle = '#a2ffee';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.ellipse(0, -43, 64, 55, 0, 0, TAU);
    ctx.stroke();
  }
  ctx.restore();
}

function drawMap(ctx, race, w, h) {
  ctx.clearRect(0, 0, w, h);
  const samples = race.course.samples;
  const minX = Math.min(...samples.map(({ x }) => x));
  const maxX = Math.max(...samples.map(({ x }) => x));
  const minZ = Math.min(...samples.map(({ z }) => z));
  const maxZ = Math.max(...samples.map(({ z }) => z));
  const scale = Math.min((w - 16) / (maxX - minX), (h - 16) / (maxZ - minZ));
  const xAt = (point) => w * .5 + (point.x - (minX + maxX) * .5) * scale;
  const yAt = (point) => h * .5 + (point.z - (minZ + maxZ) * .5) * scale;
  ctx.beginPath();
  ctx.moveTo(xAt(samples[0]), yAt(samples[0]));
  for (let i = 3; i < samples.length; i += 3) ctx.lineTo(xAt(samples[i]), yAt(samples[i]));
  ctx.closePath();
  ctx.lineJoin = 'round';
  ctx.strokeStyle = '#7196a3';
  ctx.lineWidth = 4;
  ctx.stroke();
  ellipse(ctx, '#fff2cd', xAt(samples[0]), yAt(samples[0]), 3.7, 3.7);
  for (const racer of [...race.racers].reverse()) {
    const at = pointAt(race.course, racer.z);
    const player = racer === race.player;
    if (player) ellipse(ctx, '#fffdf1', xAt(at), yAt(at), 6, 6);
    ellipse(ctx, racer.driver.color, xAt(at), yAt(at), player ? 4 : 2.8, player ? 4 : 2.8);
  }
}

export function makeView(canvas, minimap, reducedMotion) {
  const ctx = canvas.getContext('2d', { alpha: false });
  const map = minimap.getContext('2d');
  let width = 1;
  let height = 1;
  let density = 1;
  let cachedSize = '';
  let cameraLane = 0;
  let lastRace;
  let nextMap = 0;

  function resize() {
    const bounds = canvas.getBoundingClientRect();
    width = Math.max(1, bounds.width);
    height = Math.max(1, bounds.height);
    density = Math.min(2, window.devicePixelRatio || 1);
    const key = [width, height, density].join('/');
    if (key === cachedSize) return;
    cachedSize = key;
    canvas.width = Math.round(width * density);
    canvas.height = Math.round(height * density);
  }

  function draw(race, delta) {
    resize();
    if (race !== lastRace) {
      lastRace = race;
      cameraLane = race.player.lane;
      nextMap = 0;
    }
    const w = width;
    const h = height;
    const course = race.course;
    const time = reducedMotion.matches ? 0 : race.time;
    const at = race.player.z;
    const anchor = pointAt(course, at);
    const tangent = anchor.heading;
    const rx = Math.cos(tangent);
    const rz = Math.sin(tangent);
    const horizon = h * .37;
    const focal = Math.min(w * .91, h * .9);
    const eye = (h * .80 - horizon) * cameraBack / focal;
    cameraLane = mix(cameraLane, race.player.lane * .79, Math.min(1, delta * 7));
    ctx.setTransform(density, 0, 0, density, 0, 0);
    sky(ctx, w, h, course, tangent, time, horizon);
    const project = (z, lane = 0) => {
      const sample = pointAt(course, z);
      const depth = z - at + cameraBack;
      const scale = focal / depth;
      const lateral = (sample.x - anchor.x) * rx + (sample.z - anchor.z) * rz;
      return {
        x: w * .5 + (lateral + ROAD * (lane - cameraLane)) * scale,
        y: horizon + (anchor.y + eye - sample.y) * scale,
        sw: ROAD * scale,
        scale,
      };
    };

    const first = Math.ceil((at - cameraBack + 28) / STEP);
    const rows = [];
    const sprites = [];
    let top = Infinity;
    let near = project(first * STEP);
    for (let i = first; i <= first + viewDistance / STEP; i++) {
      const index = wrap(i, course.ticks);
      const distance = i * STEP;
      const far = project(distance + STEP);
      if (far.y < top && far.y < near.y) {
        rows.push({ near: { ...near, y: Math.min(near.y, top + 1) }, far, index });
        top = far.y;
        if (near.y < h * 1.34 && index > 7 && index < course.ticks - 7) {
          const side = index % 2 ? -1 : 1;
          if (index % 6 === 2 || index % 7 === 1) {
            const lane = side * (1.43 + (index * 11 % 14) * .082);
            sprites.push({ z: distance, lane, paint: () => tree(ctx, course, index % 3) });
          }
          if (index % 47 === 14 && course.theme === 'mint') {
            sprites.push({ z: distance, lane: side * 2.4, paint: () => windmill(ctx, time) });
          }
          const curve = pointAt(course, distance + STEP * 5).curve;
          if (index % 17 === 4 && Math.abs(curve) > .65) {
            sprites.push({ z: distance, lane: Math.sign(curve) * -1.29, paint: () => arrow(ctx, Math.sign(curve), course) });
          }
        }
      }
      near = far;
    }
    for (let i = rows.length - 1; i >= 0; i--) {
      const { near: bottom, far, index } = rows[i];
      roadRow(ctx, w, course, bottom, far, index);
    }
    const nearZ = at - cameraBack + 32;
    const absolute = (local) => nearZ + wrap(local - nearZ, course.length);
    const start = absolute(0);
    if (start - at < viewDistance) sprites.push({ z: start, lane: 0, paint: () => gate(ctx, course.name) });
    for (const pad of course.pads) {
      const z = absolute(pad.at);
      if (z - at > viewDistance) continue;
      const a = project(z - 8);
      const b = project(z + 16);
      if (a.y > h * 1.4 || b.y < top - 1) continue;
      strip(ctx, '#153c55', a, b, pad.lane - .26, pad.lane + .26);
      strip(ctx, '#4dede1', a, b, pad.lane - .23, pad.lane + .23);
      polygon(ctx, '#ecffe8', a.x + a.sw * (pad.lane - .17), a.y, a.x + a.sw * (pad.lane + .17), a.y,
        b.x + b.sw * pad.lane, b.y, a.x + a.sw * pad.lane, mix(a.y, b.y, .4));
    }
    for (const item of race.boxes) {
      const z = absolute(item.at);
      if (item.ready <= race.time && z - at < viewDistance) {
        sprites.push({ z, lane: item.lane, paint: () => box(ctx, time, item.lane) });
      }
    }
    for (const wake of race.wakes) {
      const z = absolute(wake.at);
      if (z - at < viewDistance) {
        sprites.push({ z, lane: wake.lane, paint: () => {
          ellipse(ctx, '#202c465c', 0, 0, 22, 7);
          ellipse(ctx, '#ffc47c', 0, -12, 24, 15);
          ellipse(ctx, '#555171', 0, -12, 15, 8);
          ellipse(ctx, '#fff6be', -6, -23, 8, 3);
        } });
      }
    }
    for (const racer of race.racers.slice(1)) {
      const z = absolute(wrap(racer.z, course.length));
      if (z - at < viewDistance) {
        sprites.push({ z, lane: racer.lane, paint: () => kart(ctx, racer, time) });
      }
    }
    sprites.sort((a, b) => b.z - a.z);
    const playerPaint = { z: at, lane: race.player.lane, paint: () => kart(ctx, race.player, time), player: true };
    sprites.splice(sprites.findLastIndex(({ z }) => z >= at) + 1, 0, playerPaint);
    for (const sprite of sprites) {
      const screen = project(sprite.z, sprite.lane);
      if (screen.y < top - 1 || screen.y > h * 1.4 || screen.x < -w * .5 || screen.x > w * 1.5) continue;
      const spriteScale = sprite.player ? Math.min(screen.scale * .9, w * .0106) : screen.scale;
      ctx.save();
      ctx.translate(screen.x, screen.y);
      ctx.scale(spriteScale, spriteScale);
      sprite.paint();
      ctx.restore();
    }
    if (race.player.boost > 0 && !reducedMotion.matches) {
      for (let i = 0; i < 6; i++) {
        const dx = (.57 + (i % 3) * .13) * w;
        const dy = (.27 + (i % 3) * .14) * h + wrap(time * 154 + i * 13, 37);
        const side = i < 3 ? -1 : 1;
        const x = w * .5 + dx * side * .88;
        polygon(ctx, '#fff8dd87', x, dy, x - side * 37, dy - 21, x - side * 25, dy - 18);
      }
    }
    nextMap -= delta;
    if (nextMap <= 0) {
      drawMap(map, race, minimap.width, minimap.height);
      nextMap = .08;
    }
  }

  return { draw };
}
