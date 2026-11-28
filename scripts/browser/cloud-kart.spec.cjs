const { expect, test } = require('@playwright/test');

const game = './games/cloud-kart/index.html';
const clock = new Date('2026-11-29T00:00:00Z');

async function freeze(page) {
  await page.clock.install({ time: clock });
  await page.clock.pauseAt(new Date(clock.getTime() + 1000));
}

test('opens from the playground and completes a keyboard time attack with a saved record', async ({ page }) => {
  test.setTimeout(90000);
  const errors = [];
  page.on('pageerror', (error) => errors.push(error.message));
  await freeze(page);
  await page.goto('.');
  await page.getByRole('link', { name: /구름섬 카트/ }).click();
  await expect(page.getByRole('heading', { name: '구름섬 카트' })).toBeVisible();
  await page.locator('label[for="trial-mode"]').click();
  await page.getByRole('button', { name: '소리 켜짐' }).click();
  await page.getByRole('button', { name: '레이스 시작' }).press('Enter');
  await page.keyboard.down('ArrowUp');
  await page.clock.runFor(3400);
  await expect(page.locator('#signal')).toHaveText('출발!');
  await page.clock.runFor(1550);
  await expect(page.locator('#item-name')).toHaveText('돌풍');
  await page.keyboard.press('x');
  await page.clock.runFor(65);
  await expect(page.locator('#notice')).toContainText('돌풍 부스트');
  await page.keyboard.down('ArrowRight');
  await page.keyboard.down('Space');
  await page.clock.runFor(210);
  await expect(page.locator('#drift-meter')).toBeVisible();
  await page.keyboard.up('Space');
  await page.keyboard.up('ArrowRight');
  await page.keyboard.press('Escape');
  await expect(page.locator('#paused')).toBeVisible();
  const time = await page.locator('#time').textContent();
  await page.clock.runFor(800);
  await expect(page.locator('#time')).toHaveText(time);
  await page.keyboard.up('ArrowUp');
  await page.getByRole('button', { name: '계속 달리기' }).last().press('Enter');
  await page.keyboard.down('ArrowUp');
  for (let i = 0; i < 10 && !(await page.locator('#results').isVisible()); i++) await page.clock.runFor(9000);
  await page.keyboard.up('ArrowUp');
  await expect(page.getByRole('heading', { name: '타임어택 완주!' })).toBeVisible();
  await expect(page.locator('#record')).toHaveText('새 최고 기록!');
  const record = await page.locator('#finish-time').textContent();
  await page.getByRole('button', { name: '코스 선택' }).click();
  await expect(page.locator('#course-detail')).toContainText(record);
  await page.reload();
  await expect(page.locator('#course-detail')).toContainText(record);
  await expect(page.getByRole('button', { name: '소리 꺼짐' })).toBeVisible();
  await page.getByRole('link', { name: /작은 놀이터/ }).click();
  await expect(page.getByRole('heading', { name: '구름섬 카트' })).toBeVisible();
  expect(errors).toEqual([]);
});

test('320px touch supports simultaneous controls, cancellation, rotation and a complete sprint', async ({ browser, baseURL }) => {
  test.setTimeout(90000);
  const context = await browser.newContext({ viewport: { width: 320, height: 568 }, hasTouch: true, isMobile: true, baseURL });
  try {
    const page = await context.newPage();
    await freeze(page);
    await page.goto(game);
    await page.locator('label[for="course-coral"]').tap();
    await page.locator('label[for="driver-1"]').tap();
    await page.getByRole('button', { name: '레이스 시작' }).tap();
    await page.clock.runFor(3300);
    expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBe(320);
    await expect(page.locator('#rank-box')).toBeVisible();

    const cdp = await context.newCDPSession(page);
    async function point(name, id) {
      const { x, y, width, height } = await page.locator('[data-control="' + name + '"]').boundingBox();
      return { x: x + width / 2, y: y + height / 2, id };
    }
    const gas = await point('gas', 1);
    const steer = await point('left', 2);
    await cdp.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: [gas] });
    await page.clock.runFor(1300);
    await expect(page.locator('#speed')).not.toHaveText('0');
    await cdp.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: [gas, steer] });
    await page.clock.runFor(370);
    await expect(page.locator('[data-control="gas"]')).toHaveAttribute('data-held', '');
    await expect(page.locator('[data-control="left"]')).toHaveAttribute('data-held', '');
    await cdp.send('Input.dispatchTouchEvent', { type: 'touchCancel', touchPoints: [] });
    await expect(page.locator('[data-held]')).toHaveCount(0);
    const speed = Number(await page.locator('#speed').textContent());
    await page.clock.runFor(470);
    expect(Number(await page.locator('#speed').textContent())).toBeLessThan(speed);

    await page.setViewportSize({ width: 568, height: 320 });
    await page.clock.runFor(100);
    expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBe(568);
    await page.getByRole('button', { name: '일시 정지' }).tap();
    await expect(page.locator('#paused')).toBeVisible();
    await page.getByRole('button', { name: '코스 선택' }).tap();
    await expect(page.locator('#course-coral')).toBeChecked();
    await expect(page.locator('#driver-1')).toBeChecked();
    await page.setViewportSize({ width: 320, height: 568 });
    await page.getByRole('checkbox', { name: '자동 가속' }).tap();
    await page.getByRole('button', { name: '레이스 시작' }).tap();
    for (let i = 0; i < 10 && !(await page.locator('#results').isVisible()); i++) await page.clock.runFor(9000);
    await expect(page.getByRole('heading', { name: /완주|우승/ })).toBeVisible();
    await expect(page.locator('#standings li')).toHaveCount(6);
    await expect(page.locator('#standings .player')).toContainText('초롱');
    const time = await page.locator('#finish-time').textContent();
    await page.getByRole('button', { name: '코스 선택' }).tap();
    await expect(page.locator('#course-detail')).toContainText(time);
    await page.reload();
    await expect(page.locator('#course-detail')).toContainText(time);
  } finally {
    await context.close();
  }
});
