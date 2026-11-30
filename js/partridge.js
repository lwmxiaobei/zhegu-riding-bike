/**
 * Anatomically faithful Chinese Francolin (中华鹧鸪, Francolinus pintadeanus)
 * riding an artisan bamboo-and-brass vintage bicycle.
 * Features real 2-bone avian Inverse Kinematics (IK) locked to rotating pedals,
 * moving chain links, spring-damped saddle & basket, Verlet silk scarf, and expressive animations.
 */
(function (global) {
  'use strict';

  const TAU = Math.PI * 2;

  /**
   * 2-bone Inverse Kinematics solver.
   * For avian legs, bendSign = -1 bends the intertarsal joint ("hock/ankle") backward
   * relative to the hip->pedal vector when facing right (+x).
   */
  function solveIK(hipX, hipY, targetX, targetY, len1, len2, bendSign) {
    const dx = targetX - hipX;
    const dy = targetY - hipY;
    const rawDist = Math.hypot(dx, dy);
    const maxDist = len1 + len2 - 0.5;
    const minDist = Math.abs(len1 - len2) + 0.5;
    const dist = Math.max(minDist, Math.min(maxDist, rawDist));

    const baseAngle = Math.atan2(dy, dx);
    const cosA = (len1 * len1 + dist * dist - len2 * len2) / (2 * len1 * dist);
    const angleA = Math.acos(Math.max(-1, Math.min(1, cosA)));
    const jointAngle = baseAngle + bendSign * angleA;

    const jointX = hipX + Math.cos(jointAngle) * len1;
    const jointY = hipY + Math.sin(jointAngle) * len1;

    return {
      jointX,
      jointY,
      endX: rawDist > maxDist ? hipX + (dx / rawDist) * maxDist : targetX,
      endY: rawDist > maxDist ? hipY + (dy / rawDist) * maxDist : targetY
    };
  }

  /** Helper to draw a bamboo-styled bicycle tube with nodes & highlight */
  function drawBambooTube(ctx, x1, y1, x2, y2, width, nightFactor) {
    const angle = Math.atan2(y2 - y1, x2 - x1);
    const len = Math.hypot(x2 - x1, y2 - y1);

    ctx.save();
    ctx.translate(x1, y1);
    ctx.rotate(angle);

    // Tube gradient (warm lacquered aged bamboo)
    const grad = ctx.createLinearGradient(0, -width * 0.5, 0, width * 0.5);
    grad.addColorStop(0, '#e3c485');
    grad.addColorStop(0.32, '#c89b4e');
    grad.addColorStop(0.75, '#8c6227');
    grad.addColorStop(1, '#5d3e16');

    ctx.beginPath();
    ctx.roundRect(0, -width * 0.5, len, width, width * 0.45);
    ctx.fillStyle = grad;
    ctx.fill();

    ctx.strokeStyle = 'rgba(54, 34, 12, 0.55)';
    ctx.lineWidth = 0.9;
    ctx.stroke();

    // Specular bamboo glaze line
    ctx.beginPath();
    ctx.moveTo(4, -width * 0.22);
    ctx.lineTo(len - 4, -width * 0.22);
    ctx.strokeStyle = `rgba(255, 245, 214, ${0.42 - nightFactor * 0.16})`;
    ctx.lineWidth = Math.max(0.8, width * 0.16);
    ctx.stroke();

    // Subtle bamboo internode rings
    if (len > 36) {
      const nodes = len > 70 ? [0.34, 0.68] : [0.5];
      nodes.forEach((t) => {
        const nx = len * t;
        ctx.beginPath();
        ctx.moveTo(nx, -width * 0.54);
        ctx.lineTo(nx, width * 0.54);
        ctx.strokeStyle = '#614018';
        ctx.lineWidth = 1.6;
        ctx.stroke();

        ctx.beginPath();
        ctx.moveTo(nx + 1.5, -width * 0.48);
        ctx.lineTo(nx + 1.5, width * 0.48);
        ctx.strokeStyle = 'rgba(244, 217, 152, 0.65)';
        ctx.lineWidth = 1.1;
        ctx.stroke();
      });
    }

    ctx.restore();
  }

  /** Brass brazed lug collar at frame junctions */
  function drawBrassLug(ctx, x, y, radius) {
    const grad = ctx.createRadialGradient(x - radius * 0.3, y - radius * 0.3, 0.5, x, y, radius);
    grad.addColorStop(0, '#f5db95');
    grad.addColorStop(0.55, '#c59238');
    grad.addColorStop(1, '#6f4b18');
    ctx.beginPath();
    ctx.arc(x, y, radius, 0, TAU);
    ctx.fillStyle = grad;
    ctx.fill();
    ctx.strokeStyle = 'rgba(65, 42, 12, 0.6)';
    ctx.lineWidth = 0.9;
    ctx.stroke();
  }

  class PartridgeCyclist {
    constructor() {
      // Geometry constants (local bike space, ground contact at y=0)
      this.wheelRadius = 46;
      this.rearHub = { x: -64, y: -46 };
      this.frontHub = { x: 64, y: -46 };
      this.bb = { x: -9, y: -39 };
      this.seatCluster = { x: -30, y: -93 };
      this.headBottom = { x: 42, y: -87 };
      this.headTop = { x: 37, y: -107 };
      this.stemTop = { x: 43, y: -124 };
      this.grip = { x: 25, y: -122 };
      this.crankLen = 20;

      // Dynamic animation state
      this.wheelAngle = 0;
      this.crankAngle = 0.4;
      this.saddleSpring = 0;
      this.saddleVel = 0;
      this.basketBounce = 0;
      this.basketVel = 0;
      this.blinkTimer = 2.6;
      this.blinkAmount = 0;
      this.wingFlap = 0;
      this.bellRingTimer = 0;
      this.callTimer = 0;
      this.callText = '';
      this.callNotes = [];
      this.showGear = true;
      this.headlampPower = 0;
      this.stumbleTimer = 0;
      this.boostTimer = 0;
      this.basketPulse = 0;

      // Living inventory of treasures physically stacked inside the front rattan basket!
      // Starts with 1 tiny bamboo shoot; every picked-up treasure flies in and heaps up visibly!
      this.basketSlots = [
        { x: -7,  y: -12, rot: -0.24, scale: 0.78 },
        { x: 4,   y: -13, rot: 0.16,  scale: 0.80 },
        { x: 11,  y: -10, rot: 0.34,  scale: 0.72 },
        { x: -12, y: -10, rot: -0.36, scale: 0.72 },
        { x: -1,  y: -16, rot: -0.05, scale: 0.78 },
        { x: 8,   y: -15, rot: 0.24,  scale: 0.74 },
        { x: -8,  y: -17, rot: -0.22, scale: 0.72 },
        { x: 2,   y: -20, rot: 0.08,  scale: 0.75 },
        { x: -4,  y: -21, rot: -0.14, scale: 0.70 },
        { x: 9,   y: -19, rot: 0.28,  scale: 0.68 }
      ];
      this.basketItems = [
        { type: 'shoot', slotIdx: 0, pop: 1 }
      ];
      this.totalCollected = 0;

      // 11-node dynamic ribbon for the flowing vermilion silk scarf
      this.scarfNodes = [];
      for (let i = 0; i < 11; i++) {
        this.scarfNodes.push({ x: -16 - i * 8, y: -145 + i * 2 });
      }

      // Poetic call phrases ("行不得也哥哥" variations)
      this.callPhrases = [
        '行不得也，哥哥！',
        '山花正好，慢些骑呀！',
        '清风拂竹，且听铃声！',
        '春笋快颠出来啦！',
        '前路多水洼，看我一跃！',
        '十里竹溪，风景独好！'
      ];
      this.callIndex = 0;

      // Precompute pearl spot pattern on the partridge's breast/flanks for crisp stability
      this.pearlSpots = this._buildPearlSpots();
    }

    _buildPearlSpots() {
      const spots = [];
      // Rows of crisp cream-white teardrop ocelli across the dark breast & flanks
      const rows = [
        { y: -12, xStart: -22, xEnd: 24, count: 6, rx: 3.1, ry: 2.3 },
        { y: -4,  xStart: -27, xEnd: 29, count: 7, rx: 3.4, ry: 2.5 },
        { y: 4,   xStart: -28, xEnd: 30, count: 7, rx: 3.6, ry: 2.6 },
        { y: 12,  xStart: -25, xEnd: 26, count: 6, rx: 3.5, ry: 2.5 },
        { y: 20,  xStart: -18, xEnd: 19, count: 5, rx: 3.2, ry: 2.3 },
        { y: 27,  xStart: -10, xEnd: 12, count: 3, rx: 2.8, ry: 2.0 }
      ];
      rows.forEach((row, rIdx) => {
        for (let i = 0; i < row.count; i++) {
          const t = row.count > 1 ? i / (row.count - 1) : 0.5;
          const jitterX = ((rIdx % 2) * 3.2) - 1.6;
          const x = row.xStart + (row.xEnd - row.xStart) * t + jitterX;
          const y = row.y + Math.sin(t * Math.PI) * 3.5;
          spots.push({
            x,
            y,
            rx: row.rx * (0.86 + (i % 3) * 0.08),
            ry: row.ry * (0.88 + ((i + rIdx) % 2) * 0.12),
            rot: -0.25 + t * 0.45
          });
        }
      });
      return spots;
    }

    triggerBell() {
      this.bellRingTimer = 1.25;
      this.basketVel -= 26;
    }

    triggerCall(customText) {
      this.callTimer = 2.6;
      this.callText = customText || this.callPhrases[this.callIndex % this.callPhrases.length];
      this.callIndex++;
      this.callNotes = [
        { x: 26, y: -178, vx: 18, vy: -34, life: 1.0, glyph: '♪', size: 17 },
        { x: 38, y: -184, vx: 28, vy: -46, life: 1.15, glyph: '♫', size: 19 },
        { x: 18, y: -172, vx: 12, vy: -28, life: 0.9, glyph: '♪', size: 14 }
      ];
    }

    triggerImpact(strength) {
      this.saddleVel += strength * 120;
      this.basketVel += strength * 155;
    }

    addBasketItem(type) {
      this.totalCollected++;
      this.basketVel += 85;
      this.basketPulse = 1.0;

      // Visually display up to 10 lush stacked treasures inside the woven basket
      const maxVisual = this.basketSlots.length;
      if (this.basketItems.length < maxVisual) {
        this.basketItems.push({
          type,
          slotIdx: this.basketItems.length,
          pop: 0.05
        });
      } else {
        // Rotate oldest top-layer item so newly picked treasures always pop visibly into view!
        const replaceIdx = 2 + (this.totalCollected % (maxVisual - 2));
        this.basketItems[replaceIdx] = {
          type,
          slotIdx: replaceIdx,
          pop: 0.05
        };
      }
    }

    triggerStumble() {
      this.stumbleTimer = 1.35;
      this.triggerImpact(1.25);
      const squawks = [
        '哎呀，磕着轮子啦！',
        '险些翻车，哥哥！',
        '这块石头好硬呀！',
        '稳住车把，春笋别掉！'
      ];
      this.triggerCall(squawks[Math.floor(Math.random() * squawks.length)]);
    }

    triggerBoost() {
      this.boostTimer = 2.6;
    }

    update(dt, state) {
      // Exact no-slip wheel rotation: dTheta = ds / R
      const distStep = state.speed * dt;
      this.wheelAngle += distStep / this.wheelRadius;

      // Pedaling vs coasting crank cadence
      const isCoasting = state.coasting && !state.pedalingBoost;
      if (!isCoasting && state.speed > 4) {
        const gearRatio = 0.64; // 1 crank revolution ~ 1.56 wheel revolutions
        this.crankAngle += (distStep / this.wheelRadius) * gearRatio;
      } else if (isCoasting) {
        // Gently settle pedals into a balanced horizontal coasting pose
        const target = Math.round(this.crankAngle / Math.PI) * Math.PI + 0.12;
        this.crankAngle += (target - this.crankAngle) * Math.min(1, dt * 3.5);
      }

      // Spring-damper for Brooks saddle & rattan basket
      const pedalBobForce = !isCoasting ? Math.sin(this.crankAngle * 2) * (state.speed * 0.14) : 0;
      const roadBumpForce = state.roadBump * 160;
      this.saddleVel += (-180 * this.saddleSpring - 14 * this.saddleVel + pedalBobForce + roadBumpForce) * dt;
      this.saddleSpring = Math.max(-7, Math.min(7, this.saddleSpring + this.saddleVel * dt));

      this.basketVel += (-140 * this.basketBounce - 10 * this.basketVel + roadBumpForce * 1.15) * dt;
      this.basketBounce = Math.max(-9, Math.min(9, this.basketBounce + this.basketVel * dt));

      // Wing flap when flying, jumping, or exhilarating downhill coasting
      let targetWing = 0;
      if (state.isFlying) {
        targetWing = 1.05 + Math.sin(state.time * 13.5) * 0.42;
      } else if (state.isAirborne) {
        targetWing = 0.95 + Math.sin(state.time * 24) * 0.28;
      } else if (isCoasting && state.speed > 265) {
        targetWing = 0.35 + Math.sin(state.time * 9) * 0.1;
      }
      this.wingFlap += (targetWing - this.wingFlap) * Math.min(1, dt * 11);

      // Natural blinking
      this.blinkTimer -= dt;
      if (this.blinkTimer <= 0) {
        this.blinkTimer = 2.4 + Math.random() * 3.4;
      }
      if (this.blinkTimer < 0.14) {
        this.blinkAmount = Math.sin((this.blinkTimer / 0.14) * Math.PI);
      } else {
        this.blinkAmount = 0;
      }

      // Bell, Call, Stumble, Boost & Basket pop timers
      if (this.bellRingTimer > 0) this.bellRingTimer = Math.max(0, this.bellRingTimer - dt);
      if (this.callTimer > 0) this.callTimer = Math.max(0, this.callTimer - dt);
      if (this.stumbleTimer > 0) this.stumbleTimer = Math.max(0, this.stumbleTimer - dt);
      if (this.boostTimer > 0) this.boostTimer = Math.max(0, this.boostTimer - dt);
      if (this.basketPulse > 0) this.basketPulse = Math.max(0, this.basketPulse - dt * 2.8);

      this.basketItems.forEach((item) => {
        if (item.pop < 1) {
          item.pop = Math.min(1, item.pop + dt * 4.5);
        }
      });

      // Floating musical notes
      for (let i = this.callNotes.length - 1; i >= 0; i--) {
        const n = this.callNotes[i];
        n.x += n.vx * dt;
        n.y += n.vy * dt;
        n.vy *= 0.985;
        n.life -= dt * 0.72;
        if (n.life <= 0) this.callNotes.splice(i, 1);
      }

      // Smooth headlamp glow for dusk & night
      const targetLamp = state.nightFactor > 0.32 || state.duskFactor > 0.45 ? 1 : 0;
      this.headlampPower += (targetLamp - this.headlampPower) * Math.min(1, dt * 3.2);

      // Update flowing red silk scarf ribbon (verlet-like wind wave chain)
      const neckX = -4;
      const neckY = -146 + this.saddleSpring * 0.7;
      this.scarfNodes[0].x = neckX;
      this.scarfNodes[0].y = neckY;

      const windPull = 42 + state.speed * 0.36;
      const segLen = 7.4;
      for (let i = 1; i < this.scarfNodes.length; i++) {
        const prev = this.scarfNodes[i - 1];
        const curr = this.scarfNodes[i];
        const wave = Math.sin(state.time * (8 + state.speed * 0.025) - i * 0.72) * (1.8 + i * 0.42);
        const targetX = prev.x - segLen;
        const targetY = prev.y + wave * 0.42 + (state.jumpVy * 0.012) - (state.speed * 0.004);

        const stiffness = Math.min(1, dt * (18 + windPull * 0.06));
        curr.x += (targetX - curr.x) * stiffness;
        curr.y += (targetY - curr.y) * stiffness;

        // Enforce exact segment length
        const dx = curr.x - prev.x;
        const dy = curr.y - prev.y;
        const d = Math.hypot(dx, dy) || 1;
        curr.x = prev.x + (dx / d) * segLen;
        curr.y = prev.y + (dy / d) * segLen;
      }
    }

    /**
     * Draw complete bicycle + Chinese Francolin in local bike coordinates
     * (caller translates to contact midpoint and rotates by terrain pitch)
     */
    draw(ctx, state) {
      const pedalR = {
        x: this.bb.x + Math.cos(this.crankAngle) * this.crankLen,
        y: this.bb.y + Math.sin(this.crankAngle) * this.crankLen
      };
      const pedalL = {
        x: this.bb.x + Math.cos(this.crankAngle + Math.PI) * this.crankLen,
        y: this.bb.y + Math.sin(this.crankAngle + Math.PI) * this.crankLen
      };

      const bodyBob = this.saddleSpring * 0.78;
      const leanAngle = Math.max(-0.1, Math.min(0.16, (state.speed - 140) * 0.00055 - state.slope * 0.25));
      const hipNear = { x: -24, y: -116 + bodyBob };
      const hipFar = { x: -19, y: -117 + bodyBob };

      // Solve 2-bone avian IK (bendSign = +1 -> rearward-bending bird ankle/hock)
      const legFar = solveIK(hipFar.x, hipFar.y, pedalL.x, pedalL.y - 3, 40.5, 40.5, 1);
      const legNear = solveIK(hipNear.x, hipNear.y, pedalR.x, pedalR.y - 3, 40.5, 40.5, 1);
      // Note: In Canvas (+x right, +y down), baseAngle from hip(-24,-116) to pedal(-9,-39) is ~ +1.38 rad (down-right).
      // Adding +angleA shifts jointAngle MORE clockwise (toward +PI -> left / rearward!).
      // Thus bendSign = +1 bends the avian ankle BACKWARD cleanly!

      // 1. Volumetric Headlamp Cone (rendered behind front fork glow & over road)
      if (this.headlampPower > 0.02) {
        this._drawHeadlampCone(ctx, state);
      }

      // 1B. Airy breeze ribbons trailing beneath wheels & behind wings during Flight Mode
      if (state.isFlying || this.wingFlap > 0.55) {
        this._drawFlightAura(ctx, state, bodyBob);
      }

      // 2. Far-side (Left) Wing (visible when spread in flight/hop!), Leg, Foot & Crank Arm (BEHIND frame!)
      if (this.wingFlap > 0.22) {
        this._drawFarWing(ctx, bodyBob, state);
      }
      this._drawCrankAndPedal(ctx, pedalL, true);
      this._drawBirdLeg(ctx, hipFar, legFar, pedalL, true);

      // 3. Rear & Front Spoked Wheels
      this._drawWheel(ctx, this.rearHub.x, this.rearHub.y, this.wheelRadius, this.wheelAngle, state.nightFactor);
      this._drawWheel(ctx, this.frontHub.x, this.frontHub.y, this.wheelRadius, this.wheelAngle, state.nightFactor);

      // 4. Working Drivetrain Chain & Rear Cog
      this._drawChainAndCogs(ctx);

      // 5. Painted Celadon Fenders & Ruby Taillight
      this._drawFenders(ctx, state);

      // 6. Artisan Bamboo Frame, Fork & Brass Lugs
      this._drawFrame(ctx, state.nightFactor);

      // 7. Rattan Front Basket with Bamboo Shoots, Scroll & Blossoms
      this._drawBasket(ctx, state);

      // 8. Vintage Mustache Handlebars, Brass Bell & Headlamp Housing
      this._drawCockpit(ctx, state);

      // 9. Front Chainring & Curved Brass Chainguard
      this._drawFrontChainring(ctx);

      // 10. Leather Sprung Brooks Saddle
      this._drawSaddle(ctx, bodyBob);

      // 11. Flowing Red Silk Scarf (behind neck / streaming back)
      if (this.showGear) {
        this._drawScarfTail(ctx);
      }

      // 12. The Hero: Anatomically Detailed 中华鹧鸪 (Chinese Francolin)
      this._drawFrancolinBodyAndHead(ctx, bodyBob, leanAngle, state);

      // 13. Near-side (Right) Crank Arm & Pedal
      this._drawCrankAndPedal(ctx, pedalR, false);

      // 14. Near-side (Right) Bird Leg & Articulated Toes on Pedal
      this._drawBirdLeg(ctx, hipNear, legNear, pedalR, false);

      // 15. Near-side Spotted Wing (Gripping Handlebar or Flapping Joyfully!)
      this._drawNearWing(ctx, bodyBob, leanAngle, state);

      // 16. Scarf Collar Wrap around Neck (layered naturally over breast/neck seam)
      if (this.showGear) {
        this._drawScarfCollar(ctx, bodyBob, leanAngle);
      }

      // 17. Bell Acoustic Ripples & Bird Song Calligraphy Bubble
      if (this.bellRingTimer > 0) {
        this._drawBellRipples(ctx);
      }
      this._drawSongOverlay(ctx, bodyBob, state.pitch);
    }

    _drawWheel(ctx, cx, cy, r, angle, nightFactor) {
      ctx.save();
      ctx.translate(cx, cy);

      // Outer dark rubber tire
      ctx.beginPath();
      ctx.arc(0, 0, r, 0, TAU);
      ctx.lineWidth = 6.2;
      ctx.strokeStyle = '#262320';
      ctx.stroke();

      // Warm cream gumwall sidewall (classic vintage touring tire!)
      ctx.beginPath();
      ctx.arc(0, 0, r - 3.6, 0, TAU);
      ctx.lineWidth = 2.6;
      ctx.strokeStyle = '#d9c198';
      ctx.stroke();

      // Subtle rotating tire tread ticks so wheel motion is unmistakable at every speed
      ctx.save();
      ctx.rotate(angle);
      ctx.strokeStyle = 'rgba(255, 245, 224, 0.22)';
      ctx.lineWidth = 1.4;
      for (let i = 0; i < 12; i++) {
        const a = (i / 12) * TAU;
        ctx.beginPath();
        ctx.moveTo(Math.cos(a) * (r - 1.5), Math.sin(a) * (r - 1.5));
        ctx.lineTo(Math.cos(a) * (r + 2.2), Math.sin(a) * (r + 2.2));
        ctx.stroke();
      }

      // 16 Crossed Tangent Wire Spokes
      const hubR = 5.5;
      const rimInner = r - 6.2;
      for (let i = 0; i < 16; i++) {
        const aHub = (i / 16) * TAU;
        const tangentOffset = (i % 2 === 0 ? 0.24 : -0.24);
        const aRim = aHub + tangentOffset;
        ctx.beginPath();
        ctx.moveTo(Math.cos(aHub) * hubR, Math.sin(aHub) * hubR);
        ctx.lineTo(Math.cos(aRim) * rimInner, Math.sin(aRim) * rimInner);
        ctx.strokeStyle = i % 2 === 0
          ? `rgba(218, 212, 198, ${0.78 - nightFactor * 0.2})`
          : `rgba(145, 138, 126, ${0.64 - nightFactor * 0.15})`;
        ctx.lineWidth = 0.95;
        ctx.stroke();
      }

      // Brass Presta valve stem
      ctx.beginPath();
      ctx.moveTo(0, -(rimInner));
      ctx.lineTo(0, -(rimInner - 6.5));
      ctx.strokeStyle = '#d5a94c';
      ctx.lineWidth = 2;
      ctx.stroke();
      ctx.restore();

      // Brushed alloy inner rim
      ctx.beginPath();
      ctx.arc(0, 0, r - 6.0, 0, TAU);
      ctx.lineWidth = 2.4;
      ctx.strokeStyle = '#c8c0ae';
      ctx.stroke();

      // Hub flange & brass axle nut
      ctx.beginPath();
      ctx.arc(0, 0, 6.2, 0, TAU);
      ctx.fillStyle = '#a79e8d';
      ctx.fill();
      ctx.strokeStyle = '#4e473c';
      ctx.lineWidth = 1;
      ctx.stroke();

      ctx.beginPath();
      ctx.arc(0, 0, 2.7, 0, TAU);
      ctx.fillStyle = '#e5be6b';
      ctx.fill();

      ctx.restore();
    }

    _drawChainAndCogs(ctx) {
      const r1 = 14.5; // Front chainring radius
      const r2 = 7.5;  // Rear cog radius
      const x1 = this.bb.x, y1 = this.bb.y;
      const x2 = this.rearHub.x, y2 = this.rearHub.y;

      // Rear freewheel cog
      ctx.save();
      ctx.translate(x2, y2);
      ctx.rotate(this.wheelAngle);
      ctx.beginPath();
      for (let i = 0; i < 12; i++) {
        const a1 = (i / 12) * TAU;
        const a2 = ((i + 0.5) / 12) * TAU;
        const p1 = [Math.cos(a1) * (r2 + 1.8), Math.sin(a1) * (r2 + 1.8)];
        const p2 = [Math.cos(a2) * (r2 - 0.8), Math.sin(a2) * (r2 - 0.8)];
        if (i === 0) ctx.moveTo(p1[0], p1[1]);
        else ctx.lineTo(p1[0], p1[1]);
        ctx.lineTo(p2[0], p2[1]);
      }
      ctx.closePath();
      ctx.fillStyle = '#5e564a';
      ctx.fill();
      ctx.restore();

      // Exact upper and lower external tangent lines between chainring and rear cog
      const dx = x2 - x1;
      const dy = y2 - y1;
      const dist = Math.hypot(dx, dy);
      const baseAng = Math.atan2(dy, dx);
      const alpha = Math.acos(Math.max(-1, Math.min(1, (r1 - r2) / dist)));

      const drawChainSpan = (sign) => {
        const a = baseAng + sign * alpha;
        const sx = x1 + Math.cos(a) * r1;
        const sy = y1 + Math.sin(a) * r1;
        const ex = x2 + Math.cos(a) * r2;
        const ey = y2 + Math.sin(a) * r2;

        // Backing chain line
        ctx.beginPath();
        ctx.moveTo(sx, sy);
        ctx.lineTo(ex, ey);
        ctx.strokeStyle = '#3c352d';
        ctx.lineWidth = 2.6;
        ctx.stroke();

        // Moving animated chain links!
        const spanLen = Math.hypot(ex - sx, ey - sy);
        const linkPitch = 6.2;
        const travel = (this.crankAngle * r1 * sign) % linkPitch;
        ctx.strokeStyle = '#b99c68';
        ctx.lineWidth = 1.4;
        for (let d = ((travel % linkPitch) + linkPitch) % linkPitch; d < spanLen - 2; d += linkPitch) {
          const t0 = d / spanLen;
          const t1 = Math.min(1, (d + 3.2) / spanLen);
          ctx.beginPath();
          ctx.moveTo(sx + (ex - sx) * t0, sy + (ey - sy) * t0);
          ctx.lineTo(sx + (ex - sx) * t1, sy + (ey - sy) * t1);
          ctx.stroke();
        }
      };

      drawChainSpan(-1); // Bottom run
      drawChainSpan(1);  // Top run
    }

    _drawFenders(ctx, state) {
      const drawArcFender = (cx, cy, r, startA, endA) => {
        ctx.save();
        ctx.beginPath();
        ctx.arc(cx, cy, r + 4.8, startA, endA);
        ctx.strokeStyle = '#2f5d50'; // Deep Song celadon enamel fenders!
        ctx.lineWidth = 5.2;
        ctx.lineCap = 'round';
        ctx.stroke();

        // Delicate gold pinstripe along fender
        ctx.beginPath();
        ctx.arc(cx, cy, r + 5.6, startA + 0.08, endA - 0.08);
        ctx.strokeStyle = 'rgba(232, 198, 120, 0.72)';
        ctx.lineWidth = 1.1;
        ctx.stroke();

        // Thin steel fender stays to hub
        const stayA = (startA + endA) * 0.52;
        ctx.beginPath();
        ctx.moveTo(cx, cy);
        ctx.lineTo(cx + Math.cos(stayA) * (r + 4.2), cy + Math.sin(stayA) * (r + 4.2));
        ctx.strokeStyle = 'rgba(180, 175, 165, 0.75)';
        ctx.lineWidth = 1.2;
        ctx.stroke();
        ctx.restore();
      };

      // Rear fender
      drawArcFender(this.rearHub.x, this.rearHub.y, this.wheelRadius, Math.PI * 0.92, Math.PI * 1.72);
      // Front fender
      drawArcFender(this.frontHub.x, this.frontHub.y, this.wheelRadius, Math.PI * 1.05, Math.PI * 1.66);

      // Cute glowing ruby rear taillight on rear fender
      const tailX = this.rearHub.x + Math.cos(Math.PI * 1.02) * (this.wheelRadius + 6.5);
      const tailY = this.rearHub.y + Math.sin(Math.PI * 1.02) * (this.wheelRadius + 6.5);
      if (this.headlampPower > 0.05) {
        const glow = ctx.createRadialGradient(tailX, tailY, 1, tailX, tailY, 18);
        glow.addColorStop(0, `rgba(255, 72, 54, ${0.72 * this.headlampPower})`);
        glow.addColorStop(1, 'rgba(255, 72, 54, 0)');
        ctx.fillStyle = glow;
        ctx.beginPath();
        ctx.arc(tailX, tailY, 18, 0, TAU);
        ctx.fill();
      }
      ctx.beginPath();
      ctx.arc(tailX, tailY, 3.2, 0, TAU);
      ctx.fillStyle = this.headlampPower > 0.2 ? '#ff5947' : '#9c2c24';
      ctx.fill();
      ctx.strokeStyle = '#d2a655';
      ctx.lineWidth = 1;
      ctx.stroke();
    }

    _drawFrame(ctx, nightFactor) {
      // Rear stays (thinner bamboo/brass stays)
      drawBambooTube(ctx, this.rearHub.x, this.rearHub.y, this.bb.x, this.bb.y, 4.6, nightFactor); // Chain stay
      drawBambooTube(ctx, this.rearHub.x, this.rearHub.y, this.seatCluster.x, this.seatCluster.y, 4.4, nightFactor); // Seat stay

      // Main classic diamond triangle
      drawBambooTube(ctx, this.bb.x, this.bb.y, this.headBottom.x, this.headBottom.y, 6.8, nightFactor); // Down tube
      drawBambooTube(ctx, this.seatCluster.x, this.seatCluster.y, this.headTop.x, this.headTop.y + 4, 6.2, nightFactor); // Top tube
      drawBambooTube(ctx, this.bb.x, this.bb.y, this.seatCluster.x, this.seatCluster.y, 6.4, nightFactor); // Seat tube

      // Curved vintage front fork with realistic rake
      ctx.save();
      ctx.beginPath();
      ctx.moveTo(this.headBottom.x, this.headBottom.y);
      ctx.quadraticCurveTo(this.headBottom.x + 8, this.headBottom.y + 24, this.frontHub.x, this.frontHub.y);
      ctx.strokeStyle = '#336255'; // Celadon painted steel fork blades
      ctx.lineWidth = 5.4;
      ctx.lineCap = 'round';
      ctx.stroke();

      ctx.beginPath();
      ctx.moveTo(this.headBottom.x + 0.8, this.headBottom.y);
      ctx.quadraticCurveTo(this.headBottom.x + 8.8, this.headBottom.y + 24, this.frontHub.x + 0.5, this.frontHub.y);
      ctx.strokeStyle = 'rgba(218, 240, 228, 0.35)';
      ctx.lineWidth = 1.4;
      ctx.stroke();
      ctx.restore();

      // Head tube (celadon enamel with brass crown & collars)
      ctx.save();
      ctx.beginPath();
      ctx.moveTo(this.headBottom.x, this.headBottom.y);
      ctx.lineTo(this.headTop.x, this.headTop.y);
      ctx.strokeStyle = '#2d584c';
      ctx.lineWidth = 7.4;
      ctx.lineCap = 'round';
      ctx.stroke();
      ctx.restore();

      // Brass brazed lugs at every frame joint
      drawBrassLug(ctx, this.seatCluster.x, this.seatCluster.y, 4.7);
      drawBrassLug(ctx, this.headTop.x, this.headTop.y + 2, 4.6);
      drawBrassLug(ctx, this.headBottom.x, this.headBottom.y, 4.8);
      drawBrassLug(ctx, this.bb.x, this.bb.y, 6.5);
    }

    _drawFrontChainring(ctx) {
      const r = 14.8;
      ctx.save();
      ctx.translate(this.bb.x, this.bb.y);
      ctx.rotate(this.crankAngle);

      // Outer toothed ring
      ctx.beginPath();
      for (let i = 0; i < 20; i++) {
        const a1 = (i / 20) * TAU;
        const a2 = ((i + 0.5) / 20) * TAU;
        const x1 = Math.cos(a1) * (r + 1.6);
        const y1 = Math.sin(a1) * (r + 1.6);
        const x2 = Math.cos(a2) * (r - 0.8);
        const y2 = Math.sin(a2) * (r - 0.8);
        if (i === 0) ctx.moveTo(x1, y1);
        else ctx.lineTo(x1, y1);
        ctx.lineTo(x2, y2);
      }
      ctx.closePath();
      ctx.fillStyle = '#c8a662';
      ctx.fill();
      ctx.strokeStyle = '#654b1d';
      ctx.lineWidth = 1;
      ctx.stroke();

      // Decorative 5-arm vintage spider cutouts
      ctx.fillStyle = '#473619';
      for (let i = 0; i < 5; i++) {
        const a = (i / 5) * TAU;
        ctx.beginPath();
        ctx.arc(Math.cos(a) * 8.4, Math.sin(a) * 8.4, 3.1, 0, TAU);
        ctx.fill();
      }

      // Center brass cap
      ctx.beginPath();
      ctx.arc(0, 0, 4.6, 0, TAU);
      ctx.fillStyle = '#f2d38a';
      ctx.fill();
      ctx.strokeStyle = '#6e4e1c';
      ctx.lineWidth = 1;
      ctx.stroke();
      ctx.restore();
    }

    _drawCrankAndPedal(ctx, pedal, isFar) {
      ctx.save();
      // Crank arm
      ctx.beginPath();
      ctx.moveTo(this.bb.x, this.bb.y);
      ctx.lineTo(pedal.x, pedal.y);
      ctx.strokeStyle = isFar ? '#6a6257' : '#d5ccb8';
      ctx.lineWidth = 4.2;
      ctx.lineCap = 'round';
      ctx.stroke();

      if (!isFar) {
        ctx.strokeStyle = '#756b5d';
        ctx.lineWidth = 0.9;
        ctx.stroke();
      }

      // Weighted self-leveling wooden/rubber vintage pedal
      ctx.translate(pedal.x, pedal.y);
      ctx.beginPath();
      ctx.roundRect(-9.5, -2.8, 19, 5.6, 2.4);
      ctx.fillStyle = isFar ? '#4a3a2d' : '#6c4d32';
      ctx.fill();
      ctx.strokeStyle = isFar ? '#2d231b' : '#2f2014';
      ctx.lineWidth = 1.1;
      ctx.stroke();

      // Pedal spindle pin
      ctx.beginPath();
      ctx.arc(0, 0, 1.8, 0, TAU);
      ctx.fillStyle = '#d9b566';
      ctx.fill();
      ctx.restore();
    }

    _drawBasket(ctx, state) {
      const bx = 62;
      const by = -104 + this.basketBounce * 0.45;
      const sway = Math.sin(state.time * 5.2) * 0.04 + this.basketBounce * 0.014;

      ctx.save();
      // Brass support struts from front hub & head tube
      ctx.strokeStyle = '#b9934c';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.moveTo(this.frontHub.x, this.frontHub.y);
      ctx.lineTo(bx - 4, by + 11);
      ctx.moveTo(this.headTop.x + 1, this.headTop.y + 2);
      ctx.lineTo(bx - 13, by - 5);
      ctx.stroke();

      ctx.translate(bx, by);
      ctx.rotate(sway);

      // --- Contents inside basket: Dynamically stacked collected mountain treasures! ---
      const drawIcon = global.ZheguItems && global.ZheguItems.drawTreasureIcon;
      if (drawIcon) {
        this.basketItems.forEach((item) => {
          const slot = this.basketSlots[item.slotIdx % this.basketSlots.length];
          // Spring overshoot pop-in when a new treasure lands in the basket!
          const p = item.pop;
          const popScale = p < 1 ? (1 + Math.sin(p * Math.PI) * 0.34) * (0.55 + p * 0.45) : 1;
          ctx.save();
          ctx.translate(slot.x, slot.y - (1 - p) * 9);
          ctx.rotate(slot.rot);
          drawIcon(ctx, item.type, slot.scale * popScale, state.time);
          ctx.restore();
        });
      }

      // Brief warm golden catch halo when a treasure lands inside the basket!
      if (this.basketPulse > 0.02) {
        const g = ctx.createRadialGradient(0, -10, 2, 0, -10, 28);
        g.addColorStop(0, `rgba(255, 236, 152, ${0.62 * this.basketPulse})`);
        g.addColorStop(1, 'rgba(255, 236, 152, 0)');
        ctx.fillStyle = g;
        ctx.beginPath();
        ctx.arc(0, -10, 28, 0, TAU);
        ctx.fill();
      }

      // --- Woven Rattan Basket Trapezoid ---
      ctx.beginPath();
      ctx.moveTo(-16, -9);
      ctx.lineTo(17, -9);
      ctx.lineTo(13, 13);
      ctx.lineTo(-13, 13);
      ctx.closePath();
      const bg = ctx.createLinearGradient(-16, -9, 17, 13);
      bg.addColorStop(0, '#d8aa65');
      bg.addColorStop(0.55, '#b68341');
      bg.addColorStop(1, '#8a5d27');
      ctx.fillStyle = bg;
      ctx.fill();
      ctx.strokeStyle = '#5c3c18';
      ctx.lineWidth = 1.4;
      ctx.stroke();

      // Woven rattan cross-hatch texture
      ctx.save();
      ctx.clip();
      ctx.strokeStyle = 'rgba(78, 49, 18, 0.38)';
      ctx.lineWidth = 1.1;
      for (let y = -4; y <= 10; y += 5) {
        ctx.beginPath();
        ctx.moveTo(-18, y);
        ctx.lineTo(18, y);
        ctx.stroke();
      }
      for (let x = -12; x <= 14; x += 6) {
        ctx.beginPath();
        ctx.moveTo(x, -10);
        ctx.lineTo(x - 2, 14);
        ctx.stroke();
      }
      ctx.restore();

      // Braided top rim
      ctx.beginPath();
      ctx.roundRect(-17.5, -11.5, 36, 4.4, 2.2);
      ctx.fillStyle = '#cfa05a';
      ctx.fill();
      ctx.strokeStyle = '#5c3c18';
      ctx.lineWidth = 1.2;
      ctx.stroke();

      ctx.restore();
    }

    _drawCockpit(ctx, state) {
      // Quill stem rising from head tube
      ctx.save();
      ctx.beginPath();
      ctx.moveTo(this.headTop.x, this.headTop.y);
      ctx.lineTo(this.headTop.x - 4, this.stemTop.y);
      ctx.lineTo(this.stemTop.x, this.stemTop.y);
      ctx.strokeStyle = '#d4cbb8';
      ctx.lineWidth = 4.6;
      ctx.lineCap = 'round';
      ctx.lineJoin = 'round';
      ctx.stroke();
      ctx.strokeStyle = '#686055';
      ctx.lineWidth = 1;
      ctx.stroke();

      // Swept-back mustache handlebars
      ctx.beginPath();
      ctx.moveTo(this.stemTop.x, this.stemTop.y);
      ctx.quadraticCurveTo(this.stemTop.x - 4, this.stemTop.y - 3, this.grip.x, this.grip.y);
      ctx.strokeStyle = '#dcd4c3';
      ctx.lineWidth = 4.2;
      ctx.lineCap = 'round';
      ctx.stroke();

      // Stitched dark leather handlebar grip
      ctx.beginPath();
      ctx.moveTo(this.grip.x + 8, this.grip.y - 0.5);
      ctx.lineTo(this.grip.x - 4, this.grip.y + 1.2);
      ctx.strokeStyle = '#6b3e24';
      ctx.lineWidth = 6.4;
      ctx.lineCap = 'round';
      ctx.stroke();

      // Brass bar-end plug
      ctx.beginPath();
      ctx.arc(this.grip.x - 4.5, this.grip.y + 1.3, 3.1, 0, TAU);
      ctx.fillStyle = '#e2ba64';
      ctx.fill();

      // Polished Brass Bicycle Bell (vibrates when rung!)
      const bellVib = this.bellRingTimer > 0
        ? Math.sin(this.bellRingTimer * 56) * 2.2 * (this.bellRingTimer / 1.25)
        : 0;
      const bellX = 36 + bellVib;
      const bellY = -128.5;

      // Bell mount
      ctx.fillStyle = '#5c4b35';
      ctx.fillRect(34.5, -126, 3, 4);
      // Brass dome
      ctx.beginPath();
      ctx.arc(bellX, bellY + 2, 5.4, Math.PI, 0);
      ctx.closePath();
      const bellGrad = ctx.createRadialGradient(bellX - 1.5, bellY - 1, 0.5, bellX, bellY + 1, 6);
      bellGrad.addColorStop(0, '#fff1be');
      bellGrad.addColorStop(0.5, '#dfb04e');
      bellGrad.addColorStop(1, '#865b19');
      ctx.fillStyle = bellGrad;
      ctx.fill();
      ctx.strokeStyle = '#593d12';
      ctx.lineWidth = 0.9;
      ctx.stroke();

      // Vintage Dynamo Brass Headlamp on Fork Crown
      const lampX = 52;
      const lampY = -84;
      ctx.save();
      ctx.translate(lampX, lampY);
      // Bracket
      ctx.strokeStyle = '#9c7838';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.moveTo(-9, -2);
      ctx.lineTo(-2, 0);
      ctx.stroke();
      // Bullet brass housing
      ctx.beginPath();
      ctx.ellipse(0, 0, 7.5, 5.4, 0, 0, TAU);
      ctx.fillStyle = '#c8973f';
      ctx.fill();
      ctx.strokeStyle = '#5c3f14';
      ctx.lineWidth = 1.1;
      ctx.stroke();
      // Glass lens
      ctx.beginPath();
      ctx.ellipse(6.5, 0, 2.2, 4.6, 0, 0, TAU);
      ctx.fillStyle = this.headlampPower > 0.15 ? '#fff8d4' : '#d8e4e6';
      ctx.fill();
      ctx.restore();

      ctx.restore();
    }

    _drawHeadlampCone(ctx, state) {
      ctx.save();
      const lampX = 58;
      const lampY = -84;
      const beamLen = 300 + state.speed * 0.16;
      // Linear fade from lamp lens to zero BEFORE the polygon's far edge — velvety, no hard cutoff!
      const grad = ctx.createLinearGradient(lampX, lampY, lampX + beamLen * 0.94, lampY + 26);
      grad.addColorStop(0, `rgba(255, 244, 188, ${0.46 * this.headlampPower})`);
      grad.addColorStop(0.28, `rgba(255, 232, 148, ${0.24 * this.headlampPower})`);
      grad.addColorStop(0.68, `rgba(255, 218, 124, ${0.07 * this.headlampPower})`);
      grad.addColorStop(1, 'rgba(255, 214, 120, 0)');

      ctx.beginPath();
      ctx.moveTo(lampX, lampY - 4);
      ctx.lineTo(lampX + beamLen, lampY - 40);
      ctx.lineTo(lampX + beamLen, lampY + 96);
      ctx.lineTo(lampX, lampY + 4);
      ctx.closePath();
      ctx.fillStyle = grad;
      ctx.fill();

      // Warm halo right around the glass lens
      const halo = ctx.createRadialGradient(lampX, lampY, 2, lampX, lampY, 24);
      halo.addColorStop(0, `rgba(255, 248, 210, ${0.85 * this.headlampPower})`);
      halo.addColorStop(1, 'rgba(255, 232, 160, 0)');
      ctx.fillStyle = halo;
      ctx.beginPath();
      ctx.arc(lampX, lampY, 24, 0, TAU);
      ctx.fill();
      ctx.restore();
    }

    _drawSaddle(ctx, bodyBob) {
      // Seat post
      ctx.save();
      ctx.beginPath();
      ctx.moveTo(this.seatCluster.x, this.seatCluster.y);
      ctx.lineTo(-34, -106 + bodyBob * 0.5);
      ctx.strokeStyle = '#cbc3b2';
      ctx.lineWidth = 4.2;
      ctx.stroke();

      // Tiny chrome Brooks saddle coil springs!
      const springTop = -109 + bodyBob;
      const springBot = -101;
      ctx.strokeStyle = '#8d8475';
      ctx.lineWidth = 1.4;
      [-41, -36].forEach((sx) => {
        ctx.beginPath();
        ctx.moveTo(sx, springBot);
        ctx.lineTo(sx - 2, (springBot + springTop) * 0.65);
        ctx.lineTo(sx + 2, (springBot + springTop) * 0.35);
        ctx.lineTo(sx, springTop);
        ctx.stroke();
      });

      // Riveted brown leather saddle
      ctx.translate(-34, -110 + bodyBob);
      ctx.beginPath();
      ctx.moveTo(-16, -2);
      ctx.quadraticCurveTo(-4, 2, 14, -1);
      ctx.quadraticCurveTo(18, 1.5, 13, 4.5);
      ctx.quadraticCurveTo(-4, 7, -17, 5);
      ctx.quadraticCurveTo(-21, 1.5, -16, -2);
      ctx.closePath();
      const sg = ctx.createLinearGradient(0, -3, 0, 6);
      sg.addColorStop(0, '#8f522e');
      sg.addColorStop(1, '#542c16');
      ctx.fillStyle = sg;
      ctx.fill();
      ctx.strokeStyle = '#361a0c';
      ctx.lineWidth = 1.1;
      ctx.stroke();

      // Copper rivets
      ctx.fillStyle = '#e0a962';
      [-12, -8, -4].forEach((rx) => {
        ctx.beginPath();
        ctx.arc(rx, 1.5, 1.1, 0, TAU);
        ctx.fill();
      });
      ctx.restore();
    }

    /** Draw articulated coral-orange bird leg & 3 gripping toes + rear hallux */
    _drawBirdLeg(ctx, hip, ik, pedal, isFar) {
      ctx.save();
      const legColor = isFar ? '#c46c43' : '#e48352';
      const legDark = isFar ? '#7e3f23' : '#9c4e2a';
      const featherDark = isFar ? '#2a2420' : '#3a3129';

      // Feathered upper thigh (drumstick puff tucked under body)
      const midThighX = hip.x + (ik.jointX - hip.x) * 0.56;
      const midThighY = hip.y + (ik.jointY - hip.y) * 0.56;

      ctx.beginPath();
      ctx.moveTo(hip.x - 5, hip.y);
      ctx.quadraticCurveTo(midThighX - 6, midThighY - 2, midThighX, midThighY + 2);
      ctx.lineTo(midThighX + 5, midThighY);
      ctx.quadraticCurveTo(hip.x + 8, hip.y + 3, hip.x + 5, hip.y - 2);
      ctx.closePath();
      ctx.fillStyle = featherDark;
      ctx.fill();

      // Lower tibiotarsus -> intertarsal ankle joint (hock)
      ctx.beginPath();
      ctx.moveTo(midThighX + 1, midThighY);
      ctx.lineTo(ik.jointX, ik.jointY);
      ctx.strokeStyle = legColor;
      ctx.lineWidth = 4.2;
      ctx.lineCap = 'round';
      ctx.stroke();
      ctx.strokeStyle = legDark;
      ctx.lineWidth = 0.85;
      ctx.stroke();

      // Tarsometatarsus (scaled avian lower leg) from hock to foot
      ctx.beginPath();
      ctx.moveTo(ik.jointX, ik.jointY);
      ctx.lineTo(ik.endX, ik.endY);
      ctx.strokeStyle = legColor;
      ctx.lineWidth = 3.8;
      ctx.lineCap = 'round';
      ctx.stroke();

      // Subtle avian scale notches along tarsus
      ctx.strokeStyle = legDark;
      ctx.lineWidth = 0.8;
      for (let t = 0.2; t <= 0.8; t += 0.2) {
        const sx = ik.jointX + (ik.endX - ik.jointX) * t;
        const sy = ik.jointY + (ik.endY - ik.jointY) * t;
        ctx.beginPath();
        ctx.moveTo(sx - 1.5, sy - 0.5);
        ctx.lineTo(sx + 1.5, sy + 0.5);
        ctx.stroke();
      }

      // Intertarsal ankle joint knob
      ctx.beginPath();
      ctx.arc(ik.jointX, ik.jointY, 2.5, 0, TAU);
      ctx.fillStyle = legColor;
      ctx.fill();

      // Gripping toes wrapped onto the pedal!
      const fx = ik.endX;
      const fy = ik.endY;
      ctx.strokeStyle = legColor;
      ctx.lineWidth = 2.4;
      ctx.lineCap = 'round';

      // 3 forward toes gripping over the front edge of pedal
      [
        { dx: 8.5, dy: 0.2, curlY: 3.6 },
        { dx: 7.2, dy: 1.6, curlY: 4.5 },
        { dx: 5.5, dy: 2.3, curlY: 4.2 }
      ].forEach((toe) => {
        ctx.beginPath();
        ctx.moveTo(fx, fy);
        ctx.quadraticCurveTo(fx + toe.dx * 0.7, fy + toe.dy - 1.2, fx + toe.dx, fy + toe.curlY);
        ctx.stroke();
      });

      // Rear hallux toe hugging the back edge of pedal
      ctx.beginPath();
      ctx.moveTo(fx, fy);
      ctx.quadraticCurveTo(fx - 4.5, fy + 0.5, fx - 6.5, fy + 3.4);
      ctx.stroke();

      ctx.restore();
    }

    /** Flowing Verlet red silk scarf tail */
    _drawScarfTail(ctx) {
      const nodes = this.scarfNodes;
      if (nodes.length < 3) return;

      ctx.save();
      // Main flowing silk ribbon with tapered width
      for (let i = 0; i < nodes.length - 1; i++) {
        const a = nodes[i];
        const b = nodes[i + 1];
        const t = i / (nodes.length - 1);
        ctx.beginPath();
        ctx.moveTo(a.x, a.y);
        ctx.lineTo(b.x, b.y);
        ctx.strokeStyle = i % 2 === 0 ? '#c93a2b' : '#b83224';
        ctx.lineWidth = 8.2 * (1 - t * 0.42);
        ctx.lineCap = 'round';
        ctx.stroke();
      }

      // Delicate gold silk embroidery trim along the upper edge
      ctx.beginPath();
      ctx.moveTo(nodes[0].x, nodes[0].y - 1.5);
      for (let i = 1; i < nodes.length; i++) {
        ctx.lineTo(nodes[i].x, nodes[i].y - 1.5);
      }
      ctx.strokeStyle = 'rgba(246, 206, 122, 0.7)';
      ctx.lineWidth = 1.2;
      ctx.stroke();

      // Tiny gold fringe tassels at scarf tip
      const last = nodes[nodes.length - 1];
      const prev = nodes[nodes.length - 2];
      const ang = Math.atan2(last.y - prev.y, last.x - prev.x);
      ctx.strokeStyle = '#e5bd67';
      ctx.lineWidth = 1.1;
      [-0.28, 0, 0.28].forEach((offset) => {
        ctx.beginPath();
        ctx.moveTo(last.x, last.y);
        ctx.lineTo(last.x + Math.cos(ang + offset) * 6, last.y + Math.sin(ang + offset) * 6);
        ctx.stroke();
      });

      ctx.restore();
    }

    _drawScarfCollar(ctx, bodyBob, leanAngle) {
      ctx.save();
      ctx.translate(-22, -133 + bodyBob);
      ctx.rotate(leanAngle);
      // Warm cozy wrap around the lower neck
      ctx.beginPath();
      ctx.moveTo(5, -16);
      ctx.quadraticCurveTo(18, -10, 24, -15);
      ctx.quadraticCurveTo(25, -8, 14, -4);
      ctx.quadraticCurveTo(4, -7, 3, -14);
      ctx.closePath();
      const grad = ctx.createLinearGradient(4, -16, 24, -5);
      grad.addColorStop(0, '#dc4836');
      grad.addColorStop(1, '#9e261b');
      ctx.fillStyle = grad;
      ctx.fill();
      ctx.strokeStyle = '#701810';
      ctx.lineWidth = 1;
      ctx.stroke();
      ctx.restore();
    }

    /**
     * Anatomically accurate Chinese Francolin (中华鹧鸪) torso, tail, pearled chest,
     * golden-ochre face mask with crisp black eye & malar stripes, and expressive beak/eye.
     */
    _drawFrancolinBodyAndHead(ctx, bodyBob, leanAngle, state) {
      ctx.save();
      ctx.translate(-22, -133 + bodyBob);
      ctx.rotate(leanAngle);

      // Subtle breathing & tail balance wag
      const breath = Math.sin(state.time * 3.8) * 0.015;
      const tailWag = Math.sin(state.time * 6.5) * 0.06 + (state.isAirborne ? -0.18 : 0);

      // === 1. SHORT BARRED GAMEBIRD TAIL ===
      ctx.save();
      ctx.translate(-34, 4);
      ctx.rotate(-0.24 + tailWag);
      const tailFeathers = [
        { ang: -0.16, len: 31, w: 7.5, col: '#4e3927' },
        { ang: 0.0,   len: 34, w: 8.2, col: '#3d2c1e' },
        { ang: 0.16,  len: 29, w: 7.4, col: '#5a412c' }
      ];
      tailFeathers.forEach((tf) => {
        ctx.save();
        ctx.rotate(tf.ang);
        ctx.beginPath();
        ctx.moveTo(0, -tf.w * 0.45);
        ctx.quadraticCurveTo(-tf.len * 0.7, -tf.w * 0.6, -tf.len, 0);
        ctx.quadraticCurveTo(-tf.len * 0.7, tf.w * 0.6, 0, tf.w * 0.45);
        ctx.closePath();
        ctx.fillStyle = tf.col;
        ctx.fill();

        // Fine cream transverse tail bars (classic francolin feature)
        ctx.strokeStyle = 'rgba(235, 214, 172, 0.62)';
        ctx.lineWidth = 1.25;
        for (let bx = -9; bx > -tf.len + 5; bx -= 5.5) {
          ctx.beginPath();
          ctx.moveTo(bx, -tf.w * 0.35);
          ctx.lineTo(bx + 1.5, tf.w * 0.35);
          ctx.stroke();
        }
        ctx.restore();
      });

      // Warm rufous-amber undertail covert tuft (尾下覆羽 — unmistakable Chinese Francolin trait!)
      ctx.beginPath();
      ctx.ellipse(-8, 8, 11, 6.5, 0.25, 0, TAU);
      ctx.fillStyle = '#c86f36';
      ctx.fill();
      ctx.restore();

      // === 2. PLUMP TEARDROP GAMEBIRD TORSO ===
      ctx.save();
      ctx.scale(1 + breath, 1 - breath * 0.6);

      const torsoPath = new Path2D();
      torsoPath.moveTo(14, -22); // Front neck join
      torsoPath.bezierCurveTo(36, -16, 40, 10, 24, 24); // Proud rounded breast
      torsoPath.bezierCurveTo(8, 36, -24, 33, -37, 14); // Belly & rump
      torsoPath.bezierCurveTo(-42, 3, -34, -14, -16, -21); // Chestnut back
      torsoPath.bezierCurveTo(-4, -26, 6, -25, 14, -22);
      torsoPath.closePath();

      // Base obsidian-charcoal plumage gradient
      const bodyGrad = ctx.createLinearGradient(-15, -24, 15, 32);
      bodyGrad.addColorStop(0, '#5a3d28');   // Warm umber back
      bodyGrad.addColorStop(0.32, '#2d2621'); // Rich charcoal breast
      bodyGrad.addColorStop(0.78, '#231e1b');
      bodyGrad.addColorStop(1, '#4d3a2a');   // Soft buff-ochre underbelly
      ctx.fillStyle = bodyGrad;
      ctx.fill(torsoPath);

      // Clip inside torso to paint the signature 中华鹧鸪 Pearled Plumage (黑白珍珠斑)!
      ctx.save();
      ctx.clip(torsoPath);

      // Warm chestnut-russet upper back & mantle saddle
      ctx.beginPath();
      ctx.ellipse(-14, -16, 26, 13, -0.18, 0, TAU);
      ctx.fillStyle = '#7b492c';
      ctx.fill();

      // Warm buff-cream lower belly glow
      const bellyGrad = ctx.createRadialGradient(4, 30, 3, 4, 28, 22);
      bellyGrad.addColorStop(0, 'rgba(232, 198, 142, 0.72)');
      bellyGrad.addColorStop(1, 'rgba(232, 198, 142, 0)');
      ctx.fillStyle = bellyGrad;
      ctx.fillRect(-35, 10, 75, 28);

      // Signature Crisp White/Cream Teardrop Pearl Spots (珍珠斑羽)
      this.pearlSpots.forEach((sp) => {
        ctx.save();
        ctx.translate(sp.x, sp.y);
        ctx.rotate(sp.rot);
        ctx.beginPath();
        ctx.ellipse(0, 0, sp.rx, sp.ry, 0, 0, TAU);
        ctx.fillStyle = '#f4ead2';
        ctx.fill();
        // Subtle dark feather rim shadow for depth
        ctx.strokeStyle = 'rgba(24, 18, 14, 0.35)';
        ctx.lineWidth = 0.65;
        ctx.stroke();
        ctx.restore();
      });

      // Buff-gold longitudinal shaft streaks along the chestnut upper mantle
      ctx.strokeStyle = 'rgba(236, 206, 146, 0.65)';
      ctx.lineWidth = 1.4;
      for (let i = 0; i < 6; i++) {
        const mx = -28 + i * 7.5;
        const my = -16 + Math.abs(i - 2.5) * 1.1;
        ctx.beginPath();
        ctx.moveTo(mx, my);
        ctx.lineTo(mx + 6, my + 2.2);
        ctx.stroke();
      }
      ctx.restore();

      // Subtle warm ink outline around torso
      ctx.strokeStyle = 'rgba(38, 28, 20, 0.65)';
      ctx.lineWidth = 1.3;
      ctx.stroke(torsoPath);
      ctx.restore();

      // === 3. PROUD NECK & HEAD WITH SIGNATURE FRANCOLIN FACE MASK ===
      // Head bobs slightly & tilts up cheerfully when calling "行不得也哥哥!"
      const callTilt = this.callTimer > 1.7
        ? -0.24 * Math.sin(((this.callTimer - 1.7) / 0.9) * Math.PI)
        : 0;
      const headBobY = Math.sin(this.crankAngle * 2) * 1.1;

      ctx.save();
      ctx.translate(15, -18 + headBobY);
      ctx.rotate(callTilt);

      // Sturdy speckled neck joining head to chest
      ctx.beginPath();
      ctx.moveTo(-10, 4);
      ctx.quadraticCurveTo(-9, -15, -2, -26);
      ctx.lineTo(13, -22);
      ctx.quadraticCurveTo(16, -8, 11, 8);
      ctx.closePath();
      ctx.fillStyle = '#2d2621';
      ctx.fill();

      // Mini pearls on neck
      ctx.fillStyle = '#f2e6cb';
      [[-4, -6], [2, -8], [7, -4], [-2, 0], [5, 2], [-5, -13], [1, -15]].forEach(([px, py]) => {
        ctx.beginPath();
        ctx.arc(px, py, 1.7, 0, TAU);
        ctx.fill();
      });

      // Head silhouette (plump, rounded gamebird head)
      ctx.beginPath();
      ctx.ellipse(6, -29, 17.5, 14.5, -0.06, 0, TAU);
      ctx.fillStyle = '#e7b568'; // Warm ochre-golden face base
      ctx.fill();
      ctx.strokeStyle = 'rgba(54, 36, 20, 0.55)';
      ctx.lineWidth = 1.2;
      ctx.stroke();

      // Clip head features cleanly inside the head oval
      ctx.save();
      ctx.beginPath();
      ctx.ellipse(6, -29, 17.5, 14.5, -0.06, 0, TAU);
      ctx.clip();

      // 1. Dark chestnut-brown crown cap (头顶栗褐色羽冠)
      ctx.beginPath();
      ctx.ellipse(3, -40, 19, 9.5, -0.1, 0, TAU);
      ctx.fillStyle = '#5c3821';
      ctx.fill();

      // 2. Warm golden-buff eyebrow stripe (眉纹)
      ctx.beginPath();
      ctx.moveTo(-9, -35);
      ctx.quadraticCurveTo(6, -39, 22, -33);
      ctx.strokeStyle = '#f2c777';
      ctx.lineWidth = 3.2;
      ctx.stroke();

      // 3. Crisp cream-white cheek patch (招牌白色脸颊块)
      ctx.beginPath();
      ctx.ellipse(10, -25, 12, 6.2, -0.08, 0, TAU);
      ctx.fillStyle = '#fbf4e4';
      ctx.fill();

      // 4. Signature Jet-Black Eye-Stripe (过眼黑纹)
      ctx.beginPath();
      ctx.moveTo(-7, -30.5);
      ctx.quadraticCurveTo(7, -32.5, 23, -28.5);
      ctx.strokeStyle = '#1f1a17';
      ctx.lineWidth = 3.2;
      ctx.lineCap = 'round';
      ctx.stroke();

      // 5. Signature Jet-Black Malar / Mustache Stripe framing the bright throat! (颧部黑纹)
      ctx.beginPath();
      ctx.moveTo(-5, -20.5);
      ctx.quadraticCurveTo(8, -19, 22, -23.5);
      ctx.strokeStyle = '#1f1a17';
      ctx.lineWidth = 2.9;
      ctx.lineCap = 'round';
      ctx.stroke();

      // 6. Bright warm cream-ochre throat patch beneath mustache stripe
      ctx.beginPath();
      ctx.ellipse(10, -16, 11, 5.2, 0.06, 0, TAU);
      ctx.fillStyle = '#f7dfaa';
      ctx.fill();

      ctx.restore();

      // Little breeze-ruffled chestnut crown feather tuft at the back of the head!
      const tuftFlutter = Math.sin(state.time * 13 + state.speed * 0.05) * 2.2;
      ctx.save();
      ctx.strokeStyle = '#5b3720';
      ctx.lineWidth = 2.2;
      ctx.lineCap = 'round';
      ctx.beginPath();
      ctx.moveTo(-7, -37);
      ctx.quadraticCurveTo(-14, -42 + tuftFlutter * 0.4, -17, -38 + tuftFlutter);
      ctx.moveTo(-4, -40);
      ctx.quadraticCurveTo(-11, -46 + tuftFlutter * 0.3, -15, -43 + tuftFlutter * 0.8);
      ctx.stroke();
      ctx.restore();

      // === 4. ARTICULATED HORN BEAK (Opens rhythmically when calling!) ===
      let beakOpen = 0;
      if (this.callTimer > 1.75) {
        const phase = (2.6 - this.callTimer) * 6.5;
        beakOpen = Math.max(0, Math.sin(phase * Math.PI)) * 0.34;
      }
      ctx.save();
      ctx.translate(21, -28.5);

      // Upper slightly decurved beak
      ctx.save();
      ctx.rotate(-beakOpen * 0.55);
      ctx.beginPath();
      ctx.moveTo(-2, -3.4);
      ctx.quadraticCurveTo(8, -4.2, 13.5, 1.4);
      ctx.quadraticCurveTo(6, 0.8, -2, 1.2);
      ctx.closePath();
      ctx.fillStyle = '#2d2622';
      ctx.fill();
      // Beak ridge highlight
      ctx.strokeStyle = 'rgba(230, 212, 184, 0.45)';
      ctx.lineWidth = 0.9;
      ctx.beginPath();
      ctx.moveTo(0, -2.1);
      ctx.quadraticCurveTo(6, -2.5, 10, 0);
      ctx.stroke();
      ctx.restore();

      // Lower beak mandible
      ctx.save();
      ctx.rotate(beakOpen * 0.85);
      ctx.beginPath();
      ctx.moveTo(-2, 0.8);
      ctx.lineTo(10.5, 1.8);
      ctx.quadraticCurveTo(5, 4.6, -2, 3.8);
      ctx.closePath();
      ctx.fillStyle = '#473c35';
      ctx.fill();
      ctx.restore();

      // Warm coral inner mouth when singing
      if (beakOpen > 0.08) {
        ctx.beginPath();
        ctx.moveTo(0, 0);
        ctx.lineTo(7, 0.8);
        ctx.lineTo(0, 2.2);
        ctx.closePath();
        ctx.fillStyle = '#d46b5e';
        ctx.fill();
      }
      ctx.restore();

      // === 5. EXPRESSIVE EYE ===
      const eyeX = 11.5;
      const eyeY = -30.5;
      const isHappySquint = this.bellRingTimer > 0.4 || this.callTimer > 1.7;

      if (isHappySquint) {
        // Joyful curved smiling eye arc!
        ctx.beginPath();
        ctx.arc(eyeX, eyeY + 1.5, 3.8, Math.PI * 1.12, Math.PI * 1.88);
        ctx.strokeStyle = '#1c1714';
        ctx.lineWidth = 2.2;
        ctx.lineCap = 'round';
        ctx.stroke();
      } else if (this.blinkAmount > 0.65) {
        // Natural blink
        ctx.beginPath();
        ctx.moveTo(eyeX - 3.6, eyeY);
        ctx.quadraticCurveTo(eyeX, eyeY + 1.4, eyeX + 3.6, eyeY);
        ctx.strokeStyle = '#1c1714';
        ctx.lineWidth = 1.9;
        ctx.lineCap = 'round';
        ctx.stroke();
      } else {
        // Warm glossy dark espresso eye with amber iris ring & sky catchlight
        ctx.beginPath();
        ctx.arc(eyeX, eyeY, 4.3, 0, TAU);
        ctx.fillStyle = '#5c341d';
        ctx.fill();

        ctx.beginPath();
        ctx.arc(eyeX + 0.3, eyeY, 3.2, 0, TAU);
        ctx.fillStyle = '#14100d';
        ctx.fill();

        // Crisp specular catchlight
        ctx.beginPath();
        ctx.arc(eyeX + 1.4, eyeY - 1.3, 1.35, 0, TAU);
        ctx.fillStyle = '#fffdf8';
        ctx.fill();

        ctx.beginPath();
        ctx.arc(eyeX - 1.1, eyeY + 1.3, 0.65, 0, TAU);
        ctx.fillStyle = 'rgba(255, 240, 210, 0.55)';
        ctx.fill();
      }

      // === 6. OPTIONAL MINIATURE BRASS AVIATOR GOGGLES ===
      if (this.showGear) {
        ctx.save();
        // Strap wrapping neatly around crown
        ctx.strokeStyle = '#6c4123';
        ctx.lineWidth = 3.2;
        ctx.beginPath();
        ctx.moveTo(-10, -35);
        ctx.quadraticCurveTo(2, -41, 14, -38.5);
        ctx.stroke();

        // Brass goggle rim perched jauntily above brow
        ctx.translate(11.5, -39.5);
        ctx.rotate(-0.18);
        ctx.beginPath();
        ctx.ellipse(0, 0, 5.8, 4.4, 0, 0, TAU);
        const glassGrad = ctx.createLinearGradient(-4, -4, 4, 4);
        glassGrad.addColorStop(0, 'rgba(225, 246, 248, 0.88)');
        glassGrad.addColorStop(0.55, 'rgba(130, 185, 195, 0.72)');
        glassGrad.addColorStop(1, 'rgba(72, 118, 128, 0.8)');
        ctx.fillStyle = glassGrad;
        ctx.fill();
        ctx.strokeStyle = '#cfa049';
        ctx.lineWidth = 2.1;
        ctx.stroke();

        // Glass glint
        ctx.beginPath();
        ctx.moveTo(-2.8, -1.6);
        ctx.lineTo(1.2, -2.5);
        ctx.strokeStyle = 'rgba(255, 255, 255, 0.85)';
        ctx.lineWidth = 1.2;
        ctx.lineCap = 'round';
        ctx.stroke();
        ctx.restore();
      }

      ctx.restore(); // End head
      ctx.restore(); // End torso
    }

    /**
     * Delicate celadon-white wind ribbons streaming around wheels and wings when flying
     */
    _drawFlightAura(ctx, state, bodyBob) {
      const strength = state.isFlying ? 1 : Math.max(0, (this.wingFlap - 0.55) * 1.4);
      if (strength <= 0.02) return;

      ctx.save();
      const col = state.nightFactor > 0.5
        ? `rgba(218, 242, 255, ${0.32 * strength})`
        : `rgba(255, 252, 238, ${0.58 * strength})`;
      ctx.strokeStyle = col;
      ctx.lineCap = 'round';

      const ribbons = [
        { x: -102, y: -32, len: 64, phase: 0.0, w: 2.2 },
        { x: -112, y: -56, len: 82, phase: 1.4, w: 1.8 },
        { x: -58,  y: -156 + bodyBob, len: 74, phase: 2.5, w: 2.0 }
      ];
      ribbons.forEach((rb) => {
        const wave = Math.sin(state.time * 10 + rb.phase) * 5.5;
        ctx.lineWidth = rb.w;
        ctx.beginPath();
        ctx.moveTo(rb.x + 28, rb.y);
        ctx.quadraticCurveTo(rb.x - rb.len * 0.2, rb.y + wave, rb.x - rb.len, rb.y - wave * 0.6);
        ctx.stroke();
      });
      ctx.restore();
    }

    /**
     * Far-side spread wing rising behind the partridge's back during flight or bunny-hops
     */
    _drawFarWing(ctx, bodyBob, state) {
      const spread = Math.min(1.4, this.wingFlap);
      ctx.save();
      ctx.translate(-12, -142 + bodyBob);
      const beat = Math.sin(state.time * 13.5 - 0.35) * 0.26 * (state.isFlying ? 1 : 0.45);
      ctx.rotate(-0.92 - spread * 0.48 + beat);

      const len = 34 + spread * 22;
      ctx.beginPath();
      ctx.moveTo(0, 0);
      ctx.bezierCurveTo(len * 0.35, -18, len * 0.85, -14, len, -2);
      ctx.quadraticCurveTo(len * 0.85, 8, len * 0.4, 9);
      ctx.quadraticCurveTo(len * 0.12, 8, 0, 4);
      ctx.closePath();

      const wg = ctx.createLinearGradient(0, -14, len, 8);
      wg.addColorStop(0, '#5a3620');
      wg.addColorStop(1, '#2b1b12');
      ctx.fillStyle = wg;
      ctx.fill();
      ctx.strokeStyle = 'rgba(235, 208, 156, 0.45)';
      ctx.lineWidth = 1.1;
      ctx.stroke();
      ctx.restore();
    }

    /**
     * Near-side Spotted Wing reaching gracefully forward to hold the handlebar grip,
     * OR spreading wide and beating joyfully during flight & bunny-hops!
     */
    _drawNearWing(ctx, bodyBob, leanAngle, state) {
      ctx.save();
      // Wing shoulder pivot on the bird's flank
      const shoulderX = -20;
      const shoulderY = -134 + bodyBob;

      // Target wingtip: gripping handlebar on ground, or beating wide in flight!
      const isFullFlight = state.isFlying;
      const tipX = isFullFlight
        ? shoulderX - 18 - Math.cos(state.time * 13.5) * 10
        : this.grip.x + 1 - this.wingFlap * 18;
      const tipY = isFullFlight
        ? shoulderY - 36 - Math.sin(state.time * 13.5) * 28
        : this.grip.y - 1 - this.wingFlap * 36;

      const dx = tipX - shoulderX;
      const dy = tipY - shoulderY;
      const wingAngle = Math.atan2(dy, dx);
      const wingLen = isFullFlight ? Math.max(54, Math.hypot(dx, dy)) : Math.hypot(dx, dy);

      ctx.translate(shoulderX, shoulderY);
      ctx.rotate(wingAngle);

      // Wing silhouette (scalloped chestnut & spotted coverts + splayed primary feathers)
      const spreadExtra = isFullFlight ? 10 : this.wingFlap * 8;
      ctx.beginPath();
      ctx.moveTo(-10, -4);
      ctx.bezierCurveTo(wingLen * 0.25, -16 - spreadExtra, wingLen * 0.75, -11 - spreadExtra * 0.4, wingLen + 5, -2);
      ctx.quadraticCurveTo(wingLen + 8, 3, wingLen - 2, 7 + spreadExtra * 0.25);
      ctx.bezierCurveTo(wingLen * 0.65, 11 + spreadExtra * 0.7, wingLen * 0.15, 13, -12, 6);
      ctx.quadraticCurveTo(-16, 1, -10, -4);
      ctx.closePath();

      const wg = ctx.createLinearGradient(0, -14, wingLen, 12);
      wg.addColorStop(0, '#7c4c2d');
      wg.addColorStop(0.5, '#593722');
      wg.addColorStop(1, '#362318');
      ctx.fillStyle = wg;
      ctx.fill();
      ctx.strokeStyle = 'rgba(38, 24, 15, 0.7)';
      ctx.lineWidth = 1.2;
      ctx.stroke();

      // Layered buff-gold wingbar scallops & chestnut-barred flight feathers
      ctx.save();
      ctx.clip();

      // Row 1 & 2: Ocellated buff wing coverts
      for (let r = 0; r < 2; r++) {
        for (let i = 0; i < 5; i++) {
          const fx = -2 + i * 7.8 + r * 3.5;
          const fy = -5 + r * 6.5;
          ctx.beginPath();
          ctx.ellipse(fx, fy, 4.4, 2.8, 0.1, 0, TAU);
          ctx.fillStyle = r === 0 ? '#9c6238' : '#734527';
          ctx.fill();
          ctx.strokeStyle = '#ebd4a2';
          ctx.lineWidth = 1.15;
          ctx.stroke();
        }
      }

      // Primary flight feather bars near wingtip
      ctx.strokeStyle = 'rgba(235, 208, 156, 0.55)';
      ctx.lineWidth = 1.3;
      for (let i = 0; i < 5; i++) {
        const px = wingLen * 0.52 + i * 5.0;
        ctx.beginPath();
        ctx.moveTo(px, -10);
        ctx.lineTo(px + 2, 10);
        ctx.stroke();
      }
      ctx.restore();

      // Cute wingtip primary feathers wrapping gently around the leather handlebar grip when grounded!
      if (!isFullFlight && this.wingFlap < 0.25) {
        ctx.fillStyle = '#4a3020';
        ctx.strokeStyle = '#291a10';
        ctx.lineWidth = 0.8;
        [-2, 1.5, 4.8].forEach((oy, idx) => {
          ctx.beginPath();
          ctx.ellipse(wingLen + 1.5 - idx * 1.1, oy, 4.5, 1.9, 0.28, 0, TAU);
          ctx.fill();
          ctx.stroke();
        });
      }

      ctx.restore();
    }

    _drawBellRipples(ctx) {
      const progress = 1 - this.bellRingTimer / 1.25;
      const bx = 36;
      const by = -129;
      ctx.save();
      for (let i = 0; i < 3; i++) {
        const p = (progress * 1.4 - i * 0.22);
        if (p <= 0 || p >= 1) continue;
        const r = 8 + p * 38;
        const alpha = (1 - p) * 0.72;
        ctx.beginPath();
        ctx.arc(bx, by, r, -Math.PI * 0.85, Math.PI * 0.15);
        ctx.strokeStyle = `rgba(238, 184, 72, ${alpha})`;
        ctx.lineWidth = 2.2 * (1 - p * 0.5);
        ctx.stroke();
      }
      ctx.restore();
    }

    _drawSongOverlay(ctx, bodyBob, pitch) {
      // Musical notes floating upward
      if (this.callNotes.length > 0) {
        ctx.save();
        this.callNotes.forEach((n) => {
          ctx.globalAlpha = Math.max(0, Math.min(1, n.life));
          ctx.font = `600 ${n.size}px "Noto Serif SC", serif`;
          ctx.fillStyle = '#c4462c';
          ctx.fillText(n.glyph, n.x, n.y);
        });
        ctx.restore();
      }

      // Delicate rice-paper speech bubble with poetic call (kept horizontally upright!)
      if (this.callTimer > 0 && this.callText) {
        const fadeIn = Math.min(1, (2.6 - this.callTimer) / 0.22);
        const fadeOut = Math.min(1, this.callTimer / 0.45);
        const alpha = fadeIn * fadeOut;

        ctx.save();
        ctx.globalAlpha = alpha;
        const bx = 22;
        const by = -204 + bodyBob - (1 - fadeIn) * 8;
        ctx.translate(bx, by);
        ctx.rotate(-(pitch || 0));

        ctx.font = '600 14.5px "Noto Serif SC", "Songti SC", serif';
        const metrics = ctx.measureText(this.callText);
        const padX = 14;
        const boxW = metrics.width + padX * 2;
        const boxH = 32;

        // Rice-paper pill bubble
        ctx.beginPath();
        ctx.roundRect(-boxW * 0.22, -boxH, boxW, boxH, 16);
        ctx.fillStyle = 'rgba(252, 247, 236, 0.95)';
        ctx.fill();
        ctx.strokeStyle = 'rgba(184, 66, 43, 0.48)';
        ctx.lineWidth = 1.3;
        ctx.stroke();

        // Tiny pointer tail toward beak
        ctx.beginPath();
        ctx.moveTo(-2, 0);
        ctx.lineTo(-8, 8);
        ctx.lineTo(7, 0);
        ctx.closePath();
        ctx.fillStyle = 'rgba(252, 247, 236, 0.95)';
        ctx.fill();

        // Calligraphy text
        ctx.fillStyle = '#2d231b';
        ctx.textBaseline = 'middle';
        ctx.fillText(this.callText, -boxW * 0.22 + padX, -boxH * 0.5 + 0.5);
        ctx.restore();
      }
    }
  }

  global.ZheguPartridge = PartridgeCyclist;
})(window);
