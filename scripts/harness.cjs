const { spawnSync } = require('node:child_process');
const { closeSync, existsSync, mkdirSync, openSync, readFileSync, unlinkSync, writeFileSync } = require('node:fs');
const { randomUUID } = require('node:crypto');
const { resolve } = require('node:path');

const root = resolve(__dirname, '..');
const stateRoot = resolve(root, '.harness');
const queueFile = resolve(root, 'planning/tasks.json');

function validateQueue(tasks) {
  if (!Array.isArray(tasks) || !tasks.length) throw new Error('The task queue must be a non-empty array.');
  const entries = new Map();
  const text = (value) => typeof value === 'string' && Boolean(value.trim());
  const textList = (value) => Array.isArray(value) && value.length > 0 && value.every(text);

  for (const task of tasks) {
    if (!task || !/^[A-Z]+-\d+$/.test(task.id) || entries.has(task.id)
      || !text(task.title) || !['open', 'done'].includes(task.state) || !['code', 'manual'].includes(task.kind)
      || !Array.isArray(task.dependsOn) || !textList(task.scope) || !textList(task.acceptance)
      || (task.state === 'done' && !text(task.evidence))) {
      throw new Error(`Invalid or duplicate task: ${task?.id ?? '(missing ID)'}`);
    }
    entries.set(task.id, task);
  }

  const checked = new Set();
  function visit(task, chain) {
    if (chain.includes(task.id)) throw new Error(`Dependency cycle: ${[...chain, task.id].join(' → ')}`);
    if (checked.has(task.id)) return;
    for (const id of task.dependsOn) {
      const dependency = entries.get(id);
      if (!dependency) throw new Error(`${task.id} depends on missing task ${id}.`);
      if (task.state === 'done' && dependency.state !== 'done') throw new Error(`${task.id} has unfinished dependency ${id}.`);
      visit(dependency, [...chain, task.id]);
    }
    checked.add(task.id);
  }
  for (const task of tasks) visit(task, []);
  return entries;
}

function blockers(task, entries) {
  return task.dependsOn.filter((id) => entries.get(id).state !== 'done');
}

function selectTask(entries, id) {
  const task = id ? entries.get(id) : [...entries.values()].find((item) => item.state === 'open'
    && item.kind === 'code' && blockers(item, entries).length === 0);
  if (!task) throw new Error(id ? `Unknown task: ${id}` : 'No code task is ready. See the queue with npm run ai -- status.');
  if (task.state !== 'open' || task.kind !== 'code' || blockers(task, entries).length) {
    throw new Error(`${task.id} is not an open, unblocked code task.`);
  }
  return task;
}

function buildPrompt(task) {
  return [
    '이 Git 작업 트리에서 아래 작업 한 건을 구현하세요. AGENTS.md와 docs/ai-harness.md의 개발 규칙을 읽으세요.',
    `작업 ${task.id} · ${task.title}`,
    `범위\n${task.scope.map((path) => `- ${path}`).join('\n')}`,
    `완료 기준\n${task.acceptance.map((item) => `- ${item}`).join('\n')}`,
    '기존 저장과 정적 배포 경로를 유지하고 필요한 검증을 실행하세요.',
    '커밋·푸시·배포·큐 상태 변경은 검토자가 수행합니다. 완료 시 변경, 실행한 검사, 미검증 항목을 요약하세요.',
  ].join('\n\n');
}

function outOfScope(task, changedPaths) {
  return changedPaths.filter((path) => !task.scope.some((allowed) => path === allowed
    || (allowed.endsWith('/') && path.startsWith(allowed))));
}

function run(command, args, options = {}) {
  const result = spawnSync(command, args, { cwd: root, encoding: 'utf8', stdio: 'inherit', ...options });
  if (result.error) throw result.error;
  if (result.status !== 0) throw new Error(`${command} failed (${result.signal ?? result.status}).`);
  return result.stdout ?? '';
}

function git(args, cwd = root) {
  return run('git', args, { cwd, stdio: ['ignore', 'pipe', 'inherit'] });
}

function npm(args, cwd = root) {
  if (process.platform === 'win32') return run('cmd.exe', ['/d', '/s', '/c', `npm ${args.join(' ')}`], { cwd });
  return run('npm', args, { cwd });
}

