const { expect, test } = require('@playwright/test');
const { once } = require('node:events');
const { readFileSync } = require('node:fs');
const { createServer } = require('node:http');
const { resolve } = require('node:path');
const { createPreview } = require('../preview.cjs');
const entranceCheckpoint = require('./school-days-sd102.json');
const restroomCheckpoint = require('./school-days-sd103.json');
const friendsCheckpoint = require('./school-days-sd104.json');

const school = './games/school-days/index.html';
const time = new Date('2026-11-28T00:00:00Z');
const direction = { up: 'ArrowUp', left: 'ArrowLeft', right: 'ArrowRight', down: 'ArrowDown' };

test.use({
  launchOptions: { args: ['--enable-unsafe-swiftshader'] },
  ...(process.env.CI && { viewport: { width: 640, height: 480 }, deviceScaleFactor: 0.5 }),
});
// Hosted Chromium uses software WebGL. Keep the CSS test sizes and allow for slower rasterization.
test.setTimeout(process.env.CI ? 180000 : 60000);

async function start(page, url = school) {
  await page.clock.install({ time });
  await page.clock.pauseAt(new Date(time.getTime() + 1000));
  await page.goto(url);
  await expect(page.locator('#status')).toContainText('다온 선생님에게 가요');
  await page.clock.runFor(32);
}

async function observeAudio(page) {
  await page.addInitScript(() => {
    window.schoolAudioStarts = [];
    const startBuffer = AudioBufferSourceNode.prototype.start;
    AudioBufferSourceNode.prototype.start = function (time, offset, duration) {
      const samples = this.buffer.getChannelData(0);
      const end = Math.min(samples.length, (offset + duration) * this.buffer.sampleRate);
      let peak = 0;
      for (let i = Math.floor(offset * this.buffer.sampleRate); i < end; i += 128) {
        peak = Math.max(peak, Math.abs(samples[i]));
      }
      window.schoolAudioStarts.push({ type: this.buffer.duration === 2 ? 'texture' : 'voice', duration, peak });
      return startBuffer.apply(this, arguments);
    };
  });
}

const audioStarts = (page) => page.evaluate(() => window.schoolAudioStarts);

function keyboard(page) {
  return {
    move: async (way, ms) => {
      await expect(page.locator('#school')).not.toHaveAttribute('aria-busy', 'true');
      await page.keyboard.down(direction[way]);
      await page.clock.runFor(ms);
      await page.keyboard.up(direction[way]);
      await page.clock.runFor(32);
    },
    act: () => page.keyboard.press('Enter'),
    next: () => page.keyboard.press('q'),
  };
}

async function touch(page) {
  const cdp = await page.context().newCDPSession(page);
  const offsets = { up: [0, -28], left: [-28, 0], right: [28, 0], down: [0, 28] };
  async function drag(way) {
    const canvas = page.locator('#school');
    await expect(canvas).not.toHaveAttribute('aria-busy', 'true');
    const { x, y, width, height } = await canvas.boundingBox();
    const start = { x: x + width / 2, y: y + height / 3 };
    const [dx, dy] = offsets[way];
    await cdp.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: [start] });
    await cdp.send('Input.dispatchTouchEvent', {
      type: 'touchMove', touchPoints: [{ x: start.x + dx, y: start.y + dy }],
    });
  }
  async function release(type = 'touchEnd') {
    await cdp.send('Input.dispatchTouchEvent', { type, touchPoints: [] });
  }
  return {
    drag,
    release,
    move: async (way, ms) => {
      await drag(way);
      await page.clock.runFor(ms);
      await release();
      await page.clock.runFor(32);
    },
    act: async () => {
      const { x, y, width, height } = await page.locator('#action').boundingBox();
      await page.touchscreen.tap(x + width / 2, y + height / 2);
    },
    next: () => page.locator('#switch').tap(),
  };
}

async function progressRecord(page, edit) {
  return page.evaluate(async (edit) => {
    const db = await new Promise((resolve, reject) => {
      const request = indexedDB.open('tiny-playground.school-days', 1);
      request.onsuccess = () => resolve(request.result);
      request.onerror = () => reject(request.error);
    });
    return await new Promise((resolve, reject) => {
      const tx = db.transaction('progress', edit ? 'readwrite' : 'readonly');
      const store = tx.objectStore('progress');
      const request = store.get('school');
      let envelope;
      request.onsuccess = () => {
        envelope = request.result;
        if (edit === 'current') envelope.current.data.items.bag = 'broken';
        if (edit === 'both') envelope = { ...envelope, current: {}, previous: {} };
        if (edit === 'newer') envelope = { current: { schemaVersion: 99, revision: 7 }, previous: null };
        if (edit) store.put(envelope, 'school');
      };
      tx.oncomplete = () => { db.close(); resolve(envelope); };
      tx.onabort = () => { db.close(); reject(tx.error); };
    });
  }, edit);
}

async function pressWorldPoint(page, [targetX, targetY, targetZ], { x: playerX, z: playerZ }, pointer = 'touch') {
  // Project the visible object through the fixed-angle orthographic camera.
  const { x, y, width, height } = await page.locator('#school').boundingBox();
  const vertical = Math.min(4.65, Math.max(3.15, 3.75 * height / width));
  const pixels = height / (2 * vertical);
  const cameraZ = playerZ * 0.48 - 1.85;
  const screenHeight = (targetY * 14 - (targetZ - cameraZ) * 10) / Math.hypot(10, 14);
  const screenX = x + width / 2 + (targetX - playerX * 0.75) * pixels;
  const screenY = y + height / 2 - screenHeight * pixels;
  if (pointer === 'mouse') await page.mouse.click(screenX, screenY);
  else await page.touchscreen.tap(screenX, screenY);
}

async function firstQuest(page, input, reloadWithBag = false, direct = false) {
  const action = page.locator('#action');
  const goal = page.locator('#goal');
  await expect(action).toBeDisabled();
  await input.move('up', 1500);
  await expect(action).toBeDisabled();
  await input.move('left', 440);
  await input.move('up', 1050);
  await input.move('right', 245);
  await expect(action).toContainText('인사하기');
  await input.act();
  await expect(goal).toHaveText('입구 선반에서 가방 들기');

  await input.move('left', 245);
  await input.move('down', 1160);
  await input.move('right', 440);
  await input.move('down', 550);
  await input.move('left', 675);
  await expect(action).toBeDisabled(); // In range on the far side of the shelf, which blocks the action.
  if (direct) {
    await pressWorldPoint(page, [-2.55, 0.86, 4.15], { x: -2.55, z: 3.36 });
    await expect(goal).toHaveText('입구 선반에서 가방 들기');
    expect((await progressRecord(page)).current.data.items.bag).toBe('start');
  }
  await input.move('right', 380);
  await input.move('down', 385);
  await input.move('left', 380);
  await expect(action).toContainText('가방 들기');
  await input.act();
  await expect(goal).toHaveText('내 책상에 가방 걸기');
  await expect(action).toBeDisabled();
  if (reloadWithBag) {
    await expect.poll(async () => (await progressRecord(page))?.current?.data?.items?.bag).toBe('hand');
    await page.reload();
    await expect(goal).toHaveText('내 책상에 가방 걸기');
    await expect(page.locator('#status')).toHaveText('학교생활을 이어서 해요.');
    await page.clock.runFor(32);
  }

  await input.move('right', 675);
  await input.move('up', 1300);
  await expect(action).toContainText('보리 책상');
  await input.act();
  await expect(goal).toHaveText('내 책상에 가방 걸기');
  await input.move('right', 410);
  await expect(action).toContainText('가방 걸기');
  await input.act();
  await expect(goal).toHaveText('도서관에서 그림책 꺼내기');
  await expect(page.locator('#status')).toContainText('가방을 걸었어요');
  await expect(page.getByRole('button', { name: '지도' })).toBeEnabled();
}

async function route(page, room) {
  await page.getByRole('button', { name: '지도' }).click();
  await page.getByRole('dialog', { name: '학교 지도' }).getByRole('button', { name: room, exact: true }).click();
  await expect(page.locator('#hint')).toHaveAttribute('aria-pressed', 'true');
}

