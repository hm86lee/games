const { test, expect } = require('@playwright/test');

const defense = 'games/rabbit-defense/index.html';
const garden = 'games/rabbit-garden/index.html';
const firstPad = (page) => page.getByRole('button', { name: /^지점 3,/ });

test('320px touch layout supports deployment, pause and checkpoint recovery', async ({ browser, baseURL }) => {
  const context = await browser.newContext({ baseURL, viewport: { width: 320, height: 690 }, isMobile: true, hasTouch: true, deviceScaleFactor: 2 });
  try {
    const page = await context.newPage();
    const errors = [];
    page.on('pageerror', (error) => errors.push(error.message));
    await page.goto('./');
    await page.getByRole('link', { name: /당근성 수비대/ }).tap();
    await expect(page.getByRole('heading', { name: '당근성 수비대' })).toBeVisible();
    expect(await page.locator('.field').evaluate((field) => field.clientHeight > field.clientWidth)).toBe(true);
    expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBe(320);
    const pads = await page.locator('#pads button').evaluateAll((buttons) => buttons.map((button) => {
      const { x, y, width, height } = button.getBoundingClientRect();
      return { x, y, width, height, hit: document.elementFromPoint(x + width / 2, y + height / 2)?.closest('button') === button };
    }));
    expect(pads).toHaveLength(12);
    expect(pads.every(({ width, height, hit }) => width >= 44 && height >= 44 && hit)).toBe(true);

    await expect(page.locator('#guide-text')).toHaveText(/반짝이는/);
    await firstPad(page).tap();
    await expect(page.locator('#guide-text')).toHaveText(/1단계 시작/);
    await expect(firstPad(page)).toHaveAccessibleName(/토끼궁수 1레벨/);
    await expect(page.locator('#coins')).toHaveText('70');
    await page.getByRole('button', { name: /강화/ }).tap();
    await expect(firstPad(page)).toHaveAccessibleName(/토끼궁수 2레벨/);
    await expect(page.locator('#coins')).toHaveText('31');
    await page.getByRole('button', { name: '효과음' }).tap();
    await expect(page.getByRole('button', { name: '효과음' })).toHaveAttribute('aria-pressed', 'false');

    await page.getByRole('button', { name: '1단계 시작' }).tap();
    await expect(page.locator('#guide')).toBeHidden();
    await expect(page.getByRole('progressbar', { name: '현재 침공 방어 진행률' })).toBeVisible();
    await page.getByRole('button', { name: '게임 방법' }).tap();
    await expect(page.getByRole('dialog')).toBeVisible();
    await expect(page.locator('#phase-label')).toHaveText('일시정지');
    await page.getByRole('button', { name: '닫기' }).tap();
    await expect(page.getByRole('button', { name: '계속 방어' })).toBeVisible();
    await page.reload();
    await expect(page.locator('#phase-label')).toHaveText('배치 준비');
    await expect(firstPad(page)).toHaveAccessibleName(/토끼궁수 2레벨/);
    await expect(page.getByRole('button', { name: '효과음' })).toHaveAttribute('aria-pressed', 'false');
    expect(errors).toEqual([]);
  } finally {
    await context.close();
  }
});

test('desktop keyboard flow survives a corrupt save and supports resetting', async ({ page }) => {
  await page.goto(defense);
  await page.evaluate(() => localStorage.setItem('tiny-playground.rabbit-defense.v1', 'invalid json'));
  await page.reload();
  await expect(page.getByRole('heading', { name: '당근성 수비대' })).toBeVisible();
  await page.getByRole('button', { name: '건너뛰기' }).focus();
  await page.keyboard.press('Enter');
  await expect(page.locator('#guide')).toBeHidden();
  expect(await page.locator('.field').evaluate((field) => field.clientWidth > field.clientHeight)).toBe(true);
  await firstPad(page).focus();
  await page.keyboard.press('Enter');
  await expect(firstPad(page)).toHaveAccessibleName(/토끼궁수 1레벨/);
  await page.getByRole('button', { name: '처음부터', exact: true }).click();
  await page.keyboard.press('Enter');
  await expect(firstPad(page)).toHaveAccessibleName(/토끼궁수 1레벨/);
  await page.getByRole('button', { name: '처음부터', exact: true }).click();
  await page.getByRole('button', { name: '처음부터 시작' }).click();
  await expect(firstPad(page)).toHaveAccessibleName(/빈 배치 지점/);
  await expect(page.locator('#coins')).toHaveText('125');
});

