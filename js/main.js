/**
 * DYNAMO BOLOMETER - Application Entry Point (Complete Phases 01-35)
 * Coordinates all simulation systems: rendering, state lifecycle, input,
 * turbine-pit environment, lighting, technician physics/collisions, flywheel,
 * bolometer rotation/repositioning/drive, spotlight, thermal detection/scanning/mapping,
 * backspin torque & recovery, hazards, VFX, audio, progression/save, and UI/PWA.
 */

import {
  GAME_CONFIG,
  RENDER_CONFIG,
  INPUT_CONFIG,
  ENVIRONMENT_CONFIG,
  PHYSICS_CONFIG,
  COLLISION_CONFIG,
  BOLOMETER_CONFIG,
  SPOTLIGHT_CONFIG,
  THERMAL_CONFIG,
  HUD_CONFIG,
} from './config/GameConfig.js';
import { Renderer } from './systems/Renderer.js';
import { GameState, GAME_STATES } from './systems/GameState.js';
import { InputManager } from './systems/InputManager.js';
import { Environment } from './systems/Environment.js';
import { EnvironmentLighting } from './systems/EnvironmentLighting.js';
import { Technician } from './entities/Technician.js';
import { Flywheel } from './entities/Flywheel.js';
import { Bolometer } from './entities/Bolometer.js';
import { PhysicsSystem } from './systems/PhysicsSystem.js';
import { CollisionSystem } from './systems/CollisionSystem.js';
import { SpotlightSystem } from './systems/SpotlightSystem.js';
import { BolometerDriveSystem } from './systems/BolometerDriveSystem.js';
import { ThermalSourceManager } from './systems/ThermalSourceManager.js';
import { ThermalDetectionSystem } from './systems/ThermalDetectionSystem.js';
import { ThermalScanningSystem } from './systems/ThermalScanningSystem.js';
import { ThermalMappingSystem } from './systems/ThermalMappingSystem.js';
import { GameHUD } from './systems/GameHUD.js';
import { LevelManager } from './systems/LevelManager.js';
import { LevelEnvironmentManager } from './systems/LevelEnvironmentManager.js';
import { TorqueSystem } from './systems/TorqueSystem.js';
import { HazardSystem } from './systems/HazardSystem.js';
import { EffectsSystem } from './systems/EffectsSystem.js';
import { AudioSystem } from './systems/AudioSystem.js';
import { SaveSystem } from './systems/SaveSystem.js';
import { ProgressionSystem } from './systems/ProgressionSystem.js';
import { UIManager, UI_SCREENS } from './systems/UIManager.js';
import { TutorialManager } from './systems/TutorialManager.js';

const APP_INFO = Object.freeze({
  name: GAME_CONFIG.name,
  phase: 35,
  version: '1.0.0',
});

export const gameState = new GameState({
  maxDeltaTime: GAME_CONFIG.maxDeltaTime,
});

let renderer = null;
let inputManager = null;
let environment = null;
let environmentLighting = null;
let technician = null;
let flywheel = null;
let bolometer = null;
let physicsSystem = null;
let collisionSystem = null;
let spotlightSystem = null;
let bolometerDriveSystem = null;
let thermalSourceManager = null;
let thermalDetectionSystem = null;
let thermalScanningSystem = null;
let thermalMappingSystem = null;
let gameHUD = null;
let levelManager = null;
let levelEnvironmentManager = null;
let torqueSystem = null;
let hazardSystem = null;
let effectsSystem = null;
let audioSystem = null;
let saveSystem = null;
let progressionSystem = null;
let uiManager = null;
let tutorialManager = null;

export function getGameState() { return gameState; }
export function getRenderer() { return renderer; }
export function getInputManager() { return inputManager; }
export function getTechnician() { return technician; }
export function getFlywheel() { return flywheel; }
export function getBolometer() { return bolometer; }
export function getPhysicsSystem() { return physicsSystem; }
export function getCollisionSystem() { return collisionSystem; }
export function getSpotlightSystem() { return spotlightSystem; }
export function getBolometerDriveSystem() { return bolometerDriveSystem; }
export function getThermalSourceManager() { return thermalSourceManager; }
export function getThermalDetectionSystem() { return thermalDetectionSystem; }
export function getThermalScanningSystem() { return thermalScanningSystem; }
export function getThermalMappingSystem() { return thermalMappingSystem; }
export function getGameHUD() { return gameHUD; }
export function getLevelManager() { return levelManager; }
export function getTorqueSystem() { return torqueSystem; }
export function getHazardSystem() { return hazardSystem; }
export function getEffectsSystem() { return effectsSystem; }
export function getAudioSystem() { return audioSystem; }
export function getProgressionSystem() { return progressionSystem; }
export function getUIManager() { return uiManager; }