async function remainingDay(page, { move, act }, pointer) {
  const room = page.locator('#room');
  const action = page.locator('#action');
  const status = page.locator('#status');
  await route(page, '도서관');
  await expect(room).toHaveText('교실');
  await move('left', 410);
  await move('down', 1500);
  await expect(room).toHaveText('복도');
  await move('right', 1050);
  await move('up', 250);
  await expect(room).toHaveText('도서관');
  await move('left', 705);
  await move('up', 445);
  await expect(action).toContainText('그림책 꺼내기');
  await act();
  await move('right', 1180);
  await move('up', 730);
  await expect(action).toContainText('책 건네기');
  await act();
  await expect(status).toContainText('대출 도장');

  await route(page, '화장실');
  await move('down', 850);
  await move('left', 475);
  await move('down', 700);
  await expect(room).toHaveText('복도');
  await move('right', 1050);
  await move('up', 250);
  await expect(room).toHaveText('화장실');
  await move('up', 180);
  await expect(action).toContainText('안내판 살펴보기');
  await act();
  await expect(status).toContainText('위치가 일기에');

  await route(page, '급식실');
  await move('down', 420);
  await expect(room).toHaveText('복도');
  await move('left', 1840);
  await move('down', 1550);
  await expect(room).toHaveText('급식실');
  await move('down', 760);
  await move('left', 525);
  await expect(action).toContainText('식판 들기');
  await act();
  let pickup;
  if (pointer) {
    await expect.poll(async () => (await progressRecord(page)).current.data.items.tray).toBe('hand');
    pickup = (await progressRecord(page)).current.data.player;
  }
  await move('right', 1050);
  await move('down', 315);
  await expect(action).toContainText('식판 넣기');
  if (pointer) await pressWorldPoint(page, [1.72, 0.96, 1.44], { x: pickup.x + 3.99, z: pickup.z + 1.20 }, pointer);
  else await act();
  await expect(status).toContainText('식판을 반납대에 넣었어요');

  await route(page, '운동장');
  await move('left', 525);
  await move('up', 1400);
  await expect(room).toHaveText('복도');
  await move('right', 1580);
  await move('down', 250);
  await expect(room).toHaveText('운동장');
  await move('right', 475);
  await move('down', 950);
  await expect(action).toContainText('벤치에 앉기');
  await act();
  await expect(page.locator('#goal')).toHaveText('벤치에서 종소리 기다리기');
  await page.clock.runFor(1600);
  await expect(status).toContainText('🔔 종이 울렸어요');
  await expect(action).toContainText('일어나기');
  await act();

  await route(page, '교실');
  await move('left', 475);
  await move('up', 1350);
  await expect(room).toHaveText('복도');
  await move('left', 1840);
  await move('up', 1600);
  await expect(room).toHaveText('교실');
  await move('up', 1500);
  await move('left', 440);
  await move('up', 1050);
  await move('right', 245);
  await expect(action).toContainText('인사하기');
  await act();
  await expect(status).toContainText('첫 학교생활 스티커를 받았어요');
  await act();
  await page.getByRole('button', { name: '일기' }).click();
  await expect(page.locator('#diary-entries li')).toHaveCount(4);
  await expect(page.locator('#tray-record')).toBeVisible();
  await expect(page.locator('#restroom-record')).toBeVisible();
  await expect(page.locator('#sticker-count')).toHaveText('첫 학교생활 스티커 1장');
  await page.getByRole('button', { name: '닫기' }).click();
  await move('left', 315);
  await move('down', 1250);
  await move('right', 480);
  await move('down', 1750);
  await expect(room).toHaveText('복도');
  await move('right', 1050);
  await move('down', 1350);
  await expect(page.locator('#goal')).toHaveText('화장실 세면대에서 수도 틀기');
  await expect.poll(async () => (await progressRecord(page))?.current?.data?.stage).toBe(2);
}

test('WebGL 2 school on the release subpath completes the first day by keyboard', async ({ page, request }) => {
  const errors = [];
  page.on('pageerror', (error) => errors.push(error.message));
  const script = await request.get('./games/school-days/vendor/three.module.min.js');
  expect(script.ok()).toBe(true);
  expect(script.headers()['content-type']).toContain('text/javascript');
  await observeAudio(page);
  await start(page);
  await expect(page.locator('#hint')).toHaveAttribute('aria-pressed', 'true');
  expect(await page.locator('canvas').evaluate((canvas) => {
    const gl = canvas.getContext('webgl2');
    return gl?.getParameter(gl.VERSION);
  })).toContain('WebGL 2');
  const input = keyboard(page);
  await firstQuest(page, input);
  const textures = (await audioStarts(page)).filter(({ type }) => type === 'texture').map(({ duration }) => duration);
  expect(textures).toEqual(expect.arrayContaining([0.095, 0.18, 0.14])); // Shoes and handling the bag.
  await remainingDay(page, input, 'mouse');
  expect(errors).toEqual([]);
});

test.describe('320px touch controls', () => {
  test.use({ viewport: { width: 320, height: 568 }, hasTouch: true, isMobile: true });
  test('taps the classroom floor to walk around the desk and greet the teacher', async ({ page }) => {
    await observeAudio(page);
    await start(page);
    await expect(page.locator('#hint')).toHaveAttribute('aria-pressed', 'true');
    await expect(page.locator('#status')).toHaveText('다온 선생님에게 가요. 바닥을 누르거나 방향키로 걸어요.');
    const canvas = page.locator('#school');
    const action = page.locator('#action');
    const { x, y, width, height } = await canvas.boundingBox();
    const tapFloor = async (across, down) => {
      await page.touchscreen.tap(x + width * across, y + height * down);
      await page.clock.runFor(2600);
    };
    await expect(action).toBeDisabled();
    expect(await audioStarts(page)).toEqual([]);
    // The direct line to the far side of the classroom crosses a desk.
    await tapFloor(0.5, 0.24);
    await expect(action).toBeDisabled();
    const blocked = await audioStarts(page);
    expect(blocked).toContainEqual(expect.objectContaining({ type: 'texture', duration: 0.095 }));
    await page.clock.runFor(650);
    expect(await audioStarts(page)).toEqual(blocked);
    // Go around the desk and then tap the floor near the teacher.
    await tapFloor(0.26, 0.64);
    await tapFloor(0.43, 0.30);
    await tapFloor(0.57, 0.50);
    await expect(action).toContainText('인사하기');
    await pressWorldPoint(page, [0, 2.22, -3.7], { x: -0.9, z: -4.1 });
    await expect(page.locator('#goal')).toHaveText('입구 선반에서 가방 들기');
    const heardVoices = async () => (await audioStarts(page)).filter(({ type, peak }) => type === 'voice' && peak > 0.03);
    await expect.poll(async () => (await heardVoices()).length).toBe(1);

    const settings = page.getByRole('button', { name: '설정' });
    const effects = page.getByRole('checkbox', { name: '효과음' });
    const voices = page.getByRole('checkbox', { name: '캐릭터 목소리' });
    const settingsPanel = page.getByRole('dialog', { name: '설정' });
    const close = settingsPanel.getByRole('button', { name: '닫기' });
    await settings.tap();
    await voices.uncheck();
    await expect(effects).toBeChecked();
    await close.tap();
    await expect(settingsPanel).not.toBeVisible();
    await action.tap();
    await expect(page.locator('#status')).toContainText('무엇을 찾았니');
    expect(await heardVoices()).toHaveLength(1);

    await settings.tap();
    await effects.uncheck();
    await voices.check();
    await page.keyboard.press('Escape');
    await expect(settingsPanel).not.toBeVisible();
    await expect(settings).toBeFocused();
    await action.press('Enter');
    await expect.poll(async () => (await heardVoices()).length).toBe(2);
    const mutedEffects = await audioStarts(page);
    await keyboard(page).move('down', 350);
    expect(await audioStarts(page)).toEqual(mutedEffects);
    await page.reload();
    await settings.tap();
    await expect(effects).not.toBeChecked();
    await expect(voices).toBeChecked();
  });

  test('carry the bag, resume and walk through the first school day', async ({ page }) => {
    await start(page);
    const action = page.locator('#action');
    const bounds = await action.boundingBox();
    expect(bounds.x + bounds.width).toBeLessThanOrEqual(320);
    expect(bounds.y + bounds.height).toBeLessThanOrEqual(568);
    const input = await touch(page);
    await firstQuest(page, input, true, true);
    await remainingDay(page, input, 'touch');
    await page.setViewportSize({ width: 568, height: 320 });
    await page.clock.runFor(48);
    await expect(page.locator('#goal')).toHaveText('화장실 세면대에서 수도 틀기');
    const rotated = await action.boundingBox();
    expect(rotated.x + rotated.width).toBeLessThanOrEqual(568);
    expect(rotated.y + rotated.height).toBeLessThanOrEqual(320);
  });

  test('taps a nearby nurse, tries the infirmary objects and reopens the room offline', async ({ page, context }) => {
    await start(page);
    const input = await touch(page);
    await firstQuest(page, input);
    const goal = page.locator('#goal');
    const room = page.locator('#room');
    const action = page.locator('#action-name');
    const status = page.locator('#status');
    const saved = async () => (await progressRecord(page))?.current?.data;
    await route(page, '양호실');
    await expect(room).toHaveText('교실');
    await input.move('left', 410);
    await input.move('down', 1500);
    await expect(room).toHaveText('복도');
    await input.move('right', 2440);
    await input.move('down', 1530);
    await expect(room).toHaveText('양호실');
    await expect(page.locator('#school')).not.toHaveAttribute('aria-busy', 'true');
    await expect.poll(async () => (await saved())?.player.room).toBe('infirmary');
    await page.clock.runFor(32);

    const entry = (await saved()).player;
    const nurseFace = [-0.6, 1.54, -1.42];
    await pressWorldPoint(page, nurseFace, entry);
    await expect(status).toHaveText('나래 선생님 가까이로 걸어가요. 바닥을 누르거나 방향키를 써요.');
    expect((await saved()).discoveries).toEqual([]);
    await input.move('down', 295);
    await pressWorldPoint(page, nurseFace, { ...entry, z: entry.z + 1.1 });
    const conversation = page.getByRole('dialog', { name: '나래 선생님' });
    await expect(conversation).toContainText('도움이 필요하면');
    await conversation.getByRole('button', { name: '계속하기' }).tap();
    await expect.poll(async () => (await saved()).discoveries).toEqual(['nurse']);

    const keys = keyboard(page);
    await keys.move('down', 505);
    await keys.move('left', 420);
    await expect(action).toHaveText('잠깐 쉬기');
    await keys.act();
    await expect(action).toHaveText('일어나기');
    await keys.move('right', 300);
    await expect(action).toHaveText('일어나기');
    await keys.act();
    await expect(status).toContainText('일어났어요');
    await keys.move('right', 1080);
    await keys.move('up', 418);
    await expect(action).toHaveText('키 재기');
    await pressWorldPoint(page, [2.45, 1.3, -2.40], { x: 1.75, z: -1.53 });
    await expect(status).toContainText('병아리 표시');
    await keys.act();
    await expect.poll(async () => (await saved()).discoveries).toEqual(['nurse', 'restBench', 'heightChart']);
    await expect(goal).toHaveText('도서관에서 그림책 꺼내기');

    await page.getByRole('button', { name: '설정' }).tap();
    const download = page.locator('#offline-download');
    await expect(download).toBeEnabled();
    await download.tap();
    await expect(page.locator('#offline-state')).toHaveText('오프라인 준비 완료');
    await context.setOffline(true);
    await page.reload();
    await expect(status).toHaveText('학교생활을 이어서 해요.');
    await expect(room).toHaveText('양호실');
    await page.getByRole('button', { name: '일기' }).tap();
    const diary = page.getByRole('dialog', { name: '몽이의 일기' });
    await expect(diary.getByText(/^양호실 ·/)).toHaveCount(3);
    await diary.getByRole('button', { name: '닫기' }).tap();
    await keys.move('left', 645);
    await keys.move('up', 560);
    await expect(room).toHaveText('복도');
    await expect(goal).toHaveText('도서관에서 그림책 꺼내기');
  });
});

