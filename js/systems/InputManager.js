/**
 * DYNAMO BOLOMETER - Input Management System (Phase 04)
 * Tracks keyboard and mouse input, converts mouse coordinates into the
 * 1280x720 logical viewport, handles focus loss, and manages listener lifecycles.
 */

const LOG_PREFIX = '[DYNAMO BOLOMETER]';
const DEFAULT_LOGICAL_WIDTH = 1280;
const DEFAULT_LOGICAL_HEIGHT = 720;

export class InputManager {
  /**
   * @param {HTMLCanvasElement} canvas
   * @param {{
   *   logicalWidth?: number,
   *   logicalHeight?: number,
   *   targetWindow?: Window|EventTarget|null,
   *   preventDefaultKeys?: string[],
   *   autoAttach?: boolean
   * }} [options]
   */
  constructor(canvas, options = {}) {
    if (!canvas || typeof canvas.addEventListener !== 'function' || typeof canvas.getBoundingClientRect !== 'function') {
      throw new Error(`${LOG_PREFIX} InputManager requires a valid canvas element.`);
    }

    this.canvas = canvas;
    this.logicalWidth = options.logicalWidth ?? DEFAULT_LOGICAL_WIDTH;
    this.logicalHeight = options.logicalHeight ?? DEFAULT_LOGICAL_HEIGHT;
    this.targetWindow = options.targetWindow !== undefined
      ? options.targetWindow
      : (typeof window !== 'undefined' ? window : null);

    this._preventDefaultKeys = new Set(
      Array.isArray(options.preventDefaultKeys) ? options.preventDefaultKeys : []
    );

    this._keysDown = new Set();
    this._keysPressed = new Set();
    this._keysReleased = new Set();

    this._mouseButtonsDown = new Set();
    this._mouseButtonsPressed = new Set();
    this._mouseButtonsReleased = new Set();

    this._mousePosition = {
      x: 0,
      y: 0,
      isInside: false,
    };

    this._isAttached = false;

    this._boundOnKeyDown = this._onKeyDown.bind(this);
    this._boundOnKeyUp = this._onKeyUp.bind(this);
    this._boundOnMouseMove = this._onMouseMove.bind(this);
    this._boundOnMouseDown = this._onMouseDown.bind(this);
    this._boundOnMouseUp = this._onMouseUp.bind(this);
    this._boundOnMouseLeave = this._onMouseLeave.bind(this);
    this._boundOnBlur = this._onBlur.bind(this);

    if (options.autoAttach !== false) {
      this.attach();
    }
  }

  /**
   * Registers keyboard and mouse event listeners once.
   */
  attach() {
    if (this._isAttached) {
      return;
    }

    if (this.targetWindow && typeof this.targetWindow.addEventListener === 'function') {
      this.targetWindow.addEventListener('keydown', this._boundOnKeyDown);
      this.targetWindow.addEventListener('keyup', this._boundOnKeyUp);
      this.targetWindow.addEventListener('blur', this._boundOnBlur);
      this.targetWindow.addEventListener('mouseup', this._boundOnMouseUp);
    }

    this.canvas.addEventListener('mousemove', this._boundOnMouseMove);
    this.canvas.addEventListener('mousedown', this._boundOnMouseDown);
    this.canvas.addEventListener('mouseleave', this._boundOnMouseLeave);

    this._isAttached = true;
  }

  /**
   * Removes all registered event listeners and clears tracked input state.
   */
  destroy() {
    if (!this._isAttached) {
      return;
    }

    if (this.targetWindow && typeof this.targetWindow.removeEventListener === 'function') {
      this.targetWindow.removeEventListener('keydown', this._boundOnKeyDown);
      this.targetWindow.removeEventListener('keyup', this._boundOnKeyUp);
      this.targetWindow.removeEventListener('blur', this._boundOnBlur);
      this.targetWindow.removeEventListener('mouseup', this._boundOnMouseUp);
    }

    this.canvas.removeEventListener('mousemove', this._boundOnMouseMove);
    this.canvas.removeEventListener('mousedown', this._boundOnMouseDown);
    this.canvas.removeEventListener('mouseleave', this._boundOnMouseLeave);

    this.clearKeys();
    this._clearMouseButtons();
    this._mousePosition.isInside = false;
    this._isAttached = false;
  }

  /**
   * Returns whether event listeners are currently attached.
   * @returns {boolean}
   */
  isAttached() {
    return this._isAttached;
  }

  /**
   * Resets per-frame just-pressed and just-released input states.
   * Should be called once per frame at the end of the update/render boundary.
   */
  update() {
    this._keysPressed.clear();
    this._keysReleased.clear();
    this._mouseButtonsPressed.clear();
    this._mouseButtonsReleased.clear();
  }

  /**
   * Returns true while the specified KeyboardEvent.code is held down.
   * @param {string} code
   * @returns {boolean}
   */
  isKeyDown(code) {
    return this._keysDown.has(code);
  }

  /**
   * Returns true only during the frame the key was pressed.
   * @param {string} code
   * @returns {boolean}
   */
  isKeyPressed(code) {
    return this._keysPressed.has(code);
  }

