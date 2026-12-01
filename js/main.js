/**
 * DYNAMO BOLOMETER - Application Entry Point (Phase 03)
 * Coordinates DOM initialization, loading screen progression,
 * centralized GameState lifecycle management, and Canvas Renderer startup.
 */

import { Renderer } from './systems/Renderer.js';
import { GameState, GAME_STATES } from './systems/GameState.js';

const APP_INFO = Object.freeze({
  name: 'DYNAMO BOLOMETER',
  phase: 3,
  version: '0.3.0',
});

export const gameState = new GameState();
let renderer = null;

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
 * Connects GameState lifecycle notifications and centralized frame timing with Renderer.
 * Pausing preserves the rendering loop without destroying the renderer.
 * @param {Renderer} activeRenderer
 * @param {GameState} stateManager
 */
function bindLifecycleToRenderer(activeRenderer, stateManager) {
  activeRenderer.setRenderCallback((ctx) => {
    stateManager.updateTiming(performance.now());
    activeRenderer._renderPlaceholderScene(ctx);
  });

  stateManager.subscribe(({ previousState, currentState }) => {
    console.info(`[${APP_INFO.name}] State transition: ${previousState} -> ${currentState}`);
    if (currentState === GAME_STATES.STOPPED || currentState === GAME_STATES.ERROR) {
      activeRenderer.stop();
    } else if (currentState === GAME_STATES.READY || currentState === GAME_STATES.RUNNING) {
      if (!activeRenderer.isRunning) {
        activeRenderer.start();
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

    setLoadingProgress(elements.loadingBarFill, elements.loadingStatus, 65, 'Initializing rendering and state systems...');
    renderer = new Renderer(elements.canvas);
    bindLifecycleToRenderer(renderer, gameState);
    gameState.initialize();
    await delay(160);

    setLoadingProgress(elements.loadingBarFill, elements.loadingStatus, 100, `${APP_INFO.name} ready.`);
    await delay(200);

    elements.loadingScreen.classList.add('is-hidden');
    elements.appContainer.classList.remove('is-hidden');

    renderer.resize();
    window.addEventListener('resize', () => renderer.resize());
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
