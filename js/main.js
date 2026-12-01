/**
 * DYNAMO BOLOMETER - Application Entry Point (Phase 01)
 * Handles basic DOM verification, loading screen progression, and startup initialization.
 */

const APP_INFO = Object.freeze({
  name: 'DYNAMO BOLOMETER',
  phase: 1,
  version: '0.1.0',
});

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
 * Runs the Phase 01 application initialization sequence.
 */
async function initializeApplication() {
  try {
    const elements = getRequiredElements();

    setLoadingProgress(elements.loadingBarFill, elements.loadingStatus, 25, 'Checking simulation viewport...');
    await delay(180);

    const context = elements.canvas.getContext('2d');
    if (!context) {
      throw new Error(`${APP_INFO.name}: 2D Canvas context is not supported in this browser.`);
    }

    setLoadingProgress(elements.loadingBarFill, elements.loadingStatus, 70, 'Preparing application modules...');
    await delay(180);

    setLoadingProgress(elements.loadingBarFill, elements.loadingStatus, 100, `${APP_INFO.name} ready.`);
    await delay(220);

    elements.loadingScreen.classList.add('is-hidden');
    elements.appContainer.classList.remove('is-hidden');

    console.info(`[${APP_INFO.name}] Phase 0${APP_INFO.phase} initialization complete (v${APP_INFO.version}).`);
  } catch (error) {
    console.error(error);
    const statusElement = document.getElementById('loading-status');
    if (statusElement) {
      statusElement.textContent = `Initialization error: ${error.message}`;
    }
  }
}

window.addEventListener('DOMContentLoaded', initializeApplication);

