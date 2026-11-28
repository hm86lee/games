import { voiceClips } from './voice-clips.mjs';

const surfaces = {
  classroom: [760, 143, 0.095], library: [620, 120, 0.085],
  hall: [1750, 190, 0.075], cafeteria: [1480, 170, 0.085],
  restroom: [2100, 210, 0.075], playground: [410, 82, 0.14],
  infirmary: [1050, 150, 0.078],
};

const carrySounds = {
  bag: 'bag', book: 'book', foodBook: 'book', restroomBook: 'book', friendBook: 'book',
  tray: 'tray', lunchTray1: 'tray', lunchTray2: 'tray', playBall: 'rubber', playChalk: 'tap',
};

export function schoolAudio() {
  const tracks = new Map();
  let context;
  let resuming;
  let effects;
  let voices;
  let noise;
  let speaking;
  let speechRequest = 0;
  let effectsOn = true;
  let voicesOn = true;
  let remainingStep = 0.23;
  let lastStep = -1;

  function mix() {
    if (!context) return;
    effects.gain.setTargetAtTime(effectsOn && !document.hidden ? (speaking ? 0.47 : 0.68) : 0, context.currentTime, 0.008);
    voices.gain.setTargetAtTime(voicesOn && !document.hidden ? 0.86 : 0, context.currentTime, 0.008);
  }

  function stopVoice() {
    speechRequest += 1;
    if (!speaking) return;
    speaking.stop();
    speaking = undefined;
    mix();
  }

  function unlock() {
    const Audio = globalThis.AudioContext ?? globalThis.webkitAudioContext;
    if (!Audio || (!effectsOn && !voicesOn) || document.hidden) return;
    if (!context) {
      try { context = new Audio(); } catch { return; }
      effects = context.createGain();
      voices = context.createGain();
      effects.gain.value = 0;
      voices.gain.value = 0;
      effects.connect(context.destination);
      voices.connect(context.destination);
      mix();
    }
    if (context.state !== 'running' && !resuming) {
      resuming = context.resume().catch(() => {}).finally(() => { resuming = undefined; });
    }
  }

  function loadTrack(track) {
    if (!tracks.has(track)) {
      const loading = fetch(new URL(`./voices/${track}.mp3`, import.meta.url)).then(async (response) => {
        if (!response.ok) throw new Error(`Voice track HTTP ${response.status}`);
        return context.decodeAudioData(await response.arrayBuffer());
      }).catch(() => { tracks.delete(track); });
      tracks.set(track, loading);
    }
    return tracks.get(track);
  }

  async function speak(text) {
    if (!context || !voicesOn || document.hidden || !Object.hasOwn(voiceClips, text)) return;
    stopVoice();
    const request = speechRequest;
    const [track, offset, duration] = voiceClips[text];
    const buffer = await loadTrack(track);
    if (resuming) await resuming;
    if (!buffer || request !== speechRequest || context.state !== 'running') return;
    const source = context.createBufferSource();
    source.buffer = buffer;
    source.connect(voices);
    source.onended = () => {
      if (speaking !== source) return;
      speaking = undefined;
      mix();
    };
    speaking = source;
    mix();
    source.start(0, offset, duration);
  }

  function envelope(start, duration, amount, attack) {
    const output = context.createGain();
    output.gain.setValueAtTime(0.0001, start);
    output.gain.exponentialRampToValueAtTime(amount, start + attack);
    output.gain.exponentialRampToValueAtTime(0.0001, start + duration);
    output.connect(effects);
    return output;
  }

  function tone(start, from, to, duration, amount, type = 'sine') {
    const oscillator = context.createOscillator();
    oscillator.type = type;
    oscillator.frequency.setValueAtTime(from, start);
    oscillator.frequency.exponentialRampToValueAtTime(to, start + duration);
    oscillator.connect(envelope(start, duration, amount, 0.007));
    oscillator.start(start);
    oscillator.stop(start + duration);
  }

  function texture(start, frequency, duration, amount, type = 'bandpass', attack = 0.009) {
    if (!noise) {
      noise = context.createBuffer(1, context.sampleRate * 2, context.sampleRate);
      const samples = noise.getChannelData(0);
      for (let i = 0; i < samples.length; i += 1) samples[i] = Math.random() * 2 - 1;
    }
    const source = context.createBufferSource();
    const filter = context.createBiquadFilter();
    filter.type = type;
    filter.frequency.value = frequency;
    source.buffer = noise;
    source.connect(filter).connect(envelope(start, duration, amount, attack));
    source.start(start, Math.random(), duration);
  }

  function cue(name) {
    if (!context || !effectsOn || document.hidden || (context.state !== 'running' && !resuming)) return;
    const start = context.currentTime;
    switch (name) {
      case 'bag':
        texture(start, 550, 0.18, 0.29);
        texture(start + 0.05, 1350, 0.14, 0.17);
        break;
      case 'book':
        texture(start, 1450, 0.25, 0.26, 'bandpass', 0.028);
        texture(start + 0.06, 2200, 0.16, 0.17);
        break;
      case 'tray':
        tone(start, 1150, 1130, 0.21, 0.085, 'triangle');
        tone(start + 0.038, 1770, 1740, 0.16, 0.045);
        texture(start, 1900, 0.075, 0.19);
        break;
      case 'door':
      case 'latch':
        texture(start, 530, 0.16, 0.22);
        tone(start + 0.06, 180, 90, 0.10, 0.11, 'triangle');
        if (name === 'latch') texture(start + 0.09, 1900, 0.065, 0.24);
        break;
      case 'water':
        texture(start, 2400, 0.73, 0.27, 'bandpass', 0.045);
        texture(start + 0.06, 970, 0.64, 0.23, 'bandpass', 0.043);
        break;
      case 'soap':
        for (let i = 0; i < 3; i += 1) {
          texture(start + i * 0.11, 940 + 220 * i, 0.14, 0.19);
          tone(start + i * 0.11, 690 + 110 * i, 360 + 90 * i, 0.075, 0.055);
        }
        break;
      case 'dryer':
        texture(start, 340, 0.67, 0.32, 'lowpass', 0.07);
        texture(start, 1500, 0.6, 0.22, 'bandpass', 0.05);
        break;
      case 'taste':
        for (let i = 0; i < 3; i += 1) texture(start + i * 0.071, 1900 - 180 * i, 0.062, 0.25);
        break;
      case 'rubber':
      case 'stamp':
        texture(start, name === 'rubber' ? 850 : 560, 0.085, 0.22);
        tone(start, 172, 76, 0.13, 0.15, 'triangle');
        break;
      case 'ball':
        for (let i = 0; i < 5; i += 1) {
          texture(start + i * 0.12, 530, 0.17, 0.20 - 0.022 * i);
          tone(start + i * 0.12, 160 - 7 * i, 85, 0.095, 0.09 - 0.012 * i);
        }
        break;
      case 'chalk':
        for (let i = 0; i < 3; i += 1) texture(start + i * 0.21, 2750 - 250 * i, 0.28, 0.19, 'bandpass', 0.036);
        break;
      case 'seat':
        texture(start, 410, 0.21, 0.24, 'bandpass', 0.028);
        tone(start + 0.03, 270, 105, 0.14, 0.075, 'triangle');
        break;
      case 'bell':
      case 'sticker':
      case 'chapter': {
        const pitches = name === 'bell' ? [784, 988, 1175] : name === 'sticker' ? [523, 659, 784, 1047] : [440, 587, 784];
        pitches.forEach((pitch, index) => tone(start + index * 0.14, pitch, pitch, 0.36, 0.12, 'triangle'));
        break;
      }
      case 'tap': tone(start, 620, 465, 0.09, 0.075, 'triangle'); break;
    }
  }

  return {
    unlock, cue, speak, stopVoice,
    loadFirstVoice() {
      if (context && voicesOn) void loadTrack('daon');
    },
    settings(playEffects, playVoices) {
      effectsOn = playEffects;
      voicesOn = playVoices;
      if (!voicesOn) stopVoice();
      mix();
    },
    visibility() {
      if (document.hidden) stopVoice();
      mix();
    },
    walk(room, distance) {
      if (!distance) {
        remainingStep = 0.23;
        return;
      }
      if (context?.state !== 'running' || !effectsOn || document.hidden) return;
      remainingStep -= distance;
      const start = context.currentTime;
      if (remainingStep > 0 || start - lastStep < 0.12) return;
      remainingStep += 1.02;
      lastStep = start;
      const [frequency, pitch, duration] = surfaces[room];
      const variation = 0.90 + Math.random() * 0.20;
      texture(start, frequency * variation, duration, 0.25);
      tone(start, pitch * variation, pitch * 0.55, duration, 0.115);
    },
    carry(item) {
      cue(carrySounds[item]);
    },
  };
}
