// Run after npm run build so the model sources can import the vendored Three.js modules.
import { mkdir, writeFile } from 'node:fs/promises';
import { BufferAttribute, Color, Mesh, MeshStandardMaterial } from 'three';
import { GLTFExporter } from 'three/addons/exporters/GLTFExporter.js';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { makeRoomShell } from '../dist/games/school-days/architecture.mjs';
import { modelPerson } from '../dist/games/school-days/people.mjs';
import { rooms } from '../dist/games/school-days/world.mjs';

globalThis.FileReader ??= class FileReader {
  readAsArrayBuffer(blob) {
    blob.arrayBuffer().then((buffer) => {
      this.result = buffer;
      this.onloadend();
    });
  }
};

const folder = new URL('../site/games/school-days/models/', import.meta.url);
const exporter = new GLTFExporter();
const material = new MeshStandardMaterial({ vertexColors: true, roughness: 0.86 });

function packMeshes(group) {
  const parts = [];
  for (const child of [...group.children]) {
    if (!child.isMesh) {
      packMeshes(child);
      continue;
    }
    const geometry = child.geometry.clone();
    child.updateMatrix();
    geometry.applyMatrix4(child.matrix);
    geometry.deleteAttribute('uv');
    const count = geometry.getAttribute('position').count;
    const color = new Color().copy(child.material.color);
    const values = new Uint8Array(count * 3);
    const rgb = color.toArray().map((component) => Math.round(component * 255));
    for (let i = 0; i < count; i += 1) values.set(rgb, i * 3);
    geometry.setAttribute('color', new BufferAttribute(values, 3, true));
    group.remove(child);
    parts.push(geometry);
  }
  if (parts.length) group.add(new Mesh(mergeGeometries(parts), material));
}

async function exportModel(root, animations = []) {
  packMeshes(root);
  const buffer = await exporter.parseAsync(root, { binary: true, animations, trs: true });
  await writeFile(new URL(root.name + '.glb', folder), Buffer.from(buffer));
}

const people = ['mong', 'daon', 'yeoul', 'haesol', 'bori', 'danchu', 'gureum', 'narae'];
const requested = process.argv.slice(2);
const names = requested.length ? requested : [...Object.keys(rooms), ...people];
for (const id of names) {
  if (!Object.hasOwn(rooms, id) && !people.includes(id)) throw new Error(`Unknown school model: ${id}`);
}
await mkdir(folder, { recursive: true });
for (const id of names) {
  if (Object.hasOwn(rooms, id)) {
    await exportModel(makeRoomShell(id));
    continue;
  }
  const { root, clips } = modelPerson(id);
  await exportModel(root, clips);
}
