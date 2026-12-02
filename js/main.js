/**
 * DYNAMO BOLOMETER - Application Entry Point (Phase 05)
 * Coordinates DOM initialization, loading screen progression,
 * centralized configuration, GameState lifecycle, Canvas Renderer, and InputManager.
 */

import { GAME_CONFIG, RENDER_CONFIG, INPUT_CONFIG, ENVIRONMENT_CONFIG, PHYSICS_CONFIG, COLLISION_CONFIG, BOLOMETER_CONFIG, SPOTLIGHT_CONFIG, THERMAL_CONFIG, HUD_CONFIG } from './config/GameConfig.js';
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

const APP_INFO = Object.freeze({
  name: GAME_CONFIG.name,
  phase: 24,
  version: '0.24.0',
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

/**
 * Returns the active centralized GameState instance.
 * @returns {GameState}
 */
export function getGameState() {
  return gameState;
}

/**
 * Returns the active Canvas Renderer instance, if initialized.
 * @returns {Renderer|null}
 */
export function getRenderer() {
  return renderer;
}

/**
 * Returns the active InputManager instance, if initialized.
 * @returns {InputManager|null}
 */
export function getInputManager() {
  return inputManager;
}

/**
 * Returns the active Technician entity instance, if initialized.
 * @returns {Technician|null}
 */
export function getTechnician() {
  return technician;
}

/**
 * Returns the active Flywheel entity instance, if initialized.
 * @returns {Flywheel|null}
 */
export function getFlywheel() {
  return flywheel;
}

/**
 * Returns the active Bolometer entity instance, if initialized.
 * @returns {Bolometer|null}
 */
export function getBolometer() {
  return bolometer;
}

/**
 * Returns the active PhysicsSystem instance, if initialized.
 * @returns {PhysicsSystem|null}
 */
export function getPhysicsSystem() {
  return physicsSystem;
}

/**
 * Returns the active CollisionSystem instance, if initialized.
 * @returns {CollisionSystem|null}
 */
export function getCollisionSystem() {
  return collisionSystem;
}

/**
 * Returns the active SpotlightSystem instance, if initialized.
 * @returns {SpotlightSystem|null}
 */
export function getSpotlightSystem() {
  return spotlightSystem;
}

/**
 * Returns the active BolometerDriveSystem instance, if initialized.
 * @returns {BolometerDriveSystem|null}
 */
export function getBolometerDriveSystem() {
  return bolometerDriveSystem;
}

/**
 * Returns the active ThermalSourceManager instance, if initialized.
 * @returns {ThermalSourceManager|null}
 */
export function getThermalSourceManager() {
  return thermalSourceManager;
}

/**
 * Returns the active ThermalDetectionSystem instance, if initialized.
 * @returns {ThermalDetectionSystem|null}
 */
export function getThermalDetectionSystem() {
  return thermalDetectionSystem;
}

/**
 * Returns the active ThermalScanningSystem instance, if initialized.
 * @returns {ThermalScanningSystem|null}
 */
export function getThermalScanningSystem() {
  return thermalScanningSystem;
}

/**
 * Returns the active ThermalMappingSystem instance, if initialized.
 * @returns {ThermalMappingSystem|null}
 */
export function getThermalMappingSystem() {
  return thermalMappingSystem;
}

/**
 * Returns the active GameHUD instance, if initialized.
 * @returns {GameHUD|null}
 */
export function getGameHUD() {
  return gameHUD;
}

/**
 * Returns the active LevelManager instance, if initialized.
 * @returns {LevelManager|null}
 */
export function getLevelManager() {
  return levelManager;
}

/**
 * Reads horizontal movement direction (-1, 0, 1) from configurable GameConfig bindings.
 * @param {InputManager} activeInput
 * @returns {number}
 */
function getHorizontalMoveInput(activeInput) {
  const leftPressed = INPUT_CONFIG.keyBindings.repositionLeft.some((code) => activeInput.isKeyDown(code));
  const rightPressed = INPUT_CONFIG.keyBindings.repositionRight.some((code) => activeInput.isKeyDown(code));
  return (rightPressed ? 1 : 0) - (leftPressed ? 1 : 0);
}

/**
 * Reads flywheel throttle input (-1, 0, 1) from configurable GameConfig bindings.
 * @param {InputManager} activeInput
 * @returns {number}
 */
function getFlywheelThrottleInput(activeInput) {
  const accelPressed = INPUT_CONFIG.keyBindings.flywheelAccelerate.some((code) => activeInput.isKeyDown(code));
  const decelPressed = INPUT_CONFIG.keyBindings.flywheelDecelerate.some((code) => activeInput.isKeyDown(code));
  return (accelPressed ? 1 : 0) - (decelPressed ? 1 : 0);
}

/**
 * Reads bolometer sensor aiming direction (-1 CCW, 0, +1 CW) from GameConfig bindings.
 * @param {InputManager} activeInput
 * @returns {number}
 */
function getSensorAimInput(activeInput) {
  const ccwPressed = INPUT_CONFIG.keyBindings.sensorAimCCW.some((code) => activeInput.isKeyDown(code));
  const cwPressed = INPUT_CONFIG.keyBindings.sensorAimCW.some((code) => activeInput.isKeyDown(code));
  return (cwPressed ? 1 : 0) - (ccwPressed ? 1 : 0);
}

/**
 * Reads bolometer carriage repositioning direction (-1 left, 0, +1 right) from GameConfig bindings.
 * @param {InputManager} activeInput
 * @returns {number}
 */
function getSensorRepositionInput(activeInput) {
  const leftPressed = INPUT_CONFIG.keyBindings.sensorRepositionLeft.some((code) => activeInput.isKeyDown(code));
  const rightPressed = INPUT_CONFIG.keyBindings.sensorRepositionRight.some((code) => activeInput.isKeyDown(code));
  return (rightPressed ? 1 : 0) - (leftPressed ? 1 : 0);
}

/**
 * Returns true while the player is holding the configured thermal scan key.
 * @param {InputManager} activeInput
 * @returns {boolean}
 */
function isThermalScanInputActive(activeInput) {
  return INPUT_CONFIG.keyBindings.thermalScan.some((code) => activeInput.isKeyDown(code));
}

/**
 * Returns true on the frame the player presses the thermal map toggle key (M).
 * @param {InputManager} activeInput
 * @returns {boolean}
 */
function isThermalMapTogglePressed(activeInput) {
  return INPUT_CONFIG.keyBindings.thermalMapToggle.some((code) => activeInput.isKeyPressed(code));
}

/**
 * Returns true on the frame the player presses the HUD toggle key (H).
 * @param {InputManager} activeInput
 * @returns {boolean}
 */
function isHudTogglePressed(activeInput) {
  return INPUT_CONFIG.keyBindings.hudToggle.some((code) => activeInput.isKeyPressed(code));
}

/**
 * Updates the loading screen progress bar and status message.
 * @param {HTMLElement} barElement
 * @param {HTMLElement} statusElement
 * @param {number} percent
 * @param {string} message
 */
function setLoadingProgress(barElement, statusElement, percent, message) {
  const clamped = Math.max(0, Math.min(100, percent));
  barElement.style.width = `${clamped}%`;
  statusElement.textContent = message;
}

/**
 * Verifies core DOM elements required for the application shell.
 * @returns {{
 *   loadingScreen: HTMLElement,
 *   loadingBarFill: HTMLElement,
 *   loadingStatus: HTMLElement,
 *   appContainer: HTMLElement,
 *   canvas: HTMLCanvasElement
 * }}
 */
function getRequiredElements() {
  const loadingScreen = document.getElementById('loading-screen');
  const loadingBarFill = document.getElementById('loading-bar-fill');
  const loadingStatus = document.getElementById('loading-status');
  const appContainer = document.getElementById('app-container');
  const canvas = document.getElementById('game-canvas');

  if (!loadingScreen || !loadingBarFill || !loadingStatus || !appContainer || !(canvas instanceof HTMLCanvasElement)) {
    throw new Error(`${APP_INFO.name}: Required initialization DOM elements are missing.`);
  }

  return {
    loadingScreen,
    loadingBarFill,
    loadingStatus,
    appContainer,
    canvas,
  };
}

/**
 * Delays execution for a short duration during startup sequence.
 * @param {number} ms
 * @returns {Promise<void>}
 */
function delay(ms) {
  return new Promise((resolve) => window.setTimeout(resolve, ms));
}

/**
 * Connects GameState lifecycle notifications, centralized timing, Renderer, and InputManager.
 * @param {Renderer} activeRenderer
 * @param {GameState} stateManager
 * @param {InputManager} activeInput
 */
function bindSystems(activeRenderer, stateManager, activeInput, activeEnvironment, activeLighting, activeTechnician, activeFlywheel, activeBolometer, activePhysics, activeCollision, activeDrive, activeSpotlight, activeThermalSources, activeDetection, activeScanning, activeMapping, activeLevelManager, activeHUD) {
  activeRenderer.setRenderCallback((ctx) => {
    const timing = stateManager.updateTiming(performance.now());
    if (isThermalMapTogglePressed(activeInput)) {
      activeMapping.toggle();
    }
    if (isHudTogglePressed(activeInput)) {
      activeHUD.toggle();
    }
    if (stateManager.isRunning()) {
      activePhysics.update(timing.deltaTime, getHorizontalMoveInput(activeInput));
      activeCollision.resolveEntityStaticCollisions('technician', activePhysics);
      activeFlywheel.update(timing.deltaTime, getFlywheelThrottleInput(activeInput));
      activeBolometer.update(timing.deltaTime, getSensorAimInput(activeInput), getSensorRepositionInput(activeInput));
      activeDrive.update(timing.deltaTime);
      activeThermalSources.update(timing.deltaTime);
      activeDetection.update(timing.deltaTime);
      activeScanning.update(timing.deltaTime, isThermalScanInputActive(activeInput));
      activeMapping.update(timing.deltaTime);
      activeLevelManager.update();
      activeSpotlight.update(timing.deltaTime);
    }
    activeHUD.update(timing.deltaTime);
    activeEnvironment.render(ctx);
    activeFlywheel.render(ctx);
    activeBolometer.render(ctx);
    activeTechnician.render(ctx);
    activeThermalSources.render(ctx);
    activeLighting.render(ctx, timing.elapsedGameTime);
    activeSpotlight.render(ctx);
    activeScanning.render(ctx, activeBolometer);
    activeMapping.render(ctx);
    activeHUD.render(ctx);
    activeInput.update();
  });

  stateManager.subscribe(({ previousState, currentState }) => {
    console.info(`[${APP_INFO.name}] State transition: ${previousState} -> ${currentState}`);
    if (currentState === GAME_STATES.PAUSED) {
      activeInput.clearKeys();
    } else if (currentState === GAME_STATES.STOPPED || currentState === GAME_STATES.ERROR) {
      activeRenderer.stop();
      activeInput.destroy();
    } else if (currentState === GAME_STATES.READY || currentState === GAME_STATES.RUNNING) {
      if (!activeRenderer.isRunning) {
        activeRenderer.start();
      }
      if (!activeInput.isAttached()) {
        activeInput.attach();
      }
    }
  });
}

/**
 * Runs the application initialization sequence, transitions GameState to READY,
 * reveals the viewport, and starts the simulation lifecycle.
 */
async function initializeApplication() {
  try {
    const elements = getRequiredElements();

    setLoadingProgress(elements.loadingBarFill, elements.loadingStatus, 25, 'Checking simulation viewport...');
    await delay(160);

    setLoadingProgress(elements.loadingBarFill, elements.loadingStatus, 65, 'Initializing rendering, state, and input systems...');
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
    technician = new Technician({
      x: 340,
      y: 648,
      scale: 1,
      facing: 1,
      visible: true,
    });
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
    thermalMappingSystem = new ThermalMappingSystem(thermalScanningSystem, thermalSourceManager, THERMAL_CONFIG.mapping);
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
    levelEnvironmentManager = new LevelEnvironmentManager(environment, environmentLighting);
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
    levelManager.initialize();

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
    }, HUD_CONFIG);
    bindSystems(renderer, gameState, inputManager, environment, environmentLighting, technician, flywheel, bolometer, physicsSystem, collisionSystem, bolometerDriveSystem, spotlightSystem, thermalSourceManager, thermalDetectionSystem, thermalScanningSystem, thermalMappingSystem, levelManager, gameHUD);
    gameState.initialize();
    await delay(160);

    setLoadingProgress(elements.loadingBarFill, elements.loadingStatus, 100, `${APP_INFO.name} ready.`);
    await delay(200);

    elements.loadingScreen.classList.add('is-hidden');
    elements.appContainer.classList.remove('is-hidden');

    renderer.resize();
    window.addEventListener('resize', () => renderer.resize());
    window.addEventListener('beforeunload', () => inputManager?.destroy());
    renderer.start();
    gameState.start();

    console.info(`[${APP_INFO.name}] Phase 0${APP_INFO.phase} initialization complete (v${APP_INFO.version}).`);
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