  /**
   * Returns true only during the frame the key was released.
   * @param {string} code
   * @returns {boolean}
   */
  isKeyReleased(code) {
    return this._keysReleased.has(code);
  }

  /**
   * Returns an array of all currently held KeyboardEvent.code values.
   * @returns {string[]}
   */
  getPressedKeys() {
    return Array.from(this._keysDown);
  }

  /**
   * Sets or clears a virtual key state (used by mobile touch controls).
   * @param {string} code
   * @param {boolean} isDown
   */
  setVirtualKey(code, isDown) {
    if (typeof code !== 'string' || !code.length) return;
    if (isDown) {
      if (!this._keysDown.has(code)) {
        this._keysPressed.add(code);
      }
      this._keysDown.add(code);
    } else if (this._keysDown.has(code)) {
      this._keysDown.delete(code);
      this._keysReleased.add(code);
    }
  }

  /**
   * Clears all tracked keyboard states to prevent stuck keys.
   */
  clearKeys() {
    this._keysDown.clear();
    this._keysPressed.clear();
    this._keysReleased.clear();
  }

  /**
   * Returns a copy of the mouse position in 1280x720 logical coordinates.
   * @returns {{ x: number, y: number, isInside: boolean }}
   */
  getMousePosition() {
    return {
      x: this._mousePosition.x,
      y: this._mousePosition.y,
      isInside: this._mousePosition.isInside,
    };
  }

  /**
   * Returns true while the specified mouse button is held down.
   * @param {number} [button=0]
   * @returns {boolean}
   */
  isMouseButtonDown(button = 0) {
    return this._mouseButtonsDown.has(button);
  }

  /**
   * Returns true only during the frame the mouse button was pressed.
   * @param {number} [button=0]
   * @returns {boolean}
   */
  isMouseButtonPressed(button = 0) {
    return this._mouseButtonsPressed.has(button);
  }

  /**
   * Returns true only during the frame the mouse button was released.
   * @param {number} [button=0]
   * @returns {boolean}
   */
  isMouseButtonReleased(button = 0) {
    return this._mouseButtonsReleased.has(button);
  }

  /**
   * Clears all tracked mouse button states.
   */
  _clearMouseButtons() {
    this._mouseButtonsDown.clear();
    this._mouseButtonsPressed.clear();
    this._mouseButtonsReleased.clear();
  }

  /**
   * @param {KeyboardEvent} event
   */
  _onKeyDown(event) {
    if (!event || typeof event.code !== 'string' || event.code.length === 0) {
      return;
    }

    if (!event.repeat && !this._keysDown.has(event.code)) {
      this._keysPressed.add(event.code);
    }

    this._keysDown.add(event.code);

    if (this._preventDefaultKeys.has(event.code) && typeof event.preventDefault === 'function') {
      event.preventDefault();
    }
  }

  /**
   * @param {KeyboardEvent} event
   */
  _onKeyUp(event) {
    if (!event || typeof event.code !== 'string' || event.code.length === 0) {
      return;
    }

    if (this._keysDown.has(event.code)) {
      this._keysDown.delete(event.code);
      this._keysReleased.add(event.code);
    }
  }

  /**
   * @param {MouseEvent} event
   */
  _onMouseMove(event) {
    this._mousePosition.isInside = true;
    this._updateMousePosition(event);
  }

  /**
   * @param {MouseEvent} event
   */
  _onMouseDown(event) {
    if (!event || typeof event.button !== 'number') {
      return;
    }

    this._mousePosition.isInside = true;
    this._updateMousePosition(event);

    if (!this._mouseButtonsDown.has(event.button)) {
      this._mouseButtonsPressed.add(event.button);
    }
    this._mouseButtonsDown.add(event.button);
  }

  /**
   * @param {MouseEvent} event
   */
  _onMouseUp(event) {
    if (!event || typeof event.button !== 'number') {
      return;
    }

    this._updateMousePosition(event);

    if (this._mouseButtonsDown.has(event.button)) {
      this._mouseButtonsDown.delete(event.button);
      this._mouseButtonsReleased.add(event.button);
    }
  }

  _onMouseLeave() {
    this._mousePosition.isInside = false;
  }

  _onBlur() {
    this.clearKeys();
    this._clearMouseButtons();
    this._mousePosition.isInside = false;
  }

  /**
   * Converts client mouse coordinates into 1280x720 logical canvas coordinates.
   * @param {MouseEvent} event
   */
  _updateMousePosition(event) {
    if (!event || typeof event.clientX !== 'number' || typeof event.clientY !== 'number') {
      return;
    }

    const rect = this.canvas.getBoundingClientRect();
    if (!rect || rect.width <= 0 || rect.height <= 0) {
      return;
    }

    const rawX = ((event.clientX - rect.left) / rect.width) * this.logicalWidth;
    const rawY = ((event.clientY - rect.top) / rect.height) * this.logicalHeight;

    this._mousePosition.x = Math.max(0, Math.min(this.logicalWidth, rawX));
    this._mousePosition.y = Math.max(0, Math.min(this.logicalHeight, rawY));
  }
}