function setLoadingProgress(barElement, statusElement, percent, message) {
  const clamped = Math.max(0, Math.min(100, percent));
  barElement.style.width = `${clamped}%`;
  statusElement.textContent = message;
}

function getRequiredElements() {
  const loadingScreen = document.getElementById('loading-screen');
  const loadingBarFill = document.getElementById('loading-bar-fill');
  const loadingStatus = document.getElementById('loading-status');
  const appContainer = document.getElementById('app-container');
  const canvas = document.getElementById('game-canvas');

  if (!loadingScreen || !loadingBarFill || !loadingStatus || !appContainer || !(canvas instanceof HTMLCanvasElement)) {
    throw new Error(`${APP_INFO.name}: Required initialization DOM elements are missing.`);
  }

  return { loadingScreen, loadingBarFill, loadingStatus, appContainer, canvas };
}

function delay(ms) {
  return new Promise((resolve) => window.setTimeout(resolve, ms));
}

function getHorizontalMoveInput(activeInput) {
  const leftPressed = INPUT_CONFIG.keyBindings.repositionLeft.some((code) => activeInput.isKeyDown(code));
  const rightPressed = INPUT_CONFIG.keyBindings.repositionRight.some((code) => activeInput.isKeyDown(code));
  return (rightPressed ? 1 : 0) - (leftPressed ? 1 : 0);
}

function getFlywheelThrottleInput(activeInput) {
  const accelPressed = INPUT_CONFIG.keyBindings.flywheelAccelerate.some((code) => activeInput.isKeyDown(code));
  const decelPressed = INPUT_CONFIG.keyBindings.flywheelDecelerate.some((code) => activeInput.isKeyDown(code));
  return (accelPressed ? 1 : 0) - (decelPressed ? 1 : 0);
}

function getSensorAimInput(activeInput) {
  const ccwPressed = INPUT_CONFIG.keyBindings.sensorAimCCW.some((code) => activeInput.isKeyDown(code));
  const cwPressed = INPUT_CONFIG.keyBindings.sensorAimCW.some((code) => activeInput.isKeyDown(code));
  return (cwPressed ? 1 : 0) - (ccwPressed ? 1 : 0);
}

function getSensorRepositionInput(activeInput) {
  const leftPressed = INPUT_CONFIG.keyBindings.sensorRepositionLeft.some((code) => activeInput.isKeyDown(code));
  const rightPressed = INPUT_CONFIG.keyBindings.sensorRepositionRight.some((code) => activeInput.isKeyDown(code));
  return (rightPressed ? 1 : 0) - (leftPressed ? 1 : 0);
}

function isThermalScanInputActive(activeInput) {
  return INPUT_CONFIG.keyBindings.thermalScan.some((code) => activeInput.isKeyDown(code));
}

function isTorqueStabilizeHeld(activeInput) {
  return INPUT_CONFIG.keyBindings.torqueStabilize.some((code) => activeInput.isKeyDown(code));
}

function isThermalMapTogglePressed(activeInput) {
  return INPUT_CONFIG.keyBindings.thermalMapToggle.some((code) => activeInput.isKeyPressed(code));
}

function isHudTogglePressed(activeInput) {
  return INPUT_CONFIG.keyBindings.hudToggle.some((code) => activeInput.isKeyPressed(code));
}

function isPauseTogglePressed(activeInput) {
  return INPUT_CONFIG.keyBindings.pauseToggle.some((code) => activeInput.isKeyPressed(code));
}

