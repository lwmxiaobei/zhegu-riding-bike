/**
 * Procedural Web Audio API soundscape for 《鹧鸪骑行记》
 * Synthesizes brass bicycle bell, Chinese francolin ("行不得也哥哥") call,
 * speed-reactive wind/bamboo breeze, freewheel clicks, splashes, and pentatonic chimes.
 */
(function (global) {
  'use strict';

  class SoundEngine {
    constructor() {
      this.ctx = null;
      this.enabled = false;
      this.masterGain = null;
      this.windGain = null;
      this.windFilter = null;
      this.noiseBuffer = null;
      this.lastTickTime = 0;
    }

    init() {
      if (this.ctx) return;
      const AudioCtx = global.AudioContext || global.webkitAudioContext;
      if (!AudioCtx) return;

      this.ctx = new AudioCtx();
      this.masterGain = this.ctx.createGain();
      this.masterGain.gain.value = 0.0001;
      this.masterGain.connect(this.ctx.destination);

      // Build 3-second soft pink noise buffer for wind, splashes & mechanical ticks
      const sampleRate = this.ctx.sampleRate;
      const length = sampleRate * 3;
      this.noiseBuffer = this.ctx.createBuffer(1, length, sampleRate);
      const data = this.noiseBuffer.getChannelData(0);
      let b0 = 0, b1 = 0, b2 = 0, b3 = 0, b4 = 0, b5 = 0, b6 = 0;
      for (let i = 0; i < length; i++) {
        const white = Math.random() * 2 - 1;
        b0 = 0.99886 * b0 + white * 0.0555179;
        b1 = 0.99332 * b1 + white * 0.0750759;
        b2 = 0.96900 * b2 + white * 0.1538520;
        b3 = 0.86650 * b3 + white * 0.3104856;
        b4 = 0.55000 * b4 + white * 0.5329522;
        b5 = -0.7616 * b5 - white * 0.0168980;
        data[i] = (b0 + b1 + b2 + b3 + b4 + b5 + b6 + white * 0.5362) * 0.06;
        b6 = white * 0.115926;
      }

      // Continuous wind / bamboo leaf rustle bed
      const windSrc = this.ctx.createBufferSource();
      windSrc.buffer = this.noiseBuffer;
      windSrc.loop = true;

      this.windFilter = this.ctx.createBiquadFilter();
      this.windFilter.type = 'bandpass';
      this.windFilter.frequency.value = 340;
      this.windFilter.Q.value = 1.4;

      this.windGain = this.ctx.createGain();
      this.windGain.gain.value = 0.04;

      windSrc.connect(this.windFilter);
      this.windFilter.connect(this.windGain);
      this.windGain.connect(this.masterGain);
      windSrc.start();
    }

    setEnabled(flag) {
      if (flag && !this.ctx) {
        this.init();
      }
      this.enabled = Boolean(flag);
      if (!this.ctx) return;

      if (this.enabled && this.ctx.state === 'suspended') {
        this.ctx.resume();
      }
      const now = this.ctx.currentTime;
      this.masterGain.gain.cancelScheduledValues(now);
      this.masterGain.gain.setTargetAtTime(this.enabled ? 0.65 : 0.0001, now, 0.08);
    }

    updateWind(speedNorm, isAirborne) {
      if (!this.enabled || !this.ctx || !this.windFilter) return;
      const now = this.ctx.currentTime;
      const clamped = Math.max(0, Math.min(1.8, speedNorm));
      const targetFreq = 260 + clamped * 680 + (isAirborne ? 180 : 0);
      const targetGain = 0.025 + clamped * 0.095 + (isAirborne ? 0.03 : 0);
      this.windFilter.frequency.setTargetAtTime(targetFreq, now, 0.12);
      this.windGain.gain.setTargetAtTime(targetGain, now, 0.12);
    }

    /** Crisp dual-strike vintage brass bicycle bell ("叮-铃铃!") */
    playBell() {
      if (!this.enabled || !this.ctx) return;
      const now = this.ctx.currentTime;
      const strikes = [0, 0.115];

      strikes.forEach((offset, idx) => {
        const t = now + offset;
        const amp = idx === 0 ? 0.24 : 0.3;
        const partials = [
          { freq: 1568, gain: 1.0, decay: 1.15 },
          { freq: 3148, gain: 0.48, decay: 0.78 },
          { freq: 4795, gain: 0.22, decay: 0.45 },
          { freq: 6320, gain: 0.1, decay: 0.26 }
        ];

        partials.forEach((p) => {
          const osc = this.ctx.createOscillator();
          const gain = this.ctx.createGain();
          osc.type = 'sine';
          osc.frequency.setValueAtTime(p.freq, t);

          gain.gain.setValueAtTime(0.0001, t);
          gain.gain.linearRampToValueAtTime(amp * p.gain, t + 0.004);
          gain.gain.exponentialRampToValueAtTime(0.0001, t + p.decay);

          osc.connect(gain);
          gain.connect(this.masterGain);
          osc.start(t);
          osc.stop(t + p.decay + 0.03);
        });
      });
    }

    /** Expressive Chinese francolin song motif: "行·不·得·也·哥·哥!" */
    playPartridgeCall() {
      if (!this.enabled || !this.ctx) return;
      const now = this.ctx.currentTime;

      // 6 lilting syllables mimicking Francolinus pintadeanus rhythmic cadence
      const notes = [
        { t: 0.00, dur: 0.09, f0: 1180, f1: 1460, vol: 0.18 }, // 行
        { t: 0.11, dur: 0.08, f0: 1520, f1: 1260, vol: 0.15 }, // 不
        { t: 0.21, dur: 0.11, f0: 1320, f1: 1740, vol: 0.21 }, // 得
        { t: 0.34, dur: 0.09, f0: 1620, f1: 1380, vol: 0.16 }, // 也
        { t: 0.46, dur: 0.12, f0: 1480, f1: 1860, vol: 0.22 }, // 哥
        { t: 0.61, dur: 0.17, f0: 1780, f1: 1340, vol: 0.20 }  // 哥~
      ];

      notes.forEach((n) => {
        const start = now + n.t;
        const osc = this.ctx.createOscillator();
        const overtone = this.ctx.createOscillator();
        const filter = this.ctx.createBiquadFilter();
        const gain = this.ctx.createGain();

        osc.type = 'triangle';
        overtone.type = 'sine';

        osc.frequency.setValueAtTime(n.f0, start);
        osc.frequency.exponentialRampToValueAtTime(n.f1, start + n.dur * 0.72);
        osc.frequency.exponentialRampToValueAtTime(n.f1 * 0.94, start + n.dur);

        overtone.frequency.setValueAtTime(n.f0 * 2.01, start);
        overtone.frequency.exponentialRampToValueAtTime(n.f1 * 1.98, start + n.dur);

        filter.type = 'bandpass';
        filter.frequency.setValueAtTime((n.f0 + n.f1) * 0.55, start);
        filter.Q.value = 2.4;

        const overGain = this.ctx.createGain();
        overGain.gain.value = 0.25;

        gain.gain.setValueAtTime(0.0001, start);
        gain.gain.linearRampToValueAtTime(n.vol, start + 0.014);
        gain.gain.exponentialRampToValueAtTime(0.0001, start + n.dur);

        osc.connect(filter);
        overtone.connect(overGain);
        overGain.connect(filter);
        filter.connect(gain);
        gain.connect(this.masterGain);

        osc.start(start);
        overtone.start(start);
        osc.stop(start + n.dur + 0.02);
        overtone.stop(start + n.dur + 0.02);
      });
    }

    /** Subtle freewheel hub ratchet tick when coasting */
    tickFreewheel(intervalSec) {
      if (!this.enabled || !this.ctx) return;
      const now = this.ctx.currentTime;
      if (now - this.lastTickTime < Math.max(0.045, intervalSec)) return;
      this.lastTickTime = now;

      const osc = this.ctx.createOscillator();
      const gain = this.ctx.createGain();
      osc.type = 'triangle';
      osc.frequency.setValueAtTime(2400 + Math.random() * 240, now);
      osc.frequency.exponentialRampToValueAtTime(900, now + 0.012);

      gain.gain.setValueAtTime(0.032, now);
      gain.gain.exponentialRampToValueAtTime(0.0001, now + 0.014);

      osc.connect(gain);
      gain.connect(this.masterGain);
      osc.start(now);
      osc.stop(now + 0.018);
    }

    /** Soft airy hop whoosh */
    playHop() {
      if (!this.enabled || !this.ctx) return;
      const now = this.ctx.currentTime;
      const osc = this.ctx.createOscillator();
      const gain = this.ctx.createGain();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(190, now);
      osc.frequency.exponentialRampToValueAtTime(420, now + 0.14);

      gain.gain.setValueAtTime(0.001, now);
      gain.gain.linearRampToValueAtTime(0.11, now + 0.025);
      gain.gain.exponentialRampToValueAtTime(0.0001, now + 0.16);

      osc.connect(gain);
      gain.connect(this.masterGain);
      osc.start(now);
      osc.stop(now + 0.18);
    }

    /** Rubber tire landing thump */
    playLand() {
      if (!this.enabled || !this.ctx) return;
      const now = this.ctx.currentTime;
      const osc = this.ctx.createOscillator();
      const gain = this.ctx.createGain();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(135, now);
      osc.frequency.exponentialRampToValueAtTime(52, now + 0.09);

      gain.gain.setValueAtTime(0.14, now);
      gain.gain.exponentialRampToValueAtTime(0.0001, now + 0.1);

      osc.connect(gain);
      gain.connect(this.masterGain);
      osc.start(now);
      osc.stop(now + 0.12);
    }

    /** Sparkling puddle splash */
    playSplash() {
      if (!this.enabled || !this.ctx || !this.noiseBuffer) return;
      const now = this.ctx.currentTime;
      const src = this.ctx.createBufferSource();
      src.buffer = this.noiseBuffer;

      const filter = this.ctx.createBiquadFilter();
      filter.type = 'bandpass';
      filter.frequency.setValueAtTime(1400, now);
      filter.frequency.exponentialRampToValueAtTime(3200, now + 0.14);
      filter.Q.value = 1.2;

      const gain = this.ctx.createGain();
      gain.gain.setValueAtTime(0.001, now);
      gain.gain.linearRampToValueAtTime(0.22, now + 0.015);
      gain.gain.exponentialRampToValueAtTime(0.0001, now + 0.24);

      src.connect(filter);
      filter.connect(gain);
      gain.connect(this.masterGain);
      src.start(now, Math.random() * 1.5, 0.26);
    }

    /** Gentle Chinese pentatonic pluck when passing a scenic landmark */
    playLandmarkChime() {
      if (!this.enabled || !this.ctx) return;
      const now = this.ctx.currentTime;
      // D major pentatonic: D5, E5, F#5, A5, B5
      const freqs = [587.33, 659.25, 739.99, 880.0];
      freqs.forEach((f, idx) => {
        const t = now + idx * 0.09;
        const osc = this.ctx.createOscillator();
        const gain = this.ctx.createGain();
        osc.type = 'triangle';
        osc.frequency.setValueAtTime(f, t);

        gain.gain.setValueAtTime(0.0001, t);
        gain.gain.linearRampToValueAtTime(0.075, t + 0.01);
        gain.gain.exponentialRampToValueAtTime(0.0001, t + 0.85);

        osc.connect(gain);
        gain.connect(this.masterGain);
        osc.start(t);
        osc.stop(t + 0.9);
      });
    }

    /** Crisp ascending pentatonic chime when collecting a treasure into the basket */
    playCollect(comboIdx, isRare) {
      if (!this.enabled || !this.ctx) return;
      const now = this.ctx.currentTime;
      const scale = [587.33, 659.25, 739.99, 880.0, 987.77, 1174.66];
      const base = scale[Math.max(0, comboIdx) % scale.length];
      const notes = isRare ? [base, base * 1.25, base * 1.5] : [base, base * 1.5];

      notes.forEach((freq, i) => {
        const t = now + i * 0.055;
        const osc = this.ctx.createOscillator();
        const gain = this.ctx.createGain();
        osc.type = 'sine';
        osc.frequency.setValueAtTime(freq, t);

        gain.gain.setValueAtTime(0.0001, t);
        gain.gain.linearRampToValueAtTime(isRare ? 0.16 : 0.13, t + 0.008);
        gain.gain.exponentialRampToValueAtTime(0.0001, t + 0.42);

        osc.connect(gain);
        gain.connect(this.masterGain);
        osc.start(t);
        osc.stop(t + 0.46);
      });
    }

    /** Subtle uplifting chime for cleanly vaulting over an obstacle */
    playVault() {
      if (!this.enabled || !this.ctx) return;
      const now = this.ctx.currentTime;
      const osc = this.ctx.createOscillator();
      const gain = this.ctx.createGain();
      osc.type = 'triangle';
      osc.frequency.setValueAtTime(523.25, now);
      osc.frequency.exponentialRampToValueAtTime(784.0, now + 0.09);

      gain.gain.setValueAtTime(0.0001, now);
      gain.gain.linearRampToValueAtTime(0.09, now + 0.01);
      gain.gain.exponentialRampToValueAtTime(0.0001, now + 0.22);

      osc.connect(gain);
      gain.connect(this.masterGain);
      osc.start(now);
      osc.stop(now + 0.25);
    }

    /** Mid-air double-hop wing flap whoosh */
    playWingBoost() {
      if (!this.enabled || !this.ctx) return;
      const now = this.ctx.currentTime;
      const osc = this.ctx.createOscillator();
      const gain = this.ctx.createGain();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(280, now);
      osc.frequency.exponentialRampToValueAtTime(540, now + 0.11);

      gain.gain.setValueAtTime(0.001, now);
      gain.gain.linearRampToValueAtTime(0.1, now + 0.02);
      gain.gain.exponentialRampToValueAtTime(0.0001, now + 0.14);

      osc.connect(gain);
      gain.connect(this.masterGain);
      osc.start(now);
      osc.stop(now + 0.16);
    }

    /** Uplifting breezy takeoff chime when entering Flight Mode */
    playTakeoff() {
      if (!this.enabled || !this.ctx) return;
      const now = this.ctx.currentTime;
      const notes = [440, 587.33, 739.99, 880, 1174.66];
      notes.forEach((f, idx) => {
        const t = now + idx * 0.055;
        const osc = this.ctx.createOscillator();
        const gain = this.ctx.createGain();
        osc.type = 'sine';
        osc.frequency.setValueAtTime(f, t);

        gain.gain.setValueAtTime(0.0001, t);
        gain.gain.linearRampToValueAtTime(0.095, t + 0.012);
        gain.gain.exponentialRampToValueAtTime(0.0001, t + 0.55);

        osc.connect(gain);
        gain.connect(this.masterGain);
        osc.start(t);
        osc.stop(t + 0.6);
      });
    }

    /** Soft rhythmic wingbeat whoosh during flight */
    playWingBeat() {
      if (!this.enabled || !this.ctx || !this.noiseBuffer) return;
      const now = this.ctx.currentTime;
      const src = this.ctx.createBufferSource();
      src.buffer = this.noiseBuffer;

      const filter = this.ctx.createBiquadFilter();
      filter.type = 'bandpass';
      filter.frequency.setValueAtTime(420, now);
      filter.frequency.exponentialRampToValueAtTime(220, now + 0.16);
      filter.Q.value = 1.6;

      const gain = this.ctx.createGain();
      gain.gain.setValueAtTime(0.001, now);
      gain.gain.linearRampToValueAtTime(0.08, now + 0.04);
      gain.gain.exponentialRampToValueAtTime(0.0001, now + 0.18);

      src.connect(filter);
      filter.connect(gain);
      gain.connect(this.masterGain);
      src.start(now, Math.random() * 1.2, 0.2);
    }

    /** Comedic hollow bamboo bump + short startled bird squawk when clipping an obstacle */
    playStumble() {
      if (!this.enabled || !this.ctx) return;
      const now = this.ctx.currentTime;

      // Hollow wood thump
      const thump = this.ctx.createOscillator();
      const thumpGain = this.ctx.createGain();
      thump.type = 'triangle';
      thump.frequency.setValueAtTime(175, now);
      thump.frequency.exponentialRampToValueAtTime(58, now + 0.14);

      thumpGain.gain.setValueAtTime(0.24, now);
      thumpGain.gain.exponentialRampToValueAtTime(0.0001, now + 0.16);

      thump.connect(thumpGain);
      thumpGain.connect(this.masterGain);
      thump.start(now);
      thump.stop(now + 0.18);

      // Startled bird squawk
      const squawk = this.ctx.createOscillator();
      const sqGain = this.ctx.createGain();
      squawk.type = 'sawtooth';
      const sqFilter = this.ctx.createBiquadFilter();
      sqFilter.type = 'bandpass';
      sqFilter.frequency.value = 1150;
      sqFilter.Q.value = 2.6;

      squawk.frequency.setValueAtTime(980, now + 0.03);
      squawk.frequency.exponentialRampToValueAtTime(1420, now + 0.11);
      squawk.frequency.exponentialRampToValueAtTime(760, now + 0.22);

      sqGain.gain.setValueAtTime(0.0001, now + 0.03);
      sqGain.gain.linearRampToValueAtTime(0.11, now + 0.05);
      sqGain.gain.exponentialRampToValueAtTime(0.0001, now + 0.24);

      squawk.connect(sqFilter);
      sqFilter.connect(sqGain);
      sqGain.connect(this.masterGain);
      squawk.start(now + 0.03);
      squawk.stop(now + 0.26);
    }
  }

  global.ZheguAudio = SoundEngine;
})(window);
