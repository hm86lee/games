import { checkpoint, clearDamagedCheckpoint, openStorage, readCheckpoint, restore, writeCheckpoint } from './save.mjs';

export function makeProgress(dialog, hooks) {
  const retry = dialog.querySelector('#retry-save');
  const reset = dialog.querySelector('#reset-save');
  const info = dialog.querySelector('#save-message');
  let db;
  let revision = 0;
  let pending;
  let saving = false;
  let loading = false;
  let issue;
  const waiters = [];
  const channel = typeof BroadcastChannel === 'function'
    ? new BroadcastChannel('tiny-playground.school-days.progress') : null;

  function show(problem) {
    issue = problem;
    hooks.pause();
    const messages = {
      stale: '다른 탭에서 학교생활을 저장했어요. 최신 진행을 불러와 이어서 할 수 있어요.',
      newer: '새 버전에서 저장한 기록이에요. 새 버전으로 열어 주세요.',
      corrupt: '학교생활 기록과 이전 기록을 읽을 수 없어요. 기록을 확인하거나 새로 시작할 수 있어요.',
      write: '지금 진행을 저장하지 못했어요. 버튼을 눌러 다시 저장해요.',
      read: '학교생활 기록을 열지 못했어요. 잠시 뒤에 다시 불러와요.',
    };
    info.textContent = messages[issue];
    retry.textContent = issue === 'write' ? '저장 다시 시도' : '다시 불러오기';
    reset.hidden = issue !== 'corrupt';
    if (!dialog.open) dialog.showModal();
  }

  function showReadError(error) {
    show(['corrupt', 'newer'].includes(error.code) ? error.code : 'read');
  }

  async function load() {
    if (loading) return;
    loading = true;
    try {
      db ??= await openStorage();
      const { record, recovered } = await readCheckpoint(db);
      revision = record?.revision ?? 0;
      pending = undefined;
      issue = undefined;
      if (dialog.open) dialog.close();
      if (recovered) channel?.postMessage(revision);
      const feedback = recovered ? '이전 정상 기록을 복구했어요.' : record ? '학교생활을 이어서 해요.' :
        '다온 선생님에게 가요. 바닥을 누르거나 방향키로 걸어요.';
      hooks.load(restore(record), feedback);
    } catch (error) {
      showReadError(error);
    } finally {
      loading = false;
    }
  }

  async function flush() {
    if (saving || !pending || dialog.open) return;
    saving = true;
    const data = pending;
    pending = undefined;
    try {
      const record = await writeCheckpoint(db, revision, data);
      revision = record.revision;
      channel?.postMessage(revision);
    } catch (error) {
      pending ??= data;
      show(['stale', 'newer'].includes(error.code) ? error.code : 'write');
    } finally {
      saving = false;
      if (pending && !dialog.open) void flush();
      else for (const settle of waiters.splice(0)) settle(!pending && !dialog.open);
    }
  }

  function newerRevision(next) {
    if (Number.isSafeInteger(next) && next > revision && issue !== 'newer') show('stale');
  }

  if (channel) channel.onmessage = ({ data }) => newerRevision(data);
  document.addEventListener('visibilitychange', async () => {
    if (document.hidden || !db || saving || loading || dialog.open) return;
    try {
      const { record, recovered } = await readCheckpoint(db);
      if (recovered) channel?.postMessage(record.revision);
      newerRevision(record?.revision);
    } catch (error) {
      showReadError(error);
    }
  });
  dialog.addEventListener('cancel', (event) => event.preventDefault());
  retry.addEventListener('click', () => {
    if (saving) return;
    if (issue === 'write') {
      dialog.close();
      void flush();
    } else {
      void load();
    }
  });
  reset.addEventListener('click', async () => {
    try {
      await clearDamagedCheckpoint(db);
    } catch (error) {
      show(['stale', 'newer'].includes(error.code) ? error.code : 'read');
      return;
    }
    await load();
  });

  return {
    load,
    settled() {
      if (dialog.open) return Promise.resolve(false);
      if (!saving && !pending) return Promise.resolve(true);
      return new Promise((resolve) => waiters.push(resolve));
    },
    save(world) {
      pending = checkpoint(world);
      void flush();
    },
  };
}