test('opening without WebGL 2 shows the way back to the playground', async ({ page }) => {
  await page.addInitScript(() => {
    const getContext = HTMLCanvasElement.prototype.getContext;
    HTMLCanvasElement.prototype.getContext = function (type, ...args) {
      return type === 'webgl2' ? null : getContext.call(this, type, ...args);
    };
  });
  await page.goto(school);
  const unavailable = page.locator('#unavailable');
  await expect(unavailable).toContainText('WebGL 2를 지원하는 브라우저');
  await expect(unavailable.getByRole('link', { name: '작은 놀이터' })).toHaveAttribute('href', '../../index.html');
  await expect(page.locator('#action')).toBeDisabled();
});

test.describe('isolated model loader', () => {
  test.use({ serviceWorkers: 'block' });
  test('first classroom and a later GLB can fail and retry at the same doorway', async ({ page, request }) => {
  const model = await request.get('./games/school-days/models/classroom.glb');
  expect(model.headers()['content-type']).toBe('model/gltf-binary');
  expect((await model.body()).subarray(0, 4).toString()).toBe('glTF');
  let failures = 0;
  const classroom = '**/models/classroom.glb';
  await page.route(classroom, (route) => { failures += 1; return route.abort(); });
  await page.clock.install({ time });
  await page.clock.pauseAt(new Date(time.getTime() + 1000));
  await page.goto(school);
  await expect(page.locator('#unavailable')).toContainText('교실 모델을 내려받지 못했어요');
  expect(failures).toBe(1);
  await page.unroute(classroom);
  await page.getByRole('button', { name: '다시 열기' }).click();
  await expect(page.locator('#status')).toContainText('다온 선생님에게 가요');
  await page.clock.runFor(32);
  const input = keyboard(page);
  await firstQuest(page, input);
  const hall = '**/models/hall.glb';
  await page.route(hall, (route) => route.abort());
  await input.move('left', 410);
  await input.move('down', 1500);
  await expect(page.locator('#unavailable')).toContainText('복도 모델을 내려받지 못했어요');
  const checkpoint = await progressRecord(page);
  expect(checkpoint.current.data.player.room).toBe('hall');
  await page.unroute(hall);
  await page.getByRole('button', { name: '다시 열기' }).click();
  await expect(page.locator('#school')).not.toHaveAttribute('aria-busy', 'true');
  await expect(page.locator('#room')).toHaveText('복도');
  expect(await progressRecord(page)).toEqual(checkpoint);
  });
});

test('records first classroom and moving frame timing on the 320px Edge viewport', async ({ page }, testInfo) => {
  await page.setViewportSize({ width: 320, height: 568 });
  await page.goto(school);
  await expect(page.locator('#status')).toContainText('다온 선생님에게 가요');
  await page.keyboard.down('ArrowLeft');
  const stats = await page.evaluate(async () => {
    const intervals = await new Promise((resolve) => {
      const values = [];
      let prior;
      function frame(now) {
        if (prior !== undefined) values.push(now - prior);
        prior = now;
        if (values.length === 45) resolve(values.sort((a, b) => a - b));
        else requestAnimationFrame(frame);
      }
      requestAnimationFrame(frame);
    });
    const gl = document.querySelector('#school').getContext('webgl2');
    const extension = gl.getExtension('WEBGL_debug_renderer_info');
    return {
      firstFrameMs: Math.round(performance.getEntriesByName('school-first-frame')[0].startTime),
      medianFrameMs: intervals[22].toFixed(1),
      p95FrameMs: intervals[42].toFixed(1),
      gl: extension && gl.getParameter(extension.UNMASKED_RENDERER_WEBGL),
      userAgent: navigator.userAgent, hardwareConcurrency: navigator.hardwareConcurrency,
      pixelRatio: devicePixelRatio,
    };
  });
  await page.keyboard.up('ArrowLeft');
  console.log('School timing', JSON.stringify(stats));
  await testInfo.attach('school-frame-timing.json', { body: JSON.stringify(stats, null, 2), contentType: 'application/json' });
  expect(stats.firstFrameMs).toBeGreaterThan(0);
});

test.describe('school accessibility at 320px', () => {
  test.use({ viewport: { width: 320, height: 568 }, hasTouch: true, isMobile: true, reducedMotion: 'reduce' });
  test('doubles the goal and action text, restores panel focus and releases movement', async ({ page }) => {
    await openLegacySave(page, friendsCheckpoint);
    const settings = page.getByRole('button', { name: '설정' });
    const action = page.locator('#action');
    const size = async (selector) => page.locator(selector).evaluate((node) => parseFloat(getComputedStyle(node).fontSize));
    const startingSize = await size('#action-name');
    const goalSize = await size('#goal');
    await settings.tap();
    await expect(page.getByRole('checkbox', { name: '움직임 줄이기' })).toBeChecked();
    await page.getByLabel('글자 크기').selectOption('2');
    await page.keyboard.press('Escape');
    await expect(settings).toBeFocused();
    expect(await size('#action-name')).toBeCloseTo(startingSize * 2);
    expect(await size('#goal')).toBeCloseTo(goalSize * 2);
    let box = await action.boundingBox();
    expect(box.x + box.width).toBeLessThanOrEqual(320);
    expect(box.y + box.height).toBeLessThanOrEqual(568);
    const diary = page.getByRole('button', { name: '일기', exact: true });
    await diary.tap();
    expect(await page.locator('#diary').evaluate((panel) => panel.scrollHeight > panel.clientHeight)).toBe(true);
    await page.keyboard.press('Escape');
    await expect(diary).toBeFocused();
    await page.setViewportSize({ width: 568, height: 320 });
    await page.clock.runFor(48);
    box = await action.boundingBox();
    expect(box.x + box.width).toBeLessThanOrEqual(568);
    expect(box.y + box.height).toBeLessThanOrEqual(320);

    const input = await touch(page);
    await useTarget(page, input, '일어나기', '몽이 의자');
    // Cancel the drag through the browser and verify movement stops within reach of the chair.
    await input.drag('down');
    await page.clock.runFor(85);
    await input.release('touchCancel');
    await page.clock.runFor(550);
    await expect(action).not.toBeDisabled();
    await page.keyboard.down('ArrowDown');
    await page.evaluate(() => {
      Object.defineProperty(document, 'hidden', { configurable: true, value: true });
      document.dispatchEvent(new Event('visibilitychange'));
    });
    await page.clock.runFor(650);
    await page.keyboard.up('ArrowDown');
    await expect(action).not.toBeDisabled();
  });
});

async function openLegacySave(page, checkpoint) {
  // Open an IndexedDB envelope captured by playing the previous build.
  await page.addInitScript((record) => {
    window.checkpointReady = new Promise((resolve, reject) => {
      const request = indexedDB.open('tiny-playground.school-days', 1);
      request.onupgradeneeded = () => {
        request.result.createObjectStore('progress').put(record, 'school');
      };
      request.onsuccess = () => { request.result.close(); resolve(); };
      request.onerror = () => reject(request.error);
    });
  }, checkpoint);
  await page.clock.install({ time });
  await page.clock.pauseAt(new Date(time.getTime() + 1000));
  await page.goto(school);
  await page.evaluate(() => window.checkpointReady);
  await expect(page.locator('#status')).toHaveText('학교생활을 이어서 해요.');
  await page.clock.runFor(32);
  expect(await progressRecord(page)).toEqual(checkpoint);
}

async function resumeEntrance(page) {
  await openLegacySave(page, entranceCheckpoint);
  await expect(page.locator('#room')).toHaveText('복도');
  await expect(page.locator('#goal')).toHaveText('화장실 세면대에서 수도 틀기');
}

