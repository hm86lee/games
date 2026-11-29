(() => {
  'use strict';

  const game = globalThis.RabbitDefense;
  const { board: { width, height }, route, pads, enemies } = game;

  function ellipse(ctx, x, y, rx, ry, color, tilt = 0) {
    ctx.beginPath();
    ctx.ellipse(x, y, rx, ry, tilt, 0, Math.PI * 2);
    ctx.fillStyle = color;
    ctx.fill();
  }

  function rotateAround(ctx, x, y, angle) {
    ctx.translate(x, y);
    ctx.rotate(angle);
    ctx.translate(-x, -y);
  }

  function polygon(ctx, points, color) {
    ctx.beginPath();
    points.forEach(([x, y], index) => {
      if (index === 0) ctx.moveTo(x, y);
      else ctx.lineTo(x, y);
    });
    ctx.closePath();
    ctx.fillStyle = color;
    ctx.fill();
  }

  function tree(ctx, x, y, size, dark) {
    ellipse(ctx, x + size * .18, y + 3, size * .58, size * .2, '#1c392c66');
    ctx.fillStyle = '#604d3a';
    ctx.fillRect(x - size * .09, y - size * .4, size * .18, size * .46);
    const colors = dark ? ['#234739', '#2a5340', '#36634a'] : ['#346249', '#457657', '#57835d'];
    for (let layer = 0; layer < 3; layer++) {
      const offset = layer * size * .24;
      const wing = size * (.63 - layer * .09);
      polygon(ctx, [[x - wing, y - offset - size * .12], [x, y - offset - size * .95], [x + wing, y - offset - size * .12]], colors[layer]);
    }
  }

  function rock(ctx, x, y, size) {
    ellipse(ctx, x + 3, y + 3, size * .7, size * .24, '#1b473a70');
    polygon(ctx, [[x - size * .6, y], [x - size * .42, y - size * .42], [x + size * .13, y - size * .51], [x + size * .58, y - size * .23], [x + size * .55, y + size * .12], [x - size * .15, y + size * .18]], '#76958a');
    polygon(ctx, [[x - size * .6, y], [x + size * .09, y - size * .13], [x + size * .58, y - size * .23], [x + size * .55, y + size * .12], [x - size * .15, y + size * .18]], '#547b6e');
  }

  function lantern(ctx, x, y) {
    ctx.fillStyle = '#3e3328';
    ctx.fillRect(x - 2, y - 15, 4, 18);
    ellipse(ctx, x, y - 17, 12, 12, '#ffe09a40');
    ellipse(ctx, x, y - 17, 5, 6, '#ffdc8c');
    polygon(ctx, [[x - 7, y - 21], [x, y - 26], [x + 7, y - 21]], '#4b412e');
  }

  function sign(ctx, text, x, y) {
    ctx.font = 'bold 17px "Malgun Gothic", sans-serif';
    const span = ctx.measureText(text).width + 24;
    ctx.fillStyle = '#152a22';
    ctx.beginPath();
    ctx.roundRect(x - span / 2, y, span, 28, 7);
    ctx.fill();
    ctx.fillStyle = '#f9e7b7';
    ctx.textAlign = 'center';
    ctx.fillText(text, x, y + 20);
  }

  function drawGate(ctx, portrait) {
    ctx.save();
    if (portrait) rotateAround(ctx, 859, 257, -Math.PI / 2);
    ellipse(ctx, 859, 259, 35, 29, '#24463899');
    ctx.strokeStyle = '#49534a';
    ctx.lineWidth = 25;
    ctx.beginPath();
    ctx.moveTo(834, 280);
    ctx.lineTo(834, 238);
    ctx.quadraticCurveTo(858, 205, 882, 238);
    ctx.lineTo(882, 280);
    ctx.stroke();
    ctx.strokeStyle = '#acaa8c';
    ctx.lineWidth = 16;
    ctx.stroke();
    polygon(ctx, [[857, 237], [866, 250], [857, 272], [849, 250]], '#ffc363');
    polygon(ctx, [[857, 237], [866, 250], [857, 272]], '#ed8e4d');
    sign(ctx, '당근성', 853, portrait ? 183 : 295);
    ctx.restore();
  }

  function drawTerrain(ctx, portrait) {
    const ground = ctx.createLinearGradient(0, 0, width, height);
    ground.addColorStop(0, '#486b45');
    ground.addColorStop(.55, '#4f7852');
    ground.addColorStop(1, '#254e49');
    ctx.fillStyle = ground;
    ctx.fillRect(0, 0, width, height);
    ellipse(ctx, 229, 270, 205, 99, '#7b9b5e24', -.25);
    ellipse(ctx, 530, 318, 165, 104, '#a3a45e1d', .24);
    ellipse(ctx, 777, 419, 151, 94, '#25494039', -.28);

    let seed = 41;
    function next() {
      seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0;
      return seed / 2 ** 32;
    }
    for (let index = 0; index < 2250; index++) {
      const x = next() * width;
      const y = next() * height;
      ellipse(ctx, x, y, 1 + next() * 2.3, .7, index % 3 ? '#1e513924' : '#c0ca8b38', -.35);
    }

    ctx.beginPath();
    route.forEach(([x, y], index) => index ? ctx.lineTo(x, y) : ctx.moveTo(x, y));
    ctx.lineJoin = 'round';
    ctx.lineCap = 'round';
    for (const [lineWidth, color] of [[69, '#1d473a'], [62, '#ab8152'], [49, '#caa16b'], [35, '#d8ae75']]) {
      ctx.lineWidth = lineWidth;
      ctx.strokeStyle = color;
      ctx.stroke();
    }
    ctx.strokeStyle = '#e9c78f96';
    ctx.lineWidth = 2;
    ctx.setLineDash([2, 11]);
    ctx.stroke();
    ctx.setLineDash([]);

    const forest = [
      [19, 118, 45], [20, 68, 35], [53, 47, 31], [309, 65, 38], [342, 90, 45],
      [367, 60, 31], [407, 68, 40], [561, 58, 33], [619, 62, 42], [736, 68, 39],
      [802, 91, 49], [840, 91, 36], [882, 121, 48], [32, 298, 37], [45, 401, 56],
      [85, 435, 45], [20, 463, 48], [136, 487, 42], [176, 503, 24], [342, 481, 40],
      [393, 511, 42], [558, 451, 35], [522, 495, 48], [599, 501, 47],
      [748, 482, 33], [806, 466, 52], [850, 435, 39], [883, 469, 53], [882, 387, 35],
      [503, 329, 34], [528, 353, 34], [313, 299, 31], [46, 228, 29], [702, 198, 27],
    ];
    const depth = portrait ? 0 : 1;
    forest.sort((a, b) => a[depth] - b[depth]).forEach(([x, y, size], index) => {
      ctx.save();
      if (portrait) rotateAround(ctx, x, y, -Math.PI / 2);
      tree(ctx, x, y, size, index % 3 === 0);
      ctx.restore();
    });
    [[212, 70, 19], [116, 250, 18], [304, 180, 26], [287, 324, 17], [447, 89, 21],
      [535, 228, 17], [448, 320, 20], [552, 413, 15], [621, 442, 17], [708, 132, 16],
      [809, 357, 21], [764, 414, 15], [195, 446, 24], [416, 474, 15],
    ].forEach(([x, y, size]) => rock(ctx, x, y, size));

    [[68, 108], [133, 208], [331, 423], [424, 186], [550, 111], [637, 232], [705, 322], [789, 219]]
      .forEach(([x, y]) => {
        ctx.save();
        if (portrait) rotateAround(ctx, x, y, -Math.PI / 2);
        lantern(ctx, x, y);
        ctx.restore();
      });
    for (const [x, y] of pads) ellipse(ctx, x, y + 8, 26, 19, '#a0ab7542');
    [[47, 164], [172, 280], [268, 368], [377, 266], [477, 150], [598, 253], [681, 365], [746, 309], [808, 257]]
      .forEach(([x, y], index) => {
        const angles = [0, 90, 0, -90, 0, 90, 0, -90, 0];
        ctx.save();
        ctx.translate(x, y);
        ctx.rotate(angles[index] * Math.PI / 180);
        polygon(ctx, [[-8, -8], [1, 0], [-8, 8], [-2, 8], [7, 0], [-2, -8]], '#836740aa');
        ctx.restore();
      });
    ctx.save();
    if (portrait) rotateAround(ctx, 48, 199, -Math.PI / 2);
    sign(ctx, '입구', 48, 185);
    ctx.restore();
    drawGate(ctx, portrait);

    const shade = ctx.createRadialGradient(width / 2, height / 2, 200, width / 2, height / 2, 545);
    shade.addColorStop(0, '#102d2300');
    shade.addColorStop(1, '#102d236d');
    ctx.fillStyle = shade;
    ctx.fillRect(0, 0, width, height);
  }

  function drawEnemy(ctx, enemy, portrait, reduceMotion) {
    const { x, y, kind } = enemy;
    const { size, color } = enemies[kind];
    ctx.save();
    if (portrait) rotateAround(ctx, x, y, -Math.PI / 2);
    ellipse(ctx, x + 2, y + size * .67, size * 1.1, size * .34, '#47304a60');
    if (!reduceMotion) ctx.translate(0, -Math.abs(Math.sin(enemy.distance * .085)) * 3.5);
    if (kind === 'boss') ellipse(ctx, x, y, size * 1.35, size * 1.1, '#ffc47962');
    if (kind === 'runner') {
      polygon(ctx, [[x - 1.6 * size, y - size * .8], [x, y - size * .1], [x, y + size * .6]], '#ffdf95');
    }
    ellipse(ctx, x, y, size * 1.12, size * .93, '#503f57');
    ellipse(ctx, x, y - 1, size, size * .82, color);
    ellipse(ctx, x - size * .31, y - size * .4, size * .28, size * .12, '#fff8db8c', -.25);
    if (kind === 'tank' || kind === 'boss') {
      polygon(ctx, [[x - size, y - 3], [x - size * .7, y - size * 1.12], [x - size * .27, y - size * .76], [x + size * .34, y - size * .8], [x + size * .76, y - size * 1.16], [x + size, y - 2]], color);
    }
    if (kind === 'ward') {
      polygon(ctx, [[x - 13, y - 6], [x - 5, y - 21], [x + 5, y - 21], [x + 13, y - 6]], '#bcefff');
      polygon(ctx, [[x - 5, y - 21], [x + 5, y - 21], [x + 13, y - 6], [x + 1, y - 4]], '#418cbe');
    }
    if (kind === 'healer') {
      ellipse(ctx, x - 5, y - 13, 8, 3.5, '#e3fa9d', .65);
      ellipse(ctx, x + 5, y - 15, 9, 4, '#6dbd68', -.8);
    }
    if (kind === 'burrower') {
      ellipse(ctx, x - 9, y - 7, 5, 6, '#7d504b', -.3);
      ellipse(ctx, x + 9, y - 7, 5, 6, '#7d504b', .3);
      ellipse(ctx, x, y + 4, 5, 3.5, '#fff0ca');
    }
    ellipse(ctx, x - size * .32, y, 1.8, 2.3, '#39283b');
    ellipse(ctx, x + size * .32, y, 1.8, 2.3, '#39283b');
    const barWidth = size * 1.65;
    ctx.fillStyle = '#2a2932';
    ctx.fillRect(x - barWidth / 2, y - size - 7, barWidth, 3.5);
    ctx.fillStyle = enemy.slowFor > 0 ? '#d9bdff' : '#f7e88d';
    ctx.fillRect(x - barWidth / 2, y - size - 7, barWidth * enemy.hp / enemy.maxHp, 3.5);
    ctx.restore();
  }

  function strokePath(ctx, points, color, width) {
    ctx.beginPath();
    ctx.moveTo(...points[0]);
    for (const point of points.slice(1)) ctx.lineTo(...point);
    ctx.lineWidth = width;
    ctx.strokeStyle = color;
    ctx.stroke();
  }

  function drawProjectile(ctx, effect, progress, upX, upY) {
    const { x, y, targetX, targetY, kind } = effect;
    const cannon = kind === 'cannon';
    const arc = cannon ? 46 : 15;
    for (let index = 5; index >= 0; index--) {
      const travel = Math.max(0, progress - index * .073);
      const lift = arc * 4 * travel * (1 - travel);
      const px = x + (targetX - x) * travel + upX * lift;
      const py = y + (targetY - y) * travel + upY * lift;
      ctx.globalAlpha = 1 - index * .15;
      if (cannon) {
        ellipse(ctx, px, py, index ? 8 + index : 9, index ? 8 + index : 9, index ? '#a9a18e' : '#362b2c');
        if (index === 0) ellipse(ctx, px + upX * 3, py + upY * 3, 4, 4, '#f3be7b');
      } else {
        ellipse(ctx, px, py, 13 - index, 13 - index, index % 2 ? '#fff276' : '#f06a30');
        if (index === 0) ellipse(ctx, px, py, 7, 7, '#fff6bd');
      }
    }
    ctx.globalAlpha = 1 - progress;
    ellipse(ctx, x, y, cannon ? 17 : 12, cannon ? 17 : 12, '#ffd38a');
  }

  function drawBurst(ctx, effect, progress, color) {
    const { targetX: x, targetY: y, splash } = effect;
    const radius = splash * (1 - (1 - progress) ** 2);
    const fade = 1 - progress;
    ctx.globalAlpha = fade * .22;
    ellipse(ctx, x, y, splash, splash, color);
    ctx.globalAlpha = fade * .75;
    ctx.beginPath();
    ctx.arc(x, y, radius, 0, Math.PI * 2);
    ctx.lineWidth = effect.kind === 'mage' ? 5 : 3;
    ctx.strokeStyle = color;
    ctx.stroke();
  }

  function drawLightning(ctx, effect, progress, upX, upY) {
    const { x, y, targetX: tx, targetY: ty, hits } = effect;
    const bolt = [[tx + upX * 108, ty + upY * 108], [tx + upX * 72 - upY * 19, ty + upY * 72 + upX * 19],
      [tx + upX * 48 + upY * 11, ty + upY * 48 - upX * 11], [tx + upX * 26 - upY * 12, ty + upY * 26 + upX * 12], [tx, ty]];
    ctx.globalAlpha = (1 - progress) * .86;
    strokePath(ctx, [[x, y], [x + (tx - x) * .46 + upX * 20, y + (ty - y) * .46 + upY * 20], [tx, ty]], '#c8c1ff', 2);
    strokePath(ctx, bolt, '#8f82f4', 10);
    strokePath(ctx, bolt, '#fff8ca', 4);
    for (const hit of hits) {
      const dx = hit.x - tx;
      const dy = hit.y - ty;
      if (dx === 0 && dy === 0) continue;
      strokePath(ctx, [[tx, ty], [tx + dx * .38 + dy * .18, ty + dy * .38 - dx * .18],
        [tx + dx * .64 - dy * .12, ty + dy * .64 + dx * .12], [hit.x, hit.y]], '#e6dbff', 3);
    }
    drawBurst(ctx, effect, progress, '#c8baff');
  }

  function drawImpact(ctx, effect, progress, upX, upY) {
    const { kind, x, y, targetX, targetY, color, splash, hits } = effect;
    if (kind === 'archer') {
      ctx.globalAlpha = 1 - progress;
      strokePath(ctx, [[x + (targetX - x) * .66, y + (targetY - y) * .66], [targetX, targetY]], color, 2.5);
      return;
    }
    if (kind === 'princess') {
      drawLightning(ctx, effect, progress, upX, upY);
      return;
    }
    if (kind === 'heal') {
      drawBurst(ctx, effect, progress, '#b8f690');
      ctx.globalAlpha = 1 - progress;
      for (const hit of hits) {
        const px = hit.x + upX * (13 + progress * 15);
        const py = hit.y + upY * (13 + progress * 15);
        strokePath(ctx, [[px - 5, py], [px + 5, py]], '#ecffbd', 3);
        strokePath(ctx, [[px, py - 5], [px, py + 5]], '#ecffbd', 3);
      }
      return;
    }
    const fire = kind === 'mage';
    drawBurst(ctx, effect, progress, fire ? '#ff873c' : '#ffd284');
    ctx.globalAlpha = (1 - progress) * .9;
    for (let index = 0; index < 10; index++) {
      const angle = index * Math.PI / 5 + .24;
      const distance = splash * (.22 + progress * (.49 + index % 3 * .12));
      const px = targetX + Math.cos(angle) * distance;
      const py = targetY + Math.sin(angle) * distance;
      const size = (fire ? 12 : 8) * (1 - progress * .7);
      ellipse(ctx, px, py, size, size, fire ? (index % 2 ? '#ffb343' : '#ff663a') : (index % 2 ? '#ffc069' : '#83736c'));
    }
    ctx.globalAlpha = (1 - progress) ** 2;
    const core = (fire ? 25 : 31) * (.45 + progress);
    ellipse(ctx, targetX, targetY, core, core, '#fff0b3');
  }

  function drawBattle(ctx, run, preview, reduceMotion, portrait) {
    ctx.clearRect(0, 0, width, height);
    if (preview) {
      const [x, y] = pads[preview.pad];
      ctx.beginPath();
      ctx.arc(x, y, preview.range, 0, Math.PI * 2);
      ctx.fillStyle = '#fde5a928';
      ctx.fill();
      ctx.strokeStyle = '#fce1a8de';
      ctx.lineWidth = 2;
      ctx.setLineDash([5, 7]);
      ctx.stroke();
      ctx.setLineDash([]);
    }
    run.enemies.forEach((enemy) => drawEnemy(ctx, enemy, portrait, reduceMotion));
    if (reduceMotion) return;
    ctx.save();
    ctx.lineCap = 'round';
    ctx.lineJoin = 'round';
    const upX = portrait ? -1 : 0;
    const upY = portrait ? 0 : -1;
    for (const effect of run.effects) {
      const progress = 1 - effect.time / effect.duration;
      if (effect.target) drawProjectile(ctx, effect, progress, upX, upY);
      else drawImpact(ctx, effect, progress, upX, upY);
    }
    ctx.restore();
  }

  Object.assign(game, { drawTerrain, drawBattle });
})();
