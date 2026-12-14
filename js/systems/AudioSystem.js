/**
 * DYNAMO BOLOMETER - Procedural Web Audio System (Phase 30)
 * Synthesizes industrial turbine ambience, flywheel hum, thermal detection pings,
 * scanning lock tones, capture chimes, torque warnings, and UI feedback.
 * Respects browser autoplay rules and separate Master/Music/SFX volume controls.
 */

import { AUDIO_CONFIG } from '../config/GameConfig.js';

export class AudioSystem {
  constructor(options = {}) {
    this.masterVolume = options.masterVolume ?? AUDIO_CONFIG.defaultMasterVolume;
    this.musicVolume = options.musicVolume ?? AUDIO_CONFIG.defaultMusicVolume;
    this.sfxVolume = options.sfxVolume ?? AUDIO_CONFIG.defaultSfxVolume;
    this.muted = Boolean(options.muted ?? AUDIO_CONFIG.defaultMuted);

    this._ctx = null;
    this._masterGain = null;
    this._musicGain = null;
    this._sfxGain = null;
    this._flywheelOsc = null;
    this._flywheelGain = null;
    this._ambientOsc = null;
    this._unlocked = false;

    this._pingTimer = 0;
    this._warnTimer = 0;
    this._wasSpiking = false;
    this._wasRecovering = false;
  }

  /**
   * Unlocks Web Audio API safely on first user gesture.
   */
  unlock() {
    if (this._unlocked) {
      if (this._ctx && this._ctx.state === 'suspended') {
        this._ctx.resume().catch(() => {});
      }
      return;
    }

    const AudioCtx = typeof window !== 'undefined' && (window.AudioContext || window.webkitAudioContext);
    if (!AudioCtx) {
      return;
    }

    try {
      this._ctx = new AudioCtx();
      this._masterGain = this._ctx.createGain();
      this._musicGain = this._ctx.createGain();
      this._sfxGain = this._ctx.createGain();

      this._musicGain.connect(this._masterGain);
      this._sfxGain.connect(this._masterGain);
      this._masterGain.connect(this._ctx.destination);

      this._applyVolumes();
      this._startContinuousNodes();
      this._unlocked = true;
    } catch {
      this._ctx = null;
    }
  }

  _startContinuousNodes() {
    if (!this._ctx) return;
    const now = this._ctx.currentTime;

    // Subtle industrial turbine pit ambient drone
    const ambOsc = this._ctx.createOscillator();
    const ambGain = this._ctx.createGain();
    ambOsc.type = 'triangle';
    ambOsc.frequency.setValueAtTime(52, now);
    ambGain.gain.setValueAtTime(0.08, now);
    ambOsc.connect(ambGain);
    ambGain.connect(this._musicGain);
    ambOsc.start();
    this._ambientOsc = ambOsc;

    // Flywheel rotational hum (pitch/gain modulated by live RPM)
    const fwOsc = this._ctx.createOscillator();
    const fwGain = this._ctx.createGain();
    fwOsc.type = 'sawtooth';
    fwOsc.frequency.setValueAtTime(60, now);
    fwGain.gain.setValueAtTime(0, now);

    const filter = this._ctx.createBiquadFilter();
    filter.type = 'lowpass';
    filter.frequency.setValueAtTime(220, now);

    fwOsc.connect(filter);
    filter.connect(fwGain);
    fwGain.connect(this._sfxGain);
    fwOsc.start();
    this._flywheelOsc = fwOsc;
    this._flywheelGain = fwGain;
  }

  _applyVolumes() {
    if (!this._ctx || !this._masterGain) return;
    const now = this._ctx.currentTime;
    const master = this.muted ? 0 : this.masterVolume;
    this._masterGain.gain.setTargetAtTime(master, now, 0.03);
    this._musicGain.gain.setTargetAtTime(this.musicVolume, now, 0.03);
    this._sfxGain.gain.setTargetAtTime(this.sfxVolume, now, 0.03);
  }

  setSettings({ masterVolume, musicVolume, sfxVolume, muted }) {
    if (typeof masterVolume === 'number') this.masterVolume = Math.min(1, Math.max(0, masterVolume));
    if (typeof musicVolume === 'number') this.musicVolume = Math.min(1, Math.max(0, musicVolume));
    if (typeof sfxVolume === 'number') this.sfxVolume = Math.min(1, Math.max(0, sfxVolume));
    if (typeof muted === 'boolean') this.muted = muted;
    this._applyVolumes();
  }