async function selectTarget(page, input, label, name) {
  const action = page.locator('#action-name');
  const target = page.locator('#target-name');
  const selected = async () => await action.textContent() === label && (!name || await target.textContent() === name);
  for (let i = 0; i < 3 && !(await selected()) && await page.locator('#switch').isVisible(); i += 1) await input.next();
  if (name) await expect(target).toHaveText(name);
  await expect(action).toHaveText(label);
}

async function useTarget(page, input, label, name) {
  await selectTarget(page, input, label, name);
  await input.act();
}

async function walkHallDoor(page, input, doorX, edge, name) {
  const { x } = (await progressRecord(page)).current.data.player;
  const dx = doorX - x;
  if (Math.abs(dx) > 0.06) await input.move(dx < 0 ? 'left' : 'right', Math.round(Math.abs(dx) / 3.8 * 1000));
  await input.move(edge < 0 ? 'up' : 'down', 1700);
  await expect(page.locator('#room')).toHaveText(name);
  await expect(page.locator('#school')).not.toHaveAttribute('aria-busy', 'true');
  await expect.poll(async () => (await progressRecord(page)).current.data.player.room).not.toBe('hall');
}

const activate = (control, touchMode) => touchMode ? control.tap() : control.press('Enter');

async function setExploration(page, enabled, touchMode) {
  const settings = page.getByRole('button', { name: '설정' });
  await activate(settings, touchMode);
  const panel = page.getByRole('dialog', { name: '설정' });
  const option = panel.getByRole('checkbox', { name: '자유 탐색' });
  if ((await option.isChecked()) !== enabled) {
    if (touchMode) await option.tap();
    else await option.press('Space');
  }
  await expect(option).toBeChecked({ checked: enabled });
  await activate(panel.getByRole('button', { name: '닫기' }), touchMode);
  await expect(settings).toBeFocused();
  await page.clock.runFor(32);
}

async function resumeFromExploration(page, touchMode) {
  const { createLunch } = await import('../../site/games/school-days/lunch.mjs');
  const legacy = structuredClone(entranceCheckpoint);
  for (const record of [legacy.current, legacy.previous]) {
    record.schemaVersion = 6;
    record.data.discoveries = ['classSchedule'];
  }
  legacy.current.data.lunch = createLunch();
  await openLegacySave(page, legacy);
  const input = touchMode ? await touch(page) : keyboard(page);
  const canvas = page.locator('#school');
  const goal = page.locator('#goal');
  const hint = page.locator('#hint');
  const title = '화장실 세면대에서 수도 틀기';
  await expect(goal).toHaveText(title);
  await expect(hint).toHaveAttribute('aria-pressed', 'true');
  const withFootsteps = await canvas.screenshot();
  await setExploration(page, true, touchMode);
  await expect(goal).toBeHidden();
  await expect(hint).toBeHidden();
  await expect(page.getByRole('heading', { name: '자유 탐색' })).toBeVisible();
  expect(await canvas.screenshot()).not.toEqual(withFootsteps);
  await setExploration(page, false, touchMode);
  await expect(goal).toBeVisible();
  await expect(goal).toHaveText(title);
  await expect(hint).toHaveAttribute('aria-pressed', 'true');
  expect(await canvas.screenshot()).toEqual(withFootsteps);

  await setExploration(page, true, touchMode);
  await walkHallDoor(page, input, 4, -1, '화장실');
  await input.move('up', 550);
  await input.move('left', 565);
  await useTarget(page, input, '손 씻기 그림 보기', '손 씻기 그림판');
  const saved = async () => (await progressRecord(page)).current;
  const discoveries = ['classSchedule', 'washPictures'];
  await expect.poll(saved).toMatchObject({ schemaVersion: 7, data: { discoveries, stickers: ['SD1'] } });
  expect((await saved()).data.lunch).toEqual(legacy.current.data.lunch);

  await page.reload();
  await expect(page.locator('#status')).toHaveText('학교생활을 이어서 해요.');
  await expect(goal).toBeHidden();
  await expect(hint).toBeHidden();
  await setExploration(page, false, touchMode);
  await expect(goal).toBeVisible();
  await expect(goal).toHaveText(title);
  await expect(hint).toBeVisible();
  await input.move('right', 1245);
  await input.move('up', 345);
  await useTarget(page, input, '수도 틀기');
  await expect(goal).toHaveText('비누로 손 문지르기');
  await expect.poll(saved).toMatchObject({ data: { discoveries, stickers: ['SD1'], lunch: { hands: 'wet' } } });
}

test('keyboard folds and restores quest footsteps and resumes a format-6 routine after reload', async ({ page }) => {
  await resumeFromExploration(page, false);
});

test.describe('320px free exploration touch controls', () => {
  test.use({ viewport: { width: 320, height: 568 }, hasTouch: true, isMobile: true });
  test('touch folds and restores quest footsteps and resumes a format-6 routine after reload', async ({ page }) => {
    await resumeFromExploration(page, true);
  });
});

const lunchDetours = {
  seasonalCard: { doorX: -3, edge: 1, room: '급식실', approach: [['right', 590], ['down', 390]],
    name: '제철 채소 카드', action: '채소 카드 읽기', point: [2.67, 1.15, -2.268], player: { x: 2.24, z: -1.96 } },
  // Stand slightly left of the card so the center stays occluded and the right tap clears
  // Mong's silhouette even when the 320px viewport uses a half-resolution backing store.
  libraryShelf: { doorX: 0, edge: -1, room: '도서관', approach: [['up', 1460], ['left', 752]],
    name: '책 추천 카드', action: '추천 카드 읽기', point: [-2.28, 0.85, -2.46], player: { x: -2.86, z: -2.1 } },
  washPictures: { doorX: 4, edge: -1, room: '화장실', approach: [['up', 550], ['left', 565]],
    name: '손 씻기 그림판', action: '손 씻기 그림 보기', point: [-2.71, 1.15, 0.222], player: { x: -2.15, z: 0.85 } },
};

async function exploreLunchDetours(page, input, order, direct) {
  const goal = page.locator('#goal');
  const target = page.locator('#target-name');
  const saved = async () => (await progressRecord(page)).current.data;
  const found = [];
  const back = { up: 'down', down: 'up', left: 'right', right: 'left' };
  for (const id of order) {
    const { doorX, edge, room, approach, name, action, point, player } = lunchDetours[id];
    await walkHallDoor(page, input, doorX, edge, room);
    for (const [way, ms] of approach) await input.move(way, ms);
    if (id === 'libraryShelf') {
      await expect(page.locator('#switch')).toBeVisible();
      await selectTarget(page, input, '그림책 꺼내기', '식재료 그림책 선반');
    }
    if (direct) {
      if (id === 'libraryShelf') {
        await selectTarget(page, input, action, name);
        await selectTarget(page, input, '그림책 꺼내기', '식재료 그림책 선반');
        // Mong is in front of the center of the card. Its exposed edge is still tappable.
        await pressWorldPoint(page, [-2.7, 0.85, -2.46], player);
        expect((await saved()).discoveries).toEqual(found);
        await expect(target).toHaveText('식재료 그림책 선반');
      }
      await pressWorldPoint(page, point, player);
    } else {
      await useTarget(page, input, action, name);
    }
    found.push(id);
    await expect.poll(async () => (await saved()).discoveries).toEqual(found);
    await expect(goal).toHaveText('화장실 세면대에서 수도 틀기');
    expect((await saved()).stickers).toEqual(['SD1']);
    for (const [way, ms] of [...approach].reverse()) await input.move(back[way], ms);
    await input.move(edge < 0 ? 'down' : 'up', 360);
    await expect(page.locator('#room')).toHaveText('복도');
    await expect.poll(async () => (await saved()).player.room).toBe('hall');
  }
}

async function washForLunch(page, input) {
  const { move } = input;
  await expect.poll(async () => (await progressRecord(page)).current.data.stage).toBe(2);
  await walkHallDoor(page, input, 4, -1, '화장실');
  await move('right', 680);
  await move('up', 895);
  await useTarget(page, input, '수도 틀기');
  await move('right', 205);
  await useTarget(page, input, '비누로 문지르기');
  await move('left', 205);
  await useTarget(page, input, '헹구기');
  await move('right', 205);
  await move('down', 185);
  await useTarget(page, input, '손 말리기');
  await expect(page.locator('#goal')).toContainText('첫 점심');
  await move('left', 860);
  await move('down', 1000);
  await move('left', 1840);
  await move('down', 1540);
  await expect(page.locator('#room')).toHaveText('급식실');
}

async function serveLunch(page, input, ask) {
  const { move } = input;
  await move('down', 995);
  await move('left', 525);
  await useTarget(page, input, '줄 서기');
  await expect(page.locator('#goal')).toContainText('기다리기');
  await page.clock.runFor(950);
  await move('up', 280);
  if (ask) {
    await move('left', 120);
    await useTarget(page, input, '메뉴 살펴보기');
    await expect(page.locator('#status')).toContainText('깍두기');
    await move('right', 120);
    await useTarget(page, input, '재료 묻기');
    await expect(page.locator('#status')).toContainText('무로 만들고');
  }
  await useTarget(page, input, '식판 받기');
  await expect(page.locator('#goal')).toContainText('식판을 나르고 놓기');
}

