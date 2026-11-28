const element = (id) => document.getElementById(id);
const status = element('offline-state');
const progress = element('offline-progress');
const download = element('offline-download');
const cancel = element('offline-cancel');
const update = element('school-update');
const updateStatus = element('school-update-status');
const sw = navigator.serviceWorker;

export function connectOffline({ save, settings }) {
  if (!isSecureContext || !sw) {
    status.textContent = 'HTTPS 주소에서 학교생활을 오프라인으로 저장할 수 있어요.';
    return { boot() {} };
  }
  let registration;
  let activeDownload;
  let updating = false;
  let booted = false;
  const pageWorker = sw.controller;

  function show({ type, count, total }) {
    progress.hidden = type === 'idle' && !count;
    progress.max = Math.max(1, total);
    progress.value = count;
    const percent = total ? Math.floor(100 * count / total) : 0;
    status.textContent = {
      idle: percent ? '받은 파일 ' + percent + '% · 전체 저장을 시작할 수 있어요.' : '학교 전체를 저장할 수 있어요.',
      progress: '학교 파일을 받는 중이에요. ' + percent + '%',
      ready: '오프라인 준비 완료',
      failed: '파일을 받지 못했어요. 연결과 저장 공간을 확인하고 다시 시도해요.',
      canceled: '다운로드를 멈췄어요. 받은 파일에서 이어갈 수 있어요.',
    }[type];
    const working = type === 'progress';
    download.disabled = working || type === 'ready';
    download.textContent = ['failed', 'canceled'].includes(type) ? '다운로드 다시 시도' : '학교 전체 오프라인 저장';
    cancel.hidden = !working;
    cancel.disabled = false;
  }

  function readStatus() {
    if (!sw.controller || activeDownload) return;
    const channel = new MessageChannel();
    channel.port1.onmessage = ({ data }) => { show(data); channel.port1.close(); };
    sw.controller.postMessage('SCHOOL_STATUS', [channel.port2]);
  }
  function handleWaiting() {
    update.hidden = !registration?.waiting && !updating;
    if (registration?.waiting) {
      updateStatus.hidden = false;
      updateStatus.textContent = '새 버전이 준비됐어요.';
    }
  }
  function checkUpdate() {
    registration?.update().catch(() => {});
    handleWaiting();
  }

  download.addEventListener('click', () => {
    if (!sw.controller || activeDownload) return;
    const channel = new MessageChannel();
    activeDownload = channel.port1;
    show({ type: 'progress', count: progress.value, total: progress.max });
    activeDownload.onmessage = ({ data }) => {
      show(data);
      if (data.type !== 'progress') {
        activeDownload.close();
        activeDownload = undefined;
      }
    };
    sw.controller.postMessage('SCHOOL_DOWNLOAD', [channel.port2]);
  });
  cancel.addEventListener('click', () => {
    cancel.disabled = true;
    sw.controller?.postMessage('SCHOOL_CANCEL');
  });
  update.addEventListener('click', async () => {
    const waiting = registration?.waiting;
    if (!waiting || updating) return;
    update.disabled = updating = true;
    if (!await save()) {
      update.disabled = updating = false;
      updateStatus.textContent = '진행을 저장한 뒤 다시 시도해요.';
      return;
    }
    updateStatus.textContent = '저장했어요. 새 버전을 여는 중이에요.';
    waiting.postMessage('SCHOOL_ACTIVATE');
  });
  settings.addEventListener('click', checkUpdate);
  window.addEventListener('online', checkUpdate);
  sw.addEventListener('controllerchange', () => {
    if (updating) { location.reload(); return; }
    readStatus();
  });
  sw.ready.then((ready) => {
    registration = ready;
    registration.addEventListener('updatefound', () => {
      const worker = registration.installing;
      if (sw.controller) {
        updateStatus.hidden = false;
        updateStatus.textContent = '새 버전의 학교 파일을 받는 중이에요.';
      }
      worker?.addEventListener('statechange', () => {
        if (worker.state === 'redundant' && sw.controller && !registration.waiting) {
          updateStatus.textContent = '새 버전을 받지 못했어요. 연결 뒤 설정을 다시 열어 확인해요.';
        }
        handleWaiting();
      });
    });
    handleWaiting();
    readStatus();
  });
  return {
    boot() {
      if (booted) return;
      booted = true;
      const worker = sw.controller;
      if (worker && (!pageWorker || pageWorker === worker)) worker.postMessage('SCHOOL_BOOT');
    },
  };
}
