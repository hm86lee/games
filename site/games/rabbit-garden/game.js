const saveKey = 'little-playground.rabbit-garden.v2';
const legacyKey = 'little-playground.rabbit-garden.v1';

const garden = document.querySelector('#garden');
const adoption = document.querySelector('#adoption');
const care = document.querySelector('#care');
const rabbit = document.querySelector('#rabbit');
const meadow = document.querySelector('#meadow');
const rabbitName = document.querySelector('#rabbit-name');
const rabbitStage = document.querySelector('#rabbit-stage');
const seasonBadge = document.querySelector('#season');
const message = document.querySelector('#message');
const reaction = document.querySelector('#reaction');
const abilities = document.querySelector('#abilities');
const week = document.querySelector('#week');
const energy = document.querySelector('#energy');
const plan = document.querySelector('#plan');
const planTitle = document.querySelector('#plan-title');
const scheduleList = document.querySelector('#schedule');
const activityList = document.querySelector('#activities');
const story = document.querySelector('#story');
const storyTitle = document.querySelector('#story-title');
const storyIcon = document.querySelector('#story-icon');
const storyText = document.querySelector('#story-text');
const choices = document.querySelector('#choices');
const nextWeek = document.querySelector('#next-week');
const ending = document.querySelector('#ending');
const endingTitle = document.querySelector('#ending-title');
const endingIcon = document.querySelector('#ending-icon');
const endingText = document.querySelector('#ending-text');
const books = document.querySelector('#books');
const diary = document.querySelector('#diary');
const diaryCount = document.querySelector('#diary-count');
const emptyDiary = document.querySelector('#empty-diary');
const endingAlbum = document.querySelector('#ending-album');
const endingCount = document.querySelector('#ending-count');
const saveInfo = document.querySelector('#save-info');
const resetDialog = document.querySelector('#reset-dialog');
const reduceMotion = window.matchMedia('(prefers-reduced-motion: reduce)');

let storageAvailable = true;
const progress = readProgress();

function readProgress() {
  try {
    const saved = JSON.parse(localStorage.getItem(saveKey));
    if (saved && Object.hasOwn(saved, 'pet')) {
      const discoveries = Array.isArray(saved.discoveries)
        ? [...new Set(saved.discoveries.filter((id) => Object.hasOwn(endings, id)))]
        : [];
      return { pet: restoreRabbit(saved.pet), discoveries };
    }
    const pet = migrateRabbit(JSON.parse(localStorage.getItem(legacyKey)));
    return { pet, discoveries: [], migrated: pet !== null };
  } catch (error) {
    if (!(error instanceof SyntaxError)) storageAvailable = false;
    return { pet: null, discoveries: [] };
  }
}

function saveProgress() {
  try {
    const { pet, discoveries } = progress;
    localStorage.setItem(saveKey, JSON.stringify({ pet, discoveries }));
    storageAvailable = true;
  } catch {
    storageAvailable = false;
  }
}

function textElement(tag, text, className) {
  const element = document.createElement(tag);
  element.textContent = text;
  if (className) element.className = className;
  return element;
}

function iconElement(symbol) {
  const icon = textElement('span', symbol, 'option-icon');
  icon.setAttribute('aria-hidden', 'true');
  return icon;
}

function describeScores(changes) {
  return Object.entries(changes).map(([trait, amount]) => `${traits[trait].label} +${amount}`).join(' · ');
}

function updateScene(coat, name, stage, season) {
  rabbit.dataset.coat = coat;
  rabbit.dataset.stage = stage.id;
  meadow.dataset.stage = stage.id;
  meadow.dataset.season = season.id;
  rabbitName.textContent = name;
  rabbitStage.textContent = stage.name;
  seasonBadge.textContent = `${season.icon} ${season.name}`;
}

function showAdoption() {
  const coat = adoption.elements.coat.value;
  updateScene(coat, coats[coat], stages[0], seasons[0]);
  adoption.hidden = false;
  care.hidden = true;
  abilities.hidden = true;
  seasonBadge.hidden = true;
  message.textContent = '함께 살고 싶은 아기 토끼를 골라 봐요!';
  renderBooks();
}

