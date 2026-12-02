/**
 * DYNAMO BOLOMETER - Five-Level Management and Progression System (Phase 23)
 * Manages the five sequential levels, unlocking rules, level initialization/resets,
 * mapping-based completion evaluation, and campaign progression.
 */

import { LEVEL_CONFIG, THERMAL_CONFIG, TRAINING_LEVEL_CONFIG } from '../config/GameConfig.js';

const LOG_PREFIX = '[DYNAMO BOLOMETER]';

export class LevelManager {
  /**
   * @param {{
   *   thermalSourceManager: { reset: (sources: Array<object>) => void },
   *   thermalDetectionSystem: { reset: () => void },
   *   thermalScanningSystem: { reset: () => void },
   *   thermalMappingSystem: {
   *     reset: () => void,
   *     getCapturedCount: () => number,
   *     getTotalSourceCount: () => number,
   *     getMappingProgress: () => number
   *   },
   *   flywheel?: { reset: () => void },
   *   bolometer?: { reset: () => void },
   *   bolometerDriveSystem?: { syncImmediate: () => void },
   *   spotlightSystem?: { syncFromBolometer: () => void }
   * }} systems
   * @param {{ levels?: Array<object> }} [options]
   */
  constructor(systems, options = {}) {
    if (!systems || !systems.thermalSourceManager || !systems.thermalDetectionSystem || !systems.thermalScanningSystem || !systems.thermalMappingSystem) {
      throw new Error(`${LOG_PREFIX} LevelManager requires thermalSourceManager, thermalDetectionSystem, thermalScanningSystem, and thermalMappingSystem.`);
    }

    this.systems = systems;
    this.levels = Array.isArray(options.levels) && options.levels.length > 0
      ? options.levels
      : LEVEL_CONFIG.levels;

    this._unlockedLevels = new Set([LEVEL_CONFIG.initialUnlockedLevelId]);
    this._completedLevels = new Set();
    this._currentLevelId = null;
    this._currentLevelCompleted = false;
    this._campaignCompleted = false;
  }

  /**
   * Restores unlocked and completed levels from persistent SaveSystem data.
   * @param {{ unlockedLevels?: number[], completedLevels?: number[], campaignCompleted?: boolean }} saved
   */
  restoreSavedProgress(saved) {
    if (!saved || typeof saved !== 'object') return;
    const unlocked = Array.isArray(saved.unlockedLevels) && saved.unlockedLevels.length > 0
      ? saved.unlockedLevels
      : [LEVEL_CONFIG.initialUnlockedLevelId];
    this._unlockedLevels = new Set(unlocked);
    this._unlockedLevels.add(LEVEL_CONFIG.initialUnlockedLevelId);
    this._completedLevels = new Set(Array.isArray(saved.completedLevels) ? saved.completedLevels : []);
    this._campaignCompleted = Boolean(saved.campaignCompleted);
  }

  /**
   * Initializes the campaign and starts Level 1.
   */
  initialize() {
    this._unlockedLevels = new Set([LEVEL_CONFIG.initialUnlockedLevelId]);
    this._completedLevels = new Set();
    this._currentLevelId = null;
    this._currentLevelCompleted = false;
    this._campaignCompleted = false;

    return this.startLevel(LEVEL_CONFIG.initialUnlockedLevelId);
  }

  /**
   * Validates and starts (or restarts) an unlocked level.
   * Preserves campaign unlock and completion records.
   * @param {number} levelId
   * @returns {object} Started level configuration.
   */
  startLevel(levelId) {
    if (levelId === 0) {
      return this.startTrainingLevel();
    }
    const config = this._findLevelConfig(levelId);
    if (!config) {
      throw new Error(`${LOG_PREFIX} LevelManager: Invalid level ID "${String(levelId)}".`);
    }
    if (!this.isLevelUnlocked(levelId)) {
      throw new Error(`${LOG_PREFIX} LevelManager: Level ${levelId} ("${config.name}") is locked.`);
    }

    this._currentLevelId = levelId;
    this._currentLevelCompleted = false;
    this._resetLevelGameplayState(config);
    return { ...config };
  }