async function finishLunch(page, input, dishes, travel = 570) {
  const { move, act } = input;
  await move('down', travel);
  await useTarget(page, input, '식판 놓기');
  await useTarget(page, input, '앉기');
  for (const name of dishes) {
    await useTarget(page, input, '맛보기', name);
    await page.clock.runFor(930);
  }
  await useTarget(page, input, '일어나기');
  await useTarget(page, input, '식판 들기');
  await expect(page.locator('#action')).toBeDisabled();
  await act();
  await expect(page.locator('#goal')).toContainText('반납대에 식판 넣기');
  await move('up', 247);
  await move('right', 1115);
  await useTarget(page, input, '식판 넣기');
  await expect(page.locator('#action')).toBeDisabled();
  await act();
}

async function cafeteriaToClass(page, input) {
  const { move } = input;
  await move('left', 525);
  await move('up', 1350);
  await expect(page.locator('#room')).toHaveText('복도');
  await move('left', 260);
  await move('up', 1550);
  await expect(page.locator('#room')).toHaveText('교실');
}

async function lunchDay(page, input, withTasting, continuous = false) {
  const { move } = input;
  await washForLunch(page, input);
  await serveLunch(page, input, false);
  await finishLunch(page, input, withTasting ? ['달걀말이', '당근 볶음'] : []);
  await expect(page.locator('#goal')).toContainText('다음 점심 안내');
  await cafeteriaToClass(page, input);
  await expect(page.locator('#status')).toContainText('다음 점심에는 깍두기와 김구이');
  await move('down', 280);
  await move('right', 260);
  await move('down', 1550);
  await expect(page.locator('#room')).toHaveText('급식실');
  await serveLunch(page, input, true);

  const saved = async () => (await progressRecord(page)).current.data;
  await expect.poll(async () => (await saved()).lunch.meals[1].state).toBe('hand');
  const served = await saved();
  expect(served.lunch.meals.map(({ state }) => state)).toEqual(['returned', 'hand']);
  await move('down', 310);
  await expect.poll(async () => (await saved()).player.z).toBeGreaterThan(served.player.z + 0.9);
  const carrying = await saved();
  expect(carrying.lunch.meals).toEqual([
    { state: 'returned', tasted: withTasting ? [0, 1] : [], asked: false },
    { state: 'hand', tasted: [], asked: true },
  ]);
  await page.reload();
  await expect(page.locator('#status')).toHaveText('학교생활을 이어서 해요.');
  await expect(page.locator('#room')).toHaveText('급식실');
  await expect(page.locator('#goal')).toContainText('두 번째 점심 · 식탁까지');
  await page.clock.runFor(32);
  expect(await saved()).toEqual(carrying);
  await finishLunch(page, input, withTasting ? ['김구이'] : [], 260);
  await cafeteriaToClass(page, input);
  await move('right', 665);
  await move('up', 860);
  await useTarget(page, input, '의자 당겨 앉기');
  await expect(page.locator('#status')).toContainText('급식 스티커를 받았어요');
  await expect.poll(async () => (await saved()).stage).toBe(2);
  await useTarget(page, input, '일어나기');
  await useTarget(page, input, '의자 당겨 앉기');
  await useTarget(page, input, '일어나기');
  await expect.poll(async () => (await saved()).stickers).toEqual(['SD1', 'SD2']);

  await move('down', 900);
  await move('left', 670);
  await move('down', 300);
  await move('right', 1050);
  await move('up', 285);
  await expect(page.locator('#room')).toHaveText('도서관');
  await move('up', 1460);
  await move('left', 710);
  await useTarget(page, input, '그림책 꺼내기');
  await move('right', 710);
  await move('down', 650);
  await move('right', 795);
  await useTarget(page, input, '그림책 놓기');
  await useTarget(page, input, '그림책 펼치기');
  await expect(page.locator('#status')).toContainText('달걀과 당근 그림');

  const libraryExit = (await saved()).player;
  await move('left', Math.round(libraryExit.x / 3.8 * 1000));
  await move('down', 1280);
  await expect(page.locator('#room')).toHaveText('복도');
  await move('right', 790);
  await move('down', 1540);
  await expect(page.locator('#room')).toHaveText('운동장');
  await move('right', 660);
  await move('down', 900);
  await useTarget(page, input, '인사하기');
  if (withTasting) {
    await move('up', 300);
    await move('left', 625);
    await move('down', 250);
    await move('left', 500);
    await move('up', 450);
    await move('left', 430);
    await expect(page.locator('#status')).toContainText('마지막 깃발');
  } else {
    await move('left', 180);
    await useTarget(page, input, '보리와 앉기');
    await useTarget(page, input, '일어나기');
  }
  await expect(page.locator('#goal')).toHaveText('급식 일과를 마쳤어요!');
  await expect.poll(async () => (await saved()).lunch.outing).toBe(withTasting ? 'trail' : 'bench');
  const { lunch } = await saved();
  expect(lunch.meals).toEqual([
    { state: 'returned', tasted: withTasting ? [0, 1] : [], asked: false },
    { state: 'returned', tasted: withTasting ? [1] : [], asked: true },
  ]);
  expect(lunch.book).toBe('open');
  expect(lunch.outing).toBe(withTasting ? 'trail' : 'bench');
  await page.getByRole('button', { name: '일기' }).click();
  await expect(page.locator('#diary-entries')).toContainText('첫 점심 · 식판을 반납했어요.');
  await expect(page.locator('#diary-entries')).toContainText('두 번째 점심 · 식판을 반납했어요.');
  await expect(page.locator('#diary-entries')).toContainText('김구이');
  await expect(page.locator('#diary-entries')).toContainText('식재료 그림책');
  await expect(page.locator('#sticker-count')).toHaveText('첫 학교생활 스티커 1장 · 급식 스티커 1장');
  if (continuous) {
    await page.getByRole('button', { name: '닫기' }).click();
    if (withTasting) {
      const { x } = (await saved()).player;
      await move('right', Math.round(-x / 3.8 * 1000));
      await move('up', 780);
    } else {
      await move('left', 475);
      await move('up', 1340);
    }
    await expect(page.locator('#room')).toHaveText('복도');
    await move('left', 1840);
    await move('up', 1550);
    await expect(page.locator('#room')).toHaveText('교실');
    await move('right', 665);
    await move('up', 875);
    await useTarget(page, input, '의자 당겨 앉기');
  }
}

test('keyboard completes the lunch routine, tasting and asking about ingredients before returning', async ({ page }) => {
  const errors = [];
  page.on('pageerror', (error) => errors.push(error.message));
  await resumeEntrance(page);
  const input = keyboard(page);
  const discoveries = ['libraryShelf', 'seasonalCard', 'washPictures'];
  await exploreLunchDetours(page, input, discoveries, false);
  await lunchDay(page, input, true);
  expect((await progressRecord(page)).current).toMatchObject({ schemaVersion: 7, data: { discoveries } });
  expect(errors).toEqual([]);
});

test.describe('320px lunch touch controls', () => {
  test.use({ viewport: { width: 320, height: 568 }, hasTouch: true, isMobile: true });
  test('returns both trays without tasting and resumes with the second tray while carrying it', async ({ page }) => {
    const errors = [];
    page.on('pageerror', (error) => errors.push(error.message));
    await resumeEntrance(page);
    const input = await touch(page);
    const discoveries = ['seasonalCard', 'libraryShelf', 'washPictures'];
    await exploreLunchDetours(page, input, discoveries, true);
    await lunchDay(page, input, false);
    expect((await progressRecord(page)).current).toMatchObject({ schemaVersion: 7, data: { discoveries } });
    expect(errors).toEqual([]);
  });
});