function showRabbit(note) {
  const { pet } = progress;
  const phase = phaseOf(pet);
  updateScene(pet.coat, pet.name, stageAt(pet.week), seasonAt(pet.week));
  adoption.hidden = true;
  care.hidden = false;
  abilities.hidden = false;
  seasonBadge.hidden = false;
  message.textContent = note;
  week.textContent = phase === 'ending' ? '12주 이야기 완료' : `${pet.week} / ${lastWeek}주`;
  energy.textContent = `⚡ 기운 ${pet.energy} / ${maxEnergy}`;
  energy.hidden = phase === 'ending';

  for (const [trait, value] of abilityValues) value.textContent = pet.scores[trait];
  saveInfo.textContent = storageAvailable ? '이 브라우저에 자동 저장돼요.' : '이 브라우저에서는 자동 저장을 할 수 없어요.';
  plan.hidden = phase !== 'plan';
  story.hidden = phase !== 'event' && phase !== 'result';
  ending.hidden = phase !== 'ending';
  if (phase === 'plan') renderPlan(pet);
  if (!story.hidden) renderStory(pet, phase === 'result');
  if (!ending.hidden) {
    const final = endings[pet.ending];
    endingTitle.textContent = final.title;
    endingIcon.textContent = final.icon;
    endingText.textContent = final.description;
  }
  renderBooks();
}

function renderPlan(pet) {
  const days = Array.from({ length: weeklySlots }, (_, index) => {
    const activity = activities[pet.schedule[index]];
    const label = activity ? `${activity.icon} ${activity.label}` : '활동 고르기';
    return textElement('li', label, activity ? 'selected' : 'empty');
  });
  scheduleList.replaceChildren(...days);

  for (const [id, button] of activityButtons) {
    button.hidden = pet.week < (activities[id].from ?? 1);
    button.setAttribute('aria-disabled', String(!canSchedule(pet, id)));
  }
}

function renderStory(pet, resolved) {
  const event = gardenEvents[pet.event];
  storyIcon.textContent = event.icon;
  storyTitle.textContent = event.title;
  nextWeek.hidden = !resolved;
  storyText.classList.toggle('outcome', resolved);
  if (resolved) {
    const option = event.choices.find((choice) => choice.id === pet.diary.at(-1).choice);
    storyText.textContent = option.outcome;
    choices.replaceChildren(textElement('p', describeScores(option.changes), 'effect-line'));
    nextWeek.textContent = pet.week === lastWeek ? '나의 결말 읽기' : '다음 주로';
    return;
  }

  storyText.textContent = event.prompt;
  const buttons = event.choices.map((choice) => {
    const allowed = isChoiceAvailable(pet, choice);
    const button = textElement('button', '', 'choice');
    button.type = 'button';
    button.disabled = !allowed;
    const requirement = Object.entries(choice.requires ?? {}).map(([trait, min]) => `${traits[trait].label} ${min} 필요`).join(' · ');
    const detail = allowed ? describeScores(choice.changes) : requirement;
    button.append(textElement('span', choice.label, 'option-label'), textElement('span', detail, 'option-detail'));
    button.addEventListener('click', () => {
      if (!makeChoice(pet, choice.id)) return;
      saveProgress();
      showRabbit('선택이 정원 일기에 남았어요.');
      storyText.focus();
      animateReaction(event.icon);
    });
    return button;
  });
  choices.replaceChildren(...buttons);
}

