const http = require('node:http');
const { readFile } = require('node:fs/promises');
const { extname, isAbsolute, relative, resolve, sep } = require('node:path');
const { buildFiles } = require('./release.cjs');

const host = '127.0.0.1';
const contentTypes = {
  '.html': 'text/html; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.js': 'text/javascript; charset=utf-8',
  '.mjs': 'text/javascript; charset=utf-8',
  '.json': 'application/json',
  '.webmanifest': 'application/manifest+json; charset=utf-8',
  '.png': 'image/png',
  '.jpg': 'image/jpeg',
  '.webp': 'image/webp',
  '.glb': 'model/gltf-binary',
  '.svg': 'image/svg+xml',
  '.mp3': 'audio/mpeg',
  '.ogg': 'audio/ogg',
  '.wav': 'audio/wav',
};

function createPreview({ basePath = '/', isRelease = false } = {}) {
  if (!/^\/(?:[\w-]+\/)*$/.test(basePath)) throw new Error('Use a base path such as / or /games-preview/.');
  const siteRoot = resolve(__dirname, isRelease ? '../dist' : '../site');
  const previewFiles = isRelease ? null : buildFiles().files;
  return http.createServer(async (request, response) => {
    if (request.method !== 'GET' && request.method !== 'HEAD') {
      response.writeHead(405, { Allow: 'GET, HEAD' }).end();
      return;
    }

    let pathname;
    try {
      pathname = decodeURIComponent(new URL(request.url, `http://${host}`).pathname);
    } catch {
      response.writeHead(400).end();
      return;
    }

    if (!pathname.startsWith(basePath)) {
      response.writeHead(404).end();
      return;
    }
    const sitePath = `/${pathname.slice(basePath.length)}`;
    const asset = sitePath.endsWith('/') ? `${sitePath}index.html` : sitePath;
    const file = resolve(siteRoot, `.${asset}`);
    const pathFromRoot = relative(siteRoot, file);
    if (isAbsolute(pathFromRoot) || pathFromRoot === '..' || pathFromRoot.startsWith(`..${sep}`)) {
      response.writeHead(404).end();
      return;
    }

    let content;
    try {
      const publicPath = pathFromRoot.split(sep).join('/');
      content = previewFiles && (publicPath === 'sw.js' || publicPath.startsWith('games/school-days/vendor/'))
        ? previewFiles.get(publicPath) ?? await readFile(file) : await readFile(file);
    } catch {
      response.writeHead(404).end();
      return;
    }

    response.writeHead(200, {
      'Content-Type': contentTypes[extname(file)] ?? 'application/octet-stream',
      'Content-Length': content.length,
      'Cache-Control': 'no-store',
    }).end(request.method === 'HEAD' ? undefined : content);
  });
}

if (require.main === module) {
  const port = Number(process.argv[2] ?? 8000);
  const basePath = process.argv[3] ?? '/';
  const server = createPreview({ basePath, isRelease: process.argv[4] === 'dist' });
  server.listen(port, host, () => console.log(`Local preview: http://${host}:${server.address().port}${basePath}`));
}

module.exports = { createPreview };
