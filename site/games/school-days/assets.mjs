import * as THREE from './vendor/three.module.min.js';
import { GLTFLoader } from './vendor/loaders/GLTFLoader.js';

const occupants = {
  classroom: ['danchu', 'daon'], hall: ['bori'], library: ['yeoul', 'gureum'],
  cafeteria: ['haesol', 'danchu'], restroom: [], playground: ['bori', 'gureum'],
  infirmary: ['narae'],
};

export function schoolAssets() {
  const loader = new GLTFLoader();
  const requests = new Map();
  const ready = new Map();
  function load(name) {
    if (!requests.has(name)) {
      const url = new URL('./models/' + name + '.glb', import.meta.url);
      requests.set(name, loader.loadAsync(url.href).then((model) => {
        ready.set(name, model);
        return model;
      }).catch((error) => {
        requests.delete(name);
        throw error;
      }));
    }
    return requests.get(name);
  }
  const roomAssets = (room) => [room, 'mong', ...occupants[room]];
  return {
    prepare: (room) => Promise.all(roomAssets(room).map(load)),
    isReady: (room) => roomAssets(room).every((id) => ready.has(id)),
    shell: (room) => ready.get(room).scene.clone(),
    person(parent, id) {
      const model = ready.get(id);
      const root = model.scene.clone();
      parent.add(root);
      const bone = (name) => root.getObjectByName(name);
      const mixer = new THREE.AnimationMixer(root);
      const actions = {};
      for (const clip of model.animations) {
        const action = mixer.clipAction(clip);
        if (!['walk', 'carry'].includes(clip.name)) action.setLoop(THREE.LoopOnce, 1);
        actions[clip.name] = action;
      }
      return { root, mixer, actions, walk: actions.walk, wave: actions.wave, body: bone('body'), grip: bone('grip'),
        leftArm: bone('leftArm'), rightArm: bone('rightArm'), legs: [bone('leftLeg'), bone('rightLeg')] };
    },
  };
}