function renderBooks() {
  const { pet, discoveries } = progress;
  books.hidden = pet === null && discoveries.length === 0;
  diary.closest('details').hidden = pet === null;
  diaryCount.textContent = pet ? `${pet.diary.length}개` : '';
  emptyDiary.hidden = Boolean(pet?.diary.length);
  diary.replaceChildren(...[...(pet?.diary ?? [])].reverse().map((entry) => {
    const event = gardenEvents[entry.event];
    const choice = event.choices.find((option) => option.id === entry.choice);
    const item = document.createElement('li');
    item.append(textElement('strong', `${entry.week}주 · ${event.title}`), textElement('p', choice.outcome));
    return item;
  }));

  endingCount.textContent = `${discoveries.length} / ${Object.keys(endings).length}`;
  endingAlbum.replaceChildren(...Object.entries(endings).map(([id, final]) => {
    const discovered = discoveries.includes(id);
    const item = document.createElement('li');
    if (discovered) item.append(textElement('strong', `${final.icon} ${final.title}`));
    item.append(textElement('p', discovered ? final.description : final.hint, discovered ? '' : 'muted'));
    return item;
  }));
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

const abilityValues = traitIds.map((id) => {
  const row = document.createElement('div');
  row.className = 'ability';
  row.dataset.ability = id;
  const term = document.createElement('dt');
  term.append(iconElement(traits[id].icon), ` ${traits[id].label}`);
  const value = document.createElement('dd');
  row.append(term, value);
  abilities.append(row);
  return [id, value];
});

const activityButtons = Object.entries(activities).map(([id, activity]) => {
  const button = textElement('button', '', 'activity');
  button.type = 'button';
  button.dataset.activity = id;
  const detail = document.createElement('span');
  const cost = `기운 ${activity.energy > 0 ? '+' : '−'}${Math.abs(activity.energy)}`;
  detail.append(textElement('span', activity.label, 'option-label'), textElement('span', [describeScores(activity.changes), cost].filter(Boolean).join(' · '), 'option-detail'));
  button.append(iconElement(activity.icon), detail);
  button.addEventListener('click', () => {
    const { pet } = progress;
    if (!pet || !scheduleActivity(pet, id)) return;
    saveProgress();
    showRabbit(activity.note);
    if (phaseOf(pet) === 'event') storyTitle.focus();
    animateReaction(activity.icon);
  });
  activityList.append(button);
  return [id, button];
});

for (const id of ['stroll', 'play', 'rest']) {
  const activity = activities[id];
  const button = textElement('button', activity.label, 'secondary-button');
  button.type = 'button';
  button.addEventListener('click', () => {
    message.textContent = activity.note;
    animateReaction(activity.icon);
  });
  document.querySelector('#after-activities').append(button);
}

adoption.addEventListener('change', (event) => {
  if (event.target.name === 'coat') showAdoption();
});

adoption.addEventListener('submit', (event) => {
  event.preventDefault();
  progress.pet = createRabbit(adoption.elements.coat.value, adoption.elements.name.value);
  saveProgress();
  showRabbit('새 정원에 온 걸 환영해요!');
  planTitle.focus();
  animateReaction('💛');
});

nextWeek.addEventListener('click', () => {
  const { pet, discoveries } = progress;
  if (!pet || !finishWeek(pet)) return;
  if (pet.ending && !discoveries.includes(pet.ending)) discoveries.push(pet.ending);
  saveProgress();
  if (pet.ending) {
    showRabbit('함께 만든 이야기를 결말 모음에 담았어요.');
    endingTitle.focus();
  } else {
    const stage = stageAt(pet.week);
    const grew = stage.from === pet.week;
    const newActivities = Object.values(activities).some((activity) => activity.from === pet.week);
    const note = [grew ? `${stage.name}가 되었어요!` : '새로운 한 주가 시작됐어요.', newActivities ? '새 활동도 만나 봐요.' : ''].filter(Boolean).join(' ');
    showRabbit(note);
    planTitle.focus();
  }
  animateReaction('✨');
});

document.querySelector('#reset').addEventListener('click', () => {
  resetDialog.returnValue = '';
  resetDialog.showModal();
});

resetDialog.addEventListener('close', () => {
  if (resetDialog.returnValue !== 'reset') return;
  progress.pet = null;
  saveProgress();
  adoption.reset();
  showAdoption();
  adoption.querySelector('input:checked').focus();
});

garden.hidden = false;
if (progress.pet === null) {
  showAdoption();
} else if (progress.migrated) {
  saveProgress();
  showRabbit('함께 돌보던 토끼와 정원 이야기를 이어가요!');
} else {
  showRabbit('다시 만나서 반가워요!');
}