async function playRestroom(page, input, assisted, testInfo, continuous = false) {
  const { move } = input;
  const room = page.locator('#room');
  const goal = page.locator('#goal');
  const hint = page.locator('#hint');
  const status = page.locator('#status');
  const saved = async () => (await progressRecord(page)).current.data;
  const legacy = await saved();

  await expect(room).toHaveText('교실');
  await expect(goal).toContainText('급식 스티커를 받았어요');
  await useTarget(page, input, '3단계 시작하기', '몽이 의자');
  await expect.poll(async () => (await saved()).stage).toBe(3);
  expect((await saved()).lunch).toEqual({ ...legacy.lunch, seat: null });
  expect((await saved()).stickers).toEqual(legacy.stickers);
  await expect(hint).toHaveAttribute('aria-pressed', 'false');

  await move('right', 310);
  await move('up', 1460);
  await move('left', 930);
  if (assisted) {
    await useTarget(page, input, '길 묻기', '다온 선생님');
    await expect(status).toContainText('복도 오른쪽');
    await expect(hint).toHaveAttribute('aria-pressed', 'true');
    await expect(goal).toContainText('다녀오겠다고 말하기');
  }
  await useTarget(page, input, '화장실에 다녀오겠다고 말하기');
  await move('left', 480);
  await move('down', 1280);
  await move('right', 440);
  await move('down', 1290);
  await expect(room).toHaveText('복도');
  await move('right', 2100);
  await move('up', 240);
  await expect(room).toHaveText('화장실');
  await expect(goal).toHaveText('비어 있는 칸을 찾아 손잡이 조작하기');

  await move('up', 445);
  await move('left', assisted ? 595 : 118);
  await move('up', 960);
  if (assisted) {
    await useTarget(page, input, '손잡이 조작하기', '사용 중인 칸');
    await expect(status).toContainText('옆의 빈 칸까지 걸어가요');
    await expect(goal).toHaveText('비어 있는 칸을 찾아 손잡이 조작하기');
    await move('up', 1200);
    await expect(page.locator('#target-name')).toHaveText('사용 중인 칸');
    await move('left', 1200);
    await expect(room).toHaveText('화장실');
    await move('right', 825);
  }
  await useTarget(page, input, '손잡이 조작하기', '빈 칸');
  await expect(goal).toHaveText('문 밖에서 잠깐 기다리기');
  await page.clock.runFor(48);
  await expect(page.locator('#action')).toBeDisabled();
  await expect.poll(async () => (await saved()).player.z).toBeCloseTo(-1.2, 5);
  expect((await saved()).restroom.phase).toBe('stall');
  if (assisted) {
    await page.locator('#school').screenshot({ path: testInfo.outputPath('closed-door-320.png') });
    await page.setViewportSize({ width: 568, height: 320 });
    await page.clock.runFor(64);
    await expect(goal).toHaveText('문 밖에서 잠깐 기다리기');
    await page.locator('#school').screenshot({ path: testInfo.outputPath('closed-door-568.png') });
    await page.setViewportSize({ width: 320, height: 568 });
    await page.reload();
    await expect(status).toHaveText('학교생활을 이어서 해요.');
    await page.clock.runFor(32);
    await expect(goal).toHaveText('비어 있는 칸을 찾아 손잡이 조작하기');
    await useTarget(page, input, '손잡이 조작하기', '빈 칸');
  }
  await page.clock.runFor(1240);
  await expect(goal).toHaveText('화장실 세면대에서 수도 틀기');
  await expect.poll(async () => (await saved()).restroom.phase).toBe('wash');
  if (!assisted) {
    await page.reload();
    await expect(status).toHaveText('학교생활을 이어서 해요.');
    await page.clock.runFor(32);
    await expect(goal).toHaveText('화장실 세면대에서 수도 틀기');
  }
  await expect(page.locator('#action')).toBeDisabled();
  await move('down', 210);
  await move('right', 800);
  await useTarget(page, input, '수도 틀기');
  await expect.poll(async () => (await saved()).restroom.hands).toBe('wet');
  const atSink = await saved();
  await page.reload();
  await expect(status).toHaveText('학교생활을 이어서 해요.');
  await page.clock.runFor(32);
  expect(await saved()).toEqual(atSink);
  await expect(goal).toHaveText('비누로 손 문지르기');
  await move('right', 200);
  await useTarget(page, input, '비누로 문지르기');
  await move('left', 200);
  await useTarget(page, input, '헹구기');
  await move('right', 200);
  await move('down', 195);
  await useTarget(page, input, '손 말리기');
  await move('left', 880);
  await move('down', 1040);
  await expect(room).toHaveText('복도');
  await expect(goal).toHaveText('화장실에서 교실로 돌아가기');
  await move('left', 2105);
  await move('up', 245);
  await expect(room).toHaveText('교실');
  await expect(goal).toContainText('보리 만나기');

  await move('down', 245);
  await move('right', 1840);
  await move('down', 1540);
  await expect(room).toHaveText('운동장');
  await move('right', 665);
  await move('down', 950);
  await useTarget(page, input, '보리 만나기');
  if (assisted) {
    await useTarget(page, input, '길 묻기', '보리');
    await expect(status).toContainText('발자국');
  } else {
    await expect(hint).toHaveAttribute('aria-pressed', 'false');
  }
  await move('up', 705);
  await move('left', 665);
  await move('up', 430);
  await expect(room).toHaveText('복도');
  await move('right', 260);
  await move('up', 1240);
  await expect(status).toContainText('화장실 입구 표지를 찾았어요');
  await expect(goal).toHaveText('교실의 몽이 자리로 돌아가 앉기');
  await move('left', 2100);
  await move('up', 310);
  await expect(room).toHaveText('교실');
  await move('right', 665);
  await move('up', 850);
  await useTarget(page, input, '몽이 자리에 앉기');
  await expect(status).toContainText('스스로 하고 도움도 청해요');
  await useTarget(page, input, '일어나기');
  await expect.poll(async () => (await saved()).stickers).toEqual(['SD1', 'SD2', 'SD3']);
  expect((await saved()).stage).toBe(3);

  await move('down', 840);
  await move('left', 670);
  await move('down', 305);
  await move('right', 1050);
  await move('up', 245);
  await expect(room).toHaveText('도서관');
  await move('left', 570);
  await move('up', 490);
  await useTarget(page, input, '화장실 그림책 꺼내기');
  await move('down', 210);
  await move('right', 810);
  await move('up', 625);
  await move('right', 625);
  await useTarget(page, input, '화장실 그림책 놓기');
  await useTarget(page, input, '화장실 그림책 펼치기');
  await expect(status).toContainText('문 표시와 손 씻기 그림');

  await move('left', 865);
  await move('down', 1170);
  await expect(room).toHaveText('복도');
  await move('left', 790);
  await move('down', 1540);
  await expect(room).toHaveText('급식실');
  await move('down', 755);
  await move('left', 390);
  await useTarget(page, input, '세면대 길 묻기', '해솔 선생님');
  await expect.poll(async () => (await saved()).restroom.sinkSign).toBe('asked');
  await expect(hint).toHaveAttribute('aria-pressed', 'true');
  await move('right', 390);
  await move('up', 960);
  await expect(room).toHaveText('복도');
  await move('right', 270);
  await move('up', 350);
  await expect(status).toContainText('해솔 선생님이 알려 준 세면대 표지');
  await expect.poll(async () => (await saved()).restroom.sinkSign).toBe('found');
  await page.reload();
  await expect(status).toHaveText('학교생활을 이어서 해요.');
  await page.clock.runFor(32);
  const finished = await saved();
  expect(finished.lunch).toEqual({ ...legacy.lunch, seat: null });
  expect(finished.restroom).toEqual({ phase: 'complete', hands: 'clean', book: 'open', sinkSign: 'found', seated: false });
  expect(finished.stickers).toEqual(['SD1', 'SD2', 'SD3']);
  await page.getByRole('button', { name: '일기' }).click();
  const diary = page.locator('#diary-entries');
  for (const entry of ['첫 점심', '두 번째 점심', '김구이', '식재료 그림책',
    legacy.lunch.outing === 'trail' ? '산책로의 마지막 깃발' : '보리와 운동장 벤치', '나도 할 수 있어',
    '빈 칸을 이용하고', '보리를 만나고', '문 표시', '손 씻기', '해솔 선생님께 길을 물어']) {
    await expect(diary).toContainText(entry);
  }
  await expect(page.locator('#sticker-count')).toHaveText('첫 학교생활 스티커 1장 · 급식 스티커 1장 · ‘스스로 하고 도움도 청해요’ 스티커 1장');
  if (continuous) {
    await page.getByRole('button', { name: '닫기' }).click();
    const { x } = (await saved()).player;
    await move('left', Math.round((x + 4) / 3.8 * 1000));
    await move('up', 1550);
    await expect(room).toHaveText('교실');
    await move('right', 665);
    await move('up', 860);
  }
}

test('keyboard finds the restroom independently and completes all SD-104 events from an SD-103 save', async ({ page }, testInfo) => {
  const errors = [];
  page.on('pageerror', (error) => errors.push(error.message));
  await openLegacySave(page, restroomCheckpoint);
  await playRestroom(page, keyboard(page), false, testInfo);
  expect(errors).toEqual([]);
});

test.describe('320px restroom touch controls', () => {
  test.use({ viewport: { width: 320, height: 568 }, hasTouch: true, isMobile: true });
  test('follows NPC help, finds the free stall and completes all SD-104 events from an SD-103 save', async ({ page }, testInfo) => {
    const errors = [];
    page.on('pageerror', (error) => errors.push(error.message));
    await openLegacySave(page, restroomCheckpoint);
    await playRestroom(page, await touch(page), true, testInfo);
    expect(errors).toEqual([]);
  });
});

