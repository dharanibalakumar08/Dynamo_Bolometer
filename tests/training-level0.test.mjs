import assert from 'node:assert/strict';
import { LEVEL_CONFIG, TRAINING_LEVEL_CONFIG } from '../js/config/GameConfig.js';
import { LevelManager } from '../js/systems/LevelManager.js';
import { SaveSystem } from '../js/systems/SaveSystem.js';
import { TutorialManager } from '../js/systems/TutorialManager.js';

const memStore = new Map();
globalThis.window = {
  localStorage: {
    getItem: (k) => (memStore.has(k) ? memStore.get(k) : null),
    setItem: (k, v) => memStore.set(k, String(v)),
    removeItem: (k) => memStore.delete(k),
  },
};
globalThis.document = { getElementById: () => null };

assert.equal(LEVEL_CONFIG.totalLevels, 5);
assert.equal(LEVEL_CONFIG.levels.length, 5);
assert.equal(TRAINING_LEVEL_CONFIG.id, 0);
assert.equal(TRAINING_LEVEL_CONFIG.isTraining, true);
assert.equal(TRAINING_LEVEL_CONFIG.sources.length, 2);

let mappedCount = 0;
let totalSourceCount = 2;
const lm = new LevelManager({
  thermalSourceManager: { reset: (srcs) => { totalSourceCount = srcs.length; mappedCount = 0; } },
  thermalDetectionSystem: { reset: () => {} },
  thermalScanningSystem: { reset: () => {} },
  thermalMappingSystem: {
    reset: () => { mappedCount = 0; },
    getCapturedCount: () => mappedCount,
    getTotalSourceCount: () => totalSourceCount,
    getMappingProgress: () => (totalSourceCount > 0 ? (mappedCount / totalSourceCount) * 100 : 0),
  },
});

lm.startTrainingLevel();
assert.equal(lm.isTrainingLevel(), true);
mappedCount = 2;
const comp0 = lm.completeCurrentLevel();
assert.equal(comp0.isTraining, true);
assert.deepEqual(lm.getUnlockedLevels(), [1]);
assert.deepEqual(lm.getCompletedLevels(), []);
assert.equal(lm.isCampaignCompleted(), false);

const saveSys = new SaveSystem();
saveSys.saveProgress({
  unlockedLevels: [1, 2],
  completedLevels: [1],
  bestRecords: { 1: { rating: 'A', timeSec: 42 } },
  achievements: ['first_capture'],
  campaignCompleted: false,
  tutorialStarted: true,
  tutorialCompleted: true,
  tutorialCompletedAt: '2026-12-10T00:00:00.000Z',
});
const loaded = saveSys.loadProgress();
assert.equal(loaded.tutorialCompleted, true);
assert.deepEqual(loaded.unlockedLevels, [1, 2]);

let techX = 640;
let captures = 0;
let completedStats = null;
const tm = new TutorialManager({
  technician: { getPosition: () => ({ x: techX, y: 600 }) },
  flywheel: { getRPM: () => 0, getPosition: () => ({ x: 540, y: 580 }) },
  bolometer: { getOrientation: () => 0, getPosition: () => ({ x: 640, y: 560 }) },
  bolometerDriveSystem: { getState: () => ({ coilOutput: 0 }) },
  thermalDetectionSystem: { getDetectedSources: () => [], getThermalSignal: () => 0 },
  thermalScanningSystem: { getCaptureCount: () => captures, getActiveScanSource: () => null, getScanProgress: () => 0 },
  thermalMappingSystem: { isOpen: () => false, toggle: () => {}, getCapturedCount: () => captures, getTotalSourceCount: () => 2 },
  torqueSystem: { triggerTrainingSpike: () => {}, getState: () => ({ torque: 0, isStabilizing: false }) },
  hazardSystem: { getHazards: () => [] },
  thermalSourceManager: { getAllSources: () => [] },
}, { onComplete: (s) => { completedStats = s; } });

tm.start();
assert.equal(tm.getTotalSteps(), 17);
tm.update(0.1);
assert.equal(tm.getCurrentStep().id, 'move_left');
techX = 610;
for (let i = 0; i < 10; i++) tm.update(0.1);
assert.equal(tm.getCurrentStep().id, 'move_right');
while (tm.getCurrentStep()?.id !== 'practical_exercise') tm.skipCurrentStep();
assert.equal(tm.skipCurrentStep(), false);
captures = 2;
for (let i = 0; i < 10; i++) tm.update(0.1);
assert.ok(completedStats?.practicalCompleted);

console.log('TRAINING_LEVEL0_TESTS_PASSED');
