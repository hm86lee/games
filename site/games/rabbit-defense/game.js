(() => {
  'use strict';

  const game = globalThis.RabbitDefense;
  const { board, pads, units, enemies, waves, maxLives } = game;
  const storageKey = 'tiny-playground.rabbit-defense.v1';
  const guideKey = 'tiny-playground.rabbit-defense.guide';
  const recommendedPad = 2;
  const byId = (id) => document.getElementById(id);
  const terrain = byId('field-art').getContext('2d');
  const motion = byId('field-motion').getContext('2d');
  const field = byId('field-art').parentElement;
  const portrait = matchMedia('(max-width: 47rem) and (orientation: portrait)');
  const reduceMotion = matchMedia('(prefers-reduced-motion: reduce)');
  const helpDialog = byId('help-dialog');
  const resetDialog = byId('reset-dialog');
  const waveAction = byId('wave-action');
  const speedButton = byId('speed');
  const overlay = byId('battle-overlay');
  const towerActions = byId('tower-actions');
  const bossAlert = byId('boss-alert');
  const waveProgress = byId('wave-progress');
  const soundButton = byId('sound');
  const waveEnemies = byId('wave-enemies');
  const unitCards = Object.entries(units).map(([kind, unit]) => makeUnitCard(kind, unit));
  const padButtons = pads.map(([x, y], index) => makePad(x, y, index));

  let { checkpoint, best } = readSave();
  let run = game.openRun(checkpoint);
  let selectedUnit = 'archer';
  let selectedPad = null;
  let previewPad = null;
  let speed = 1;
  let previousFrame = null;
  let frameRequest = null;
  let accumulator = 0;
  let storageAvailable = true;
  let bossAlertTimer;
  let guideOn = !checkpoint && best === 0;
  try { guideOn &&= localStorage.getItem(guideKey) !== 'done'; } catch { /* Storage is optional. */ }

  function readSave() {
    try {
      const data = JSON.parse(localStorage.getItem(storageKey));
      return {
        checkpoint: game.validCheckpoint(data?.checkpoint) ? data.checkpoint : null,
        best: Number.isInteger(data?.best) && data.best >= 0 && data.best <= waves.length ? data.best : 0,
      };
    } catch {
      return { checkpoint: null, best: 0 };
    }
  }

  function save() {
    try {
      localStorage.setItem(storageKey, JSON.stringify({ checkpoint, best }));
      storageAvailable = true;
    } catch {
      storageAvailable = false;
    }
  }

  function savePreparation() {
    if (run.phase !== 'ready') return;
    checkpoint = game.snapshot(run);
    save();
  }

  function message(text) {
    byId('notice').textContent = storageAvailable ? text : `${text} 이 브라우저에서는 저장할 수 없어요.`;
  }

  function finishGuide() {
    if (!guideOn) return;
    guideOn = false;
    try { localStorage.setItem(guideKey, 'done'); } catch { /* Storage is optional. */ }
  }

  function renderGuide() {
    const placed = run.towers.some(Boolean);
    byId('guide').hidden = !guideOn;
    if (guideOn) {
      const text = placed ? '이제 1단계 시작을 눌러 성을 지켜요.' : '반짝이는 + 지점을 눌러 첫 토끼궁수를 배치해요.';
      const guideText = byId('guide-text');
      if (guideText.textContent !== text) guideText.textContent = text;
    }
    padButtons[recommendedPad].classList.toggle('guide-target', guideOn && !placed);
    waveAction.classList.toggle('guide-target', guideOn && placed);
  }

  function makeUnitCard(kind, unit) {
    const button = document.createElement('button');
    button.type = 'button';
    button.className = 'unit-card';
    button.style.setProperty('--unit-color', unit.color);
    button.innerHTML = `<span class="unit-icon portrait" data-unit="${kind}" aria-hidden="true"></span>
      <span class="unit-copy"><span class="unit-name">${unit.name}</span><span class="unit-role">${unit.role}</span></span>
      <span class="unit-cost"></span>`;
    button.addEventListener('click', () => chooseUnit(kind));
    byId('unit-list').append(button);
    return { kind, unit, button, cost: button.querySelector('.unit-cost') };
  }

  function makePad(x, y, index) {
    const button = document.createElement('button');
    button.type = 'button';
    button.className = 'pad';
    button.style.setProperty('--map-x', `${x / board.width * 100}%`);
    button.style.setProperty('--map-y', `${y / board.height * 100}%`);
    button.style.setProperty('--portrait-x', `${(1 - y / board.height) * 100}%`);
    button.addEventListener('click', () => choosePad(index));
    button.addEventListener('pointerenter', () => { previewPad = index; draw(); });
    button.addEventListener('pointerleave', () => { previewPad = null; draw(); });
    button.addEventListener('focus', () => { previewPad = index; draw(); });
    button.addEventListener('blur', () => { previewPad = null; draw(); });
    byId('pads').append(button);
    return button;
  }

  function unitAvailability(kind) {
    const unit = units[kind];
    if (run.wave < unit.unlock) return `${unit.unlock}단계에 합류`;
    if (unit.limit && run.towers.some((tower) => tower?.kind === kind)) return '배치 완료';
    return '';
  }

  function chooseUnit(kind) {
    selectedUnit = kind;
    selectedPad = null;
    const unit = units[kind];
    const unavailable = unitAvailability(kind);
    if (unavailable) message(`${unit.name} · ${unavailable}`);
    else if (run.coins < unit.cost) message(`${unit.name} 배치에 당근 ${unit.cost - run.coins}개가 더 필요해요.`);
    else message(`${unit.name} 배치 준비. 전장에서 + 지점을 골라 주세요.`);
    render();
  }

  function choosePad(index) {
    selectedPad = index;
    if (run.towers[index]) {
      selectedUnit = null;
      message(`선택한 부대는 ${units[run.towers[index].kind].name}예요. 강화하거나 회수할 수 있어요.`);
    } else if (!game.canEdit(run)) {
      message('전투를 다시 진행하거나 새 전장을 시작해 주세요.');
    } else if (!selectedUnit) {
      message('먼저 배치할 토끼를 골라 주세요.');
    } else if (game.place(run, index, selectedUnit)) {
      savePreparation();
      game.audio.play('place');
      message(`${units[selectedUnit].name} 배치 완료! 빈 지점을 누르면 같은 토끼를 더 배치할 수 있어요.`);
    } else {
      const unit = units[selectedUnit];
      const unavailable = unitAvailability(selectedUnit);
      message(unavailable ? `${unit.name} · ${unavailable}` : `당근 ${unit.cost - run.coins}개가 더 필요해요.`);
    }
    render();
  }

  function renderPads() {
    padButtons.forEach((button, index) => {
      const tower = run.towers[index];
      const unit = tower && units[tower.kind];
      const appearance = tower ? `${tower.kind}-${tower.level}` : 'empty';
      if (button.dataset.appearance !== appearance) {
        button.dataset.appearance = appearance;
        button.classList.toggle('occupied', Boolean(tower));
        button.setAttribute('aria-label', tower ? `지점 ${index + 1}, ${unit.name} ${tower.level}레벨` : `지점 ${index + 1}, 빈 배치 지점`);
        button.innerHTML = tower
          ? `<span class="pad-portrait portrait" data-unit="${tower.kind}" aria-hidden="true"></span><span class="pad-level" aria-hidden="true">${tower.level}</span>`
          : '<span class="pad-mark" aria-hidden="true">+</span>';
        if (unit) button.style.setProperty('--unit-color', unit.color);
      }
      button.setAttribute('aria-pressed', String(selectedPad === index));
    });
  }

  function renderUnits() {
    for (const { kind, unit, button, cost } of unitCards) {
      const unavailable = unitAvailability(kind);
      const unaffordable = run.coins < unit.cost;
      button.classList.toggle('locked', Boolean(unavailable));
      button.classList.toggle('unaffordable', unaffordable);
      button.setAttribute('aria-pressed', String(selectedUnit === kind));
      button.setAttribute('aria-label', `${unit.name}, ${unit.role}, ${unavailable || `당근 ${unit.cost}`}${!unavailable && unaffordable ? ', 당근 부족' : ''}`);
      cost.textContent = unavailable || `◆ ${unit.cost}`;
    }
  }

  function renderSelection() {
    const tower = run.towers[selectedPad];
    const kind = tower?.kind ?? selectedUnit;
    const unit = units[kind];
    byId('selection-title').textContent = tower ? `${unit.name} · ${tower.level}레벨` : unit?.name ?? '빈 배치 지점';
    byId('selection-detail').textContent = unit?.description ?? '배치할 토끼를 먼저 골라 주세요.';
    const stats = unit && game.stats(kind, tower?.level ?? 1);
    byId('selection-stats').textContent = stats
      ? `위력 ${stats.damage} · 사정거리 ${stats.range} · ${Math.round(stats.delay * 100) / 100}초 간격${stats.splash ? ` · 범위 반경 ${stats.splash}` : ''}`
      : '';
    towerActions.hidden = !tower;
    if (tower) {
      const upgrade = byId('upgrade');
      upgrade.textContent = stats.upgrade === null ? '최고 레벨' : `강화 · ◆ ${stats.upgrade}`;
      upgrade.disabled = !game.canEdit(run) || stats.upgrade === null || run.coins < stats.upgrade;
      const sell = byId('sell');
      sell.disabled = !game.canSell(run, selectedPad);
      sell.textContent = sell.disabled && game.canEdit(run) ? '마지막 토끼' : `회수 · ◆ ${game.refund(tower)}`;
      if (sell.disabled && game.canEdit(run)) {
        byId('selection-detail').textContent = '다른 토끼를 살 당근이 모이면 마지막 토끼를 회수할 수 있어요.';
      }
    }
  }

  function renderBattle() {
    const wave = waves[run.wave - 1];
    const { phase } = run;
    byId('stage-label').textContent = `${run.wave} / ${waves.length} 단계`;
    byId('battle-title').textContent = wave.name;
    const gateHealth = byId('lives');
    gateHealth.textContent = `${run.lives} / ${maxLives}`;
    gateHealth.parentElement.toggleAttribute('data-critical', run.lives <= 4);
    byId('coins').textContent = run.coins;
    byId('best').textContent = `최고 기록 ${best}단계`;
    byId('phase-label').textContent = { ready: '배치 준비', active: '방어 중', paused: '일시정지', lost: '방어 실패', won: '왕국 수비 성공' }[phase];
    const remaining = run.queue.length - run.spawned + run.enemies.length;
    byId('wave-detail').textContent = phase === 'ready'
      ? Object.entries(wave.groups).map(([kind, count]) => `${enemies[kind].name} ${count}`).join(' · ')
      : `남은 몬스터 ${remaining}마리`;
    waveProgress.hidden = phase !== 'active' && phase !== 'paused';
    if (!waveProgress.hidden) {
      waveProgress.max = run.queue.length;
      waveProgress.value = run.queue.length - remaining;
    }
    waveAction.textContent = { ready: `${run.wave}단계 시작`, active: '일시정지', paused: '계속 방어', lost: '다시 도전', won: '한 판 더' }[phase];
    speedButton.disabled = phase === 'lost' || phase === 'won';
    speedButton.textContent = `${speed}×`;
    speedButton.setAttribute('aria-label', `배속 변경, 현재 ${speed}배`);

    const overlays = {
      paused: ['Ⅱ', '잠시 쉬어 가요', '계속 방어를 누르면 전투가 다시 시작돼요.'],
      lost: ['↻', '성문이 무너졌어요', `다시 도전하면 ${run.wave}단계 시작 시점으로 돌아가요.`],
      won: ['★', '당근성을 지켰어요!', `20단계 수비 완료 · 남은 성문 체력 ${run.lives} / ${maxLives}`],
    };
    overlay.hidden = !overlays[phase];
    if (overlays[phase]) {
      overlay.dataset.phase = phase;
      byId('overlay-emblem').textContent = overlays[phase][0];
      byId('overlay-title').textContent = overlays[phase][1];
      byId('overlay-detail').textContent = overlays[phase][2];
    }
  }

  function renderWaveIntel() {
    if (waveEnemies.dataset.wave === String(run.wave)) return;
    const wave = waves[run.wave - 1];
    waveEnemies.replaceChildren(...Object.entries(wave.groups).map(([kind, count]) => {
      const enemy = enemies[kind];
      const entry = document.createElement('div');
      const name = document.createElement('dt');
      const tip = document.createElement('dd');
      name.style.setProperty('--enemy-color', enemy.color);
      name.textContent = `${enemy.name} ${count}마리`;
      tip.textContent = enemy.tip;
      entry.append(name, tip);
      return entry;
    }));
    waveEnemies.dataset.wave = run.wave;
  }

  function draw() {
    const pad = previewPad ?? selectedPad;
    const tower = run.towers[pad];
    const kind = tower?.kind ?? selectedUnit;
    const preview = pad !== null && kind && game.canEdit(run)
      ? { pad, range: game.stats(kind, tower?.level ?? 1).range } : null;
    game.drawBattle(motion, run, preview, reduceMotion.matches, portrait.matches);
  }

  function resizeField() {
    const { clientWidth, clientHeight } = field;
    const ratio = Math.min(devicePixelRatio || 1, 2);
    for (const context of [terrain, motion]) {
      const canvas = context.canvas;
      canvas.width = Math.max(1, Math.round(clientWidth * ratio));
      canvas.height = Math.max(1, Math.round(clientHeight * ratio));
      if (portrait.matches) {
        context.setTransform(0, canvas.height / board.width, -canvas.width / board.height, 0, canvas.width, 0);
      } else {
        context.setTransform(canvas.width / board.width, 0, 0, canvas.height / board.height, 0, 0);
      }
    }
    game.drawTerrain(terrain, portrait.matches);
    draw();
  }

  function hideBossAlert() {
    clearTimeout(bossAlertTimer);
    bossAlert.hidden = true;
  }

  function showBossAlert() {
    bossAlert.hidden = false;
    clearTimeout(bossAlertTimer);
    bossAlertTimer = setTimeout(hideBossAlert, 2000);
  }

  function render() {
    renderBattle();
    renderWaveIntel();
    renderPads();
    renderUnits();
    renderSelection();
    renderGuide();
    draw();
  }

  function resetRun(savedRun, text) {
    checkpoint = savedRun;
    run = game.openRun(checkpoint);
    selectedUnit = 'archer';
    selectedPad = null;
    previewPad = null;
    previousFrame = null;
    accumulator = 0;
    hideBossAlert();
    savePreparation();
    message(text);
    render();
  }

  function pause(text) {
    if (run.phase !== 'active') return;
    run.phase = 'paused';
    if (frameRequest !== null) cancelAnimationFrame(frameRequest);
    frameRequest = null;
    previousFrame = null;
    hideBossAlert();
    message(text);
    render();
  }

  function frame(now) {
    frameRequest = null;
    if (run.phase !== 'active') return;
    const elapsed = previousFrame === null ? 0 : Math.min(.1, (now - previousFrame) / 1000);
    previousFrame = now;
    accumulator += elapsed * speed;
    const step = 1 / 60;
    const { lives, coins, spawned } = run;
    const count = run.enemies.length;
    const previousAttack = run.lastAttack;
    while (accumulator >= step && run.phase === 'active') {
      game.tick(run, step);
      accumulator -= step;
    }

    if (run.phase === 'ready' || run.phase === 'won') {
      hideBossAlert();
      game.audio.play(run.phase === 'won' ? 'victory' : 'clear');
      const cleared = run.phase === 'won' ? waves.length : run.wave - 1;
      best = Math.max(best, cleared);
      checkpoint = run.phase === 'won' ? null : game.snapshot(run);
      save();
      const ally = Object.values(units).find((unit) => unit.unlock === run.wave);
      if (run.phase === 'won') message('20단계를 모두 막았어요. 당근성 수비 성공!');
      else if (ally) message(`${cleared}단계 완료! ${ally.name}가 부대에 합류했어요.`);
      else message(`${cleared}단계 완료! 배치를 정비하고 ${run.wave}단계를 시작하세요.`);
      render();
    } else if (run.phase === 'lost') {
      hideBossAlert();
      game.audio.play('loss');
      message(`${run.wave}단계 방어에 실패했어요. 다시 도전할 수 있어요.`);
      render();
    } else {
      if (spawned !== run.spawned && run.queue.slice(spawned, run.spawned).includes('boss')) {
        showBossAlert();
        game.audio.play('boss');
        message('대장몹이 등장했어요!');
      }
      if (coins !== run.coins || lives !== run.lives || spawned !== run.spawned || count !== run.enemies.length) renderBattle();
      if (coins !== run.coins) {
        renderUnits();
        renderSelection();
      }
      if (lives !== run.lives) {
        game.audio.play('breach');
        message(`몬스터가 성문에 도착했어요. 남은 성문 체력 ${run.lives}.`);
      }
      const latestEffect = run.lastAttack;
      if (latestEffect && latestEffect !== previousAttack) game.audio.play(latestEffect.kind, true);
      draw();
      frameRequest = requestAnimationFrame(frame);
    }
  }

  byId('upgrade').addEventListener('click', () => {
    if (!game.upgrade(run, selectedPad)) return;
    const tower = run.towers[selectedPad];
    savePreparation();
    game.audio.play('upgrade');
    message(`${units[tower.kind].name} 강화 완료. 이제 ${tower.level}레벨이에요.`);
    render();
    if (byId('upgrade').disabled) {
      const focusTarget = byId('sell').disabled ? padButtons[selectedPad] : byId('sell');
      focusTarget.focus();
    }
  });

  byId('sell').addEventListener('click', () => {
    const tower = run.towers[selectedPad];
    if (!game.sell(run, selectedPad)) return;
    savePreparation();
    game.audio.play('place');
    message(`${units[tower.kind].name} 회수 완료. 당근 ${game.refund(tower)}개를 돌려받았어요.`);
    render();
    padButtons[selectedPad].focus();
  });

  waveAction.addEventListener('click', () => {
    switch (run.phase) {
      case 'ready':
        if (!game.startWave(run)) {
          message('토끼를 한 명 이상 배치하면 단계를 시작할 수 있어요.');
          return;
        }
        checkpoint = game.snapshot(run);
        save();
        finishGuide();
        accumulator = 0;
        game.audio.play('start');
        message(`${run.wave}단계 방어 시작!`);
        break;
      case 'active':
        pause('전투를 일시정지했어요.');
        return;
      case 'paused':
        run.phase = 'active';
        message('전투를 다시 시작했어요.');
        break;
      case 'lost':
        resetRun(checkpoint, '같은 단계에 다시 도전할 준비가 됐어요.');
        return;
      case 'won':
        speed = 1;
        resetRun(null, '새 전장을 열었어요.');
        return;
    }
    previousFrame = null;
    frameRequest = requestAnimationFrame(frame);
    render();
  });

  speedButton.addEventListener('click', () => {
    speed = speed === 1 ? 2 : 1;
    renderBattle();
  });

  byId('help-open').addEventListener('click', () => {
    pause('게임 방법을 읽는 동안 전투를 멈췄어요.');
    helpDialog.showModal();
  });
  byId('reset-open').addEventListener('click', () => {
    pause('전투를 일시정지했어요.');
    resetDialog.returnValue = '';
    resetDialog.showModal();
  });
  resetDialog.addEventListener('close', () => {
    if (resetDialog.returnValue !== 'reset') return;
    speed = 1;
    resetRun(null, '1단계부터 다시 시작할 수 있어요.');
  });
  document.addEventListener('visibilitychange', () => {
    if (document.hidden) pause('다른 화면으로 이동해 전투를 멈췄어요.');
  });
  reduceMotion.addEventListener('change', draw);
  byId('guide-skip').addEventListener('click', () => {
    finishGuide();
    renderGuide();
    padButtons[recommendedPad].focus();
  });
  portrait.addEventListener('change', resizeField);
  new ResizeObserver(resizeField).observe(field);
  soundButton.addEventListener('click', () => {
    game.audio.toggle();
    renderSound();
    game.audio.play('place');
  });

  function renderSound() {
    soundButton.setAttribute('aria-pressed', String(game.audio.enabled));
    soundButton.textContent = game.audio.enabled ? '소리 켜짐' : '소리 꺼짐';
  }

  resizeField();
  renderSound();
  if (checkpoint) message(`${run.wave}단계 준비 지점에서 이어서 할 수 있어요.`);
  render();
})();
