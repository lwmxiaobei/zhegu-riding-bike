/**
 * Living Song-Celadon × Storybook Parallax Landscape & Particle System
 * Supports seamless interpolation across 4 atmospheric palettes:
 * Morning Mist (晨), Sunlit Afternoon (午), Golden Dusk (暮), Firefly Night (夜).
 */
(function (global) {
  'use strict';

  const TAU = Math.PI * 2;

  function lerp(a, b, t) {
    return a + (b - a) * t;
  }

  function lerpRGB(c1, c2, t) {
    const r = Math.round(lerp(c1[0], c2[0], t));
    const g = Math.round(lerp(c1[1], c2[1], t));
    const b = Math.round(lerp(c1[2], c2[2], t));
    return `rgb(${r},${g},${b})`;
  }

  function lerpRGBA(c1, c2, t, alpha) {
    const r = Math.round(lerp(c1[0], c2[0], t));
    const g = Math.round(lerp(c1[1], c2[1], t));
    const b = Math.round(lerp(c1[2], c2[2], t));
    return `rgba(${r},${g},${b},${alpha})`;
  }

  /** Deterministic hash for repeatable scenic placement along infinite worldX */
  function hash(n) {
    const x = Math.sin(n * 127.1 + 311.7) * 43758.5453123;
    return x - Math.floor(x);
  }

  const PALETTES = {
    morning: {
      skyTop: [164, 206, 200],
      skyMid: [220, 236, 224],
      skyBot: [249, 234, 210],
      celestial: [255, 244, 206],
      celestialGlow: [255, 226, 168],
      cloud: [252, 248, 240],
      farMtn: [120, 164, 154],
      midMtn: [86, 134, 118],
      nearHill: [78, 124, 90],
      mist: [246, 244, 234],
      bambooBack: [62, 108, 82],
      bambooFront: [48, 92, 64],
      roadTop: [215, 194, 158],
      roadBot: [176, 150, 114],
      verge: [110, 146, 86],
      nightFactor: 0,
      duskFactor: 0,
      starAlpha: 0,
      mistAlpha: 0.42
    },
    afternoon: {
      skyTop: [120, 186, 214],
      skyMid: [188, 226, 232],
      skyBot: [247, 242, 218],
      celestial: [255, 250, 220],
      celestialGlow: [255, 240, 180],
      cloud: [255, 253, 247],
      farMtn: [108, 154, 152],
      midMtn: [76, 132, 108],
      nearHill: [88, 144, 82],
      mist: [248, 248, 236],
      bambooBack: [56, 118, 76],
      bambooFront: [42, 102, 58],
      roadTop: [224, 202, 162],
      roadBot: [184, 156, 116],
      verge: [118, 162, 78],
      nightFactor: 0,
      duskFactor: 0,
      starAlpha: 0,
      mistAlpha: 0.18
    },
    dusk: {
      skyTop: [76, 74, 114],
      skyMid: [194, 118, 106],
      skyBot: [248, 184, 122],
      celestial: [255, 212, 142],
      celestialGlow: [248, 134, 82],
      cloud: [246, 186, 152],
      farMtn: [112, 92, 114],
      midMtn: [88, 76, 90],
      nearHill: [82, 78, 62],
      mist: [246, 188, 148],
      bambooBack: [62, 66, 56],
      bambooFront: [48, 54, 42],
      roadTop: [186, 146, 118],
      roadBot: [134, 98, 78],
      verge: [92, 94, 58],
      nightFactor: 0.25,
      duskFactor: 1,
      starAlpha: 0.25,
      mistAlpha: 0.34
    },
    night: {
      skyTop: [14, 24, 44],
      skyMid: [26, 44, 72],
      skyBot: [48, 72, 96],
      celestial: [250, 244, 214],
      celestialGlow: [186, 214, 238],
      cloud: [62, 84, 112],
      farMtn: [30, 50, 72],
      midMtn: [22, 42, 56],
      nearHill: [20, 40, 44],
      mist: [86, 118, 138],
      bambooBack: [18, 38, 38],
      bambooFront: [14, 30, 28],
      roadTop: [78, 86, 94],
      roadBot: [52, 58, 66],
      verge: [28, 48, 42],
      nightFactor: 1,
      duskFactor: 0,
      starAlpha: 1,
      mistAlpha: 0.26
    }
  };

  const LANDMARKS = [
    { name: '竹溪渡', verse: '山深竹影斜，一铃惊白鹭' },
    { name: '青岚坡', verse: '晨雾绕茶垄，蹄轻踏碎花' },
    { name: '松风桥', verse: '清风拂竹笠，流水照双轮' },
    { name: '茶烟坞', verse: '焙火飘幽香，春笋满竹篮' },
    { name: '鹧鸪岭', verse: '行不得也哥，笑语过青山' },
    { name: '杏花湾', verse: '微风落红雨，自在向云端' }
  ];

  const ITEM_CATALOG = {
    shoot:     { label: '春笋', points: 15, rare: false, glow: 'rgba(196, 224, 134, 0.55)' },
    plum:      { label: '青梅', points: 20, rare: false, glow: 'rgba(156, 224, 166, 0.55)' },
    persimmon: { label: '熟柿', points: 25, rare: false, glow: 'rgba(255, 166, 92, 0.6)' },
    osmanthus: { label: '桂花', points: 30, rare: false, glow: 'rgba(255, 224, 118, 0.62)' },
    scroll:    { label: '诗卷', points: 50, rare: true,  glow: 'rgba(255, 236, 172, 0.78)' }
  };

  /** Shared hand-painted item renderer used on the road, mid-flight, AND stacked in the bike basket */
  function drawTreasureIcon(ctx, type, scale, time) {
    ctx.save();
    ctx.scale(scale, scale);

    if (type === 'shoot') {
      // Fresh striped spring bamboo shoot (春笋)
      ctx.beginPath();
      ctx.moveTo(0, -17);
      ctx.quadraticCurveTo(8.5, -3, 7.5, 11);
      ctx.lineTo(-7.5, 11);
      ctx.quadraticCurveTo(-8.5, -3, 0, -17);
      ctx.closePath();
      const sg = ctx.createLinearGradient(0, -17, 0, 11);
      sg.addColorStop(0, '#cfe08c');
      sg.addColorStop(0.35, '#a48144');
      sg.addColorStop(1, '#5e4220');
      ctx.fillStyle = sg;
      ctx.fill();
      ctx.strokeStyle = '#473016';
      ctx.lineWidth = 1.1;
      ctx.stroke();

      ctx.strokeStyle = 'rgba(246, 230, 184, 0.65)';
      ctx.lineWidth = 1.1;
      ctx.beginPath();
      ctx.moveTo(-5.5, 4); ctx.lineTo(4.5, -3);
      ctx.moveTo(-4.2, -3); ctx.lineTo(3.2, -10);
      ctx.stroke();
    } else if (type === 'plum') {
      // Dewy jade mountain plum (青梅)
      const pg = ctx.createRadialGradient(-3, -3, 1.5, 0, 1, 11);
      pg.addColorStop(0, '#d8f09c');
      pg.addColorStop(0.55, '#7dbb64');
      pg.addColorStop(1, '#43793d');
      ctx.beginPath();
      ctx.arc(0, 2, 9.8, 0, TAU);
      ctx.fillStyle = pg;
      ctx.fill();
      ctx.strokeStyle = '#335c2e';
      ctx.lineWidth = 1.1;
      ctx.stroke();
      // Dew highlight
      ctx.fillStyle = 'rgba(255, 255, 240, 0.72)';
      ctx.beginPath();
      ctx.ellipse(-3.5, -1.5, 2.8, 1.6, -0.5, 0, TAU);
      ctx.fill();
      // Twig & tiny leaf
      ctx.strokeStyle = '#5c4028';
      ctx.lineWidth = 1.5;
      ctx.beginPath();
      ctx.moveTo(0, -7);
      ctx.quadraticCurveTo(2, -13, 5, -14);
      ctx.stroke();
      ctx.fillStyle = '#5d9e4d';
      ctx.beginPath();
      ctx.ellipse(6.5, -10, 5.2, 2.5, -0.45, 0, TAU);
      ctx.fill();
    } else if (type === 'persimmon') {
      // Plump vermilion autumn persimmon (熟柿)
      const og = ctx.createRadialGradient(-3, -2, 1.5, 0, 2, 12);
      og.addColorStop(0, '#ffcb72');
      og.addColorStop(0.45, '#eb6d30');
      og.addColorStop(1, '#a93718');
      ctx.beginPath();
      ctx.ellipse(0, 2.5, 11, 9.2, 0, 0, TAU);
      ctx.fillStyle = og;
      ctx.fill();
      ctx.strokeStyle = '#75230e';
      ctx.lineWidth = 1.1;
      ctx.stroke();
      // 4-lobed persimmon calyx cap (柿蒂)
      ctx.fillStyle = '#5d7c3b';
      ctx.beginPath();
      ctx.moveTo(-6, -5.5);
      ctx.quadraticCurveTo(0, -9, 6, -5.5);
      ctx.quadraticCurveTo(2.5, -3, 0, -4.5);
      ctx.quadraticCurveTo(-2.5, -3, -6, -5.5);
      ctx.closePath();
      ctx.fill();
      ctx.strokeStyle = '#473620';
      ctx.lineWidth = 1.6;
      ctx.beginPath();
      ctx.moveTo(0, -6.5);
      ctx.lineTo(0, -11);
      ctx.stroke();
      // Specular gleam
      ctx.fillStyle = 'rgba(255, 244, 210, 0.65)';
      ctx.beginPath();
      ctx.ellipse(-4, -0.5, 2.6, 1.4, -0.4, 0, TAU);
      ctx.fill();
    } else if (type === 'osmanthus') {
      // Golden sweet osmanthus sprig (桂花枝)
      ctx.strokeStyle = '#62482c';
      ctx.lineWidth = 1.7;
      ctx.beginPath();
      ctx.moveTo(-6, 10);
      ctx.quadraticCurveTo(0, 0, 4, -10);
      ctx.stroke();
      // Pair of jade leaves
      ctx.fillStyle = '#4f8652';
      ctx.beginPath();
      ctx.ellipse(-6, 2, 5.5, 2.5, -0.65, 0, TAU);
      ctx.ellipse(6, 1, 5.5, 2.5, 0.55, 0, TAU);
      ctx.fill();
      // Golden clusters of tiny 4-petal osmanthus blossoms
      const clusters = [
        [-2, -4], [4, -6], [0, -10], [6, -2], [-4, -8]
      ];
      clusters.forEach(([cx, cy], idx) => {
        const pulse = 1 + Math.sin((time || 0) * 5 + idx) * 0.08;
        ctx.fillStyle = idx % 2 === 0 ? '#ffd54f' : '#f6b83b';
        for (let p = 0; p < 4; p++) {
          const a = (p / 4) * TAU + 0.4;
          ctx.beginPath();
          ctx.arc(cx + Math.cos(a) * 2.4 * pulse, cy + Math.sin(a) * 2.4 * pulse, 2.0, 0, TAU);
          ctx.fill();
        }
      });
    } else if (type === 'scroll') {
      // Rare Poetry Scroll tied with vermilion silk ribbon (诗卷)
      ctx.rotate(-0.22);
      ctx.fillStyle = '#f6ead0';
      ctx.strokeStyle = '#8b6d42';
      ctx.lineWidth = 1.2;
      ctx.beginPath();
      ctx.roundRect(-5.5, -14, 11, 26, 3.5);
      ctx.fill();
      ctx.stroke();
      // Jade roller ends
      ctx.fillStyle = '#4c8e7a';
      ctx.fillRect(-6.5, -15, 13, 3);
      ctx.fillRect(-6.5, 10, 13, 3);
      // Vermilion silk ribbon & knot
      ctx.fillStyle = '#c83c28';
      ctx.fillRect(-6, -2.5, 12, 4);
      ctx.beginPath();
      ctx.arc(0, -0.5, 2.6, 0, TAU);
      ctx.fillStyle = '#e8b658';
      ctx.fill();
    }

    ctx.restore();
  }

  global.ZheguItems = {
    CATALOG: ITEM_CATALOG,
    drawTreasureIcon
  };

  class WorldRenderer {
    constructor() {
      this.fromPalette = PALETTES.morning;
      this.toPalette = PALETTES.morning;
      this.paletteT = 1;
      this.currentTheme = 'morning';

      // Stars & Ambient Motes
      this.stars = Array.from({ length: 72 }, (_, i) => ({
        x: hash(i * 3.1),
        y: hash(i * 7.3) * 0.52,
        r: 0.7 + hash(i * 11.7) * 1.5,
        phase: hash(i * 19.3) * TAU
      }));

      this.clouds = Array.from({ length: 7 }, (_, i) => ({
        x: hash(i * 5.7),
        y: 0.08 + hash(i * 9.1) * 0.24,
        scale: 0.7 + hash(i * 13.3) * 0.9,
        speed: 0.004 + hash(i * 17.9) * 0.005
      }));

      // Floating petals / dandelion seeds / fireflies
      this.ambientMotes = Array.from({ length: 34 }, (_, i) => ({
        x: hash(i * 23.1) * 1800,
        y: 0.2 + hash(i * 29.7) * 0.65,
        size: 2.2 + hash(i * 31.3) * 3.2,
        phase: hash(i * 37.9) * TAU,
        speedX: 14 + hash(i * 41.1) * 24,
        kind: i % 3 === 0 ? 'petal' : 'seed'
      }));

      // Butterflies perched/fluttering near road that scatter on bell ring!
      this.butterflies = Array.from({ length: 6 }, (_, i) => ({
        worldX: 420 + i * 540,
        offsetY: -22 - hash(i * 13) * 48,
        vy: 0,
        vx: 0,
        scared: 0,
        color: i % 2 === 0 ? '#f6d26b' : '#f7f1e3',
        phase: hash(i * 19) * TAU
      }));

      // Dynamic particles (dust puffs, water splashes, fallen leaves, golden pickup sparkles)
      this.particles = [];
      this.lastSplashPuddleId = -1;

      // Playable Obstacles & Collectible Mountain Treasures
      this.obstacles = [];
      this.collectibles = [];
      this.flyingLoot = [];
      this.floatingTexts = [];
      this.nextObstacleX = 680;
      this.nextCollectibleX = 360;
      this.entitySeq = 1;
    }

    /** Ensure obstacles and collectible treasures stay richly populated ahead of cyclist */
    ensureCourseAhead(worldX, width, isFlying) {
      const horizon = worldX + width + 420;
      const itemTypes = ['shoot', 'plum', 'persimmon', 'osmanthus', 'scroll'];

      while (this.nextObstacleX < horizon) {
        const wx = this.nextObstacleX;
        const kinds = ['rock', 'log', 'stump'];
        const kind = kinds[Math.floor(Math.random() * kinds.length)];
        const dims = kind === 'rock'
          ? { w: 46, h: 30 }
          : (kind === 'log' ? { w: 54, h: 25 } : { w: 38, h: 34 });

        this.obstacles.push({
          id: this.entitySeq++,
          worldX: wx,
          kind,
          w: dims.w,
          h: dims.h,
          hit: false,
          cleared: false,
          wobble: 0
        });

        // 72% chance to float a tempting mountain treasure right along the jump arc above the obstacle!
        if (Math.random() < 0.72) {
          const r = Math.random();
          const type = r > 0.86 ? 'scroll' : itemTypes[Math.floor(Math.random() * 4)];
          this.collectibles.push({
            id: this.entitySeq++,
            worldX: wx + (Math.random() - 0.5) * 26,
            heightAboveRoad: 98 + Math.random() * 30,
            type,
            collected: false,
            phase: Math.random() * TAU
          });
        }

        this.nextObstacleX += 560 + Math.random() * 340;
      }

      // Additional scenic road-level, low-hop, OR high-sky cloud treasures when flying!
      while (this.nextCollectibleX < horizon) {
        const wx = this.nextCollectibleX;
        const nearObstacle = this.obstacles.some((o) => Math.abs(o.worldX - wx) < 130);
        if (!nearObstacle || isFlying) {
          const r = Math.random();
          const type = r > (isFlying ? 0.76 : 0.9) ? 'scroll' : itemTypes[Math.floor(Math.random() * 4)];
          let heightAboveRoad;
          if (isFlying && Math.random() < 0.68) {
            heightAboveRoad = 185 + Math.random() * 140;
          } else {
            const isHigh = Math.random() < 0.45;
            heightAboveRoad = isHigh ? 105 + Math.random() * 34 : 42 + Math.random() * 18;
          }
          this.collectibles.push({
            id: this.entitySeq++,
            worldX: wx,
            heightAboveRoad,
            type,
            collected: false,
            phase: Math.random() * TAU
          });
        }
        this.nextCollectibleX += isFlying ? (210 + Math.random() * 150) : (270 + Math.random() * 210);
      }

      // Prune entities far behind camera
      const cullX = worldX - width * 0.85;
      this.obstacles = this.obstacles.filter((o) => o.worldX > cullX);
      this.collectibles = this.collectibles.filter((c) => !c.collected && c.worldX > cullX);
    }

    spawnCloudWisp(worldX, y) {
      this.particles.push({
        kind: 'wisp',
        worldX,
        y: y + (Math.random() - 0.5) * 14,
        vx: -45 - Math.random() * 35,
        vy: (Math.random() - 0.5) * 10,
        size: 6 + Math.random() * 7,
        life: 0.72,
        maxLife: 0.72
      });
    }

    spawnSparkles(worldX, y, color, count) {
      for (let i = 0; i < count; i++) {
        const a = (i / count) * TAU + Math.random() * 0.4;
        const spd = 45 + Math.random() * 85;
        this.particles.push({
          kind: 'sparkle',
          worldX,
          y,
          vx: Math.cos(a) * spd,
          vy: Math.sin(a) * spd - 20,
          size: 2.4 + Math.random() * 2.6,
          color: color || '#ffe28a',
          life: 0.48 + Math.random() * 0.28,
          maxLife: 0.76
        });
      }
    }

    spawnFloatingText(screenX, screenY, text, color) {
      this.floatingTexts.push({
        x: screenX,
        y: screenY,
        vy: -44,
        text,
        color: color || '#b8422b',
        life: 1.05,
        maxLife: 1.05
      });
    }

    launchLootToBasket(startScreenX, startScreenY, type, onLand) {
      this.flyingLoot.push({
        type,
        startX: startScreenX,
        startY: startScreenY,
        t: 0,
        duration: 0.56,
        onLand
      });
    }

    setTheme(name) {
      if (!PALETTES[name] || name === this.currentTheme) return;
      this.fromPalette = this._snapshotPalette();
      this.toPalette = PALETTES[name];
      this.paletteT = 0;
      this.currentTheme = name;
    }

    _snapshotPalette() {
      const t = this.paletteT;
      const snap = {};
      for (const k of Object.keys(this.fromPalette)) {
        const a = this.fromPalette[k];
        const b = this.toPalette[k];
        if (Array.isArray(a)) {
          snap[k] = [lerp(a[0], b[0], t), lerp(a[1], b[1], t), lerp(a[2], b[2], t)];
        } else {
          snap[k] = lerp(a, b, t);
        }
      }
      return snap;
    }

    getPaletteMetrics() {
      const t = this.paletteT;
      return {
        nightFactor: lerp(this.fromPalette.nightFactor, this.toPalette.nightFactor, t),
        duskFactor: lerp(this.fromPalette.duskFactor, this.toPalette.duskFactor, t)
      };
    }

    /**
     * Smooth continuous procedural terrain heightfield (in screen-space Y offset from baseline)
     * Negative values = higher elevation (uphill), Positive = valley (downhill)
     */
    getRoadOffset(worldX) {
      return (
        Math.sin(worldX * 0.00145) * 34 +
        Math.sin(worldX * 0.0033 + 1.2) * 16 +
        Math.cos(worldX * 0.00068 - 0.5) * 24
      );
    }

    getRoadY(worldX, height) {
      return height * 0.77 + this.getRoadOffset(worldX);
    }

    getRoadSlope(worldX) {
      const eps = 4;
      return (this.getRoadOffset(worldX + eps) - this.getRoadOffset(worldX - eps)) / (2 * eps);
    }

    /** Puddle locations spaced cleanly along worldX */
    getPuddleAt(worldX) {
      const stride = 1150;
      const idx = Math.floor(worldX / stride);
      if (idx < 0) return null;
      const r = hash(idx * 43.7 + 9.2);
      if (r < 0.35) return null;
      const center = idx * stride + 340 + r * 480;
      const halfW = 38 + hash(idx * 17.1) * 26;
      return { id: idx, center, halfW };
    }

    getLandmarkByIndex(idx) {
      return LANDMARKS[idx % LANDMARKS.length];
    }

    scatterButterflies(bikeWorldX) {
      this.butterflies.forEach((b) => {
        if (Math.abs(b.worldX - bikeWorldX) < 520) {
          b.scared = 1.6;
          b.vy = -55 - Math.random() * 45;
          b.vx = 45 + Math.random() * 55;
        }
      });
    }

    spawnDust(worldX, y, count, speed) {
      for (let i = 0; i < count; i++) {
        this.particles.push({
          kind: 'dust',
          worldX: worldX + (Math.random() - 0.5) * 14,
          y: y - Math.random() * 4,
          vx: -speed * 0.25 - Math.random() * 45,
          vy: -14 - Math.random() * 34,
          size: 3.5 + Math.random() * 5.5,
          life: 0.55 + Math.random() * 0.4,
          maxLife: 0.95
        });
      }
    }

    spawnSplash(worldX, y, speed) {
      const count = 14;
      for (let i = 0; i < count; i++) {
        this.particles.push({
          kind: 'splash',
          worldX: worldX + (Math.random() - 0.5) * 18,
          y: y - 2,
          vx: (Math.random() - 0.35) * 90 - speed * 0.14,
          vy: -65 - Math.random() * 115,
          size: 2.2 + Math.random() * 3.0,
          life: 0.5 + Math.random() * 0.35,
          maxLife: 0.85
        });
      }
    }

    update(dt, state, width) {
      if (this.paletteT < 1) {
        this.paletteT = Math.min(1, this.paletteT + dt * 1.15);
      }

      // Clouds drift lazily
      this.clouds.forEach((c) => {
        c.x -= (c.speed + state.speed * 0.000018) * dt;
        if (c.x < -0.25) c.x = 1.25;
      });

      // Ambient motes (petals / seeds / fireflies)
      this.ambientMotes.forEach((m) => {
        m.x -= (m.speedX + state.speed * 0.36) * dt;
        if (m.x < -40) m.x = width + 40 + Math.random() * 160;
      });

      // Butterflies recycle ahead of cyclist
      this.butterflies.forEach((b) => {
        if (b.scared > 0) {
          b.scared = Math.max(0, b.scared - dt);
          b.worldX += b.vx * dt;
          b.offsetY += b.vy * dt;
          b.vy += 32 * dt;
        } else {
          b.worldX += Math.sin(state.time * 1.8 + b.phase) * 16 * dt;
          b.offsetY += (Math.sin(state.time * 3.4 + b.phase) * 18 - (b.offsetY + 42) * 0.3) * dt;
        }
        if (b.worldX < state.worldX - width * 0.55) {
          b.worldX = state.worldX + width * 0.85 + Math.random() * 480;
          b.offsetY = -28 - Math.random() * 48;
          b.scared = 0;
          b.vx = 0;
          b.vy = 0;
        }
      });

      // Update dynamic particles
      for (let i = this.particles.length - 1; i >= 0; i--) {
        const p = this.particles[i];
        p.worldX += p.vx * dt;
        p.y += p.vy * dt;
        if (p.kind === 'splash') {
          p.vy += 340 * dt;
        } else if (p.kind === 'dust') {
          p.vx *= 0.95;
          p.vy *= 0.96;
          p.size += dt * 7;
        } else if (p.kind === 'sparkle') {
          p.vx *= 0.92;
          p.vy *= 0.92;
        } else if (p.kind === 'wisp') {
          p.size += dt * 9;
        }
        p.life -= dt;
        if (p.life <= 0) this.particles.splice(i, 1);
      }

      // Decay obstacle hit wobble
      this.obstacles.forEach((o) => {
        if (o.wobble > 0) o.wobble = Math.max(0, o.wobble - dt * 2.5);
      });

      // Update floating score/vault texts
      for (let i = this.floatingTexts.length - 1; i >= 0; i--) {
        const ft = this.floatingTexts[i];
        ft.y += ft.vy * dt;
        ft.vy *= 0.95;
        ft.life -= dt;
        if (ft.life <= 0) this.floatingTexts.splice(i, 1);
      }

      // Advance flying loot arcs toward the live bicycle front basket!
      for (let i = this.flyingLoot.length - 1; i >= 0; i--) {
        const fl = this.flyingLoot[i];
        fl.t += dt / fl.duration;
        if (fl.t >= 1) {
          if (fl.onLand) fl.onLand(fl.type);
          this.flyingLoot.splice(i, 1);
        }
      }
    }

    drawBackground(ctx, width, height, state) {
      const t = this.paletteT;
      const pA = this.fromPalette;
      const pB = this.toPalette;
      const nightFactor = lerp(pA.nightFactor, pB.nightFactor, t);
      const starAlpha = lerp(pA.starAlpha, pB.starAlpha, t);
      const mistAlpha = lerp(pA.mistAlpha, pB.mistAlpha, t);

      // === 1. PAINTERLY SKY GRADIENT ===
      const skyGrad = ctx.createLinearGradient(0, 0, 0, height * 0.82);
      skyGrad.addColorStop(0, lerpRGB(pA.skyTop, pB.skyTop, t));
      skyGrad.addColorStop(0.55, lerpRGB(pA.skyMid, pB.skyMid, t));
      skyGrad.addColorStop(1, lerpRGB(pA.skyBot, pB.skyBot, t));
      ctx.fillStyle = skyGrad;
      ctx.fillRect(0, 0, width, height);

      // Twinkling stars at dusk / night
      if (starAlpha > 0.02) {
        ctx.save();
        this.stars.forEach((s) => {
          const twinkle = 0.45 + 0.55 * Math.sin(state.time * 2.4 + s.phase);
          ctx.fillStyle = `rgba(255, 250, 230, ${starAlpha * twinkle * 0.9})`;
          ctx.beginPath();
          ctx.arc(s.x * width, s.y * height, s.r, 0, TAU);
          ctx.fill();
        });
        ctx.restore();
      }

      // === 2. SUN OR CRESCENT MOON ===
      const celX = width * 0.74;
      const celY = height * (0.2 + nightFactor * 0.02 + lerp(pA.duskFactor, pB.duskFactor, t) * 0.16);
      const glowR = Math.min(width, height) * 0.24;
      const celGlow = ctx.createRadialGradient(celX, celY, 10, celX, celY, glowR);
      celGlow.addColorStop(0, lerpRGBA(pA.celestialGlow, pB.celestialGlow, t, 0.58));
      celGlow.addColorStop(0.45, lerpRGBA(pA.celestialGlow, pB.celestialGlow, t, 0.18));
      celGlow.addColorStop(1, lerpRGBA(pA.celestialGlow, pB.celestialGlow, t, 0));
      ctx.fillStyle = celGlow;
      ctx.beginPath();
      ctx.arc(celX, celY, glowR, 0, TAU);
      ctx.fill();

      // Sun disc / True geometric Crescent Moon (no dark eclipse artifact!)
      const discR = Math.max(24, Math.min(width, height) * 0.044);
      ctx.save();
      ctx.fillStyle = lerpRGB(pA.celestial, pB.celestial, t);
      if (nightFactor > 0.55) {
        // Draw crisp glowing sickle crescent using outer arc + concave inner curve
        ctx.translate(celX, celY);
        ctx.rotate(-0.34);
        const phase = Math.min(1, (nightFactor - 0.55) / 0.45);
        const curveX = lerp(discR * 0.9, -discR * 0.62, phase);
        ctx.beginPath();
        ctx.arc(0, 0, discR, Math.PI * 0.5, Math.PI * 1.5, false);
        ctx.bezierCurveTo(
          curveX, -discR * 0.56,
          curveX, discR * 0.56,
          0, discR
        );
        ctx.closePath();
        ctx.fill();
      } else {
        ctx.beginPath();
        ctx.arc(celX, celY, discR, 0, TAU);
        ctx.fill();
      }
      ctx.restore();

      // Subtle diagonal morning/afternoon sunbeams
      if (nightFactor < 0.4) {
        ctx.save();
        const beamAlpha = (1 - nightFactor * 2.4) * 0.08;
        ctx.fillStyle = `rgba(255, 246, 214, ${beamAlpha})`;
        for (let i = 0; i < 3; i++) {
          const bx = celX - 180 - i * 190 + Math.sin(state.time * 0.25 + i) * 20;
          ctx.beginPath();
          ctx.moveTo(celX, celY);
          ctx.lineTo(bx - 120, height);
          ctx.lineTo(bx + 70, height);
          ctx.closePath();
          ctx.fill();
        }
        ctx.restore();
      }

      // === 3. SOFT PAINTED CLOUDS ===
      ctx.save();
      const cloudCol = lerpRGBA(pA.cloud, pB.cloud, t, 0.72 - nightFactor * 0.35);
      this.clouds.forEach((c) => {
        const cx = c.x * width;
        const cy = c.y * height;
        const sc = c.scale * Math.min(1.15, width / 1100);
        ctx.fillStyle = cloudCol;
        ctx.beginPath();
        ctx.ellipse(cx, cy, 78 * sc, 18 * sc, 0, 0, TAU);
        ctx.ellipse(cx - 32 * sc, cy - 8 * sc, 42 * sc, 16 * sc, 0, 0, TAU);
        ctx.ellipse(cx + 28 * sc, cy - 10 * sc, 46 * sc, 17 * sc, 0, 0, TAU);
        ctx.fill();
      });
      ctx.restore();

      // === 4. SONG-STYLE CELADON DISTANT MOUNTAINS (青绿远山) ===
      this._drawMountainLayer(
        ctx, width, height,
        state.worldX * 0.06,
        height * 0.58,
        105,
        0.0024,
        lerpRGB(pA.farMtn, pB.farMtn, t),
        lerpRGBA(pA.mist, pB.mist, t, mistAlpha * 0.9)
      );

      // Soft valley mist ribbon between mountain ranges
      if (mistAlpha > 0.05) {
        const mistGrad = ctx.createLinearGradient(0, height * 0.48, 0, height * 0.72);
        mistGrad.addColorStop(0, lerpRGBA(pA.mist, pB.mist, t, 0));
        mistGrad.addColorStop(0.5, lerpRGBA(pA.mist, pB.mist, t, mistAlpha));
        mistGrad.addColorStop(1, lerpRGBA(pA.mist, pB.mist, t, 0));
        ctx.fillStyle = mistGrad;
        ctx.fillRect(0, height * 0.48, width, height * 0.24);
      }

      // === 5. MIDGROUND TEA TERRACES & HUIZHOU COTTAGES ===
      this._drawMountainLayer(
        ctx, width, height,
        state.worldX * 0.16,
        height * 0.65,
        66,
        0.0036,
        lerpRGB(pA.midMtn, pB.midMtn, t),
        lerpRGBA(pA.mist, pB.mist, t, mistAlpha * 0.55)
      );
      this._drawDistantVillages(ctx, width, height, state.worldX * 0.16, nightFactor);

      // === 6. NEAR ROLLING GREEN HILLS & TERRACE LINES ===
      this._drawNearHills(ctx, width, height, state.worldX * 0.34, lerpRGB(pA.nearHill, pB.nearHill, t));

      // === 7. LAYERED SWAYING BAMBOO GROVES & PEACH TREES ===
      this._drawBambooLayer(
        ctx, width, height, state.worldX * 0.55, state.time,
        lerpRGB(pA.bambooBack, pB.bambooBack, t), 0.78, 170, 0.72
      );
      this._drawRoadsideTreesAndProps(ctx, width, height, state, nightFactor);
      this._drawBambooLayer(
        ctx, width, height, state.worldX * 0.82, state.time,
        lerpRGB(pA.bambooFront, pB.bambooFront, t), 0.95, 250, 1.0
      );

      // === 8. UNDULATING COUNTRY ROAD, PUDDLES & ROADBED ===
      this._drawRoad(ctx, width, height, state, pA, pB, t, nightFactor);

      // === 8B. PLAYABLE SCENIC OBSTACLES & FLOATING MOUNTAIN COLLECTIBLES ===
      this._drawObstacles(ctx, width, height, state, nightFactor);
      this._drawCollectibles(ctx, width, height, state, nightFactor);

      // === 9. BUTTERFLIES (DAY) ===
      if (nightFactor < 0.55) {
        this._drawButterflies(ctx, width, height, state, 1 - nightFactor * 1.7);
      }
    }

    _drawObstacles(ctx, width, height, state, nightFactor) {
      this.obstacles.forEach((o) => {
        const sx = state.bikeScreenX + (o.worldX - state.worldX);
        if (sx < -90 || sx > width + 90) return;
        const ry = this.getRoadY(o.worldX, height) + 5;
        const slope = this.getRoadSlope(o.worldX);
        const shake = o.wobble > 0 ? Math.sin(o.wobble * 36) * 4 * o.wobble : 0;

        ctx.save();
        ctx.translate(sx + shake, ry);
        ctx.rotate(Math.atan(slope));

        // Ground shadow under obstacle
        ctx.fillStyle = nightFactor > 0.5 ? 'rgba(6, 12, 18, 0.5)' : 'rgba(54, 42, 28, 0.28)';
        ctx.beginPath();
        ctx.ellipse(0, 3, o.w * 0.58, 5.2, 0, 0, TAU);
        ctx.fill();

        if (o.kind === 'rock') {
          // Mossy River-Worn Roadside Boulder (青苔路石)
          ctx.beginPath();
          ctx.moveTo(-22, 3);
          ctx.quadraticCurveTo(-24, -18, -8, -26);
          ctx.quadraticCurveTo(8, -32, 19, -18);
          ctx.quadraticCurveTo(25, -6, 22, 3);
          ctx.closePath();
          const rg = ctx.createLinearGradient(-12, -30, 14, 4);
          rg.addColorStop(0, nightFactor > 0.5 ? '#66757e' : '#9b968a');
          rg.addColorStop(0.6, nightFactor > 0.5 ? '#48545c' : '#767166');
          rg.addColorStop(1, nightFactor > 0.5 ? '#2f383e' : '#524e46');
          ctx.fillStyle = rg;
          ctx.fill();
          ctx.strokeStyle = 'rgba(38, 34, 28, 0.55)';
          ctx.lineWidth = 1.3;
          ctx.stroke();

          // Lush moss cap + tiny fern sprout
          ctx.beginPath();
          ctx.moveTo(-15, -16);
          ctx.quadraticCurveTo(-4, -30, 12, -22);
          ctx.quadraticCurveTo(16, -15, 7, -13);
          ctx.quadraticCurveTo(-4, -17, -15, -16);
          ctx.closePath();
          ctx.fillStyle = nightFactor > 0.5 ? '#3b6a4e' : '#6ca252';
          ctx.fill();
        } else if (o.kind === 'log') {
          // Fallen Mossy Bamboo Trunk (横倒竹节)
          ctx.beginPath();
          ctx.roundRect(-26, -21, 52, 23, 10);
          const lg = ctx.createLinearGradient(0, -21, 0, 3);
          lg.addColorStop(0, nightFactor > 0.5 ? '#4c7552' : '#7ea856');
          lg.addColorStop(0.5, nightFactor > 0.5 ? '#35543c' : '#58823c');
          lg.addColorStop(1, nightFactor > 0.5 ? '#213626' : '#3a5928');
          ctx.fillStyle = lg;
          ctx.fill();
          ctx.strokeStyle = 'rgba(30, 44, 22, 0.65)';
          ctx.lineWidth = 1.2;
          ctx.stroke();

          // Bamboo internode rings
          ctx.strokeStyle = 'rgba(224, 234, 174, 0.55)';
          ctx.lineWidth = 1.6;
          [-8, 10].forEach((nx) => {
            ctx.beginPath();
            ctx.moveTo(nx, -20);
            ctx.lineTo(nx, 1);
            ctx.stroke();
          });

          // Hollow cut bamboo cross-section facing viewer on left end
          ctx.beginPath();
          ctx.ellipse(-20, -9.5, 6.5, 10.5, 0, 0, TAU);
          ctx.fillStyle = '#dec996';
          ctx.fill();
          ctx.strokeStyle = '#4e6632';
          ctx.lineWidth = 1.4;
          ctx.stroke();
          ctx.beginPath();
          ctx.ellipse(-20, -9.5, 3.2, 5.4, 0, 0, TAU);
          ctx.fillStyle = '#5c4b2e';
          ctx.fill();

          // Sprouting twig & leaf on top
          ctx.strokeStyle = '#4e7836';
          ctx.lineWidth = 1.5;
          ctx.beginPath();
          ctx.moveTo(12, -20);
          ctx.quadraticCurveTo(16, -29, 22, -31);
          ctx.stroke();
          ctx.fillStyle = '#73a84f';
          ctx.beginPath();
          ctx.ellipse(24, -31, 6, 2.4, -0.3, 0, TAU);
          ctx.fill();
        } else {
          // Weathered Country Timber Stump + Red-Capped Mountain Mushrooms (山野木桩)
          ctx.beginPath();
          ctx.moveTo(-18, 3);
          ctx.lineTo(-14, -28);
          ctx.lineTo(14, -28);
          ctx.lineTo(19, 3);
          ctx.closePath();
          const wg = ctx.createLinearGradient(-16, 0, 16, 0);
          wg.addColorStop(0, nightFactor > 0.5 ? '#4c3c30' : '#7e5a3c');
          wg.addColorStop(0.55, nightFactor > 0.5 ? '#3a2d24' : '#65442b');
          wg.addColorStop(1, nightFactor > 0.5 ? '#261d17' : '#4a301d');
          ctx.fillStyle = wg;
          ctx.fill();
          ctx.strokeStyle = 'rgba(42, 26, 14, 0.6)';
          ctx.lineWidth = 1.2;
          ctx.stroke();

          // Cut stump top rings
          ctx.beginPath();
          ctx.ellipse(0, -28, 14, 4.4, 0, 0, TAU);
          ctx.fillStyle = nightFactor > 0.5 ? '#8e7c64' : '#d5bc8f';
          ctx.fill();
          ctx.strokeStyle = '#6c4d32';
          ctx.lineWidth = 1.1;
          ctx.stroke();

          // Cute little red-capped mountain mushroom beside stump!
          ctx.fillStyle = '#f2e6cf';
          ctx.fillRect(11, -13, 3.6, 11);
          ctx.beginPath();
          ctx.arc(12.8, -12, 7.2, Math.PI, 0);
          ctx.closePath();
          ctx.fillStyle = '#cf4d34';
          ctx.fill();
          ctx.fillStyle = '#fbf4e4';
          ctx.beginPath();
          ctx.arc(10.5, -15, 1.3, 0, TAU);
          ctx.arc(15, -14.5, 1.1, 0, TAU);
          ctx.fill();
        }

        ctx.restore();
      });
    }

    _drawCollectibles(ctx, width, height, state, nightFactor) {
      this.collectibles.forEach((c) => {
        if (c.collected) return;
        const sx = state.bikeScreenX + (c.worldX - state.worldX);
        if (sx < -60 || sx > width + 60) return;

        const bob = Math.sin(state.time * 4.2 + c.phase) * 5.5;
        const sy = this.getRoadY(c.worldX, height) - c.heightAboveRoad + bob;
        const meta = ITEM_CATALOG[c.type] || ITEM_CATALOG.shoot;

        ctx.save();
        ctx.translate(sx, sy);

        // Luminous aura ring so collectibles pop crisply across morning/afternoon/dusk/night!
        const auraR = meta.rare ? 26 : 21;
        const grad = ctx.createRadialGradient(0, 0, 4, 0, 0, auraR);
        grad.addColorStop(0, meta.glow);
        grad.addColorStop(0.55, meta.rare ? 'rgba(255, 224, 130, 0.24)' : 'rgba(255, 248, 224, 0.16)');
        grad.addColorStop(1, 'rgba(255, 248, 224, 0)');
        ctx.fillStyle = grad;
        ctx.beginPath();
        ctx.arc(0, 0, auraR, 0, TAU);
        ctx.fill();

        // Subtle orbiting sparkle mote
        const orbA = state.time * 2.8 + c.phase;
        ctx.fillStyle = nightFactor > 0.4 ? '#fff6c8' : 'rgba(255, 250, 228, 0.9)';
        ctx.beginPath();
        ctx.arc(Math.cos(orbA) * 14, Math.sin(orbA) * 11, meta.rare ? 2.1 : 1.5, 0, TAU);
        ctx.fill();

        // Draw the actual hand-painted mountain treasure!
        drawTreasureIcon(ctx, c.type, meta.rare ? 1.14 : 1.05, state.time);
        ctx.restore();
      });
    }

    _drawMountainLayer(ctx, width, height, scrollX, baseY, amp, freq, fillCol, mistFadeCol) {
      ctx.save();
      ctx.beginPath();
      ctx.moveTo(0, height);
      for (let sx = 0; sx <= width + 24; sx += 24) {
        const wx = sx + scrollX;
        const h =
          Math.sin(wx * freq) * amp * 0.6 +
          Math.sin(wx * freq * 2.15 + 1.4) * amp * 0.28 +
          Math.cos(wx * freq * 0.48 - 0.8) * amp * 0.35;
        ctx.lineTo(sx, baseY - Math.abs(h));
      }
      ctx.lineTo(width, height);
      ctx.closePath();

      const grad = ctx.createLinearGradient(0, baseY - amp, 0, baseY + 120);
      grad.addColorStop(0, fillCol);
      grad.addColorStop(1, mistFadeCol);
      ctx.fillStyle = grad;
      ctx.fill();
      ctx.restore();
    }

    _drawDistantVillages(ctx, width, height, scrollX, nightFactor) {
      const stride = 760;
      const startIdx = Math.floor(scrollX / stride) - 1;
      const endIdx = startIdx + Math.ceil(width / stride) + 3;

      for (let idx = startIdx; idx <= endIdx; idx++) {
        const r = hash(idx * 29.3);
        if (r < 0.38) continue;
        const wx = idx * stride + r * 320;
        const sx = wx - scrollX;
        const ridgeH =
          Math.sin(wx * 0.0036) * 66 * 0.6 +
          Math.sin(wx * 0.0036 * 2.15 + 1.4) * 66 * 0.28 +
          Math.cos(wx * 0.0036 * 0.48 - 0.8) * 66 * 0.35;
        const baseY = height * 0.65 - Math.abs(ridgeH) + 32;

        ctx.save();
        ctx.translate(sx, baseY);

        if (r > 0.74) {
          // Tiny Song-style mountain pavilion (山亭)
          ctx.fillStyle = nightFactor > 0.5 ? '#203242' : '#4f645e';
          // Double upturned eaves
          ctx.beginPath();
          ctx.moveTo(-18, -14);
          ctx.quadraticCurveTo(0, -24, 18, -14);
          ctx.lineTo(13, -10);
          ctx.lineTo(-13, -10);
          ctx.closePath();
          ctx.fill();
          ctx.fillRect(-10, -10, 2.5, 11);
          ctx.fillRect(7.5, -10, 2.5, 11);
          // Warm pavilion lantern glow at night
          if (nightFactor > 0.35) {
            ctx.fillStyle = `rgba(255, 212, 128, ${nightFactor * 0.85})`;
            ctx.beginPath();
            ctx.arc(0, -6, 2.8, 0, TAU);
            ctx.fill();
          }
        } else {
          // Cluster of white-wall grey-tile Huizhou cottages (粉墙黛瓦)
          const houses = [
            { x: -16, w: 20, h: 13 },
            { x: 2,   w: 24, h: 16 },
            { x: 23,  w: 17, h: 11 }
          ];
          houses.forEach((h) => {
            ctx.fillStyle = nightFactor > 0.5 ? '#354858' : '#efe7d6';
            ctx.fillRect(h.x, -h.h, h.w, h.h);
            // Dark sloped roof
            ctx.fillStyle = nightFactor > 0.5 ? '#1c2834' : '#4b5254';
            ctx.beginPath();
            ctx.moveTo(h.x - 3, -h.h + 1);
            ctx.lineTo(h.x + h.w * 0.5, -h.h - 7);
            ctx.lineTo(h.x + h.w + 3, -h.h + 1);
            ctx.closePath();
            ctx.fill();
            // Warm lit cottage windows at dusk/night!
            if (nightFactor > 0.25) {
              ctx.fillStyle = `rgba(255, 208, 112, ${Math.min(1, nightFactor * 1.1)})`;
              ctx.fillRect(h.x + h.w * 0.36, -h.h * 0.58, 4, 4.5);
            }
          });
        }
        ctx.restore();
      }
    }

    _drawNearHills(ctx, width, height, scrollX, fillCol) {
      ctx.save();
      ctx.beginPath();
      ctx.moveTo(0, height);
      for (let sx = 0; sx <= width + 20; sx += 20) {
        const wx = sx + scrollX;
        const y = height * 0.72 + Math.sin(wx * 0.0028) * 28 + Math.cos(wx * 0.0062) * 11;
        ctx.lineTo(sx, y);
      }
      ctx.lineTo(width, height);
      ctx.closePath();
      ctx.fillStyle = fillCol;
      ctx.fill();

      // Delicate terraced tea-field contour strokes
      ctx.strokeStyle = 'rgba(240, 244, 214, 0.14)';
      ctx.lineWidth = 1.4;
      for (let row = 1; row <= 3; row++) {
        ctx.beginPath();
        for (let sx = 0; sx <= width + 24; sx += 24) {
          const wx = sx + scrollX;
          const y = height * 0.72 + row * 16 + Math.sin(wx * 0.0028 + row * 0.25) * 24;
          if (sx === 0) ctx.moveTo(sx, y);
          else ctx.lineTo(sx, y);
        }
        ctx.stroke();
      }
      ctx.restore();
    }

    _drawBambooLayer(ctx, width, height, scrollX, time, col, alpha, stride, scale) {
      const startIdx = Math.floor(scrollX / stride) - 1;
      const endIdx = startIdx + Math.ceil(width / stride) + 2;

      ctx.save();
      ctx.globalAlpha = alpha;
      for (let idx = startIdx; idx <= endIdx; idx++) {
        const r = hash(idx * 17.3 + scale * 13);
        if (r < 0.28) continue;
        const baseX = idx * stride + r * stride * 0.7 - scrollX;
        const baseY = height * 0.8;
        const stalks = 2 + Math.floor(hash(idx * 31.1) * 3);

        for (let s = 0; s < stalks; s++) {
          const ox = baseX + (s - stalks * 0.5) * 15 * scale;
          const stalkH = (165 + hash(idx * 11 + s * 7) * 155) * scale;
          const lean = (hash(idx * 23 + s * 3) - 0.5) * 28 + Math.sin(time * 1.6 + idx + s) * 7;
          const topX = ox + lean;
          const topY = baseY - stalkH;

          // Bamboo culm
          ctx.beginPath();
          ctx.moveTo(ox, baseY);
          ctx.quadraticCurveTo(ox + lean * 0.4, baseY - stalkH * 0.52, topX, topY);
          ctx.strokeStyle = col;
          ctx.lineWidth = (3.8 + (s % 2) * 1.4) * scale;
          ctx.stroke();

          // Bamboo leaf clusters along upper half
          const clusters = 4;
          for (let c = 1; c <= clusters; c++) {
            const frac = 0.42 + (c / clusters) * 0.56;
            const lx = lerp(ox, topX, frac);
            const ly = lerp(baseY, topY, frac);
            const dir = (c + s) % 2 === 0 ? 1 : -1;
            const flutter = Math.sin(time * 2.6 + idx + c) * 0.08;

            for (let lf = 0; lf < 3; lf++) {
              ctx.save();
              ctx.translate(lx, ly);
              ctx.rotate(dir * (0.35 + lf * 0.34) + flutter);
              ctx.beginPath();
              ctx.ellipse(12 * scale * dir, 0, 14 * scale, 2.7 * scale, 0, 0, TAU);
              ctx.fillStyle = col;
              ctx.fill();
              ctx.restore();
            }
          }
        }
      }
      ctx.restore();
    }

    /** Roadside milestone stones, glowing stone lanterns, and flowering peach trees */
    _drawRoadsideTreesAndProps(ctx, width, height, state, nightFactor) {
      const worldLeft = state.worldX - state.bikeScreenX - 180;
      const worldRight = worldLeft + width + 360;

      // 1. Stone Lanterns (石灯笼) & Peach Trees every 420px
      const propStride = 420;
      const pStart = Math.floor(worldLeft / propStride);
      const pEnd = Math.ceil(worldRight / propStride);

      for (let i = pStart; i <= pEnd; i++) {
        const r = hash(i * 51.7);
        const wx = i * propStride + r * 180;
        const sx = state.bikeScreenX + (wx - state.worldX);
        const roadY = this.getRoadY(wx, height) - 10;

        if (r > 0.62) {
          // Flowering wild apricot / peach tree
          this._drawBlossomTree(ctx, sx, roadY, 0.8 + (r - 0.62) * 1.1, state.time + i, nightFactor);
        } else if (r < 0.28) {
          // Traditional mossy Stone Lantern (石灯笼)
          this._drawStoneLantern(ctx, sx, roadY + 2, nightFactor, state.time + i);
        }
      }

      // 2. Wooden Poetic Milestone Signposts every 1800px
      const signStride = 1800;
      const sStart = Math.max(1, Math.floor(worldLeft / signStride));
      const sEnd = Math.ceil(worldRight / signStride);

      for (let i = sStart; i <= sEnd; i++) {
        const wx = i * signStride;
        const sx = state.bikeScreenX + (wx - state.worldX);
        const roadY = this.getRoadY(wx, height) - 8;
        const lm = this.getLandmarkByIndex(i - 1);

        ctx.save();
        ctx.translate(sx, roadY);
        // Timber post
        ctx.fillStyle = nightFactor > 0.5 ? '#3b332c' : '#6c4d32';
        ctx.fillRect(-3.5, -56, 7, 58);
        // Wooden plaque
        ctx.fillStyle = nightFactor > 0.5 ? '#463c32' : '#e7d5b2';
        ctx.strokeStyle = nightFactor > 0.5 ? '#26201a' : '#735334';
        ctx.lineWidth = 1.4;
        ctx.beginPath();
        ctx.roundRect(-24, -64, 48, 22, 4);
        ctx.fill();
        ctx.stroke();

        ctx.font = '600 11px "Noto Serif SC", serif';
        ctx.fillStyle = nightFactor > 0.5 ? '#e4d8c0' : '#3a2a1d';
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.fillText(lm.name, 0, -53);
        ctx.restore();
      }
    }

    _drawStoneLantern(ctx, x, y, nightFactor, t) {
      ctx.save();
      ctx.translate(x, y);
      const stone = nightFactor > 0.5 ? '#485258' : '#8a867b';
      const stoneDark = nightFactor > 0.5 ? '#2f363a' : '#635f56';

      // Base pedestal & pillar
      ctx.fillStyle = stoneDark;
      ctx.fillRect(-10, -6, 20, 6);
      ctx.fillStyle = stone;
      ctx.fillRect(-4.5, -28, 9, 22);
      // Firebox chamber
      ctx.fillStyle = stoneDark;
      ctx.fillRect(-8, -42, 16, 14);

      // Warm glowing candle light at dusk/night!
      const glowStrength = Math.max(0, Math.min(1, nightFactor * 1.15 + 0.15));
      if (glowStrength > 0.2) {
        const flicker = 0.88 + Math.sin(t * 7.5) * 0.12;
        const rad = ctx.createRadialGradient(0, -35, 2, 0, -35, 48 * flicker);
        rad.addColorStop(0, `rgba(255, 220, 128, ${0.72 * glowStrength})`);
        rad.addColorStop(0.45, `rgba(255, 184, 88, ${0.22 * glowStrength})`);
        rad.addColorStop(1, 'rgba(255, 184, 88, 0)');
        ctx.fillStyle = rad;
        ctx.beginPath();
        ctx.arc(0, -35, 48 * flicker, 0, TAU);
        ctx.fill();

        ctx.fillStyle = `rgba(255, 232, 156, ${glowStrength})`;
        ctx.fillRect(-4.5, -39, 9, 8);
      } else {
        ctx.fillStyle = '#4e4b45';
        ctx.fillRect(-4.5, -39, 9, 8);
      }

      // Upturned stone pagoda roof cap
      ctx.fillStyle = stone;
      ctx.beginPath();
      ctx.moveTo(-14, -41);
      ctx.quadraticCurveTo(0, -54, 14, -41);
      ctx.closePath();
      ctx.fill();
      ctx.beginPath();
      ctx.arc(0, -51, 2.8, 0, TAU);
      ctx.fill();
      ctx.restore();
    }

    _drawBlossomTree(ctx, x, y, scale, t, nightFactor) {
      ctx.save();
      ctx.translate(x, y);
      ctx.scale(scale, scale);
      const sway = Math.sin(t * 1.4) * 3.5;

      // Gnarled warm trunk & branches
      ctx.strokeStyle = nightFactor > 0.5 ? '#2d2624' : '#5e4434';
      ctx.lineWidth = 7;
      ctx.lineCap = 'round';
      ctx.beginPath();
      ctx.moveTo(0, 4);
      ctx.quadraticCurveTo(-5, -32, 6 + sway * 0.4, -68);
      ctx.stroke();

      ctx.lineWidth = 4;
      ctx.beginPath();
      ctx.moveTo(1, -38);
      ctx.quadraticCurveTo(-18, -54, -26 + sway, -72);
      ctx.moveTo(3, -46);
      ctx.quadraticCurveTo(22, -60, 30 + sway, -76);
      ctx.stroke();

      // Blossom canopy clouds (soft peach-pink)
      const c1 = nightFactor > 0.5 ? 'rgba(138, 108, 128, 0.72)' : 'rgba(246, 184, 178, 0.88)';
      const c2 = nightFactor > 0.5 ? 'rgba(166, 134, 152, 0.65)' : 'rgba(252, 214, 206, 0.9)';
      const puffs = [
        [-22, -74, 22, c1],
        [4, -84, 26, c2],
        [28, -76, 20, c1],
        [-6, -66, 18, c2],
        [16, -64, 17, c1]
      ];
      puffs.forEach(([px, py, r, col]) => {
        ctx.fillStyle = col;
        ctx.beginPath();
        ctx.arc(px + sway, py, r, 0, TAU);
        ctx.fill();
      });
      ctx.restore();
    }

    _drawRoad(ctx, width, height, state, pA, pB, t, nightFactor) {
      const roadTopCol = lerpRGB(pA.roadTop, pB.roadTop, t);
      const roadBotCol = lerpRGB(pA.roadBot, pB.roadBot, t);
      const vergeCol = lerpRGB(pA.verge, pB.verge, t);

      // Grassy upper road shoulder
      ctx.save();
      ctx.beginPath();
      ctx.moveTo(0, height);
      for (let sx = 0; sx <= width + 16; sx += 16) {
        const wx = state.worldX + (sx - state.bikeScreenX);
        ctx.lineTo(sx, this.getRoadY(wx, height) - 14);
      }
      ctx.lineTo(width, height);
      ctx.closePath();
      ctx.fillStyle = vergeCol;
      ctx.fill();

      // Main ochre country path
      ctx.beginPath();
      ctx.moveTo(0, height);
      for (let sx = 0; sx <= width + 16; sx += 16) {
        const wx = state.worldX + (sx - state.bikeScreenX);
        ctx.lineTo(sx, this.getRoadY(wx, height) - 5);
      }
      ctx.lineTo(width, height);
      ctx.closePath();

      const roadGrad = ctx.createLinearGradient(0, height * 0.7, 0, height);
      roadGrad.addColorStop(0, roadTopCol);
      roadGrad.addColorStop(0.55, roadBotCol);
      roadGrad.addColorStop(1, vergeCol);
      ctx.fillStyle = roadGrad;
      ctx.fill();

      // Lower lush grass embankment border
      ctx.beginPath();
      ctx.moveTo(0, height);
      for (let sx = 0; sx <= width + 16; sx += 16) {
        const wx = state.worldX + (sx - state.bikeScreenX);
        ctx.lineTo(sx, this.getRoadY(wx, height) + 34);
      }
      ctx.lineTo(width, height);
      ctx.closePath();
      ctx.fillStyle = vergeCol;
      ctx.fill();

      // Subtle cobblestone & gravel texture moving seamlessly with worldX
      const stoneStride = 48;
      const worldLeft = state.worldX - state.bikeScreenX - 60;
      const sStart = Math.floor(worldLeft / stoneStride);
      const sEnd = sStart + Math.ceil((width + 120) / stoneStride);

      for (let i = sStart; i <= sEnd; i++) {
        const wx = i * stoneStride + hash(i * 19.1) * 32;
        const sx = state.bikeScreenX + (wx - state.worldX);
        const ry = this.getRoadY(wx, height) + 3 + hash(i * 7.7) * 20;
        const rw = 5 + hash(i * 13.3) * 9;
        const rh = 2.2 + hash(i * 5.9) * 2.2;
        ctx.fillStyle = nightFactor > 0.5 ? 'rgba(130, 146, 160, 0.2)' : 'rgba(116, 92, 62, 0.24)';
        ctx.beginPath();
        ctx.ellipse(sx, ry, rw, rh, 0, 0, TAU);
        ctx.fill();

        // Roadside wildflowers along upper verge
        if (hash(i * 37.3) > 0.58) {
          const fy = this.getRoadY(wx, height) - 10 - hash(i * 29.9) * 6;
          ctx.fillStyle = i % 3 === 0 ? '#f6d86e' : (i % 3 === 1 ? '#f5b2ad' : '#faf4e6');
          ctx.beginPath();
          ctx.arc(sx, fy, 2.3, 0, TAU);
          ctx.fill();
        }
      }

      // Reflective Rain Puddles on the road!
      const pStride = 1150;
      const pStart = Math.max(0, Math.floor(worldLeft / pStride));
      const pEnd = Math.ceil((worldLeft + width + 180) / pStride);

      for (let idx = pStart; idx <= pEnd; idx++) {
        const puddle = this.getPuddleAt(idx * pStride + 50);
        if (!puddle) continue;
        const sx = state.bikeScreenX + (puddle.center - state.worldX);
        const ry = this.getRoadY(puddle.center, height) + 6;
        const slope = this.getRoadSlope(puddle.center);

        ctx.save();
        ctx.translate(sx, ry);
        ctx.rotate(Math.atan(slope));
        ctx.beginPath();
        ctx.ellipse(0, 0, puddle.halfW, 7.2, 0, 0, TAU);
        ctx.fillStyle = lerpRGBA(pA.skyMid, pB.skyMid, t, 0.72);
        ctx.fill();
        ctx.strokeStyle = 'rgba(255, 252, 240, 0.45)';
        ctx.lineWidth = 1.2;
        ctx.stroke();

        // Water shimmer glint
        ctx.beginPath();
        ctx.moveTo(-puddle.halfW * 0.45, -1.5);
        ctx.lineTo(puddle.halfW * 0.25, -1.5);
        ctx.strokeStyle = 'rgba(255, 255, 255, 0.55)';
        ctx.lineWidth = 1.4;
        ctx.stroke();
        ctx.restore();
      }

      ctx.restore();
    }

    _drawButterflies(ctx, width, height, state, alpha) {
      if (alpha <= 0.02) return;
      ctx.save();
      ctx.globalAlpha = Math.min(1, alpha);
      this.butterflies.forEach((b) => {
        const sx = state.bikeScreenX + (b.worldX - state.worldX);
        if (sx < -40 || sx > width + 40) return;
        const sy = this.getRoadY(b.worldX, height) + b.offsetY;
        const flap = Math.abs(Math.sin(state.time * (b.scared > 0 ? 22 : 11) + b.phase));

        ctx.save();
        ctx.translate(sx, sy);
        ctx.fillStyle = b.color;
        // Left & right wings
        ctx.beginPath();
        ctx.ellipse(-3, -2, 4.5, 2.2 + flap * 4.5, -0.4, 0, TAU);
        ctx.ellipse(3, -2, 4.5, 2.2 + flap * 4.5, 0.4, 0, TAU);
        ctx.fill();
        ctx.restore();
      });
      ctx.restore();
    }

    /** Particles, wind speed lines, ambient petals/fireflies, and cinematic foreground grass */
    drawForeground(ctx, width, height, state) {
      const { nightFactor } = this.getPaletteMetrics();

      // 1. Dust puffs, puddle splashes & pickup sparkles
      ctx.save();
      this.particles.forEach((p) => {
        const sx = state.bikeScreenX + (p.worldX - state.worldX);
        const alpha = Math.max(0, p.life / p.maxLife);
        if (p.kind === 'dust') {
          ctx.fillStyle = nightFactor > 0.5
            ? `rgba(170, 184, 198, ${alpha * 0.32})`
            : `rgba(228, 206, 170, ${alpha * 0.52})`;
          ctx.beginPath();
          ctx.arc(sx, p.y, p.size, 0, TAU);
          ctx.fill();
        } else if (p.kind === 'splash') {
          ctx.fillStyle = `rgba(210, 238, 250, ${alpha * 0.88})`;
          ctx.beginPath();
          ctx.arc(sx, p.y, p.size, 0, TAU);
          ctx.fill();
        } else if (p.kind === 'sparkle') {
          ctx.globalAlpha = alpha;
          ctx.fillStyle = p.color || '#ffe28a';
          ctx.beginPath();
          ctx.arc(sx, p.y, p.size * (0.4 + alpha * 0.7), 0, TAU);
          ctx.fill();
          ctx.globalAlpha = 1;
        } else if (p.kind === 'wisp') {
          ctx.fillStyle = nightFactor > 0.5
            ? `rgba(210, 236, 250, ${alpha * 0.24})`
            : `rgba(255, 252, 242, ${alpha * 0.44})`;
          ctx.beginPath();
          ctx.ellipse(sx, p.y, p.size * 1.45, p.size * 0.65, 0, 0, TAU);
          ctx.fill();
        }
      });
      ctx.restore();

      // 1B. Flying Loot Arcs soaring straight into the bicycle's front rattan basket!
      if (this.flyingLoot.length > 0 && state.basketScreenPos) {
        const targetX = state.basketScreenPos.x;
        const targetY = state.basketScreenPos.y;
        this.flyingLoot.forEach((fl) => {
          const u = Math.min(1, fl.t);
          // Ease out cubic
          const ease = 1 - Math.pow(1 - u, 3);
          const ctrlX = (fl.startX + targetX) * 0.5;
          const ctrlY = Math.min(fl.startY, targetY) - 92;
          const inv = 1 - ease;
          const x = inv * inv * fl.startX + 2 * inv * ease * ctrlX + ease * ease * targetX;
          const y = inv * inv * fl.startY + 2 * inv * ease * ctrlY + ease * ease * targetY;
          const sc = lerp(1.12, 0.72, ease);

          ctx.save();
          ctx.translate(x, y);
          ctx.rotate(ease * Math.PI * 1.15);
          drawTreasureIcon(ctx, fl.type, sc, state.time);
          ctx.restore();
        });
      }

      // 1C. Floating Score & Vault Calligraphy Popups
      if (this.floatingTexts.length > 0) {
        ctx.save();
        ctx.font = '700 15px "Noto Serif SC", "Songti SC", serif';
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        this.floatingTexts.forEach((ft) => {
          const alpha = Math.max(0, Math.min(1, ft.life / ft.maxLife * 1.35));
          ctx.globalAlpha = alpha;
          ctx.lineWidth = 3.5;
          ctx.strokeStyle = nightFactor > 0.5 ? 'rgba(16, 26, 40, 0.85)' : 'rgba(252, 247, 236, 0.92)';
          ctx.strokeText(ft.text, ft.x, ft.y);
          ctx.fillStyle = ft.color;
          ctx.fillText(ft.text, ft.x, ft.y);
        });
        ctx.restore();
      }

      // 2. Wind speed lines when sprinting fast!
      if (state.speed > 260) {
        const intensity = Math.min(1, (state.speed - 260) / 140);
        ctx.save();
        ctx.strokeStyle = nightFactor > 0.5
          ? `rgba(210, 232, 246, ${intensity * 0.24})`
          : `rgba(255, 252, 242, ${intensity * 0.36})`;
        ctx.lineWidth = 1.4;
        for (let i = 0; i < 6; i++) {
          const lx = ((state.time * 920 + i * 290) % (width + 260)) - 130;
          const drawX = width - lx;
          const ly = height * (0.28 + (i * 0.095));
          const len = 55 + intensity * 85;
          ctx.beginPath();
          ctx.moveTo(drawX, ly);
          ctx.lineTo(drawX + len, ly);
          ctx.stroke();
        }
        ctx.restore();
      }

      // 3. Ambient Petals / Dandelion Fluff (Day) OR Glowing Fireflies (Night)!
      ctx.save();
      this.ambientMotes.forEach((m) => {
        const y = m.y * height + Math.sin(state.time * 1.9 + m.phase) * 18;
        if (nightFactor > 0.42) {
          // Glowing Firefly!
          const pulse = 0.35 + 0.65 * Math.sin(state.time * 3.8 + m.phase);
          const fireAlpha = Math.min(1, (nightFactor - 0.42) * 1.8) * pulse;
          const g = ctx.createRadialGradient(m.x, y, 0.5, m.x, y, m.size * 4.5);
          g.addColorStop(0, `rgba(246, 255, 168, ${fireAlpha})`);
          g.addColorStop(0.45, `rgba(204, 244, 118, ${fireAlpha * 0.4})`);
          g.addColorStop(1, 'rgba(204, 244, 118, 0)');
          ctx.fillStyle = g;
          ctx.beginPath();
          ctx.arc(m.x, y, m.size * 4.5, 0, TAU);
          ctx.fill();
        } else {
          // Drifting blossom petal or dandelion seed
          ctx.save();
          ctx.translate(m.x, y);
          ctx.rotate(state.time * 1.6 + m.phase);
          if (m.kind === 'petal') {
            ctx.fillStyle = 'rgba(246, 178, 172, 0.72)';
            ctx.beginPath();
            ctx.ellipse(0, 0, m.size * 1.35, m.size * 0.7, 0, 0, TAU);
            ctx.fill();
          } else {
            ctx.fillStyle = 'rgba(255, 252, 242, 0.75)';
            ctx.beginPath();
            ctx.arc(0, 0, m.size * 0.55, 0, TAU);
            ctx.fill();
          }
          ctx.restore();
        }
      });
      ctx.restore();

      // 4. Foreground Bokeh Grass Tufts zipping past at 1.32x parallax for rich depth
      const fgScroll = state.worldX * 1.32;
      const fgStride = 190;
      const fStart = Math.floor(fgScroll / fgStride) - 1;
      const fEnd = fStart + Math.ceil(width / fgStride) + 2;

      ctx.save();
      ctx.fillStyle = nightFactor > 0.5 ? 'rgba(10, 22, 20, 0.72)' : 'rgba(42, 74, 46, 0.34)';
      for (let i = fStart; i <= fEnd; i++) {
        const r = hash(i * 61.3);
        if (r < 0.32) continue;
        const sx = i * fgStride + r * 110 - fgScroll;
        const sway = Math.sin(state.time * 3.1 + i) * 6;
        for (let b = 0; b < 3; b++) {
          const bh = 28 + hash(i * 13 + b * 5) * 34;
          const bx = sx + (b - 1) * 11;
          ctx.beginPath();
          ctx.moveTo(bx - 4, height + 4);
          ctx.quadraticCurveTo(bx + sway * 0.5, height - bh * 0.6, bx + sway + (b - 1) * 8, height - bh);
          ctx.quadraticCurveTo(bx + 5, height - bh * 0.5, bx + 4, height + 4);
          ctx.closePath();
          ctx.fill();
        }
      }
      ctx.restore();
    }
  }

  global.ZheguWorld = WorldRenderer;
})(window);
