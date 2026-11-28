const coats = { snow: '눈송이', cookie: '쿠키', cloud: '구름' };
const lastWeek = 12;
const maxEnergy = 6;
const weeklySlots = 2;
const traitIds = Object.keys(traits);
const stages = [
  { id: 'baby', name: '아기 토끼', from: 1 },
  { id: 'young', name: '어린 토끼', from: 4 },
  { id: 'adult', name: '어른 토끼', from: 9 },
];
const seasons = [
  { id: 'spring', name: '봄', icon: '🌷', until: 4 },
  { id: 'summer', name: '여름', icon: '🌿', until: 8 },
  { id: 'autumn', name: '가을', icon: '🍂', until: lastWeek },
];

function createRabbit(coat, name) {
  return {
    coat,
    name: name.slice(0, 12).trim() || coats[coat],
    week: 1,
    energy: 5,
    scores: Object.fromEntries(traitIds.map((trait) => [trait, 1])),
    schedule: [],
    event: null,
    diary: [],
    ending: null,
  };
}

function stageAt(week) {
  return stages.findLast((stage) => week >= stage.from);
}

function seasonAt(week) {
  return seasons.find((season) => week <= season.until);
}

function phaseOf(pet) {
  if (pet.ending) return 'ending';
  if (pet.event === null) return 'plan';
  return pet.diary.at(-1)?.week === pet.week ? 'result' : 'event';
}

function changeScores(pet, changes) {
  for (const [trait, amount] of Object.entries(changes)) pet.scores[trait] += amount;
}

function isChoiceAvailable(pet, choice) {
  return Object.entries(choice.requires ?? {}).every(([trait, minimum]) => pet.scores[trait] >= minimum);
}

function pickEvent(pet, random = Math.random) {
  const entries = Object.entries(gardenEvents);
  const milestone = entries.find(([, event]) => event.week === pet.week);
  if (milestone) return milestone[0];

  const seen = new Set(pet.diary.map((entry) => entry.event));
  const decisions = new Set(pet.diary.map((entry) => `${entry.event}/${entry.choice}`));
  const eligible = entries.filter(([id, event]) => !seen.has(id) && pet.week >= event.from && pet.week <= event.until);
  const followUps = eligible.filter(([, event]) => decisions.has(event.after));
  if (followUps.length > 0) {
    return followUps.reduce((earlier, candidate) => candidate[1].until < earlier[1].until ? candidate : earlier)[0];
  }

  const standalone = eligible.filter(([, event]) => !event.after);
  const highestScore = Math.max(...Object.values(pet.scores));
  const suited = standalone.filter(([, event]) => pet.scores[event.trait] === highestScore);
  const pool = suited.length && random() < .65 ? suited : standalone;
  return pool[Math.floor(random() * pool.length)][0];
}

function canSchedule(pet, id) {
  if (!Object.hasOwn(activities, id)) return false;
  const activity = activities[id];
  return phaseOf(pet) === 'plan' && pet.week >= (activity.from ?? 1) && pet.energy + activity.energy >= 0;
}

function scheduleActivity(pet, id) {
  if (!canSchedule(pet, id)) return false;
  const activity = activities[id];
  pet.energy = Math.min(maxEnergy, pet.energy + activity.energy);
  changeScores(pet, activity.changes);
  pet.schedule.push(id);
  if (pet.schedule.length === weeklySlots) pet.event = pickEvent(pet);
  return true;
}

function makeChoice(pet, id) {
  if (phaseOf(pet) !== 'event') return false;
  const choice = gardenEvents[pet.event].choices.find((option) => option.id === id);
  if (!choice || !isChoiceAvailable(pet, choice)) return false;
  changeScores(pet, choice.changes);
  pet.diary.push({ week: pet.week, event: pet.event, choice: id });
  return true;
}

function chooseEnding(scores) {
  const ranked = [...traitIds].sort((left, right) => scores[right] - scores[left]);
  const [first, second, third, fourth] = ranked;
  if (scores[first] - scores[fourth] <= 5) return 'allRound';

  const pair = new Set([first, second]);
  if (scores[first] - scores[second] <= 8 && scores[second] - scores[third] >= 4) {
    if (pair.has('courage') && pair.has('curiosity')) return 'trail';
    if (pair.has('kindness') && pair.has('craft')) return 'repair';
  }
  return first;
}

function finishWeek(pet) {
  if (phaseOf(pet) !== 'result') return false;
  if (pet.week === lastWeek) {
    pet.ending = chooseEnding(pet.scores);
  } else {
    pet.week += 1;
    pet.energy = Math.min(maxEnergy, pet.energy + 2);
    pet.schedule = [];
    pet.event = null;
  }
  return true;
}

function migrateRabbit(saved) {
  if (!hasRabbitProfile(saved) || !inRange(saved.rounds, 0, 5)) return null;
  const pet = createRabbit(saved.coat, saved.name);
  pet.week = [1, 3, 4, 6, 8, 9][saved.rounds];
  for (const trait of traitIds) pet.scores[trait] += saved.rounds;
  const done = Array.isArray(saved.done) ? saved.done : [];
  if (done.includes('play')) pet.scores.kindness += 1;
  if (done.includes('feed') || done.includes('rest')) pet.energy = maxEnergy;
  return pet;
}

function hasRabbitProfile(saved) {
  return saved && Object.hasOwn(coats, saved.coat) && typeof saved.name === 'string';
}

function inRange(value, min, max) {
  return Number.isInteger(value) && value >= min && value <= max;
}

function restoreRabbit(saved) {
  if (!hasRabbitProfile(saved) || !inRange(saved.week, 1, lastWeek) || !inRange(saved.energy, 0, maxEnergy)) return null;
  if (!traitIds.every((trait) => inRange(saved.scores?.[trait], 1, 150))) return null;
  if (!Array.isArray(saved.schedule) || saved.schedule.length > weeklySlots
      || !saved.schedule.every((id) => Object.hasOwn(activities, id))) return null;
  if (saved.schedule.length === weeklySlots ? !Object.hasOwn(gardenEvents, saved.event) : saved.event !== null) return null;
  if (!Array.isArray(saved.diary) || !saved.diary.every((entry, index) => {
    if (!entry || !inRange(entry.week, 1, saved.week) || (index > 0 && entry.week <= saved.diary[index - 1].week)) return false;
    return Object.hasOwn(gardenEvents, entry.event) && gardenEvents[entry.event].choices.some((choice) => choice.id === entry.choice);
  })) return null;
  const last = saved.diary.at(-1);
  if (last?.week === saved.week && last.event !== saved.event) return null;
  if (saved.ending !== null && (!Object.hasOwn(endings, saved.ending) || last?.week !== lastWeek)) return null;

  const pet = createRabbit(saved.coat, saved.name);
  const { week, energy, schedule, event, diary, ending } = saved;
  const scores = Object.fromEntries(traitIds.map((trait) => [trait, saved.scores[trait]]));
  return { ...pet, week, energy, scores, schedule, event, diary, ending };
}