  /**
   * Starts standalone Level 0 – Interactive Guided Training Simulation.
   * Does not modify campaign unlock or completion records.
   * @returns {object}
   */
  startTrainingLevel() {
    this._currentLevelId = 0;
    this._currentLevelCompleted = false;
    this._resetLevelGameplayState(TRAINING_LEVEL_CONFIG);
    return { ...TRAINING_LEVEL_CONFIG };
  }

  /** @returns {boolean} */
  isTrainingLevel() {
    return this._currentLevelId === 0;
  }

  /**
   * Builds the provisional thermal source list for a level (placeholder until Phases 24-25).
   * @param {object} levelConfig
   * @returns {Array<object>}
   */
  _buildSourcesForLevel(levelConfig) {
    if (Array.isArray(levelConfig.sources)) {
      return levelConfig.sources.map((s) => ({ ...s }));
    }

    const base = THERMAL_CONFIG.defaultTestSources;
    const count = Math.max(1, levelConfig.plannedHeatSourceCount ?? base.length);
    const result = [];

    for (let i = 0; i < count; i += 1) {
      const template = base[i % base.length];
      const cycle = Math.floor(i / base.length);
      result.push({
        ...template,
        id: cycle === 0 ? template.id : `${template.id}_n${cycle + 1}`,
        x: Math.min(1180, template.x + cycle * 90),
        y: Math.max(110, template.y - cycle * 45),
        active: true,
      });
    }

    return result;
  }

  /**
   * Resets level-specific gameplay systems without clearing campaign unlocks/completions.
   * @param {object} levelConfig
   */
  _resetLevelGameplayState(levelConfig) {
    const s = this.systems;
    const levelSources = this._buildSourcesForLevel(levelConfig);

    s.flywheel?.reset?.();
    s.bolometer?.reset?.();
    s.bolometerDriveSystem?.syncImmediate?.();
    s.spotlightSystem?.syncFromBolometer?.();
    s.levelEnvironmentManager?.applyLevel?.(levelConfig);

    s.thermalSourceManager.reset(levelSources);
    s.thermalDetectionSystem.reset();
    s.thermalScanningSystem.reset();
    s.thermalMappingSystem.reset();
  }

  _findLevelConfig(levelId) {
    if (levelId === 0) {
      return TRAINING_LEVEL_CONFIG;
    }
    return this.levels.find((lvl) => lvl.id === levelId) ?? null;
  }

  /** @returns {number | null} */
  getCurrentLevel() {
    return this._currentLevelId;
  }

  /** @returns {object | null} */
  getCurrentLevelConfig() {
    const cfg = this._findLevelConfig(this._currentLevelId);
    return cfg ? { ...cfg } : null;
  }

  /** @returns {Array<object>} */
  getAllLevels() {
    return this.levels.map((lvl) => ({ ...lvl }));
  }

  /** @returns {number[]} */
  getUnlockedLevels() {
    return Array.from(this._unlockedLevels).sort((a, b) => a - b);
  }

  /** @returns {number[]} */
  getCompletedLevels() {
    return Array.from(this._completedLevels).sort((a, b) => a - b);
  }

  /** @param {number} levelId */
  isLevelUnlocked(levelId) {
    return this._unlockedLevels.has(levelId);
  }

  /** @param {number} levelId */
  isLevelCompleted(levelId) {
    return this._completedLevels.has(levelId);
  }

  /** @returns {boolean} */
  isCampaignCompleted() {
    return this._campaignCompleted;
  }