function startOrRestartLevel(levelId) {
  tutorialManager?.stop?.();
  levelManager.startLevel(levelId);
  torqueSystem.reset();
  hazardSystem.loadForLevel(levelId);
  effectsSystem.reset();
  progressionSystem.resetLevelMetrics();
  thermalMappingSystem.setOpen(false);
  uiManager.showScreen(UI_SCREENS.NONE);

  if (levelId === 0) {
    const currentSave = saveSystem.loadProgress();
    if (!currentSave.tutorialStarted) {
      saveSystem.saveProgress({ ...currentSave, tutorialStarted: true });
    }
    tutorialManager?.start?.();
  }

  if (gameState.isReady()) {
    gameState.start();
  } else if (gameState.isPaused()) {
    gameState.resume();
  }
}

function togglePauseMenu() {
  const screen = uiManager.getCurrentScreen();
  if (gameState.isRunning() && screen === UI_SCREENS.NONE) {
    gameState.pause();
    uiManager.showScreen(UI_SCREENS.PAUSE);
  } else if (gameState.isPaused() && screen === UI_SCREENS.PAUSE) {
    uiManager.showScreen(UI_SCREENS.NONE);
    gameState.resume();
  }
}

function bindSystems() {
  let prevMappedCount = thermalMappingSystem.getCapturedCount();

  renderer.setRenderCallback((ctx) => {
    const timing = gameState.updateTiming(performance.now());
    const screen = uiManager.getCurrentScreen();

    if (isPauseTogglePressed(inputManager) && (screen === UI_SCREENS.NONE || screen === UI_SCREENS.PAUSE)) {
      togglePauseMenu();
    }

    if (screen === UI_SCREENS.NONE) {
      if (isThermalMapTogglePressed(inputManager)) {
        thermalMappingSystem.toggle();
        audioSystem.playClick();
      }
      if (isHudTogglePressed(inputManager)) {
        gameHUD.toggle();
        audioSystem.playClick();
      }
    }

    if (gameState.isRunning()) {
      environment.update(timing.deltaTime);
      physicsSystem.update(timing.deltaTime, getHorizontalMoveInput(inputManager));
      collisionSystem.resolveEntityStaticCollisions('technician', physicsSystem);
      flywheel.update(timing.deltaTime, getFlywheelThrottleInput(inputManager));
      bolometer.update(timing.deltaTime, getSensorAimInput(inputManager), getSensorRepositionInput(inputManager));

      const stabilizeHeld = isTorqueStabilizeHeld(inputManager);
      torqueSystem.update(timing.deltaTime, stabilizeHeld);
      const tStateLive = torqueSystem.getState();
      flywheel.setTorqueStress((tStateLive.torque ?? 0) / (tStateLive.maxTorque || 100));
      if (inputManager.isKeyPressed('KeyR')) {
        audioSystem.playStabilize();
      }

      bolometerDriveSystem.update(timing.deltaTime);
      thermalSourceManager.update(timing.deltaTime);
      hazardSystem.update(timing.deltaTime);
      const elecImpact = hazardSystem.getActiveElectricalImpact(bolometer.getPosition(), technician.getPosition());
      if (elecImpact.active) {
        torqueSystem.applyExternalImpulse(elecImpact.torqueJoltRate * timing.deltaTime);
      }
      thermalDetectionSystem.update(timing.deltaTime);
      bolometer.setTelemetryState({
        signalLevel: thermalDetectionSystem.getThermalSignal(),
        isStabilizing: stabilizeHeld,
      });
      thermalScanningSystem.update(timing.deltaTime, isThermalScanInputActive(inputManager));
      thermalMappingSystem.update(timing.deltaTime);
      effectsSystem.update(timing.deltaTime);
      spotlightSystem.update(timing.deltaTime);
      progressionSystem.update(timing.deltaTime, torqueSystem.getState());
      if (levelManager.isTrainingLevel()) {
        tutorialManager?.update?.(timing.deltaTime);
      }

      const newMappedCount = thermalMappingSystem.getCapturedCount();
      if (newMappedCount > prevMappedCount) {
        const ap = bolometer.getApertureCenter();
        effectsSystem.emitCaptureBurst(ap.x, ap.y);
        const mappedList = thermalMappingSystem.getMappedSources();
        const latest = mappedList[mappedList.length - 1];
        if (latest && Number.isFinite(latest.x) && Number.isFinite(latest.y)) {
          effectsSystem.emitCaptureBurst(latest.x, latest.y);
        }
        audioSystem.playCapture();
        progressionSystem.onSourceCaptured();
      }
      prevMappedCount = newMappedCount;

      const tStateNow = torqueSystem.getState();
      if (tStateNow.isSpiking && Math.random() < 0.25) {
        const bp = bolometer.getPosition();
        effectsSystem.emitTorqueSparks(bp.x, bp.y);
      } else if (tStateNow.isStabilizing && tStateNow.torque > 5 && Math.random() < 0.15) {
        const bp = bolometer.getPosition();
        effectsSystem.emitStabilizeRing(bp.x, bp.y);
      }

      audioSystem.update(timing.deltaTime, {
        isRunning: true,
        rpm: flywheel.getRPM(),
        thermalSignal: thermalDetectionSystem.getThermalSignal(),
        isScanning: Boolean(thermalScanningSystem.getActiveScanSource()),
        torqueWarning: torqueSystem.getWarningLevel(),
      });

      if (torqueSystem.isOverloaded()) {
        gameState.pause();
        audioSystem.playGameOver();
        uiManager.showScreen(UI_SCREENS.GAME_OVER);
      } else if (!levelManager.isTrainingLevel()) {
        const completion = levelManager.update();
        if (completion && completion.completed && !completion.duplicate) {
          const evalData = progressionSystem.evaluateLevelComplete({
            levelId: completion.levelId,
            capturedCount: thermalMappingSystem.getCapturedCount(),
            totalCount: thermalMappingSystem.getTotalSourceCount(),
            mappingProgress: thermalMappingSystem.getMappingProgress(),
            torqueState: torqueSystem.getState(),
            completedLevels: levelManager.getCompletedLevels(),
            campaignCompleted: completion.campaignCompleted,
          });
          gameState.pause();
          audioSystem.playLevelComplete();
          uiManager.showScreen(
            completion.campaignCompleted ? UI_SCREENS.VICTORY : UI_SCREENS.LEVEL_COMPLETE,
            evalData
          );
        }
      }
    } else {
      prevMappedCount = thermalMappingSystem.getCapturedCount();
      audioSystem.update(timing.deltaTime, { isRunning: false, rpm: 0, thermalSignal: 0, isScanning: false, torqueWarning: 'NOMINAL' });
    }

    gameHUD.update(timing.deltaTime);

    environment.render(ctx);
    flywheel.render(ctx);
    bolometer.render(ctx);
    technician.render(ctx);
    hazardSystem.render(ctx);
    thermalSourceManager.render(ctx);
    environmentLighting.render(ctx, timing.elapsedGameTime);
    spotlightSystem.render(ctx);
    effectsSystem.render(ctx);
    thermalScanningSystem.render(ctx, bolometer);
    thermalMappingSystem.render(ctx);
    if (levelManager.isTrainingLevel()) {
      tutorialManager?.render?.(ctx);
    }
    gameHUD.render(ctx);
    inputManager.update();
  });

  gameState.subscribe(({ previousState, currentState }) => {
    console.info(`[${APP_INFO.name}] State transition: ${previousState} -> ${currentState}`);
    if (currentState === GAME_STATES.PAUSED) {
      inputManager.clearKeys();
    } else if (currentState === GAME_STATES.STOPPED || currentState === GAME_STATES.ERROR) {
      renderer.stop();
      inputManager.destroy();
    } else if (currentState === GAME_STATES.READY || currentState === GAME_STATES.RUNNING) {
      if (!renderer.isRunning) renderer.start();
      if (!inputManager.isAttached()) inputManager.attach();
    }
  });
}

