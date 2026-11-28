const { expect, test } = require('@playwright/test');
const { spawnSync } = require('node:child_process');
const { once } = require('node:events');
const { mkdirSync, readFileSync } = require('node:fs');
const { createServer } = require('node:https');
const { resolve } = require('node:path');
const { createPreview } = require('../preview.cjs');

test.use({ ignoreHTTPSErrors: true, launchOptions: { args: ['--ignore-certificate-errors', '--enable-unsafe-swiftshader'] } });

function testCertificate(directory) {
  let openssl = 'openssl';
  if (process.platform === 'win32' && spawnSync(openssl, ['version']).error) {
    const git = spawnSync('git', ['--exec-path'], { encoding: 'utf8' });
    openssl = resolve(git.stdout.trim(), '../../../usr/bin/openssl.exe');
  }
  mkdirSync(directory, { recursive: true });
  const key = resolve(directory, 'local-key.pem');
  const cert = resolve(directory, 'local-cert.pem');
  const result = spawnSync(openssl, ['req', '-x509', '-newkey', 'rsa:2048', '-nodes', '-days', '1',
    '-subj', '/CN=localhost', '-addext', 'subjectAltName=IP:127.0.0.1', '-keyout', key, '-out', cert]);
  if (result.status !== 0) throw result.error ?? new Error(result.stderr.toString());
  return { key: readFileSync(key), cert: readFileSync(cert) };
}

for (const basePath of ['/', '/games-preview/']) {
  test('home, school start URL, icon and GLB over HTTPS at ' + basePath, async ({ page, request }, testInfo) => {
    const serve = createPreview({ basePath, isRelease: true }).listeners('request')[0];
    const server = createServer(testCertificate(testInfo.outputPath('local-tls')), serve);
    server.listen(0, '127.0.0.1');
    await once(server, 'listening');
    const base = new URL(basePath, 'https://127.0.0.1:' + server.address().port);
    const home = new URL('./index.html', base);
    const direct = new URL('./games/school-days/index.html', base);
    const worker = new URL('./sw.js', base).href;
    try {
      await page.goto(base.href);
      const card = page.getByRole('link', { name: /몽이의 첫 학교생활/ });
      await expect(card).toBeVisible();
      expect(await card.locator('img').evaluate((image) => image.complete && image.naturalWidth === 768)).toBe(true);
      await expect.poll(() => page.evaluate(() => navigator.serviceWorker.controller?.scriptURL), { timeout: 15000 }).toBe(worker);
      await card.click();
      await expect(page).toHaveURL(direct.href);
      await expect(page.locator('#status')).toContainText('다온 선생님에게 가요');
      expect(await page.evaluate(() => isSecureContext)).toBe(true);
      const manifestPath = await page.locator('link[rel="manifest"]').getAttribute('href');
      const manifestUrl = new URL(manifestPath, direct);
      const manifestResponse = await request.get(manifestUrl.href);
      expect(manifestResponse.ok()).toBe(true);
      expect(manifestResponse.headers()['content-type']).toContain('application/manifest+json');
      const manifest = await manifestResponse.json();
      const start = new URL(manifest.start_url, manifestUrl);
      expect(start.href).toBe(direct.href);
      expect(new URL(manifest.scope, manifestUrl).href).toBe(new URL('./', direct).href);
      expect(manifest.display).toBe('standalone');
      for (const { src } of manifest.icons) {
        const icon = await request.get(new URL(src, manifestUrl).href);
        expect(icon.ok()).toBe(true);
        expect(icon.headers()['content-type']).toBe('image/png');
      }
      for (const room of ['mong', 'classroom', 'hall', 'infirmary']) {
        const model = await request.get(new URL(`./models/${room}.glb`, direct).href);
        expect(model.ok()).toBe(true);
        expect(model.headers()['content-type']).toBe('model/gltf-binary');
        expect((await model.body()).subarray(0, 4).toString()).toBe('glTF');
      }
      const module = await request.get(new URL('./vendor/loaders/GLTFLoader.js', direct).href);
      expect(module.headers()['content-type']).toContain('text/javascript');
      expect(module.ok()).toBe(true);
      await expect.poll(() => page.evaluate(() => navigator.serviceWorker.controller?.scriptURL)).toBe(worker);
      expect(await page.evaluate(async () => (await navigator.serviceWorker.ready).scope)).toBe(base.href);
      await page.getByRole('link', { name: '작은 놀이터' }).click();
      await expect(page).toHaveURL(home.href);
      await page.goto(start.href);
      await expect(page.locator('#status')).toContainText('다온 선생님에게 가요');
      await page.reload();
      await expect(page.locator('#status')).toContainText('다온 선생님에게 가요');
    } finally {
      server.close();
      server.closeAllConnections();
    }
  });
}