test('both games open offline under the Pages subpath after the first visit', async ({ page, context, baseURL }) => {
  await page.goto('./');
  const manifest = await page.request.get(new URL('playground.webmanifest', baseURL).href);
  expect(manifest.ok()).toBe(true);
  expect((await manifest.json()).start_url).toBe('./');
  await expect.poll(() => page.evaluate(() => Boolean(navigator.serviceWorker.controller))).toBe(true);

  await context.setOffline(true);
  await page.reload();
  await page.getByRole('link', { name: /당근성 수비대/ }).click();
  await expect(page).toHaveURL(new URL(defense, baseURL).href);
  await firstPad(page).click();
  await expect(page.locator('#coins')).toHaveText('70');
  await page.reload();
  await expect(page.locator('#coins')).toHaveText('70');
  await page.getByRole('link', { name: /작은 놀이터/ }).click();
  await page.getByRole('link', { name: /토끼 키우기/ }).click();
  await expect(page).toHaveURL(new URL(garden, baseURL).href);
  await expect(page.getByRole('heading', { name: '토끼 키우기' })).toBeVisible();
  await expect(page.getByRole('radio', { name: '눈송이' })).toBeChecked();
  await page.getByRole('button', { name: '함께 살기' }).click();
  await expect(page.getByRole('heading', { name: '이번 주에 뭐 할까?' })).toBeVisible();
  await page.reload();
  await expect(page.getByRole('heading', { name: '이번 주에 뭐 할까?' })).toBeVisible();
});

test('a returning 5th-wave player sees the boss warning and keeps campaign progress', async ({ page }) => {
  await page.clock.install();
  await page.goto(defense);
  await page.evaluate(() => {
    const towers = Array.from({ length: 12 }, (_, index) => (
      index % 2 === 0 ? { kind: 'archer', level: 3 } : { kind: 'cannon', level: 2 }
    ));
    const checkpoint = { wave: 5, lives: 15, coins: 100, towers };
    localStorage.setItem('tiny-playground.rabbit-defense.v1', JSON.stringify({ checkpoint, best: 4 }));
    localStorage.setItem('tiny-playground.rabbit-defense.sound', 'off');
  });
  await page.reload();
  await expect(page.locator('#guide')).toBeHidden();
  await page.getByRole('button', { name: '5단계 시작' }).click();
  await page.clock.runFor(10500);
  await expect(page.locator('#boss-alert')).toBeVisible();
  await page.clock.runFor(15000);
  await expect(page.getByRole('button', { name: '6단계 시작' })).toBeVisible();
  await page.reload();
  await expect(page.locator('#best')).toHaveText('최고 기록 5단계');
  await expect(page.getByRole('button', { name: '6단계 시작' })).toBeVisible();
  await page.locator('#wave-intel summary').focus();
  await page.keyboard.press('Enter');
  await expect(page.getByText(/물리 피해 40% 감소/)).toBeVisible();
});

test('320px touch shows late-wave counters and resumes an existing four-unit defense', async ({ browser, baseURL }) => {
  const context = await browser.newContext({ baseURL, viewport: { width: 320, height: 568 }, isMobile: true, hasTouch: true });
  try {
    const page = await context.newPage();
    const errors = [];
    page.on('pageerror', (error) => errors.push(error.message));
    await page.clock.install();
    await page.goto(defense);
    const towers = [
      { kind: 'cannon', level: 2 }, { kind: 'mage', level: 1 }, { kind: 'princess', level: 1 },
      ...Array(8).fill(null), { kind: 'archer', level: 2 },
    ];
    const checkpoint = { wave: 20, lives: 11, coins: 240, towers };
    await page.evaluate((saved) => {
      localStorage.setItem('tiny-playground.rabbit-defense.v1', JSON.stringify({ checkpoint: saved, best: 19 }));
      localStorage.setItem('tiny-playground.rabbit-defense.sound', 'off');
    }, checkpoint);
    await page.reload();
    await expect(page.locator('#coins')).toHaveText('240');
    await expect(page.locator('#lives')).toHaveText('11 / 15');
    await expect(firstPad(page)).toHaveAccessibleName(/토끼공주 1레벨/);
    await page.locator('#wave-intel summary').tap();
    await expect(page.getByText(/마법 피해 55% 감소/)).toBeVisible();
    await expect(page.getByText(/가까운 아군의 체력/)).toBeVisible();
    await expect(page.getByText(/감속 효과가 75%/)).toBeVisible();
    expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBe(320);
    await page.locator('#wave-intel summary').tap();
    await page.locator('#speed').tap();
    await page.getByRole('button', { name: '20단계 시작' }).tap();
    await page.clock.runFor(4700);
    await page.getByRole('button', { name: '일시정지' }).tap();
    await expect(page.getByRole('button', { name: '계속 방어' })).toBeVisible();
    await page.reload();
    await expect(page.getByRole('button', { name: '20단계 시작' })).toBeVisible();
    await expect(page.locator('#lives')).toHaveText('11 / 15');
    await expect(page.locator('#best')).toHaveText('최고 기록 19단계');
    expect(errors).toEqual([]);
  } finally {
    await context.close();
  }
});
