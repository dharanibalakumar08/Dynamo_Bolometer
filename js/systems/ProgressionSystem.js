/**
 * DYNAMO BOLOMETER - Scoring, Ratings & Achievements System (Phase 32)
 * Evaluates real gameplay performance (completion time, mapping %, torque control)
 * and unlocks achievements only when actual gameplay conditions are satisfied.
 */

export const ACHIEVEMENTS = Object.freeze([
  { id: 'first_capture', name: 'First Thermal Capture', desc: 'Scan and capture your first hidden heat source.' },
  { id: 'perfect_mapping', name: 'Perfect Mapping', desc: 'Complete a turbine chamber with 100% thermal mapping.' },
  { id: 'turbine_explorer', name: 'Turbine Explorer', desc: 'Complete Level 3 (Multi-Node Detection).' },
  { id: 'torque_controller', name: 'Torque Controller', desc: 'Recover from a backspin torque spike and finish the level.' },
  { id: 'five_chambers', name: 'Five Chambers Completed', desc: 'Complete all five hydroelectric turbine chambers.' },
  { id: 'master_operator', name: 'Master Bolometer Operator', desc: 'Achieve an A or S rating on Level 5.' },
]);

export class ProgressionSystem {
  constructor(saveSystem) {
    this.saveSystem = saveSystem;
    this.progress = saveSystem.loadProgress();
    this._levelTimerSec = 0;
    this._peakTorque = 0;
  }

  resetLevelMetrics() {
    this._levelTimerSec = 0;
    this._peakTorque = 0;
  }

  update(deltaTime, torqueState) {
    if (Number.isFinite(deltaTime) && deltaTime > 0) {
      this._levelTimerSec += deltaTime;
    }
    if (torqueState && typeof torqueState.torque === 'number') {
      this._peakTorque = Math.max(this._peakTorque, torqueState.torque);
    }
  }

  getLevelTimeSec() {
    return this._levelTimerSec;
  }

  onSourceCaptured() {
    return this._unlockAchievement('first_capture');
  }

  evaluateLevelComplete({ levelId, capturedCount, totalCount, mappingProgress, torqueState, completedLevels, campaignCompleted }) {
    const timeSec = Math.round(this._levelTimerSec * 10) / 10;
    const recoveredSpikes = torqueState?.recoveredSpikeCount ?? 0;

    let rating = 'B';
    if (mappingProgress >= 100 && timeSec <= 45 + levelId * 15 && this._peakTorque < 92) {
      rating = 'S';
    } else if (mappingProgress >= 100 && timeSec <= 75 + levelId * 20) {
      rating = 'A';
    } else if (timeSec > 130 + levelId * 25) {
      rating = 'C';
    }

    const newlyUnlocked = [];
    if (mappingProgress >= 100) {
      const a = this._unlockAchievement('perfect_mapping');
      if (a) newlyUnlocked.push(a);
    }
    if (levelId >= 3) {
      const a = this._unlockAchievement('turbine_explorer');
      if (a) newlyUnlocked.push(a);
    }
    if (recoveredSpikes > 0) {
      const a = this._unlockAchievement('torque_controller');
      if (a) newlyUnlocked.push(a);
    }
    if (campaignCompleted) {
      const a = this._unlockAchievement('five_chambers');
      if (a) newlyUnlocked.push(a);
    }
    if (levelId === 5 && (rating === 'S' || rating === 'A')) {
      const a = this._unlockAchievement('master_operator');
      if (a) newlyUnlocked.push(a);
    }

    // Update persistent save record
    const prev = this.progress.bestRecords[levelId];
    const rankOrder = { S: 4, A: 3, B: 2, C: 1 };
    if (!prev || rankOrder[rating] > rankOrder[prev.rating] || (rating === prev.rating && timeSec < prev.timeSec)) {
      this.progress.bestRecords[levelId] = { rating, timeSec, capturedCount, totalCount };
    }

    this.progress.completedLevels = [...completedLevels];
    this.progress.unlockedLevels = Array.from(new Set([...this.progress.unlockedLevels, ...completedLevels, Math.min(5, levelId + 1)]));
    this.progress.campaignCompleted = Boolean(campaignCompleted || this.progress.campaignCompleted);
    this.saveSystem.saveProgress(this.progress);

    return {
      levelId,
      timeSec,
      rating,
      capturedCount,
      totalCount,
      mappingProgress,
      peakTorque: Math.round(this._peakTorque),
      newlyUnlockedAchievements: newlyUnlocked,
    };
  }

  _unlockAchievement(id) {
    if (this.progress.achievements.includes(id)) {
      return null;
    }
    const def = ACHIEVEMENTS.find((a) => a.id === id);
    if (!def) return null;
    this.progress.achievements.push(id);
    this.saveSystem.saveProgress(this.progress);
    return def;
  }

  getUnlockedAchievements() {
    return this.progress.achievements.map((id) => ACHIEVEMENTS.find((a) => a.id === id)).filter(Boolean);
  }

  getSavedProgress() {
    return JSON.parse(JSON.stringify(this.progress));
  }

  resetAllProgress() {
    this.progress = this.saveSystem.resetProgress();
    this.resetLevelMetrics();
    return this.getSavedProgress();
  }
}

