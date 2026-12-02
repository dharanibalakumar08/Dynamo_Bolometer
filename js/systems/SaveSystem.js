/**
 * DYNAMO BOLOMETER - Persistent Save & Settings System (Phase 32)
 * Safely persists unlocked levels, completed levels, best level records,
 * achievements, and audio/control settings in localStorage.
 */

import { STORAGE_CONFIG, AUDIO_CONFIG } from '../config/GameConfig.js';

const DEFAULT_SAVE = Object.freeze({
  unlockedLevels: [1],
  completedLevels: [],
  bestRecords: {},
  achievements: [],
  campaignCompleted: false,
  tutorialStarted: false,
  tutorialCompleted: false,
  tutorialCompletedAt: null,
});

const DEFAULT_SETTINGS = Object.freeze({
  masterVolume: AUDIO_CONFIG.defaultMasterVolume,
  musicVolume: AUDIO_CONFIG.defaultMusicVolume,
  sfxVolume: AUDIO_CONFIG.defaultSfxVolume,
  muted: AUDIO_CONFIG.defaultMuted,
  graphicsQuality: 'HIGH',
  showMobileControls: 'AUTO', // 'AUTO' | 'ON' | 'OFF'
});

export class SaveSystem {
  constructor() {
    this.saveKey = STORAGE_CONFIG.saveKey;
    this.settingsKey = STORAGE_CONFIG.settingsKey;
  }

  loadProgress() {
    try {
      const raw = window.localStorage.getItem(this.saveKey);
      if (!raw) return this._cloneDefaultSave();
      const parsed = JSON.parse(raw);
      if (!parsed || typeof parsed !== 'object') return this._cloneDefaultSave();

      return {
        unlockedLevels: Array.isArray(parsed.unlockedLevels) && parsed.unlockedLevels.length > 0
          ? Array.from(new Set(parsed.unlockedLevels.filter((n) => Number.isInteger(n) && n >= 1 && n <= 5)))
          : [1],
        completedLevels: Array.isArray(parsed.completedLevels)
          ? Array.from(new Set(parsed.completedLevels.filter((n) => Number.isInteger(n) && n >= 1 && n <= 5)))
          : [],
        bestRecords: parsed.bestRecords && typeof parsed.bestRecords === 'object' ? { ...parsed.bestRecords } : {},
        achievements: Array.isArray(parsed.achievements) ? Array.from(new Set(parsed.achievements)) : [],
        campaignCompleted: Boolean(parsed.campaignCompleted),
        tutorialStarted: Boolean(parsed.tutorialStarted),
        tutorialCompleted: Boolean(parsed.tutorialCompleted),
        tutorialCompletedAt: typeof parsed.tutorialCompletedAt === 'string' ? parsed.tutorialCompletedAt : null,
      };
    } catch {
      return this._cloneDefaultSave();
    }
  }

  saveProgress(data) {
    try {
      window.localStorage.setItem(this.saveKey, JSON.stringify(data));
      return true;
    } catch {
      return false;
    }
  }

  resetProgress() {
    const clean = this._cloneDefaultSave();
    this.saveProgress(clean);
    return clean;
  }

  loadSettings() {
    try {
      const raw = window.localStorage.getItem(this.settingsKey);
      if (!raw) return { ...DEFAULT_SETTINGS };
      const parsed = JSON.parse(raw);
      if (!parsed || typeof parsed !== 'object') return { ...DEFAULT_SETTINGS };
      return { ...DEFAULT_SETTINGS, ...parsed };
    } catch {
      return { ...DEFAULT_SETTINGS };
    }
  }

  saveSettings(settings) {
    try {
      window.localStorage.setItem(this.settingsKey, JSON.stringify({ ...DEFAULT_SETTINGS, ...settings }));
      return true;
    } catch {
      return false;
    }
  }

  resetSettings() {
    const clean = { ...DEFAULT_SETTINGS };
    this.saveSettings(clean);
    return clean;
  }

  _cloneDefaultSave() {
    return {
      unlockedLevels: [...DEFAULT_SAVE.unlockedLevels],
      completedLevels: [...DEFAULT_SAVE.completedLevels],
      bestRecords: {},
      achievements: [],
      campaignCompleted: false,
      tutorialStarted: false,
      tutorialCompleted: false,
      tutorialCompletedAt: null,
    };
  }
}

