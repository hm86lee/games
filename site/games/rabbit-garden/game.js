const saveKey = 'little-playground.rabbit-garden.v1';
const fullGrowth = 5;
const coats = { snow: '눈송이', cookie: '쿠키', cloud: '구름' };
const stages = [
  { id: 'baby', name: '아기 토끼', rounds: 0 },
  { id: 'young', name: '어린 토끼', rounds: 2 },
  { id: 'adult', name: '어른 토끼', rounds: fullGrowth },
];
const actions = {
  feed: { label: '먹이 주기', message: '건초를 냠냠 맛있게 먹어요.', reaction: '🌿' },
  play: { label: '놀아 주기', message: '신이 나서 깡충깡충 뛰어요!', reaction: '💛' },
  rest: { label: '쉬게 하기', message: '포근한 풀밭에서 잠깐 쉬어요.', reaction: '💤' },
};
const actionNames = Object.keys(actions);

const garden = document.querySelector('#garden');
const adoption = document.querySelector('#adoption');
const care = document.querySelector('#care');
const rabbit = document.querySelector('#rabbit');
const meadow = document.querySelector('#meadow');
const rabbitName = document.querySelector('#rabbit-name');
const rabbitStage = document.querySelector('#rabbit-stage');
const message = document.querySelector('#message');
const reaction = document.querySelector('#reaction');
const actionButtons = [...document.querySelectorAll('[data-action]')];
const milestones = [...document.querySelectorAll('[data-milestone]')];
const growth = document.querySelector('#growth-progress');
const growthCount = document.querySelector('#growth-count');
const careInstruction = document.querySelector('#care-instruction');
const saveInfo = document.querySelector('#save-info');
const resetDialog = document.querySelector('#reset-dialog');
const reduceMotion = window.matchMedia('(prefers-reduced-motion: reduce)');

let storageAvailable = true;
let pet = loadPet();

function loadPet() {
  let raw;
  try {
    raw = localStorage.getItem(saveKey);
  } catch {
    storageAvailable = false;
    return null;
  }
  if (raw === null) return null;

  let saved;
  try {
    saved = JSON.parse(raw);
  } catch {
    return null;
  }
  if (!saved || !Object.hasOwn(coats, saved.coat) || typeof saved.name !== 'string'
      || !Number.isInteger(saved.rounds) || saved.rounds < 0 || saved.rounds > fullGrowth) {
    return null;
  }

  const done = Array.isArray(saved.done)
    ? actionNames.filter((action) => saved.done.includes(action))
    : [];
  return {
    coat: saved.coat,
    name: saved.name.slice(0, 12).trim() || coats[saved.coat],
    rounds: saved.rounds,
    done: saved.rounds === fullGrowth || done.length === actionNames.length ? [] : done,
  };
}

function savePet() {
  try {
    if (pet === null) {
      localStorage.removeItem(saveKey);
    } else {
      localStorage.setItem(saveKey, JSON.stringify(pet));
    }
    storageAvailable = true;
  } catch {
    storageAvailable = false;
  }
}

function currentStage() {
  return stages.findLast((stage) => pet.rounds >= stage.rounds);
}

function showAdoption() {
  adoption.hidden = false;
  care.hidden = true;
  const coat = adoption.elements.coat.value;
  rabbit.dataset.coat = coat;
  rabbit.dataset.stage = 'baby';
  meadow.dataset.stage = 'baby';
  rabbitName.textContent = coats[coat];
  rabbitStage.textContent = '아기 토끼';
  message.textContent = '함께 살고 싶은 아기 토끼를 골라 봐요!';
}

function showPet(note) {
  const stage = currentStage();
  adoption.hidden = true;
  care.hidden = false;
  rabbit.dataset.coat = pet.coat;
  rabbit.dataset.stage = stage.id;
  meadow.dataset.stage = stage.id;
  rabbitName.textContent = pet.name;
  rabbitStage.textContent = stage.name;
  growth.value = pet.rounds;
  growthCount.textContent = `${pet.rounds} / ${fullGrowth}`;
  message.textContent = note;
  saveInfo.textContent = storageAvailable ? '이 브라우저에 자동 저장돼요.' : '이 브라우저에서는 자동 저장을 할 수 없어요.';
  careInstruction.textContent = stage.id === 'adult'
    ? '다 자랐어요! 언제든 돌봐 줄 수 있어요.'
    : '세 가지 돌봄을 한 번씩 하면 한 칸 자라요.';

  for (const button of actionButtons) {
    const action = button.dataset.action;
    const done = pet.done.includes(action);
    button.setAttribute('aria-disabled', String(done));
    button.setAttribute('aria-label', done ? `${actions[action].label} 완료` : actions[action].label);
    button.querySelector('.action-state').textContent = done ? '✓' : '';
  }

  for (const milestone of milestones) {
    if (milestone.dataset.milestone === stage.id) {
      milestone.setAttribute('aria-current', 'step');
    } else {
      milestone.removeAttribute('aria-current');
    }
  }
}

function animateReaction(symbol) {
  for (const target of [rabbit, reaction]) {
    target.getAnimations().forEach((animation) => animation.cancel());
  }
  if (reduceMotion.matches) return;

  reaction.textContent = symbol;
  reaction.animate([
    { opacity: 0, transform: 'translateY(0) scale(.8)' },
    { opacity: 1, transform: 'translateY(-16px) scale(1)', offset: 0.25 },
    { opacity: 0, transform: 'translateY(-50px) scale(1)' },
  ], { duration: 900, easing: 'ease-out' });
  rabbit.animate([
    { translate: '0 0' },
    { translate: '0 -10px' },
    { translate: '0 0' },
  ], { duration: 450, easing: 'ease-in-out' });
}

function doCare(action) {
  if (pet === null || pet.done.includes(action)) return;

  const previousStage = currentStage();
  let note = actions[action].message;
  let symbol = actions[action].reaction;
  if (pet.rounds < fullGrowth) {
    pet.done.push(action);
    if (pet.done.length === actionNames.length) {
      pet.rounds += 1;
      pet.done = [];
      const stage = currentStage();
      note = stage === previousStage ? '세 가지 돌봄을 마쳤어요! 한 칸 자랐어요.' : `${stage.name}가 되었어요!`;
      symbol = '✨';
    }
    savePet();
  }

  showPet(note);
  animateReaction(symbol);
}

adoption.addEventListener('change', (event) => {
  if (event.target.name === 'coat') showAdoption();
});

adoption.addEventListener('submit', (event) => {
  event.preventDefault();
  const coat = adoption.elements.coat.value;
  pet = { coat, name: adoption.elements.name.value.trim() || coats[coat], rounds: 0, done: [] };
  savePet();
  showPet('새 정원에 온 걸 환영해요!');
  care.querySelector('h2').focus();
  animateReaction('💛');
});

for (const button of actionButtons) {
  button.addEventListener('click', () => doCare(button.dataset.action));
}

document.querySelector('#reset').addEventListener('click', () => {
  resetDialog.returnValue = '';
  resetDialog.showModal();
});

resetDialog.addEventListener('close', () => {
  if (resetDialog.returnValue !== 'reset') return;
  pet = null;
  savePet();
  adoption.reset();
  showAdoption();
  adoption.querySelector('input:checked').focus();
});

garden.hidden = false;
if (pet === null) {
  showAdoption();
} else {
  showPet('다시 만나서 반가워요!');
}