  /**
   * Updates continuous flywheel hum and periodic detection/torque cues.
   */
  update(deltaTime, { isRunning, rpm, thermalSignal, isScanning, torqueWarning }) {
    if (!this._ctx || !this._unlocked) return;
    const now = this._ctx.currentTime;

    if (!isRunning) {
      this._flywheelGain?.gain.setTargetAtTime(0, now, 0.05);
      return;
    }

    // Flywheel hum
    const rpmRatio = Math.min(1, Math.max(0, (rpm || 0) / 3600));
    this._flywheelOsc?.frequency.setTargetAtTime(48 + rpmRatio * 130, now, 0.08);
    this._flywheelGain?.gain.setTargetAtTime(rpm > 20 ? 0.02 + rpmRatio * 0.05 : 0, now, 0.08);

    // Thermal detection / scanning ping
    if (thermalSignal > 0.12) {
      this._pingTimer += deltaTime;
      const interval = isScanning ? 0.22 : Math.max(0.28, 0.9 - thermalSignal * 0.55);
      if (this._pingTimer >= interval) {
        this._pingTimer = 0;
        this._playTone(isScanning ? 760 : 520 + thermalSignal * 220, 0.06, 'sine', 0.07);
      }
    } else {
      this._pingTimer = 0;
    }

    // Torque warning pulse + one-shot spike & recovery lock transitions
    if (torqueWarning === 'CRITICAL' && !this._wasSpiking) {
      this._wasSpiking = true;
      this.playTorqueSpikeAlert();
    } else if (torqueWarning === 'NOMINAL' && this._wasSpiking) {
      this._wasSpiking = false;
      this.playStabilizeLock();
    }

    if (torqueWarning === 'CRITICAL' || torqueWarning === 'WARNING') {
      this._warnTimer += deltaTime;
      const warnInterval = torqueWarning === 'CRITICAL' ? 0.38 : 0.95;
      if (this._warnTimer >= warnInterval) {
        this._warnTimer = 0;
        this._playTone(torqueWarning === 'CRITICAL' ? 320 : 240, 0.09, 'square', 0.05);
      }
    } else {
      this._warnTimer = 0;
    }
  }

  playClick() {
    this._playTone(620, 0.04, 'triangle', 0.08);
  }

  playCapture() {
    this._playTone(587.33, 0.09, 'sine', 0.14);
    setTimeout(() => this._playTone(880, 0.16, 'sine', 0.14), 80);
  }

  playStabilize() {
    this._playTone(340, 0.1, 'triangle', 0.08);
  }

  playTorqueSpikeAlert() {
    this._playTone(440, 0.08, 'sawtooth', 0.1);
    setTimeout(() => this._playTone(290, 0.12, 'sawtooth', 0.1), 90);
  }

  playStabilizeLock() {
    this._playTone(440, 0.07, 'sine', 0.09);
    setTimeout(() => this._playTone(660, 0.12, 'sine', 0.09), 75);
  }

  playLevelComplete() {
    this._playTone(523.25, 0.1, 'sine', 0.15);
    setTimeout(() => this._playTone(659.25, 0.1, 'sine', 0.15), 100);
    setTimeout(() => this._playTone(783.99, 0.24, 'sine', 0.16), 200);
  }

  playGameOver() {
    this._playTone(220, 0.18, 'sawtooth', 0.12);
    setTimeout(() => this._playTone(146.83, 0.35, 'sawtooth', 0.12), 180);
  }

  _playTone(freq, duration, type = 'sine', volume = 0.1) {
    if (!this._ctx || !this._unlocked || this.muted) return;
    try {
      const now = this._ctx.currentTime;
      const osc = this._ctx.createOscillator();
      const gain = this._ctx.createGain();
      osc.type = type;
      osc.frequency.setValueAtTime(freq, now);
      gain.gain.setValueAtTime(volume, now);
      gain.gain.exponentialRampToValueAtTime(0.001, now + duration);
      osc.connect(gain);
      gain.connect(this._sfxGain);
      osc.start(now);
      osc.stop(now + duration + 0.01);
    } catch {}
  }
}

