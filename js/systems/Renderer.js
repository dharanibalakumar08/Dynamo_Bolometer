/**
 * DYNAMO BOLOMETER - Canvas Rendering Engine (Phase 02)
 * Manages the 2D HTML5 Canvas context, 1280x720 logical coordinate scaling,
 * viewport resizing, and the requestAnimationFrame rendering loop.
 */

export const LOGICAL_WIDTH = 1280;
export const LOGICAL_HEIGHT = 720;
export const ASPECT_RATIO = LOGICAL_WIDTH / LOGICAL_HEIGHT;

export class Renderer {
  /**
   * @param {HTMLCanvasElement|string} canvasOrSelector - Canvas element or CSS selector.
   * @param {{ logicalWidth?: number, logicalHeight?: number }} [options]
   */
  constructor(canvasOrSelector, options = {}) {
    this.logicalWidth = options.logicalWidth ?? LOGICAL_WIDTH;
    this.logicalHeight = options.logicalHeight ?? LOGICAL_HEIGHT;
    this.aspectRatio = this.logicalWidth / this.logicalHeight;

    this.canvas = this._resolveCanvas(canvasOrSelector);
    this.ctx = this._initContext(this.canvas);

    this.scaleX = 1;
    this.scaleY = 1;
    this.dpr = 1;

    this.isRunning = false;
    this.rafId = null;
    this.lastTimestamp = 0;
    this.elapsedTime = 0;
    this.frameCount = 0;
    this.fps = 0;
    this._fpsFrames = 0;
    this._fpsTimer = 0;

    this._renderCallback = null;
    this._boundLoop = this._loop.bind(this);

    this.resize();
  }

  /**
   * Resolves and validates the target HTMLCanvasElement.
   * @param {HTMLCanvasElement|string} canvasOrSelector
   * @returns {HTMLCanvasElement}
   */
  _resolveCanvas(canvasOrSelector) {
    let element = null;

    if (typeof canvasOrSelector === 'string') {
      element = document.querySelector(canvasOrSelector);
    } else if (canvasOrSelector instanceof HTMLCanvasElement) {
      element = canvasOrSelector;
    }

    if (!(element instanceof HTMLCanvasElement)) {
      throw new Error('Renderer: Target #game-canvas element was not found or is not a valid <canvas>.');
    }

    return element;
  }

  /**
   * Obtains and validates the 2D rendering context.
   * @param {HTMLCanvasElement} canvas
   * @returns {CanvasRenderingContext2D}
   */
  _initContext(canvas) {
    const context = canvas.getContext('2d', { alpha: false }) || canvas.getContext('2d');
    if (!context) {
      throw new Error('Renderer: Unable to acquire 2D rendering context.');
    }
    return context;
  }

  /** @returns {number} */
  getFps() {
    return this.fps;
  }

  /**
   * Optional hook for future phases to inject scene rendering without modifying core loop.
   * @param {((ctx: CanvasRenderingContext2D, info: { deltaTime: number, elapsedTime: number, width: number, height: number }) => void) | null} callback
   */
  setRenderCallback(callback) {
    this._renderCallback = typeof callback === 'function' ? callback : null;
  }

