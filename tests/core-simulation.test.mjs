import assert from 'node:assert/strict';
import {
  FLYWHEEL_CONFIG,
  BOLOMETER_CONFIG,
  THERMAL_CONFIG,
} from '../js/config/GameConfig.js';
import { Flywheel } from '../js/entities/Flywheel.js';
import { Bolometer } from '../js/entities/Bolometer.js';
import { BolometerDriveSystem } from '../js/systems/BolometerDriveSystem.js';
import { ThermalSourceManager } from '../js/systems/ThermalSourceManager.js';
import { ThermalDetectionSystem } from '../js/systems/ThermalDetectionSystem.js';
import { ThermalScanningSystem } from '../js/systems/ThermalScanningSystem.js';
import { ThermalMappingSystem } from '../js/systems/ThermalMappingSystem.js';
import { SpotlightSystem } from '../js/systems/SpotlightSystem.js';
import { TorqueSystem } from '../js/systems/TorqueSystem.js';
import { HazardSystem } from '../js/systems/HazardSystem.js';
import { LevelManager } from '../js/systems/LevelManager.js';

const flywheel = new Flywheel(FLYWHEEL_CONFIG);
const bolometer = new Bolometer(BOLOMETER_CONFIG);
const driveSystem = new BolometerDriveSystem(flywheel, bolometer, BOLOMETER_CONFIG.drive);
const sourceManager = new ThermalSourceManager({ sources: [], debugVisible: false });
const hazardSystem = new HazardSystem();
const detectionSystem = new ThermalDetectionSystem(bolometer, driveSystem, sourceManager, {
  ...THERMAL_CONFIG.detection,
  hazardSystem,
});
const scanningSystem = new ThermalScanningSystem(detectionSystem, driveSystem, sourceManager, {
  ...THERMAL_CONFIG.scanning,
  hazardSystem,
});
const mappingSystem = new ThermalMappingSystem(scanningSystem, sourceManager, THERMAL_CONFIG.mapping);
const spotlightSystem = new SpotlightSystem(bolometer);
const levelManager = new LevelManager({
  thermalSourceManager: sourceManager,
  thermalDetectionSystem: detectionSystem,
  thermalScanningSystem: scanningSystem,
  thermalMappingSystem: mappingSystem,
  flywheel,
  bolometer,
  bolometerDriveSystem: driveSystem,
  spotlightSystem,
});
const torqueSystem = new TorqueSystem(flywheel, bolometer, levelManager);

// 1. Sensor rotation (J/L), repositioning (U/O), aperture & spotlight synchronization
levelManager.startLevel(1);
const a0 = bolometer.getOrientation();
bolometer.update(0.2, -1, 0);
assert.ok(bolometer.getOrientation() < a0, 'J should rotate CCW');
const a1 = bolometer.getOrientation();
bolometer.update(0.2, 1, 0);
assert.ok(bolometer.getOrientation() > a1, 'L should rotate CW');
const x0 = bolometer.getPosition().x;
bolometer.update(0.2, 0, -1);
assert.ok(bolometer.getPosition().x < x0, 'U should reposition left');
bolometer.update(0.2, 0, 1);
spotlightSystem.update(0.016);
assert.equal(spotlightSystem.getConeState().direction, bolometer.getOrientation());
assert.deepEqual(spotlightSystem.getConeState().origin, bolometer.getApertureCenter());

// 2. Hidden sources & directional detection
for (const src of sourceManager.getAllSources()) {
  assert.equal(src.isDebugVisible(), false, 'Sources must remain hidden');
}
for (let i = 0; i < 120; i++) {
  flywheel.update(0.03, 1);
  driveSystem.update(0.03);
}
const target = sourceManager.getAllSources()[0].getPosition();
const ap = bolometer.getApertureCenter();
bolometer.orientation = Math.atan2(target.y - ap.y, target.x - ap.x);
bolometer.setTorqueDisturbance(0);
detectionSystem.update(0);
const alignedDet = detectionSystem.getDetectedSources();
assert.ok(alignedDet.length > 0, 'Aligned sensor should detect source');

bolometer.orientation += 0.22;
detectionSystem.update(0);
assert.ok(detectionSystem.getDetectionForSource(alignedDet[0].sourceId).signal < alignedDet[0].signal);

