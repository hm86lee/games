const { createHash } = require('node:crypto');
const { spawnSync } = require('node:child_process');
const { lstatSync, mkdirSync, readdirSync, readFileSync, rmSync, writeFileSync } = require('node:fs');
const { dirname, extname, posix, resolve } = require('node:path');
const { Script } = require('node:vm');

const project = resolve(__dirname, '..');
const source = resolve(project, 'site');
const output = resolve(project, 'dist');

function assetPaths(root, folder = '') {
  return readdirSync(resolve(root, folder), { withFileTypes: true }).flatMap((entry) => {
    const path = posix.join(folder, entry.name);
    if (entry.isDirectory()) return assetPaths(root, path);
    if (!entry.isFile()) throw new Error(`Unsupported site asset: ${path}`);
    return [path];
  });
}

function buildFiles(root = source, lakeBundle) {
  const files = new Map(assetPaths(root).map((path) => [path, readFileSync(resolve(root, path))]));
  if (lakeBundle) {
    for (const path of files.keys()) {
      if (path.startsWith('games/gwanggyo-lake/') && path.endsWith('.mjs')) files.delete(path);
    }
    files.set('games/gwanggyo-lake/game.mjs', Buffer.from(lakeBundle));
  }
  const school = 'games/school-days/';
  if (files.has(`${school}index.html`)) {
    const three = resolve(dirname(require.resolve('three')), '..');
    for (const asset of ['build/three.module.min.js', 'build/three.core.min.js', 'LICENSE']) {
      files.set(`${school}vendor/${posix.basename(asset)}`, readFileSync(resolve(three, asset)));
    }
    for (const asset of ['loaders/GLTFLoader.js', 'utils/BufferGeometryUtils.js']) {
      const content = readFileSync(resolve(three, 'examples/jsm', asset), 'utf8');
      files.set(`${school}vendor/${asset}`, Buffer.from(content.replace("from 'three'", "from '../three.module.min.js'")));
    }
  }
  const paths = [...files.keys()].sort();
  const digest = createHash('sha256');
  let bytes = 0;

  for (const path of paths) {
    const content = files.get(path);
    digest.update(`${path}\0${content.length}\0`).update(content);
    bytes += content.length;
    const extension = extname(path);
    if (extension === '.js' && !path.startsWith(`${school}vendor/`)) new Script(content.toString('utf8'), { filename: path });
    if (extension === '.mjs') {
      const check = spawnSync(process.execPath, ['--input-type=module', '--check'], { input: content });
      if (check.error) throw check.error;
      if (check.status !== 0) throw new Error(`${path}: ${check.stderr}`);
    }
    if (extension === '.webmanifest') {
      const manifest = JSON.parse(content.toString('utf8'));
      for (const reference of [manifest.start_url, ...manifest.icons.map(({ src }) => src)]) {
        const asset = reference.endsWith('/') ? reference + 'index.html' : reference;
        const target = posix.normalize(posix.join(posix.dirname(path), asset));
        if (!reference.startsWith('./') && !reference.startsWith('../') || !files.has(target)) {
          throw new Error(`${path}: invalid manifest asset ${reference}`);
        }
      }
    }
    const references = extension === '.html' ? /\b(?:href|src)="([^"#]+)"/g
      : extension === '.css' ? /url\(\s*["']?([^"')]+)["']?\s*\)/g
      : extension === '.mjs' ? /(?:\bfrom\s*|\bimport\s*\(\s*)["'](\.[^"']+)["']/g : null;
    if (!references) continue;
    for (const [, reference] of content.toString('utf8').matchAll(references)) {
      if (/^(?:[\w+-]+:|\/\/|#)/.test(reference)) continue;
      const [file] = reference.split(/[?#]/);
      const target = posix.normalize(posix.join(posix.dirname(path), file));
      if (file.startsWith('/') || !files.has(target)) throw new Error(`${path}: invalid relative asset ${reference}`);
    }
  }

  const version = digest.digest('hex').slice(0, 20);
  const template = files.get('sw.js')?.toString('utf8');
  if (!template?.includes('__RELEASE_DIGEST__') || !template.includes('/* __PRECACHE_FILES__ */ []') ||
      !template.includes('/* __SCHOOL_FILES__ */ []')) {
    throw new Error('The service worker is missing its release placeholders.');
  }
  const fullSchool = paths.filter((path) => path.startsWith(school));
  const classroomModels = ['classroom', 'mong', 'daon', 'danchu'].map((name) => school + 'models/' + name + '.glb');
  const basic = paths.filter((path) => path !== 'sw.js' && (!path.startsWith(school + 'models/') || classroomModels.includes(path)));
  const worker = Buffer.from(template.replace('__RELEASE_DIGEST__', version)
    .replace('/* __PRECACHE_FILES__ */ []', JSON.stringify(basic))
    .replace('/* __SCHOOL_FILES__ */ []', JSON.stringify(fullSchool)));
  bytes += worker.length - files.get('sw.js').length;
  files.set('sw.js', worker);
  return { files, version, bytes };
}

async function release() {
  const { build } = await import('vite');
  // Keep the existing shared, local Three.js and GLTFLoader URLs in the bundle.
  const bundle = await build({
    configFile: false, publicDir: false, logLevel: 'error',
    build: {
      write: false, target: 'es2022',
      rollupOptions: {
        input: resolve(source, 'games/gwanggyo-lake/game.mjs'),
        external: (id) => id.startsWith('../school-days/vendor/'),
        makeAbsoluteExternalsRelative: false,
        output: { inlineDynamicImports: true },
      },
    },
  });
  const { files, version, bytes } = buildFiles(source, bundle.output[0].code);
  const existing = lstatSync(output, { throwIfNoEntry: false });
  if (existing && (!existing.isDirectory() || existing.isSymbolicLink())) throw new Error('dist must be a regular directory.');
  rmSync(output, { recursive: true, force: true });
  for (const [path, content] of files) {
    const destination = resolve(output, path);
    mkdirSync(dirname(destination), { recursive: true });
    writeFileSync(destination, content);
  }
  console.log(`Release ${version}: ${files.size} files, ${(bytes / 1024 / 1024).toFixed(2)} MiB → dist/`);
}

if (require.main === module) release().catch((error) => { console.error(error); process.exitCode = 1; });

module.exports = { buildFiles };
