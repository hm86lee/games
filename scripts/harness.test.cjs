const assert = require('node:assert/strict');
const { test } = require('node:test');
const { validateQueue, selectTask, buildPrompt, outOfScope } = require('./harness.cjs');
const tasks = require('../planning/tasks.json');

test('the committed queue exposes a ready code task and includes its acceptance criteria', () => {
  const entries = validateQueue(tasks);
  const ready = [...entries.values()].filter((task) => task.kind === 'code' && task.state === 'open'
    && task.dependsOn.every((id) => entries.get(id).state === 'done'));
  if (!ready.length) {
    assert.throws(() => selectTask(entries), /No code task is ready/);
    return;
  }
  const task = selectTask(entries);
  assert.equal(task, ready[0]);
  assert.ok(task.acceptance.every((criterion) => buildPrompt(task).includes(criterion)));
});

test('the queue rejects missing dependencies, dependency cycles, and already completed or manual work', () => {
  const makeTask = (id, dependsOn) => ({ id, dependsOn, title: id, scope: ['site/'], acceptance: ['pass'], state: 'open', kind: 'code' });
  const first = makeTask('TEST-1', ['TEST-2']);
  assert.throws(() => validateQueue([first]), /missing task/);
  assert.throws(() => validateQueue([first, makeTask('TEST-2', [first.id])]), /cycle/);
  const manual = { ...makeTask('TEST-2', []), kind: 'manual' };
  const entries = validateQueue([first, manual]);
  assert.throws(() => selectTask(entries, first.id), /not an open, unblocked code task/);
  assert.throws(() => selectTask(entries, manual.id), /not an open, unblocked code task/);
  assert.throws(() => validateQueue([{ ...first, state: 'done', evidence: 'proof' }, manual]), /unfinished dependency/);
});

test('task scope accepts declared files and descendants of declared directories', () => {
  const task = { scope: ['site/games/rabbit-defense/', 'docs/mobile-release.md'] };
  assert.deepEqual(outOfScope(task, [
    'site/games/rabbit-defense/game.js', 'docs/mobile-release.md',
    'site/games/rabbit-defense-extra/game.js', 'docs/mobile-release.md.bak', '.github/workflows/pages.yml',
  ]), ['site/games/rabbit-defense-extra/game.js', 'docs/mobile-release.md.bak', '.github/workflows/pages.yml']);
});
