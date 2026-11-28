(() => {
  'use strict';

  const key = 'tiny-playground.rabbit-defense.sound';
  const cues = {
    place: [392, 587], upgrade: [392, 523, 784], start: [330, 440, 659],
    boss: [130, 110, 147], breach: [185, 131], clear: [523, 659, 784],
    loss: [349, 294, 196], victory: [392, 523, 659, 784, 1047],
    archer: [720, 490], cannon: [110, 66], mage: [880, 1175], princess: [659, 988],
  };
  let enabled = true;
  let context;
  let master;
  let lastShot = -1;

  try { enabled = localStorage.getItem(key) !== 'off'; } catch { /* Storage is optional. */ }

  function toggle() {
    enabled = !enabled;
    if (master) master.gain.value = enabled ? .55 : 0;
    try { localStorage.setItem(key, enabled ? 'on' : 'off'); } catch { /* Storage is optional. */ }
  }

  function play(cue, shot = false) {
    const Audio = globalThis.AudioContext ?? globalThis.webkitAudioContext;
    if (!enabled || !Audio) return;
    if (!context) {
      try { context = new Audio(); } catch { return; }
      master = context.createGain();
      master.gain.value = .55;
      master.connect(context.destination);
    }
    if (context.state === 'suspended' || context.state === 'interrupted') {
      if (shot) return;
      context.resume().catch(() => {});
    }
    const now = context.currentTime;
    if (shot && now - lastShot < .23) return;
    if (shot) lastShot = now;
    const duration = shot ? .075 : .22;
    cues[cue].forEach((frequency, index) => {
      const start = now + index * duration * .56;
      const oscillator = context.createOscillator();
      const envelope = context.createGain();
      oscillator.type = cue === 'cannon' || cue === 'boss' ? 'triangle' : 'sine';
      oscillator.frequency.value = frequency;
      envelope.gain.setValueAtTime(.001, start);
      envelope.gain.exponentialRampToValueAtTime(shot ? .065 : .17, start + .015);
      envelope.gain.exponentialRampToValueAtTime(.001, start + duration);
      oscillator.connect(envelope).connect(master);
      oscillator.start(start);
      oscillator.stop(start + duration);
    });
  }

  globalThis.RabbitDefense.audio = { get enabled() { return enabled; }, toggle, play };
})();