async function resumeFriends(page, input, game) {
  const { move } = input;
  const where = page.locator('#room');
  const saved = async () => (await progressRecord(page)).current.data;
  const reload = async () => {
    await page.reload();
    await expect(page.locator('#status')).toHaveText('학교생활을 이어서 해요.');
    await page.clock.runFor(32);
  };
  const use = (label, name) => useTarget(page, input, label, name);
  const ready = await saved();
  expect(ready.stage).toBe(3);
  expect(ready.restroom.phase).toBe('complete');
  await use('4단계 시작하기', '몽이 의자');
  await expect.poll(async () => (await saved()).stage).toBe(4);
  expect((await saved()).lunch).toEqual(ready.lunch);
  expect((await saved()).restroom).toEqual({ ...ready.restroom, seated: false });

  await move('down', 260);
  await move('left', 1740);
  await move('up', 1330);
  await use('인사하기', '단추');
  await move('down', 640);
  await page.clock.runFor(400);
  await expect.poll(async () => (await saved()).friends.hello).toBe('done');
  await move('down', 1250);
  await move('right', 1080);
  await move('down', 320);
  await expect(where).toHaveText('복도');
  await move('right', 1050);
  await move('up', 240);
  await expect(where).toHaveText('도서관');
  await move('up', 1290);
  await move('left', 865);
  await use('말 걸기', '구름');
  await move('right', 490);
  await move('down', 715);
  await move('left', 450);
  await use('동물 그림책 꺼내기');
  await move('right', 825);
  await expect.poll(async () => (await saved()).friends.friendBook).toBe('hand');
  const carrying = await saved();
  expect(carrying.player.x).toBeGreaterThan(-1);
  await reload();
  expect(await saved()).toEqual(carrying);
  await move('up', 220);
  await move('right', 690);
  await use('동물 그림책 놓기');
  await page.clock.runFor(2700);
  await use('구름 옆에 앉기');
  await use('일어나기');
  await move('left', 620);
  await move('down', 1080);
  await expect(where).toHaveText('복도');
  await move('right', 790);
  await move('down', 1550);
  await expect(where).toHaveText('운동장');
  await move('left', 667);
  await move('down', 980);
  await use('공 들기');
  if (game === 'ball') {
    await move('up', 375);
    await move('right', 145);
    await use('공 놀이 제안하기', '보리');
    await move('left', 370);
    await use('시작선에 공 놓기');
    await use('공 굴리기');
  } else {
    await move('up', 385);
    await move('right', 1550);
    await use('공 놀이 제안하기', '구름');
    const dialogue = page.getByRole('dialog', { name: '친구의 제안' });
    await expect(dialogue).toContainText('오늘은 그림이 좋아');
    await dialogue.getByRole('button', { name: '계속하기' }).click();
    await expect(page.locator('#action')).toBeFocused();
    await move('left', 1550);
    await move('down', 375);
    await use('공 바구니에 놓기');
    await move('up', 685);
    await move('right', 1570);
    await use('분필 들기');
    await move('down', 280);
    await use('그림 놀이 제안하기', '구름');
    await move('down', 680);
    await use('그림판에 분필 놓기');
    await use('선 긋기');
  }
  await page.clock.runFor(980);
  await expect.poll(async () => (await saved()).friends.turn).toBe(1);
  const turn = await saved();
  expect(turn.stickers).toEqual(['SD1', 'SD2', 'SD3']);
  expect(turn.friends[game === 'ball' ? 'playBall' : 'playChalk']).toBe(game === 'ball' ? 'received' : 'board');
  await reload();
  expect(await saved()).toEqual(turn);
  await use(game === 'ball' ? '보리에게 차례 넘기기' : '구름에게 차례 넘기기');
  await page.clock.runFor(980);
  const ending = page.getByRole('dialog', { name: '몽이의 성장 일기' });
  await expect(ending.locator('li')).toHaveCount(4);
  await expect(ending).toContainText(game === 'ball' ? '서로에게 보냈어요' : '두 사람의 선');
  await expect.poll(async () => (await saved()).stickers).toEqual(['SD1', 'SD2', 'SD3', 'SD4']);
  await ending.getByRole('button', { name: '계속 둘러보기' }).click();
  if (game === 'chalk') {
    await move('right', 200);
    await use('말 걸기', '구름');
    await expect(page.locator('#status')).toContainText('나란히 앉아 그림책을 읽으니까');
    await use('말 걸기', '구름');
    await expect(page.locator('#status')).toContainText('또 만났네, 몽이야');
    await move('left', 200);
  }

  if (game === 'ball') {
    await move('up', 635);
    await move('right', 880);
  } else {
    await move('up', 1200);
    await move('left', 885);
  }
  await move('up', 290);
  await expect(where).toHaveText('복도');
  await move('right', 255);
  await move('up', 380);
  await use('보리에게 말 걸기');
  await move('up', 860);
  await page.clock.runFor(380);
  await expect.poll(async () => (await saved()).friends.sign).toBe('done');
  await move('left', 1840);
  await move('down', 1430);
  await expect(where).toHaveText('급식실');
  await move('down', 1180);
  await move('left', 930);
  await move('down', 375);
  await use('함께 앉아도 되는지 묻기');
  await move('up', 430);
  await move('right', 395);
  await use('빈 의자에 앉기');
  await use('일어나기');
  await expect.poll(async () => (await saved()).friends.lunchVisit).toBe('done');
  await page.getByRole('button', { name: '일기', exact: true }).click();
  await expect(page.locator('#diary-entries')).toContainText('급식실 빈 의자');
  await expect(page.locator('#diary-entries')).toContainText('화장실 표지까지 함께');
  await expect(page.locator('#diary-entries')).toContainText('첫 점심');
  await expect(page.locator('#sticker-count')).toContainText('같이 놀자');
  if (game === 'ball' && ready.restroom.book !== 'open') {
    const latest = await saved();
    await page.getByRole('button', { name: '3장 · 나도 할 수 있어' }).click();
    await expect(page.locator('#goal')).toContainText('다시 체험 중');
    await move('down', 840);
    await move('left', 670);
    await move('down', 305);
    await move('right', 1050);
    await move('up', 245);
    await expect(where).toHaveText('도서관');
    await move('left', 570);
    await move('up', 490);
    await use('화장실 그림책 꺼내기');
    await move('down', 210);
    await move('right', 810);
    await move('up', 525);
    await move('right', 625);
    await use('화장실 그림책 놓기');
    await use('화장실 그림책 펼치기');
    await expect.poll(saved).toEqual({ ...latest, restroom: { ...latest.restroom, book: 'open' } });
    await page.getByRole('button', { name: '일기', exact: true }).click();
    await expect(page.locator('#diary-entries')).toContainText('화장실 그림책');
    await page.getByRole('button', { name: '최신 진행으로 돌아가기' }).click();
    await expect(where).toHaveText('급식실');
    await reload();
    await expect(where).toHaveText('급식실');
    expect((await saved()).stickers).toEqual(['SD1', 'SD2', 'SD3', 'SD4']);
  }
}

async function exploreAfterEnding(page, context, input, touchMode) {
  const { move } = input;
  const room = page.locator('#room');
  const saved = async () => (await progressRecord(page)).current.data;
  const use = (label, name) => useTarget(page, input, label, name);
  const hall = async () => {
    await expect(room).toHaveText('복도');
    await expect.poll(async () => (await saved()).player.room).toBe('hall');
  };
  const enter = (x, edge, name) => walkHallDoor(page, input, x, edge, name);
  const diary = page.getByRole('dialog', { name: '몽이의 일기' });
  if (await diary.isVisible()) await activate(diary.getByRole('button', { name: '닫기' }), touchMode);
  const before = await saved();
  await setExploration(page, true, touchMode);
  await expect(room).toHaveText('급식실');
  await move('up', 228);
  await move('right', 1180);
  await move('up', 640);
  await use('채소 카드 읽기', '제철 채소 카드');
  await move('left', 570);
  await move('up', 720);
  await hall();

  await enter(0, -1, '도서관');
  await move('up', 1460);
  await move('left', 710);
  await use('추천 카드 읽기', '책 추천 카드');
  await move('right', 710);
  await move('down', 1800);
  await hall();

  await enter(4, -1, '화장실');
  await move('up', 550);
  await move('left', 565);
  await use('손 씻기 그림 보기', '손 씻기 그림판');
  await move('right', 565);
  await move('down', 910);
  await hall();

  await enter(-4, -1, '교실');
  await move('up', 1500);
  await move('left', 440);
  await move('up', 1450);
  await move('left', 660);
  await use('시간표 읽기', '교실 시간표');
  await move('right', 660);
  await move('down', 1520);
  await move('right', 440);
  await move('down', 1400);
  await hall();

  await enter(3, 1, '운동장');
  await move('left', 870);
  await move('down', 405);
  await use('깃발 흔들기', '운동장 깃발');
  await move('right', 870);
  await move('up', 745);
  await hall();

  const conversation = page.getByRole('dialog', { name: '나래 선생님' });
  const talk = async (line) => {
    await use('인사하기', '나래 선생님');
    await expect(conversation).toContainText(line);
    await activate(conversation.getByRole('button', { name: '계속하기' }), touchMode);
  };
  await enter(5.28, 1, '양호실');
  await move('down', 295);
  await talk('도움이 필요하면');
  await move('down', 505);
  await move('left', 420);
  await use('잠깐 쉬기', '휴식 벤치');
  await use('일어나기', '휴식 벤치');
  await move('right', 620);
  await move('up', 500);
  await talk('양호실을 둘러봤구나');
  await move('up', 520);
  await hall();
  await enter(5.28, 1, '양호실');
  await move('down', 295);
  await talk('다시 왔구나');

  const discoveries = ['seasonalCard', 'libraryShelf', 'washPictures', 'classSchedule', 'yardFlag', 'nurse', 'restBench'];
  await expect.poll(saved).toMatchObject({ player: { room: 'infirmary' }, discoveries, npcChats: { narae: 'after' } });
  const checkpoint = await saved();
  expect(checkpoint).toMatchObject({ stage: 4, stickers: ['SD1', 'SD2', 'SD3', 'SD4'] });
  expect(checkpoint.friends).toEqual(before.friends);

  await activate(page.getByRole('button', { name: '설정' }), touchMode);
  const download = page.locator('#offline-download');
  await expect(download).toBeEnabled();
  await activate(download, touchMode);
  await expect(page.locator('#offline-state')).toHaveText('오프라인 준비 완료');
  const launch = page.url();
  await page.close();
  await context.setOffline(true);
  const reopened = await context.newPage();
  await reopened.clock.install({ time });
  await reopened.clock.pauseAt(new Date(time.getTime() + 1000));
  await reopened.goto(launch);
  await expect(reopened.locator('#status')).toHaveText('학교생활을 이어서 해요.');
  await expect(reopened.locator('#room')).toHaveText('양호실');
  await expect(reopened.locator('#goal')).toBeHidden();
  await expect(reopened.locator('#hint')).toBeHidden();
  expect((await progressRecord(reopened)).current.data).toEqual(checkpoint);
  await activate(reopened.getByRole('button', { name: '일기', exact: true }), touchMode);
  for (const label of ['가을 무', '추천 책', '손가락 사이', '시간표', '빨간 깃발', '나래 선생님', '휴식 벤치']) {
    await expect(reopened.locator('#diary-entries')).toContainText(label);
  }
  await activate(reopened.getByRole('button', { name: '닫기' }), touchMode);
  await setExploration(reopened, false, touchMode);
  await expect(reopened.locator('#goal')).toBeVisible();
  await expect(reopened.locator('#goal')).toContainText('성장 일기');
}