  /**
   * Evaluates whether the current level's mapping completion criteria are satisfied.
   */
  checkLevelCompletion() {
    const cfg = this._findLevelConfig(this._currentLevelId);
    if (!cfg) {
      return {
        isComplete: false,
        capturedCount: 0,
        totalCount: 0,
        remainingCount: 0,
        mappingProgress: 0,
        alreadyCompleted: false,
      };
    }

    const mapping = this.systems.thermalMappingSystem;
    const capturedCount = mapping.getCapturedCount();
    const totalCount = mapping.getTotalSourceCount();
    const mappingProgress = mapping.getMappingProgress();
    const requiredPercent = cfg.requiredMappingPercent ?? LEVEL_CONFIG.requiredMappingPercent;

    const isComplete =
      totalCount > 0 &&
      capturedCount >= totalCount &&
      mappingProgress >= requiredPercent;

    return {
      isComplete,
      capturedCount,
      totalCount,
      remainingCount: Math.max(0, totalCount - capturedCount),
      mappingProgress,
      alreadyCompleted: this._currentLevelCompleted,
    };
  }

  /**
   * Marks the current level complete if criteria are met, unlocking the next level
   * or marking the campaign complete after Level 5. Prevents duplicate progression.
   */
  completeCurrentLevel() {
    const status = this.checkLevelCompletion();
    if (!status.isComplete) {
      return {
        completed: false,
        duplicate: false,
        reason: `Mapping incomplete (${status.capturedCount}/${status.totalCount}).`,
      };
    }

    if (this._currentLevelCompleted) {
      return {
        completed: true,
        duplicate: true,
        levelId: this._currentLevelId,
        campaignCompleted: this._campaignCompleted,
      };
    }

    this._currentLevelCompleted = true;

    if (this._currentLevelId === 0) {
      return {
        completed: true,
        duplicate: false,
        levelId: 0,
        isTraining: true,
        unlockedNextId: null,
        campaignCompleted: this._campaignCompleted,
      };
    }

    this._completedLevels.add(this._currentLevelId);

    let unlockedNextId = null;
    const nextId = this._currentLevelId + 1;
    if (this._findLevelConfig(nextId)) {
      this._unlockedLevels.add(nextId);
      unlockedNextId = nextId;
    } else if (this._currentLevelId === LEVEL_CONFIG.totalLevels) {
      this._campaignCompleted = true;
    }

    return {
      completed: true,
      duplicate: false,
      levelId: this._currentLevelId,
      unlockedNextId,
      campaignCompleted: this._campaignCompleted,
    };
  }

  /**
   * Evaluates level completion during active gameplay.
   */
  update() {
    if (this._currentLevelId === null || this._currentLevelCompleted) {
      return null;
    }
    const status = this.checkLevelCompletion();
    if (status.isComplete) {
      return this.completeCurrentLevel();
    }
    return null;
  }

  /**
   * Advances to the next unlocked level after completion.
   * @returns {object}
   */
  advanceToNextLevel() {
    if (this._currentLevelId === null) {
      throw new Error(`${LOG_PREFIX} LevelManager: No active level.`);
    }

    const nextId = this._currentLevelId + 1;
    if (!this._findLevelConfig(nextId)) {
      throw new Error(`${LOG_PREFIX} LevelManager: No next level beyond Level ${this._currentLevelId}.`);
    }
    if (!this.isLevelUnlocked(nextId)) {
      throw new Error(`${LOG_PREFIX} LevelManager: Level ${nextId} is locked until Level ${this._currentLevelId} is completed.`);
    }

    return this.startLevel(nextId);
  }

  /**
   * Restarts the current level while preserving campaign unlock/completion progress.
   * @returns {object}
   */
  restartCurrentLevel() {
    if (this._currentLevelId === null) {
      return this.initialize();
    }
    return this.startLevel(this._currentLevelId);
  }

  /**
   * Resets all campaign progression and restarts from Level 1.
   * @returns {object}
   */
  resetCampaign() {
    return this.initialize();
  }
}