  /**
   * Computes available viewport bounds and updates canvas dimensions only when changed.
   */
  resize() {
    const container = this.canvas.parentElement?.parentElement || this.canvas.parentElement || document.documentElement;
    const style = window.getComputedStyle(container);
    const padX = (parseFloat(style.paddingLeft) || 0) + (parseFloat(style.paddingRight) || 0);
    const padY = (parseFloat(style.paddingTop) || 0) + (parseFloat(style.paddingBottom) || 0);

    const availableWidth = Math.max(320, container.clientWidth - padX);
    const availableHeight = Math.max(180, container.clientHeight - padY);

    let targetWidth = Math.min(availableWidth, this.logicalWidth);
    let targetHeight = targetWidth / this.aspectRatio;

    if (targetHeight > availableHeight) {
      targetHeight = availableHeight;
      targetWidth = targetHeight * this.aspectRatio;
    }

    targetWidth = Math.floor(targetWidth);
    targetHeight = Math.floor(targetHeight);

    this.dpr = Math.min(window.devicePixelRatio || 1, 2);
    const backingWidth = Math.max(1, Math.round(targetWidth * this.dpr));
    const backingHeight = Math.max(1, Math.round(targetHeight * this.dpr));

    if (this.canvas.style.width !== `${targetWidth}px`) {
      this.canvas.style.width = `${targetWidth}px`;
    }
    if (this.canvas.style.height !== `${targetHeight}px`) {
      this.canvas.style.height = `${targetHeight}px`;
    }

    if (this.canvas.width !== backingWidth || this.canvas.height !== backingHeight) {
      this.canvas.width = backingWidth;
      this.canvas.height = backingHeight;
    }

    this.scaleX = this.canvas.width / this.logicalWidth;
    this.scaleY = this.canvas.height / this.logicalHeight;
  }

  /**
   * Clears the entire canvas backing store.
   */
  clear() {
    this.ctx.setTransform(1, 0, 0, 1, 0, 0);
    this.ctx.clearRect(0, 0, this.canvas.width, this.canvas.height);
  }

  /**
   * Executes a single frame render in the 1280x720 logical coordinate space.
   * @param {number} [deltaTime=0]
   */
  render(deltaTime = 0) {
    this.clear();

    const ctx = this.ctx;
    ctx.save();
    ctx.setTransform(this.scaleX, 0, 0, this.scaleY, 0, 0);

    if (this._renderCallback) {
      this._renderCallback(ctx, {
        deltaTime,
        elapsedTime: this.elapsedTime,
        width: this.logicalWidth,
        height: this.logicalHeight,
      });
    } else {
      this._renderPlaceholderScene(ctx);
    }

    ctx.restore();
  }