test('keyboard resumes SD-104, rolls both turns and revisits all six rooms after the ending', async ({ page, context }) => {
  test.setTimeout(process.env.CI ? 360000 : 150000);
  await openLegacySave(page, friendsCheckpoint);
  const input = keyboard(page);
  await resumeFriends(page, input, 'ball');
  await exploreAfterEnding(page, context, input, false);
});

test.describe('320px friendship touch controls', () => {
  test.use({ viewport: { width: 320, height: 568 }, hasTouch: true, isMobile: true });
  test('switches from ball to chalk, draws with Gureum and revisits all six rooms after the ending by touch', async ({ page, context }) => {
    test.setTimeout(process.env.CI ? 360000 : 150000);
    await openLegacySave(page, friendsCheckpoint);
    const input = await touch(page);
    await resumeFriends(page, input, 'chalk');
    await exploreAfterEnding(page, context, input, true);
  });
});

async function entireSchool(page, input, touchMode, testInfo) {
  const began = await page.evaluate(() => Date.now());
  await firstQuest(page, input, touchMode);
  const firstQuestMs = await page.evaluate(() => Date.now()) - began;
  console.log('School first quest on guided test clock', { input: touchMode ? 'touch' : 'keyboard', firstQuestMs });
  await remainingDay(page, input);
  await lunchDay(page, input, !touchMode, true);
  await playRestroom(page, input, touchMode, testInfo, true);
  await resumeFriends(page, input, touchMode ? 'chalk' : 'ball');
}

test('keyboard plays all four chapters in one continuous save from the first classroom', async ({ page }, testInfo) => {
  test.setTimeout(process.env.CI ? 420000 : 150000);
  await start(page);
  await entireSchool(page, keyboard(page), false, testInfo);
});

test.describe('installed school offline package', () => {
  test.use({ viewport: { width: 320, height: 568 }, hasTouch: true, isMobile: true });
  test('cancels, retries, reopens offline and plays every chapter before updating', async ({ page, context }, testInfo) => {
    test.setTimeout(process.env.CI ? 480000 : 180000);
    const prefix = '/games-preview/';
    const serve = createPreview({ basePath: prefix, isRelease: true }).listeners('request')[0];
    const dist = resolve(__dirname, '../../dist');
    let mode = 'hold';
    let requested = 0;
    let updated = false;
    let heldResponse;
    const server = createServer((request, response) => {
      if (mode !== 'pass' && request.url.endsWith('/models/bori.glb')) {
        requested += 1;
        if (mode === 'hold') heldResponse = response;
        else response.writeHead(503).end();
      } else if (updated && request.url === prefix + 'sw.js') {
        const worker = readFileSync(resolve(dist, 'sw.js'), 'utf8').replace(/(const cacheName = .*?)[\da-f]{20}(`;)/,
          '$1updated-preview-0000$2');
        response.writeHead(200, { 'Content-Type': 'text/javascript', 'Cache-Control': 'no-store' }).end(worker);
      } else if (updated && request.url === prefix + school.slice(2)) {
        const html = readFileSync(resolve(dist, school), 'utf8').replace('<head>', '<head><meta name="release-test" content="next">');
        response.writeHead(200, { 'Content-Type': 'text/html; charset=utf-8' }).end(html);
      } else {
        serve(request, response);
      }
    });
    server.listen(0, '127.0.0.1');
    await once(server, 'listening');
    const base = 'http://127.0.0.1:' + server.address().port + prefix;
    try {
      const manifestUrl = new URL('./games/school-days/school-days.webmanifest', base);
      const manifest = await (await page.request.get(manifestUrl.href)).json();
      const launch = new URL(manifest.start_url, manifestUrl).href;
      expect(launch).toBe(new URL(school, base).href);
      expect(new URL(manifest.scope, manifestUrl).pathname).toBe(prefix + 'games/school-days/');
      await page.goto(launch);
      await expect(page.locator('#status')).toContainText('다온 선생님에게 가요');
      const settings = page.getByRole('button', { name: '설정' });
      const download = page.locator('#offline-download');
      const status = page.locator('#offline-state');
      await settings.tap();
      await expect(download).toBeEnabled();
      await download.tap();
      await expect.poll(() => requested).toBe(1);
      await expect(status).toContainText('%');
      await page.getByRole('button', { name: '다운로드 취소' }).tap();
      await expect(status).toContainText('다운로드를 멈췄어요');
      heldResponse?.end();
      await download.tap();
      await expect.poll(() => requested).toBe(2);
      mode = 'fail';
      await context.setOffline(true);
      heldResponse?.writeHead(503).end();
      await expect(status).toContainText('파일을 받지 못했어요');
      await context.setOffline(false);
      mode = 'pass';
      await download.tap();
      await expect(status).toHaveText('오프라인 준비 완료');
      await page.close();
      await context.setOffline(true);
      const reopened = await context.newPage();
      await observeAudio(reopened);
      await start(reopened, launch);
      await entireSchool(reopened, await touch(reopened), true, testInfo);
      expect((await audioStarts(reopened)).some(({ type, peak }) => type === 'voice' && peak > 0.03)).toBe(true);
      const checkpoint = (await progressRecord(reopened)).current.data;
      await reopened.getByRole('button', { name: '닫기' }).click();

      updated = true;
      await context.setOffline(false);
      await reopened.getByRole('button', { name: '설정' }).tap();
      await reopened.evaluate(async () => (await navigator.serviceWorker.ready).update().then(() => undefined));
      await expect(reopened.locator('#school-update')).toBeVisible();
      await reopened.locator('#school-update').tap();
      await expect(reopened.locator('meta[name="release-test"]')).toHaveAttribute('content', 'next');
      await expect(reopened.locator('#status')).toHaveText('학교생활을 이어서 해요.');
      expect((await progressRecord(reopened)).current.data).toEqual(checkpoint);
      await context.setOffline(true);
      await reopened.close();
      const updatedPage = await context.newPage();
      await updatedPage.goto(launch);
      await expect(updatedPage.locator('#status')).toHaveText('학교생활을 이어서 해요.');
      await updatedPage.getByRole('button', { name: '설정' }).tap();
      await expect(updatedPage.locator('#offline-state')).toHaveText('오프라인 준비 완료');
      expect((await progressRecord(updatedPage)).current.data).toEqual(checkpoint);
    } finally {
      heldResponse?.destroy();
      server.close();
      server.closeAllConnections();
    }
  });
});

test('other tabs resume the latest checkpoint and damaged records recover safely', async ({ page, context }) => {
  await start(page);
  const other = await context.newPage();
  await other.goto(school);
  await expect(other.locator('#status')).toContainText('다온 선생님에게 가요');
  await page.bringToFront();
  await firstQuest(page, keyboard(page));
  await expect.poll(async () => (await progressRecord(page))?.current?.data?.items?.bag).toBe('destination');
  await expect(other.getByRole('dialog', { name: '이어 하기' })).toContainText('다른 탭');
  await other.getByRole('button', { name: '다시 불러오기' }).click();
  await expect(other.locator('#goal')).toHaveText('도서관에서 그림책 꺼내기');
  await other.close();

  await progressRecord(page, 'current');
  await page.reload();
  await expect(page.locator('#status')).toHaveText('이전 정상 기록을 복구했어요.');
  await expect(page.locator('#goal')).toHaveText('내 책상에 가방 걸기');
  await expect.poll(async () => (await progressRecord(page))?.current?.data?.items?.bag).toBe('hand');
  await progressRecord(page, 'both');
  await page.reload();
  await expect(page.getByRole('dialog', { name: '이어 하기' })).toContainText('이전 기록을 읽을 수 없어요');
  await page.getByRole('button', { name: '새로 시작하기' }).click();
  await expect(page.locator('#goal')).toHaveText('다온 선생님께 인사하기');
  await expect.poll(() => progressRecord(page)).toBeUndefined();

  const newer = await progressRecord(page, 'newer');
  await page.reload();
  await expect(page.getByRole('dialog', { name: '이어 하기' })).toContainText('새 버전에서 저장한 기록');
  await expect(page.getByRole('button', { name: '새로 시작하기' })).toBeHidden();
  expect(await progressRecord(page)).toEqual(newer);
});