function registerServiceWorker() {
  if (typeof navigator !== 'undefined' && 'serviceWorker' in navigator) {
    navigator.serviceWorker.register('./sw.js').catch(() => {});
  }
}

async function initializeApplication() {
  try {
    const elements = getRequiredElements();

    setLoadingProgress(elements.loadingBarFill, elements.loadingStatus, 25, 'Checking simulation viewport...');
    await delay(140);

    setLoadingProgress(elements.loadingBarFill, elements.loadingStatus, 60, 'Initializing hydroelectric simulation systems...');
    renderer = new Renderer(elements.canvas, {
      logicalWidth: RENDER_CONFIG.logicalWidth,
      logicalHeight: RENDER_CONFIG.logicalHeight,
    });
    inputManager = new InputManager(elements.canvas, {
      logicalWidth: INPUT_CONFIG.logicalWidth,
      logicalHeight: INPUT_CONFIG.logicalHeight,
      preventDefaultKeys: INPUT_CONFIG.preventDefaultKeys,
    });
    environment = new Environment({
      width: ENVIRONMENT_CONFIG.chamberBounds.width,
      height: ENVIRONMENT_CONFIG.chamberBounds.height,
    });
    environmentLighting = new EnvironmentLighting({
      width: ENVIRONMENT_CONFIG.chamberBounds.width,
      height: ENVIRONMENT_CONFIG.chamberBounds.height,
    });
    technician = new Technician({ x: 340, y: 648, scale: 1, facing: 1, visible: true });
    flywheel = new Flywheel({
      x: 895,
      y: 558,
      outerRadius: 72,
      spokeCount: 6,
      floorY: PHYSICS_CONFIG.chamberBounds.floorY,
      visible: true,
    });
    bolometer = new Bolometer({
      x: BOLOMETER_CONFIG.position.x,
      y: BOLOMETER_CONFIG.position.y,
      floorY: BOLOMETER_CONFIG.floorY,
      scale: BOLOMETER_CONFIG.scale,
      orientation: BOLOMETER_CONFIG.initialOrientationRad,
      visible: true,
    });
    physicsSystem = new PhysicsSystem(technician, PHYSICS_CONFIG);
    collisionSystem = new CollisionSystem();
    for (const collider of COLLISION_CONFIG.staticColliders) {
      collisionSystem.registerStatic(collider);
    }
    collisionSystem.registerEntity('technician', technician, {
      layer: COLLISION_CONFIG.technicianLayer,
      mask: COLLISION_CONFIG.technicianMask,
      solid: true,
    });

    bolometerDriveSystem = new BolometerDriveSystem(flywheel, bolometer, BOLOMETER_CONFIG.drive);
    thermalSourceManager = new ThermalSourceManager({
      sources: THERMAL_CONFIG.defaultTestSources,
      debugVisible: THERMAL_CONFIG.defaultDebugVisible,
    });
    thermalDetectionSystem = new ThermalDetectionSystem(bolometer, bolometerDriveSystem, thermalSourceManager, THERMAL_CONFIG.detection);
    thermalScanningSystem = new ThermalScanningSystem(thermalDetectionSystem, bolometerDriveSystem, thermalSourceManager, THERMAL_CONFIG.scanning);
    thermalMappingSystem = new ThermalMappingSystem(thermalScanningSystem, thermalSourceManager, {
      ...THERMAL_CONFIG.mapping,
      bolometer,
    });
    spotlightSystem = new SpotlightSystem(bolometer, {
      enabled: SPOTLIGHT_CONFIG.enabled,
      maxRange: SPOTLIGHT_CONFIG.maxRange,
      coneAngleRad: SPOTLIGHT_CONFIG.coneAngleRad,
      intensity: SPOTLIGHT_CONFIG.intensity,
      edgeSoftness: SPOTLIGHT_CONFIG.edgeSoftness,
      ambientDarkness: SPOTLIGHT_CONFIG.ambientDarkness,
      width: ENVIRONMENT_CONFIG.chamberBounds.width,
      height: ENVIRONMENT_CONFIG.chamberBounds.height,
    });
    levelEnvironmentManager = new LevelEnvironmentManager(environment, environmentLighting, spotlightSystem);
    levelManager = new LevelManager({
      thermalSourceManager,
      thermalDetectionSystem,
      thermalScanningSystem,
      thermalMappingSystem,
      flywheel,
      bolometer,
      bolometerDriveSystem,
      spotlightSystem,
      levelEnvironmentManager,
    });

    saveSystem = new SaveSystem();
    progressionSystem = new ProgressionSystem(saveSystem);
    levelManager.restoreSavedProgress(progressionSystem.getSavedProgress());
    levelManager.startLevel(1);

    torqueSystem = new TorqueSystem(flywheel, bolometer, levelManager);
    hazardSystem = new HazardSystem();
    hazardSystem.loadForLevel(1);
    thermalDetectionSystem.setHazardSystem(hazardSystem);
    thermalScanningSystem.setHazardSystem(hazardSystem);
    effectsSystem = new EffectsSystem();

    const savedSettings = saveSystem.loadSettings();
    audioSystem = new AudioSystem(savedSettings);

    tutorialManager = new TutorialManager({
      technician,
      flywheel,
      bolometer,
      bolometerDriveSystem,
      thermalSourceManager,
      thermalDetectionSystem,
      thermalScanningSystem,
      thermalMappingSystem,
      torqueSystem,
      hazardSystem,
    }, {
      onComplete: (stats) => {
        const currentSave = saveSystem.loadProgress();
        saveSystem.saveProgress({
          ...currentSave,
          tutorialStarted: true,
          tutorialCompleted: stats.practicalCompleted ? true : currentSave.tutorialCompleted,
          tutorialCompletedAt: stats.practicalCompleted ? new Date().toISOString() : currentSave.tutorialCompletedAt,
        });
        gameState.pause();
        audioSystem.playLevelComplete();
        uiManager.showScreen(UI_SCREENS.TRAINING_COMPLETE, stats);
      },
      onPauseToggle: () => togglePauseMenu(),
      onRestart: () => startOrRestartLevel(0),
      onExitToMenu: () => {
        tutorialManager?.stop?.();
        if (gameState.isRunning()) gameState.pause();
        uiManager.showScreen(UI_SCREENS.TITLE);
      },
    });

    gameHUD = new GameHUD({
      gameState,
      levelManager,
      flywheel,
      bolometer,
      driveSystem: bolometerDriveSystem,
      spotlightSystem,
      detectionSystem: thermalDetectionSystem,
      scanningSystem: thermalScanningSystem,
      mappingSystem: thermalMappingSystem,
      torqueSystem,
      hazardSystem,
    }, HUD_CONFIG);

    uiManager = new UIManager({
      inputManager,
      levelManager,
      saveSystem,
      progressionSystem,
      audioSystem,
      onStartLevel: (id) => startOrRestartLevel(id),
      onResume: () => togglePauseMenu(),
      onRestartLevel: () => startOrRestartLevel(levelManager.getCurrentLevel() ?? 1),
      onNextLevel: () => {
        const nextId = Math.min(5, (levelManager.getCurrentLevel() ?? 1) + 1);
        startOrRestartLevel(nextId);
      },
      onReturnToMenu: () => {
        tutorialManager?.stop?.();
        if (gameState.isRunning()) gameState.pause();
        uiManager.showScreen(UI_SCREENS.TITLE);
      },
      onTogglePause: () => togglePauseMenu(),
      onResetAllProgress: () => {
        progressionSystem.resetAllProgress();
        levelManager.initialize();
      },
    });

    bindSystems();
    gameState.initialize();
    await delay(140);

    setLoadingProgress(elements.loadingBarFill, elements.loadingStatus, 100, `${APP_INFO.name} ready.`);
    await delay(160);

    elements.loadingScreen.classList.add('is-hidden');
    elements.appContainer.classList.remove('is-hidden');

    renderer.resize();
    window.addEventListener('resize', () => {
      renderer.resize();
      uiManager?.updateTouchVisibility();
    });
    window.addEventListener('beforeunload', () => inputManager?.destroy());

    const unlockAudio = () => audioSystem?.unlock();
    window.addEventListener('pointerdown', unlockAudio, { once: true });
    window.addEventListener('keydown', unlockAudio, { once: true });

    registerServiceWorker();
    renderer.start();
    uiManager.showIntro();

    window.__DYNAMO_APP__ = {
      gameState,
      levelManager,
      tutorialManager,
      uiManager,
      saveSystem,
      thermalMappingSystem,
      thermalScanningSystem,
      thermalDetectionSystem,
      torqueSystem,
      flywheel,
      bolometer,
      technician,
      bolometerDriveSystem,
    };

    console.info(`[${APP_INFO.name}] Release build v${APP_INFO.version} initialized.`);
  } catch (error) {
    console.error(`[${APP_INFO.name}] Initialization failure:`, error);
    gameState.setError(error);
    const statusElement = document.getElementById('loading-status');
    if (statusElement) {
      statusElement.textContent = `Initialization error: ${error.message}`;
    }
  }
}

window.addEventListener('DOMContentLoaded', initializeApplication);
