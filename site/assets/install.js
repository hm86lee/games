(() => {
  'use strict';

  const button = document.getElementById('install-app');
  const help = document.getElementById('install-help');
  if (button) {
    let installPrompt;
    const standalone = matchMedia('(display-mode: standalone)').matches || navigator.standalone;
    if (help && !standalone) button.hidden = false;
    window.addEventListener('beforeinstallprompt', (event) => {
      event.preventDefault();
      installPrompt = event;
      button.hidden = false;
    });
    window.addEventListener('appinstalled', () => {
      button.hidden = true;
      if (help) help.hidden = true;
    });
    button.addEventListener('click', () => {
      const prompt = installPrompt;
      installPrompt = null;
      if (prompt) {
        button.hidden = !help;
        prompt.prompt().catch(() => { if (help) help.hidden = false; });
      } else if (help) {
        help.hidden = false;
      }
    });
  }

  if (!isSecureContext || !('serviceWorker' in navigator) || location.protocol === 'file:') return;
  const worker = new URL('../sw.js', document.currentScript.src);
  navigator.serviceWorker.register(worker).catch(() => {});
})();