  /**
   * Phase 02 technical placeholder background for rendering engine validation.
   * @param {CanvasRenderingContext2D} ctx
   */
  _renderPlaceholderScene(ctx) {
    const w = this.logicalWidth;
    const h = this.logicalHeight;

    // 1. Dark industrial background
    const bgGrad = ctx.createRadialGradient(w * 0.5, h * 0.5, 60, w * 0.5, h * 0.5, w * 0.65);
    bgGrad.addColorStop(0, '#0f1722');
    bgGrad.addColorStop(1, '#070b10');
    ctx.fillStyle = bgGrad;
    ctx.fillRect(0, 0, w, h);

    // 2. Subtle chamber coordinate grid
    const minorStep = 40;
    const majorStep = 160;

    ctx.lineWidth = 1;
    ctx.strokeStyle = 'rgba(56, 189, 248, 0.05)';
    ctx.beginPath();
    for (let x = minorStep; x < w; x += minorStep) {
      ctx.moveTo(x, 0);
      ctx.lineTo(x, h);
    }
    for (let y = minorStep; y < h; y += minorStep) {
      ctx.moveTo(0, y);
      ctx.lineTo(w, y);
    }
    ctx.stroke();

    ctx.strokeStyle = 'rgba(56, 189, 248, 0.12)';
    ctx.beginPath();
    for (let x = majorStep; x < w; x += majorStep) {
      ctx.moveTo(x, 0);
      ctx.lineTo(x, h);
    }
    for (let y = majorStep; y < h; y += majorStep) {
      ctx.moveTo(0, y);
      ctx.lineTo(w, y);
    }
    ctx.stroke();

    // Center reference axes
    ctx.strokeStyle = 'rgba(245, 158, 11, 0.16)';
    ctx.beginPath();
    ctx.moveTo(w * 0.5, 24);
    ctx.lineTo(w * 0.5, h - 24);
    ctx.moveTo(24, h * 0.5);
    ctx.lineTo(w - 24, h * 0.5);
    ctx.stroke();

    // 3. Minimal viewport boundary and corner brackets
    const pad = 18;
    const cornerLen = 26;
    ctx.strokeStyle = '#263445';
    ctx.lineWidth = 1.5;
    ctx.strokeRect(pad, pad, w - pad * 2, h - pad * 2);

    ctx.strokeStyle = '#f59e0b';
    ctx.lineWidth = 2;
    ctx.beginPath();
    // Top-left
    ctx.moveTo(pad, pad + cornerLen);
    ctx.lineTo(pad, pad);
    ctx.lineTo(pad + cornerLen, pad);
    // Top-right
    ctx.moveTo(w - pad - cornerLen, pad);
    ctx.lineTo(w - pad, pad);
    ctx.lineTo(w - pad, pad + cornerLen);
    // Bottom-right
    ctx.moveTo(w - pad, h - pad - cornerLen);
    ctx.lineTo(w - pad, h - pad);
    ctx.lineTo(w - pad - cornerLen, h - pad);
    // Bottom-left
    ctx.moveTo(pad + cornerLen, h - pad);
    ctx.lineTo(pad, h - pad);
    ctx.lineTo(pad, h - pad - cornerLen);
    ctx.stroke();

    // 4. Title label
    ctx.fillStyle = '#e2e8f0';
    ctx.font = 'bold 20px Consolas, "Courier New", monospace';
    ctx.textAlign = 'left';
    ctx.textBaseline = 'top';
    ctx.fillText('DYNAMO BOLOMETER', 36, 34);

    ctx.fillStyle = '#8b9bb0';
    ctx.font = '12px Consolas, "Courier New", monospace';
    ctx.fillText(`RENDERING ENGINE // ${w}x${h} LOGICAL VIEWPORT`, 36, 60);

    // 5. Running engine heartbeat indicator
    const pulse = 0.55 + 0.45 * Math.sin(this.elapsedTime * 4);
    const indicatorX = w - 36;
    const indicatorY = 44;

    ctx.fillStyle = `rgba(56, 189, 248, ${pulse.toFixed(3)})`;
    ctx.beginPath();
    ctx.arc(indicatorX - 188, indicatorY, 5, 0, Math.PI * 2);
    ctx.fill();

    ctx.fillStyle = '#38bdf8';
    ctx.font = '12px Consolas, "Courier New", monospace';
    ctx.textAlign = 'right';
    ctx.textBaseline = 'middle';
    ctx.fillText(`ENGINE RUNNING  |  ${this.fps} FPS`, indicatorX, indicatorY);

    ctx.fillStyle = '#64748b';
    ctx.textBaseline = 'bottom';
    ctx.fillText(`FRAME ${this.frameCount}`, w - 36, h - 30);
  }

  /**
   * Starts the requestAnimationFrame rendering loop.
   */
  start() {
    if (this.isRunning) {
      return;
    }

    this.isRunning = true;
    this.lastTimestamp = 0;
    this.rafId = window.requestAnimationFrame(this._boundLoop);
  }

  /**
   * Safely stops the rendering loop.
   */
  stop() {
    this.isRunning = false;
    if (this.rafId !== null) {
      window.cancelAnimationFrame(this.rafId);
      this.rafId = null;
    }
  }

  /**
   * Internal animation frame handler.
   * @param {number} timestamp
   */
  _loop(timestamp) {
    if (!this.isRunning) {
      return;
    }

    const rawDelta = this.lastTimestamp === 0 ? 0 : (timestamp - this.lastTimestamp) / 1000;
    const deltaTime = Math.min(Math.max(rawDelta, 0), 0.1);
    this.lastTimestamp = timestamp;

    this.elapsedTime += deltaTime;
    this.frameCount += 1;

    this._fpsFrames += 1;
    this._fpsTimer += deltaTime;
    if (this._fpsTimer >= 0.5) {
      this.fps = Math.round(this._fpsFrames / this._fpsTimer);
      this._fpsFrames = 0;
      this._fpsTimer = 0;
    }

    this.render(deltaTime);

    this.rafId = window.requestAnimationFrame(this._boundLoop);
  }
}

