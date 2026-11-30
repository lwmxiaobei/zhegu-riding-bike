/**
 * Main interactive simulation & animation controller for 《鹧鸪骑行记》
 * Integrates terrain physics, pitch alignment, bunny-hop dynamics,
 * puddle splashes, landmark stamps, click/touch hit-testing, and Web Audio.
 */
(function () {
  'use strict';

  const canvas = document.getElementById('scene-canvas');
  const ctx = canvas.getContext('2d');

  // DOM HUD refs
  const statDistance = document.getElementById('stat-distance');
  const statSpeed = document.getElementById('stat-speed');
  const statSlope = document.getElementById('stat-slope');
  const basketHud = document.getElementById('basket-hud');
  const statBasket = document.getElementById('stat-basket');
  const statScore = document.getElementById('stat-score');
  const statStreak = document.getElementById('stat-streak');
  const basketInventoryEl = document.getElementById('basket-inventory');
  const landmarkStamp = document.getElementById('landmark-stamp');
  const landmarkName = document.getElementById('landmark-name');
  const landmarkVerse = document.getElementById('landmark-verse');
  const gestureHint = document.getElementById('gesture-hint');

  const btnPedal = document.getElementById('btn-pedal');
  const btnBrake = document.getElementById('btn-brake');
  const btnHop = document.getElementById('btn-hop');
  const btnFly = document.getElementById('btn-fly');
  const btnBell = document.getElementById('btn-bell');
  const btnCall = document.getElementById('btn-call');
  const btnCruise = document.getElementById('btn-cruise');
  const btnGear = document.getElementById('btn-gear');
  const btnSound = document.getElementById('btn-sound');
  const soundLabel = document.getElementById('sound-label');
  const timeButtons = Array.from(document.querySelectorAll('.time-btn'));

  const audio = new window.ZheguAudio();
  const world = new window.ZheguWorld();
  const cyclist = new window.ZheguPartridge();

  const THEMES = ['morning', 'afternoon', 'dusk', 'night'];

  const state = {
    time: 0,
    width: window.innerWidth,
    height: window.innerHeight,
    dpr: Math.min(window.devicePixelRatio || 1, 2),
    scale: 1,
    bikeScreenX: window.innerWidth * 0.38,
    worldX: 0,
    distanceLi: 0,
    speed: 175,       // px/sec
    slope: 0,         // dy/dx
    pitch: 0,         // smoothed bike rotation rad
    jumpY: 0,         // height above road (negative = up)
    jumpVy: 0,
    isAirborne: false,
    jumpsUsed: 0,
    isFlying: false,
    flightTargetAlt: -175,
    flyClimb: false,
    flyDive: false,
    wispTimer: 0,
    wingSoundTimer: 0,
    coasting: false,
    pedalingBoost: false,
    braking: false,
    autoCruise: true,
    roadBump: 0,
    nightFactor: 0,
    duskFactor: 0,
    lastLandmarkIdx: 0,
    landmarkTimer: 0,
    dustTimer: 0,
    freewheelTimer: 0,
    hasInteracted: false,
    // Playable game state
    score: 0,
    vaultStreak: 0,
    collectCombo: 0,
    shakeTime: 0,
    basketCounts: { shoot: 0, plum: 0, persimmon: 0, osmanthus: 0, scroll: 0 },
    basketScreenPos: { x: 0, y: 0 }
  };

  const ITEM_BADGE_META = [
    { key: 'shoot',     name: '笋', color: '#8fa84f' },
    { key: 'plum',      name: '梅', color: '#5fa352' },
    { key: 'persimmon', name: '柿', color: '#e26a2e' },
    { key: 'osmanthus', name: '桂', color: '#e4b234' },
    { key: 'scroll',    name: '卷', color: '#c43e29' }
  ];

  function refreshBasketHUD(pop) {
    const total = Object.values(state.basketCounts).reduce((a, b) => a + b, 0);
    statBasket.textContent = String(total);
    statScore.textContent = String(state.score);

    if (state.vaultStreak >= 2) {
      statStreak.hidden = false;
      statStreak.textContent = `连跃 ×${state.vaultStreak}`;
    } else {
      statStreak.hidden = true;
    }

    const chips = ITEM_BADGE_META
      .filter((m) => state.basketCounts[m.key] > 0)
      .map(
        (m) =>
          `<span class="basket-chip"><span class="basket-dot" style="background:${m.color}"></span>${m.name} ${state.basketCounts[m.key]}</span>`
      )
      .join('');
    basketInventoryEl.innerHTML = chips;

    if (pop && basketHud) {
      basketHud.classList.remove('is-pop');
      // Force reflow for crisp repeat spring pop
      void basketHud.offsetWidth;
      basketHud.classList.add('is-pop');
      clearTimeout(refreshBasketHUD._t);
      refreshBasketHUD._t = setTimeout(() => basketHud.classList.remove('is-pop'), 220);
    }
  }

  function resize() {
    state.width = window.innerWidth;
    state.height = window.innerHeight;
    state.dpr = Math.min(window.devicePixelRatio || 1, 2);

    canvas.width = Math.round(state.width * state.dpr);
    canvas.height = Math.round(state.height * state.dpr);
    canvas.style.width = `${state.width}px`;
    canvas.style.height = `${state.height}px`;

    // Adaptive visual scale so the hero partridge & bike always look crisp & well-proportioned
    const minDim = Math.min(state.width, state.height);
    state.scale = Math.max(0.76, Math.min(1.22, minDim / 640));
    state.bikeScreenX = state.width < 680 ? state.width * 0.42 : state.width * 0.37;
  }

  window.addEventListener('resize', resize);
  resize();

  function markInteracted() {
    if (!state.hasInteracted) {
      state.hasInteracted = true;
      if (gestureHint) gestureHint.classList.add('is-hidden');
    }
  }

  // --- Actions ---
  function triggerHop() {
    markInteracted();
    if (!state.isAirborne) {
      state.isAirborne = true;
      state.jumpsUsed = 1;
      state.jumpVy = -455;
      cyclist.triggerImpact(-0.6);
      const roadY = world.getRoadY(state.worldX, state.height);
      world.spawnDust(state.worldX - 50, roadY + 2, 7, state.speed);
      audio.playHop();
    } else if (state.jumpsUsed < 2) {
      // Mid-air bird wing-flap double hop!
      state.jumpsUsed = 2;
      state.jumpVy = -355;
      cyclist.wingFlap = 1.25;
      const roadY = world.getRoadY(state.worldX, state.height) + state.jumpY;
      world.spawnSparkles(state.worldX - 18, roadY - 125 * state.scale, 'rgba(255, 248, 224, 0.9)', 6);
      audio.playWingBoost();
    }
  }

  function toggleFlight() {
    markInteracted();
    state.isFlying = !state.isFlying;
    btnFly.classList.toggle('is-toggled', state.isFlying);
    btnFly.setAttribute('aria-pressed', String(state.isFlying));

    if (state.isFlying) {
      state.isAirborne = true;
      state.jumpsUsed = 0;
      const idealAlt = -Math.min(230, Math.max(145, state.height * 0.25));
      state.flightTargetAlt = Math.min(state.jumpY - 40, idealAlt);
      state.jumpVy = -220;
      const roadY = world.getRoadY(state.worldX, state.height);
      world.spawnSparkles(state.worldX, roadY + state.jumpY - 60, '#fff2c2', 12);
      cyclist.triggerCall('御风而起，飞过青山！');
      audio.playTakeoff();
    } else {
      // Smooth glide back down onto the road
      state.jumpVy = Math.max(state.jumpVy, 40);
      cyclist.triggerCall('缓缓落回青石路~');
    }
  }

  function triggerBell() {
    markInteracted();
    cyclist.triggerBell();
    world.scatterButterflies(state.worldX);
    audio.playBell();
  }

  function triggerCall(customText) {
    markInteracted();
    cyclist.triggerCall(customText);
    audio.playPartridgeCall();
  }

  function setTheme(themeName) {
    world.setTheme(themeName);
    document.body.dataset.theme = themeName;
    timeButtons.forEach((btn) => {
      btn.classList.toggle('is-active', btn.dataset.time === themeName);
    });
  }

  function cycleTheme() {
    const idx = THEMES.indexOf(world.currentTheme);
    setTheme(THEMES[(idx + 1) % THEMES.length]);
  }

  function toggleSound() {
    const next = !audio.enabled;
    audio.setEnabled(next);
    btnSound.classList.toggle('is-active', next);
    btnSound.setAttribute('aria-pressed', String(next));
    soundLabel.textContent = next ? '声景' : '静音';
    if (next) {
      // Friendly crisp bell confirmation when sound turns on
      audio.playBell();
    }
  }

  function toggleGear() {
    cyclist.showGear = !cyclist.showGear;
    btnGear.classList.toggle('is-active', cyclist.showGear);
    btnGear.setAttribute('aria-pressed', String(cyclist.showGear));
  }

  function toggleCruise() {
    state.autoCruise = !state.autoCruise;
    btnCruise.classList.toggle('is-toggled', state.autoCruise);
    btnCruise.setAttribute('aria-pressed', String(state.autoCruise));
  }

  function showLandmark(lm) {
    landmarkName.textContent = lm.name;
    landmarkVerse.textContent = lm.verse;
    landmarkStamp.classList.add('is-visible');
    state.landmarkTimer = 4.2;
    audio.playLandmarkChime();
  }

  // --- Button & Keyboard Bindings ---
  timeButtons.forEach((btn) => {
    btn.addEventListener('click', () => {
      markInteracted();
      setTheme(btn.dataset.time);
    });
  });

  btnSound.addEventListener('click', toggleSound);
  btnGear.addEventListener('click', toggleGear);
  btnCruise.addEventListener('click', toggleCruise);
  btnHop.addEventListener('click', triggerHop);
  btnFly.addEventListener('click', toggleFlight);
  btnBell.addEventListener('click', triggerBell);
  btnCall.addEventListener('click', () => triggerCall());

  // Hold-to-pedal / Hold-to-brake pointer events
  function bindHoldButton(el, onStart, onEnd) {
    const start = (e) => {
      e.preventDefault();
      markInteracted();
      el.classList.add('is-pressed');
      onStart();
    };
    const end = () => {
      el.classList.remove('is-pressed');
      onEnd();
    };
    el.addEventListener('pointerdown', start);
    window.addEventListener('pointerup', end);
    window.addEventListener('pointercancel', end);
  }

  bindHoldButton(
    btnPedal,
    () => { state.pedalingBoost = true; },
    () => { state.pedalingBoost = false; }
  );
  bindHoldButton(
    btnBrake,
    () => { state.braking = true; },
    () => { state.braking = false; }
  );

  // Keyboard shortcuts
  window.addEventListener('keydown', (e) => {
    if (e.repeat && (e.code === 'Space' || e.code === 'KeyB' || e.code === 'KeyC')) return;
    switch (e.code) {
      case 'ArrowRight':
      case 'KeyD':
        markInteracted();
        state.pedalingBoost = true;
        btnPedal.classList.add('is-pressed');
        break;
      case 'ArrowLeft':
      case 'KeyA':
        markInteracted();
        state.braking = true;
        btnBrake.classList.add('is-pressed');
        break;
      case 'Space':
      case 'ArrowUp':
      case 'KeyW':
        e.preventDefault();
        if (state.isFlying) {
          state.flyClimb = true;
        } else {
          triggerHop();
        }
        break;
      case 'ArrowDown':
      case 'KeyS':
        if (state.isFlying) {
          e.preventDefault();
          state.flyDive = true;
        }
        break;
      case 'KeyF':
        if (!e.repeat) toggleFlight();
        break;
      case 'KeyB':
        triggerBell();
        break;
      case 'KeyC':
        triggerCall();
        break;
      case 'KeyT':
        cycleTheme();
        break;
      case 'KeyG':
        toggleGear();
        break;
      case 'KeyM':
        toggleSound();
        break;
      case 'KeyP':
        toggleCruise();
        break;
      default:
        break;
    }
  });

  window.addEventListener('keyup', (e) => {
    if (e.code === 'ArrowRight' || e.code === 'KeyD') {
      state.pedalingBoost = false;
      btnPedal.classList.remove('is-pressed');
    } else if (e.code === 'ArrowLeft' || e.code === 'KeyA') {
      state.braking = false;
      btnBrake.classList.remove('is-pressed');
    } else if (e.code === 'Space' || e.code === 'ArrowUp' || e.code === 'KeyW') {
      state.flyClimb = false;
    } else if (e.code === 'ArrowDown' || e.code === 'KeyS') {
      state.flyDive = false;
    }
  });

  // Direct canvas click interaction:
  // Click on the brass bell -> rings bell; click on the partridge -> sings "行不得也哥哥!"; click elsewhere -> gentle hop!
  canvas.addEventListener('pointerdown', (e) => {
    const rect = canvas.getBoundingClientRect();
    const clickX = e.clientX - rect.left;
    const clickY = e.clientY - rect.top;

    const roadY = world.getRoadY(state.worldX, state.height) + state.jumpY;
    const localX = (clickX - state.bikeScreenX) / state.scale;
    const localY = (clickY - roadY) / state.scale;

    // Hit test brass bell area
    if (Math.hypot(localX - 36, localY - (-128)) < 26) {
      triggerBell();
      return;
    }
    // Hit test partridge body/head area
    if (localX > -72 && localX < 42 && localY > -205 && localY < -95) {
      triggerCall();
      return;
    }
    // Hit test front basket -> humorous boast about collected treasures!
    if (Math.hypot(localX - 62, localY - (-106)) < 30) {
      cyclist.triggerImpact(-0.85);
      const total = Object.values(state.basketCounts).reduce((a, b) => a + b, 0);
      triggerCall(
        total > 0
          ? `竹篮里已装满 ${total} 件山野好物啦！`
          : '竹篮还空着呢，快去拾些山货！'
      );
      return;
    }
    // Otherwise click open road/sky -> joyful bunny hop (or glide altitude nudge when flying!)
    if (state.isFlying) {
      const roadBase = world.getRoadY(state.worldX, state.height);
      const desiredAlt = clickY - roadBase + 60;
      const maxAlt = -Math.min(340, state.height * 0.48);
      state.flightTargetAlt = Math.max(maxAlt, Math.min(-68, desiredAlt));
      return;
    }
    triggerHop();
  });

  // --- Simulation Step ---
  let lastTs = performance.now();
  let hudAccumulator = 0;

  // Greet viewer with an opening bird call bubble after 1.1s
  setTimeout(() => {
    if (!state.hasInteracted) {
      cyclist.triggerCall('行不得也，哥哥！出发啦~');
    }
  }, 1100);

  function step(dt) {
    state.time += dt;

    // Terrain slope & gravity assistance
    const wheelbaseWorld = 128 * state.scale;
    const rearY = world.getRoadY(state.worldX - wheelbaseWorld * 0.5, state.height);
    const frontY = world.getRoadY(state.worldX + wheelbaseWorld * 0.5, state.height);
    const targetPitch = Math.atan2(frontY - rearY, wheelbaseWorld);
    state.slope = (frontY - rearY) / wheelbaseWorld;

    // Acceleration / Cruise / Coasting physics
    let accel = state.slope * 290; // Positive slope (downhill) accelerates naturally!
    if (state.pedalingBoost) {
      accel += 360;
      state.coasting = false;
    } else if (state.braking) {
      accel -= 460;
      state.coasting = true;
    } else if (state.autoCruise) {
      const targetSpeed = state.slope > 0.03 ? 255 : 185;
      if (state.speed < targetSpeed) {
        accel += (targetSpeed - state.speed) * 2.2;
        state.coasting = false;
      } else {
        // Enjoy freewheel coasting downhill!
        state.coasting = state.slope > 0.015;
      }
    } else {
      // Pure coasting deceleration when auto-cruise is off
      state.coasting = true;
    }

    // Natural rolling & aerodynamic drag + Poetry Scroll breeze boost!
    if (cyclist.boostTimer > 0) {
      accel += 145;
    }
    accel -= state.speed * 0.42;
    state.speed = Math.max(0, Math.min(440, state.speed + accel * dt));
    state.worldX += state.speed * dt;
    state.distanceLi = state.worldX / 1600;

    // Ensure obstacles & collectible mountain treasures stay populated ahead (including sky treasures when flying!)
    world.ensureCourseAhead(state.worldX, state.width, state.isFlying);

    // Flight Mode vs Jump / Gravity physics
    if (state.isFlying) {
      // Smooth breezy flight speed boost & gentle altitude steering
      if (state.speed < 250 && !state.braking) {
        state.speed += (250 - state.speed) * Math.min(1, dt * 2.4);
      }
      const maxFlightHeight = -Math.min(340, state.height * 0.48);
      if (state.flyClimb) {
        state.flightTargetAlt = Math.max(maxFlightHeight, state.flightTargetAlt - 230 * dt);
      } else if (state.flyDive) {
        state.flightTargetAlt = Math.min(-68, state.flightTargetAlt + 230 * dt);
      }

      // Gentle floating sine wave riding on mountain air currents
      const waveAlt = state.flightTargetAlt + Math.sin(state.time * 2.8) * 14;
      const altErr = waveAlt - state.jumpY;
      state.jumpVy += (altErr * 16 - state.jumpVy * 5.2) * dt;
      state.jumpY += state.jumpVy * dt;
      state.isAirborne = true;
      state.coasting = true;

      // Graceful aerodynamic pitch reacting to climb/dive velocity
      const flyPitch = Math.max(-0.22, Math.min(0.18, state.jumpVy * 0.00075 - 0.04));
      state.pitch += (flyPitch - state.pitch) * Math.min(1, dt * 7);

      // Periodic cloud-wisp trails behind tires & rhythmic wingbeat whoosh
      state.wispTimer -= dt;
      if (state.wispTimer <= 0) {
        state.wispTimer = 0.095;
        const rY = world.getRoadY(state.worldX, state.height) + state.jumpY;
        world.spawnCloudWisp(state.worldX - 75 * state.scale, rY - 22 * state.scale);
      }
      state.wingSoundTimer -= dt;
      if (state.wingSoundTimer <= 0) {
        state.wingSoundTimer = 0.46;
        audio.playWingBeat();
      }
    } else if (state.isAirborne) {
      state.jumpVy += 1140 * dt;
      state.jumpY += state.jumpVy * dt;
      // Air pitch tilts nose slightly upward on ascent, smoothly levels on descent
      const airPitch = Math.max(-0.26, Math.min(0.18, state.jumpVy * 0.00048));
      state.pitch += (airPitch - state.pitch) * Math.min(1, dt * 8);

      if (state.jumpY >= 0) {
        state.jumpY = 0;
        state.jumpVy = 0;
        state.isAirborne = false;
        state.jumpsUsed = 0;
        cyclist.triggerImpact(1.0);
        const roadY = world.getRoadY(state.worldX, state.height);
        world.spawnDust(state.worldX - 40, roadY + 2, 10, state.speed);
        world.spawnDust(state.worldX + 40, roadY + 2, 6, state.speed);
        audio.playLand();
      }
    } else {
      state.pitch += (targetPitch - state.pitch) * Math.min(1, dt * 12);
    }

    // Update exact live screen coordinates of the front rattan basket for flying loot arcs!
    const roadAtBike = world.getRoadY(state.worldX, state.height);
    const localBasketX = 62 * state.scale;
    const localBasketY = -110 * state.scale;
    const cosP = Math.cos(state.pitch);
    const sinP = Math.sin(state.pitch);
    state.basketScreenPos.x = state.bikeScreenX + (localBasketX * cosP - localBasketY * sinP);
    state.basketScreenPos.y = roadAtBike + state.jumpY + 2 + (localBasketX * sinP + localBasketY * cosP);

    if (state.shakeTime > 0) {
      state.shakeTime = Math.max(0, state.shakeTime - dt);
    }

    // --- Obstacle Collision & Clean-Vault Scoring ---
    const bikeClearance = -state.jumpY; // Positive height above road
    const bikeHalfSpan = 62 * state.scale;

    world.obstacles.forEach((o) => {
      const dx = o.worldX - state.worldX;
      // Check overlap with front/rear tires
      if (!o.hit && !o.cleared && Math.abs(dx) < (bikeHalfSpan + o.w * 0.34)) {
        const requiredClearance = o.h * 0.68 * state.scale;
        if (bikeClearance < requiredClearance) {
          if (cyclist.stumbleTimer <= 0) {
            // Gentle comedic bump (no jarring Game Over!)
            o.hit = true;
            o.wobble = 1.0;
            state.speed = Math.max(55, state.speed * 0.42);
            state.jumpVy = -145;
            state.isAirborne = true;
            state.jumpsUsed = 1;
            state.shakeTime = 0.28;
            state.vaultStreak = 0;
            state.collectCombo = 0;
            cyclist.triggerStumble();
            audio.playStumble();
            world.spawnDust(o.worldX, world.getRoadY(o.worldX, state.height), 12, state.speed + 80);
            world.spawnFloatingText(state.bikeScreenX, roadAtBike - 175 * state.scale, '磕着路石啦!', '#c43e29');
            refreshBasketHUD(false);
          }
        }
      } else if (!o.hit && !o.cleared && dx < -(bikeHalfSpan + o.w * 0.2)) {
        // Cleanly vaulted over the obstacle!
        o.cleared = true;
        state.vaultStreak++;
        const pts = 15 + Math.min(35, (state.vaultStreak - 1) * 5);
        state.score += pts;
        audio.playVault();
        const label = state.vaultStreak >= 2
          ? `连跃 ×${state.vaultStreak} +${pts}`
          : `凌空跃过 +${pts}`;
        world.spawnFloatingText(state.bikeScreenX + 12, roadAtBike + state.jumpY - 165 * state.scale, label, '#3d6d60');
        world.spawnSparkles(state.worldX, roadAtBike + state.jumpY - 24, '#ffe89e', 7);
        refreshBasketHUD(true);
      }
    });

    // --- Collectible Mountain Treasure Pickups → Fly right into the Rattan Basket! ---
    const bikeCenterX = state.bikeScreenX + 16 * state.scale;
    const bikeCenterY = roadAtBike + state.jumpY - 96 * state.scale;
    const pickupRadius = 74 * state.scale;

    world.collectibles.forEach((c) => {
      if (c.collected) return;
      const sx = state.bikeScreenX + (c.worldX - state.worldX);
      const bob = Math.sin(state.time * 4.2 + c.phase) * 5.5;
      const sy = world.getRoadY(c.worldX, state.height) - c.heightAboveRoad + bob;

      const distToRider = Math.hypot(sx - bikeCenterX, sy - bikeCenterY);
      const distToBasket = Math.hypot(sx - state.basketScreenPos.x, sy - state.basketScreenPos.y);
      if (Math.min(distToRider, distToBasket) < pickupRadius) {
        c.collected = true;
        const meta = window.ZheguItems.CATALOG[c.type] || window.ZheguItems.CATALOG.shoot;
        state.collectCombo++;
        audio.playCollect(state.collectCombo - 1, meta.rare);
        world.spawnSparkles(c.worldX, sy, meta.rare ? '#ffd966' : '#fff0b3', meta.rare ? 14 : 9);

        const popupText = meta.rare
          ? `${meta.label} +${meta.points} 清风加速!`
          : `+${meta.points} ${meta.label}`;
        world.spawnFloatingText(sx, sy - 18, popupText, meta.rare ? '#c43e29' : '#2f6a56');

        if (meta.rare) {
          cyclist.triggerBoost();
        }

        // Launch graceful parabolic flight arc right into the bicycle's woven basket!
        world.launchLootToBasket(sx, sy, c.type, (landedType) => {
          cyclist.addBasketItem(landedType);
          state.basketCounts[landedType] = (state.basketCounts[landedType] || 0) + 1;
          state.score += meta.points;
          refreshBasketHUD(true);
        });
      }
    });

    // Subtle cobblestone micro-vibration fed into saddle & basket springs
    state.roadBump = !state.isAirborne && state.speed > 20
      ? Math.sin(state.worldX * 0.17) * Math.min(1, state.speed / 240) * 0.14
      : 0;

    // Puddle splash detection!
    if (!state.isAirborne && state.speed > 40) {
      const puddle = world.getPuddleAt(state.worldX);
      if (puddle && Math.abs(state.worldX - puddle.center) < puddle.halfW) {
        if (world.lastSplashPuddleId !== puddle.id) {
          world.lastSplashPuddleId = puddle.id;
          const roadY = world.getRoadY(state.worldX, state.height);
          world.spawnSplash(state.worldX + 35, roadY + 4, state.speed);
          world.spawnSplash(state.worldX - 35, roadY + 4, state.speed);
          audio.playSplash();
        }
      }
    }

    // Periodic rear-tire dust puffs when riding fast or braking
    state.dustTimer -= dt;
    if (!state.isAirborne && state.dustTimer <= 0 && (state.speed > 250 || (state.braking && state.speed > 60))) {
      state.dustTimer = state.braking ? 0.05 : 0.11;
      const roadY = world.getRoadY(state.worldX - 60 * state.scale, state.height);
      world.spawnDust(state.worldX - 60 * state.scale, roadY + 2, state.braking ? 3 : 2, state.speed);
    }

    // Freewheel ratchet audio click when coasting downhill
    if (state.coasting && state.speed > 75 && !state.isAirborne) {
      audio.tickFreewheel(Math.max(0.055, 16 / state.speed));
    }

    // Update palette metrics, world, partridge, and wind audio
    const metrics = world.getPaletteMetrics();
    state.nightFactor = metrics.nightFactor;
    state.duskFactor = metrics.duskFactor;

    world.update(dt, state, state.width);
    cyclist.update(dt, state);
    audio.updateWind(state.speed / 240, state.isAirborne);

    // Landmark poetic stamp trigger every 1800px
    const landmarkIdx = Math.floor(state.worldX / 1800);
    if (landmarkIdx > state.lastLandmarkIdx) {
      state.lastLandmarkIdx = landmarkIdx;
      showLandmark(world.getLandmarkByIndex(landmarkIdx - 1));
    }
    if (state.landmarkTimer > 0) {
      state.landmarkTimer -= dt;
      if (state.landmarkTimer <= 0) {
        landmarkStamp.classList.remove('is-visible');
      }
    }

    // Throttle DOM telemetry updates to ~8Hz for silky canvas performance
    hudAccumulator += dt;
    if (hudAccumulator >= 0.12) {
      hudAccumulator = 0;
      statDistance.textContent = state.distanceLi.toFixed(2);
      const kmh = Math.round(state.speed * 0.095);
      statSpeed.textContent = String(kmh);
      if (state.isFlying) {
        statSlope.textContent = '御风飞行';
      } else if (state.isAirborne) {
        statSlope.textContent = '腾空';
      } else if (state.slope < -0.028) {
        statSlope.textContent = '上坡';
      } else if (state.slope > 0.028) {
        statSlope.textContent = '下坡溜车';
      } else {
        statSlope.textContent = '平路';
      }
    }
  }

  function render() {
    ctx.save();
    ctx.scale(state.dpr, state.dpr);

    // Subtle tactile screen shake on obstacle bump
    if (state.shakeTime > 0) {
      const mag = (state.shakeTime / 0.28) * 6;
      ctx.translate((Math.random() - 0.5) * mag, (Math.random() - 0.5) * mag);
    }

    // 1. Living Parallax Landscape, Road, Obstacles & Collectible Treasures
    world.drawBackground(ctx, state.width, state.height, state);

    // 2. Ground Contact Shadow beneath Bicycle (softens & narrows during bunny hop!)
    const groundY = world.getRoadY(state.worldX, state.height);
    const hopFactor = Math.max(0.28, 1 + state.jumpY / 210);
    ctx.save();
    ctx.translate(state.bikeScreenX, groundY + 4);
    ctx.rotate(Math.atan(state.slope));
    ctx.scale(state.scale * hopFactor, state.scale * hopFactor);
    ctx.beginPath();
    ctx.ellipse(0, 0, 102, 10.5, 0, 0, Math.PI * 2);
    ctx.fillStyle = state.nightFactor > 0.5
      ? `rgba(6, 12, 18, ${0.42 * hopFactor})`
      : `rgba(48, 38, 24, ${0.26 * hopFactor})`;
    ctx.fill();
    ctx.restore();

    // 3. The Hero: 中华鹧鸪 & Artisan Bamboo Bicycle (soft flash during post-stumble grace)
    ctx.save();
    ctx.translate(state.bikeScreenX, groundY + state.jumpY + 2);
    ctx.rotate(state.pitch);
    ctx.scale(state.scale, state.scale);
    if (cyclist.stumbleTimer > 0 && Math.floor(state.time * 16) % 2 === 0) {
      ctx.globalAlpha = 0.62;
    }
    cyclist.draw(ctx, state);
    ctx.restore();

    // 4. Particles, Flying Loot Arcs, Score Popups, Speed Wind Lines & Foreground Grass
    world.drawForeground(ctx, state.width, state.height, state);

    ctx.restore();
  }

  function loop(ts) {
    const dt = Math.min(0.05, Math.max(0.001, (ts - lastTs) / 1000));
    lastTs = ts;
    step(dt);
    render();
    requestAnimationFrame(loop);
  }

  requestAnimationFrame(loop);
})();
