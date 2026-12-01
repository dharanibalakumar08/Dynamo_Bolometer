/**
 * DYNAMO BOLOMETER - Game State Management System (Phase 03)
 * Centralized lifecycle state machine, transition validation,
 * frame-independent timing, and state-change event notifications.
 */

const LOG_PREFIX = '[DYNAMO BOLOMETER]';

export const GAME_STATES = Object.freeze({
  INITIALIZING: 'INITIALIZING',
  READY: 'READY',
  RUNNING: 'RUNNING',
  PAUSED: 'PAUSED',
  STOPPED: 'STOPPED',
  ERROR: 'ERROR',
});

export const VALID_TRANSITIONS = Object.freeze({
  [GAME_STATES.INITIALIZING]: Object.freeze([
    GAME_STATES.READY,
    GAME_STATES.ERROR,
  ]),
  [GAME_STATES.READY]: Object.freeze([
    GAME_STATES.RUNNING,
    GAME_STATES.STOPPED,
    GAME_STATES.ERROR,
  ]),
  [GAME_STATES.RUNNING]: Object.freeze([
    GAME_STATES.PAUSED,
    GAME_STATES.STOPPED,
    GAME_STATES.ERROR,
  ]),
  [GAME_STATES.PAUSED]: Object.freeze([
    GAME_STATES.RUNNING,
    GAME_STATES.STOPPED,
    GAME_STATES.ERROR,
  ]),
  [GAME_STATES.STOPPED]: Object.freeze([
    GAME_STATES.READY,
    GAME_STATES.ERROR,
  ]),
  [GAME_STATES.ERROR]: Object.freeze([]),
});

const DEFAULT_MAX_DELTA_SECONDS = 0.1;

export class GameState {
  /**
   * @param {{ maxDeltaTime?: number }} [options]
   */
  constructor(options = {}) {
    this._state = GAME_STATES.INITIALIZING;
    this._listeners = new Set();
    this._lastError = null;

    const maxDelta = options.maxDeltaTime ?? DEFAULT_MAX_DELTA_SECONDS;
    this._maxDeltaTime = Number.isFinite(maxDelta) && maxDelta > 0 ? maxDelta : DEFAULT_MAX_DELTA_SECONDS;

    const now = performance.now();
    this._initRealTime = now;
    this._lastFrameTime = now;
    this._deltaTime = 0;
    this._elapsedGameTime = 0;
    this._realElapsedTime = 0;
  }

  /**
   * Returns the current lifecycle state.
   * @returns {string}
   */
  getState() {
    return this._state;
  }

  /**
   * Transitions to READY after initialization completes.
   * @returns {string}
   */
  initialize() {
    const now = performance.now();
    this._lastFrameTime = now;
    this._deltaTime = 0;
    return this.setState(GAME_STATES.READY);
  }

  /**
   * Validates and applies a state transition.
   * Rejects invalid transitions with an explicit Error without mutating state.
   * @param {string} nextState
   * @param {Record<string, unknown>} [meta]
   * @returns {string}
   */
  setState(nextState, meta = {}) {
    if (!Object.values(GAME_STATES).includes(nextState)) {
      const msg = `${LOG_PREFIX} Invalid state "${String(nextState)}".`;
      console.error(msg);
      throw new Error(msg);
    }

    const previousState = this._state;
    if (previousState === nextState) {
      const msg = `${LOG_PREFIX} Invalid state transition: already in "${previousState}".`;
      console.error(msg);
      throw new Error(msg);
    }

    const allowed = VALID_TRANSITIONS[previousState] || [];
    if (!allowed.includes(nextState)) {
      const msg = `${LOG_PREFIX} Invalid state transition: ${previousState} -> ${nextState}.`;
      console.error(msg);
      throw new Error(msg);
    }

    this._state = nextState;
    this._notifyListeners(previousState, nextState, meta);
    return this._state;
  }

  /**
   * Starts the simulation from READY state.
   * @returns {string}
   */
  start() {
    const result = this.setState(GAME_STATES.RUNNING);
    this._lastFrameTime = performance.now();
    this._deltaTime = 0;
    return result;
  }

  /**
   * Pauses the simulation from RUNNING state without accumulating further game time.
   * @returns {string}
   */
  pause() {
    const result = this.setState(GAME_STATES.PAUSED);
    this._deltaTime = 0;
    return result;
  }