function execute(task) {
  if (git(['status', '--porcelain'])) throw new Error('Commit the current workspace changes before starting an isolated AI worktree.');
  const branch = `ai/${task.id.toLowerCase()}`;
  const worktree = resolve(stateRoot, 'worktrees', task.id);
  const logDirectory = resolve(stateRoot, 'runs', task.id);
  mkdirSync(logDirectory, { recursive: true });
  mkdirSync(resolve(stateRoot, 'worktrees'), { recursive: true });

  const lock = resolve(logDirectory, 'running.lock');
  const lockFile = openSync(lock, 'wx');
  closeSync(lockFile);
  const runId = randomUUID();
  const receipt = { task: task.id, worktree, branch, startedAt: new Date().toISOString(), checks: [], outcome: 'failed' };
  try {
    if (!existsSync(worktree)) git(['worktree', 'add', '-b', branch, worktree, 'HEAD']);
    if (!existsSync(resolve(worktree, '.git')) || git(['branch', '--show-current'], worktree).trim() !== branch) {
      throw new Error(`Unexpected worktree at ${worktree}.`);
    }
    receipt.baseCommit = git(['rev-parse', 'HEAD'], worktree).trim();
    npm(['ci'], worktree);
    const log = openSync(resolve(logDirectory, `${runId}.jsonl`), 'wx');
    try {
      run(process.env.HARNESS_CODEX || 'codex', ['exec', '--sandbox', 'workspace-write', '--json', '-'], {
        cwd: worktree, input: buildPrompt(task), stdio: ['pipe', log, 'inherit'],
      });
    } finally {
      closeSync(log);
    }
    const changedPaths = [
      ...git(['diff', '--name-only', '--no-renames', '-z', 'HEAD'], worktree).split('\0'),
      ...git(['ls-files', '--others', '--exclude-standard', '-z'], worktree).split('\0'),
    ].filter(Boolean);
    if (!changedPaths.length || git(['rev-parse', 'HEAD'], worktree).trim() !== receipt.baseCommit) {
      throw new Error('Reviewable uncommitted changes are required from the agent.');
    }
    receipt.changes = changedPaths;
    const outside = outOfScope(task, changedPaths);
    if (outside.length) throw new Error(`Changes outside ${task.id} scope: ${outside.join(', ')}`);
    receipt.checks.push('task file scope');
    git(['diff', '--check', 'HEAD'], worktree);
    receipt.checks.push('git diff --check HEAD');
    npm(['run', 'verify'], worktree);
    receipt.checks.push('npm run verify');
    receipt.outcome = 'review';
    console.log(`Ready for review in ${worktree}`);
  } catch (error) {
    receipt.error = error.message;
    throw error;
  } finally {
    receipt.finishedAt = new Date().toISOString();
    try {
      const path = resolve(logDirectory, `${runId}.json`);
      writeFileSync(path, `${JSON.stringify(receipt, null, 2)}\n`);
      console.log(`Run receipt: ${path}`);
    } finally {
      unlinkSync(lock);
    }
  }
}

function main(command = 'status', id) {
  const entries = validateQueue(JSON.parse(readFileSync(queueFile, 'utf8')));
  if (command === 'status') {
    for (const task of entries.values()) {
      const waitingFor = blockers(task, entries);
      const status = task.state === 'done' ? 'done' : waitingFor.length ? `waiting (${waitingFor.join(', ')})` : task.kind === 'manual' ? 'manual' : 'ready';
      console.log(`${task.id.padEnd(8)} ${status.padEnd(19)} ${task.title}`);
    }
  } else if (command === 'prompt') {
    console.log(buildPrompt(selectTask(entries, id)));
  } else if (command === 'run') {
    execute(selectTask(entries, id));
  } else {
    throw new Error('Usage: npm run ai -- status | prompt [TASK-ID] | run [TASK-ID]');
  }
}

if (require.main === module) {
  try { main(...process.argv.slice(2)); } catch (error) {
    console.error(error.message);
    process.exitCode = 1;
  }
}

module.exports = { validateQueue, selectTask, buildPrompt, outOfScope };