bolometer.orientation = Math.atan2(target.y - ap.y, target.x - ap.x) + Math.PI;
detectionSystem.update(0);
assert.equal(detectionSystem.isSourceDetected(alignedDet[0].sourceId), false);

// 3. Scanning, mapping, and duplicate-capture prevention
bolometer.orientation = Math.atan2(target.y - ap.y, target.x - ap.x);
detectionSystem.update(0);
for (let i = 0; i < 90; i++) {
  detectionSystem.update(0.04);
  scanningSystem.update(0.04, true);
  mappingSystem.update(0.04);
}
assert.equal(scanningSystem.isSourceCaptured(alignedDet[0].sourceId), true);
assert.equal(mappingSystem.getCapturedCount(), 1);
for (let i = 0; i < 20; i++) {
  scanningSystem.update(0.04, true);
  mappingSystem.update(0.04);
}
assert.equal(mappingSystem.getCapturedCount(), 1);

// 4. Torque generation, disturbance, and R stabilization
torqueSystem.reset();
levelManager.restoreSavedProgress({ unlockedLevels: [1, 2, 3, 4, 5] });
levelManager.startLevel(5);
for (let i = 0; i < 180; i++) {
  flywheel.update(0.03, 1);
  torqueSystem.update(0.03, false);
}
assert.ok(torqueSystem.getState().torque > 0);
torqueSystem.triggerTrainingSpike(85);
torqueSystem.update(0.03, false);
assert.equal(torqueSystem.getWarningLevel(), 'CRITICAL');
assert.ok(Math.abs(bolometer.getOrientation() - bolometer.orientation) > 0);
const beforeStab = torqueSystem.getState().torque;
for (let i = 0; i < 30; i++) {
  torqueSystem.update(0.04, true);
}
assert.ok(torqueSystem.getState().torque < beforeStab);

// 5. Hazards: telegraph, active steam beam interference
hazardSystem.loadForLevel(3);
let sawTelegraph = false;
let sawActiveSteam = false;
for (let i = 0; i < 200; i++) {
  hazardSystem.update(0.05);
  const hs = hazardSystem.getHazards();
  if (hs.some((h) => h.state === 'TELEGRAPH')) sawTelegraph = true;
  const steam = hs.find((h) => h.type === 'STEAM_VENT' && h.state === 'ACTIVE');
  if (steam) {
    sawActiveSteam = true;
    assert.ok(hazardSystem.getInterferenceAt(steam.x, steam.y) > 0);
    assert.ok(hazardSystem.getBeamInterference({ x: steam.x - 100, y: steam.y }, { x: steam.x + 100, y: steam.y }) > 0);
  }
}
assert.equal(sawTelegraph, true);
assert.equal(sawActiveSteam, true);

// 6. Full 5-level campaign sequential completion (2, 3, 4, 5, 6 = 20 sources)
levelManager.initialize();
const expectedCounts = [2, 3, 4, 5, 6];
for (let lvl = 1; lvl <= 5; lvl += 1) {
  levelManager.startLevel(lvl);
  const sources = sourceManager.getAllSources();
  assert.equal(sources.length, expectedCounts[lvl - 1]);
  for (const s of sources) {
    const sp = s.getPosition();
    for (let k = 0; k < 60; k++) {
      const bx = bolometer.getPosition().x;
      const dir = Math.abs(sp.x - bx) < 40 ? 0 : (sp.x < bx ? -1 : 1);
      if (dir === 0) break;
      bolometer.update(0.04, 0, dir);
    }
    for (let i = 0; i < 140; i++) {
      flywheel.update(0.04, 1);
      driveSystem.update(0.04);
      const a = bolometer.getApertureCenter();
      bolometer.orientation = Math.atan2(sp.y - a.y, sp.x - a.x);
      bolometer.setTorqueDisturbance(0);
      detectionSystem.update(0.04);
      scanningSystem.update(0.04, true);
      mappingSystem.update(0.04);
      if (scanningSystem.isSourceCaptured(s.getId())) break;
    }
    assert.equal(scanningSystem.isSourceCaptured(s.getId()), true);
  }
  const comp = levelManager.update();
  assert.equal(comp?.completed, true);
  if (lvl < 5) {
    assert.equal(levelManager.isLevelUnlocked(lvl + 1), true);
  } else {
    assert.equal(levelManager.isCampaignCompleted(), true);
  }
}

console.log('CORE_SIMULATION_TESTS_PASSED');