  /**
   * Resumes the simulation from PAUSED state and resets frame timing safely.
   * @returns {string}
   */
  resume() {
    const result = this.setState(GAME_STATES.RUNNING);
    this._lastFrameTime = performance.now();
    this._deltaTime = 0;
    return result;
  }

  /**
   * Stops the simulation from READY, RUNNING, or PAUSED state.
   * @returns {string}
   */
  stop() {
    const result = this.setState(GAME_STATES.STOPPED);
    this._deltaTime = 0;
    return result;
  }

  /**
   * Transitions to ERROR state and records diagnostic details.
   * @param {Error|string} error
   * @returns {string}
   */
  setError(error) {
    const errorObj = error instanceof Error ? error : new Error(String(error ?? 'Unknown simulation error'));
    this._lastError = errorObj;
    this._deltaTime = 0;

    console.error(`${LOG_PREFIX} Entering ERROR state:`, errorObj.message);

    if (this._state === GAME_STATES.ERROR) {
      return this._state;
    }

    return this.setState(GAME_STATES.ERROR, { error: errorObj });
  }

  /**
   * Returns the last recorded error, if any.
   * @returns {Error|null}
   */
  getLastError() {
    return this._lastError;
  }

  /**
   * @returns {boolean}
   */
  isRunning() {
    return this._state === GAME_STATES.RUNNING;
  }

  /**
   * @returns {boolean}
   */
  isPaused() {
    return this._state === GAME_STATES.PAUSED;
  }

  /**
   * @returns {boolean}
   */
  isReady() {
    return this._state === GAME_STATES.READY;
  }

  /**
   * Updates centralized real time, delta time, and elapsed game time.
   * Game time accumulates only while RUNNING; delta time is safely capped.
   * @param {number} [timestamp=performance.now()]
   * @returns {{
   *   deltaTime: number,
   *   elapsedGameTime: number,
   *   realElapsedTime: number,
   *   state: string
   * }}
   */
  updateTiming(timestamp = performance.now()) {
    const now = Number.isFinite(timestamp) ? timestamp : performance.now();
    this._realElapsedTime = Math.max(0, (now - this._initRealTime) / 1000);

    if (this._state === GAME_STATES.RUNNING) {
      const rawDelta = (now - this._lastFrameTime) / 1000;
      const clampedDelta = Math.min(Math.max(rawDelta, 0), this._maxDeltaTime);
      this._lastFrameTime = now;
      this._deltaTime = clampedDelta;
      this._elapsedGameTime += clampedDelta;
    } else {
      this._deltaTime = 0;
      this._lastFrameTime = now;
    }

    return {
      deltaTime: this._deltaTime,
      elapsedGameTime: this._elapsedGameTime,
      realElapsedTime: this._realElapsedTime,
      state: this._state,
    };
  }

  /**
   * Returns a snapshot of current timing values.
   * @returns {{
   *   deltaTime: number,
   *   elapsedGameTime: number,
   *   realElapsedTime: number,
   *   maxDeltaTime: number
   * }}
   */
  getTiming() {
    return {
      deltaTime: this._deltaTime,
      elapsedGameTime: this._elapsedGameTime,
      realElapsedTime: this._realElapsedTime,
      maxDeltaTime: this._maxDeltaTime,
    };
  }

  /**
   * Subscribes a listener to state changes. Duplicate listeners are ignored.
   * @param {(event: { previousState: string, currentState: string, error?: Error }) => void} listener
   * @returns {() => void} Unsubscribe function.
   */
  subscribe(listener) {
    if (typeof listener !== 'function') {
      const msg = `${LOG_PREFIX} State listener must be a function.`;
      console.error(msg);
      throw new TypeError(msg);
    }

    this._listeners.add(listener);
    return () => this.unsubscribe(listener);
  }

  /**
   * Unsubscribes a previously registered listener.
   * @param {Function} listener
   * @returns {boolean}
   */
  unsubscribe(listener) {
    return this._listeners.delete(listener);
  }

  /**
   * Notifies all subscribed listeners of a state transition.
   * @param {string} previousState
   * @param {string} currentState
   * @param {Record<string, unknown>} meta
   */
  _notifyListeners(previousState, currentState, meta = {}) {
    const payload = {
      previousState,
      currentState,
      ...meta,
    };

    for (const listener of Array.from(this._listeners)) {
      try {
        listener(payload);
      } catch (err) {
        console.error(`${LOG_PREFIX} State listener threw an error:`, err);
      }
    }
  }
}

