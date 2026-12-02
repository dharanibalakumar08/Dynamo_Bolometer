/**
 * DYNAMO BOLOMETER - Directional Spotlight System (Phase 15)
 * Projects a directional radiant sensing cone from the Bolometer's aperture,
 * darkening areas outside the cone via offscreen mask compositing.
 * Note: Thermal detection and heat-source mapping are NOT implemented in Phase 15.
 */

import { SPOTLIGHT_CONFIG, ENVIRONMENT_CONFIG } from '../config/GameConfig.js';

const LOG_PREFIX = '[DYNAMO BOLOMETER]';

function positiveOrFallback(value, fallback) {
  return typeof value === 'number' && Number.isFinite(value) && value > 0 ? value : fallback;
}

function clamp01(value, fallback) {
  if (typeof value !== 'number' || !Number.isFinite(value)) {
    return fallback;
  }
  return Math.max(0, Math.min(1, value));
}

export class SpotlightSystem {
  /**
   * @param {{
   *   getApertureCenter: () => { x: number, y: number },
   *   getOrientation: () => number
   * }} bolometer
   * @param {{
   *   enabled?: boolean,
   *   maxRange?: number,
   *   coneAngleRad?: number,
   *   intensity?: number,
   *   edgeSoftness?: number,
   *   ambientDarkness?: number,
   *   width?: number,
   *   height?: number
   * }} [options]
   */
  constructor(bolometer, options = {}) {
    if (!bolometer || typeof bolometer.getApertureCenter !== 'function' || typeof bolometer.getOrientation !== 'function') {
      throw new Error(`${LOG_PREFIX} SpotlightSystem requires a Bolometer with getApertureCenter() and getOrientation().`);
    }

    this.bolometer = bolometer;
    this.width = options.width ?? ENVIRONMENT_CONFIG.chamberBounds.width;
    this.height = options.height ?? ENVIRONMENT_CONFIG.chamberBounds.height;

    this.enabled = options.enabled ?? SPOTLIGHT_CONFIG.enabled;
    this.maxRange = positiveOrFallback(options.maxRange, SPOTLIGHT_CONFIG.maxRange);
    this.coneAngleRad = positiveOrFallback(options.coneAngleRad, SPOTLIGHT_CONFIG.coneAngleRad);
    this.intensity = clamp01(options.intensity, SPOTLIGHT_CONFIG.intensity);
    this.edgeSoftness = clamp01(options.edgeSoftness, SPOTLIGHT_CONFIG.edgeSoftness);
    this.ambientDarkness = clamp01(options.ambientDarkness, SPOTLIGHT_CONFIG.ambientDarkness);

    this._origin = { x: 0, y: 0 };
    this._direction = 0;
    this._maskCanvas = null;
    this._maskCtx = null;

    this.syncFromBolometer();
  }

  /**
   * Synchronizes spotlight origin and direction from the Bolometer's live aperture and orientation.
   */
  syncFromBolometer() {
    const aperture = this.bolometer.getApertureCenter();
    this._origin.x = aperture.x;
    this._origin.y = aperture.y;
    this._direction = this.bolometer.getOrientation();
  }

  /**
   * Updates spotlight state when simulation is running.
   * @param {number} _deltaTime
   */
  update(_deltaTime) {
    this.syncFromBolometer();
  }

  /**
   * Enables or disables the spotlight darkness mask and beam.
   * @param {boolean} enabled
   */
  setEnabled(enabled) {
    this.enabled = Boolean(enabled);
  }

  /**
   * @returns {boolean}
   */
  isEnabled() {
    return this.enabled;
  }

  /**
   * Configures spotlight optical parameters for the active level.
   * @param {{ coneAngleRad?: number, maxRange?: number, ambientDarkness?: number }} [profile]
   */
  setProfile(profile = {}) {
    if (typeof profile.coneAngleRad === 'number' && Number.isFinite(profile.coneAngleRad) && profile.coneAngleRad > 0) {
      this.coneAngleRad = profile.coneAngleRad;
    }
    if (typeof profile.maxRange === 'number' && Number.isFinite(profile.maxRange) && profile.maxRange > 0) {
      this.maxRange = profile.maxRange;
    }
    if (typeof profile.ambientDarkness === 'number' && Number.isFinite(profile.ambientDarkness)) {
      this.ambientDarkness = clamp01(profile.ambientDarkness, this.ambientDarkness);
    }
  }

  /**
   * Returns current spotlight cone geometry and origin.
   */
  getConeState() {
    const halfAngle = this.coneAngleRad * 0.5;
    return {
      enabled: this.enabled,
      origin: { x: this._origin.x, y: this._origin.y },
      direction: this._direction,
      coneAngleRad: this.coneAngleRad,
      leftBoundaryAngle: this._direction - halfAngle,
      rightBoundaryAngle: this._direction + halfAngle,
      maxRange: this.maxRange,
      intensity: this.intensity,
      edgeSoftness: this.edgeSoftness,
      ambientDarkness: this.ambientDarkness,
    };
  }

  /**
   * Lazily creates the offscreen darkness mask canvas once (zero per-frame allocation).
   */
  _ensureMaskCanvas() {
    if (this._maskCanvas) {
      return;
    }

    if (typeof document === 'undefined') {
      return;
    }

    const canvas = document.createElement('canvas');
    canvas.width = this.width;
    canvas.height = this.height;
    this._maskCanvas = canvas;
    this._maskCtx = canvas.getContext('2d');
  }

  /**
   * Renders the darkness mask and directional radiant spotlight beam onto the main canvas.
   * @param {CanvasRenderingContext2D} ctx
   */
  render(ctx) {
    if (!this.enabled) {
      return;
    }

    this.syncFromBolometer();
    this._ensureMaskCanvas();

    const ox = this._origin.x;
    const oy = this._origin.y;
    const dir = this._direction;
    const halfAngle = this.coneAngleRad * 0.5;

    if (this._maskCtx) {
      const mctx = this._maskCtx;
      mctx.save();
      mctx.globalCompositeOperation = 'source-over';
      mctx.clearRect(0, 0, this.width, this.height);

      // 1. Darken chamber outside the spotlight cone
      mctx.fillStyle = `rgba(3, 6, 10, ${this.ambientDarkness})`;
      mctx.fillRect(0, 0, this.width, this.height);

      // 2. Cut out smooth feathered spotlight cone + subtle local aperture glow
      mctx.globalCompositeOperation = 'destination-out';

      // Subtle local aperture visibility
      const localGlow = mctx.createRadialGradient(ox, oy, 4, ox, oy, 56);
      localGlow.addColorStop(0, 'rgba(0, 0, 0, 0.72)');
      localGlow.addColorStop(1, 'rgba(0, 0, 0, 0)');
      mctx.fillStyle = localGlow;
      mctx.beginPath();
      mctx.arc(ox, oy, 56, 0, Math.PI * 2);
      mctx.fill();

      // Multi-band angular cone for soft edges without harsh lines
      const outerHalf = halfAngle * (1 + this.edgeSoftness);
      const innerHalf = halfAngle * Math.max(0.35, 1 - this.edgeSoftness * 0.45);

      this._drawRadialConeWedge(mctx, ox, oy, dir - outerHalf, dir + outerHalf, this.maxRange, this.intensity * 0.42);
      this._drawRadialConeWedge(mctx, ox, oy, dir - halfAngle, dir + halfAngle, this.maxRange, this.intensity * 0.72);
      this._drawRadialConeWedge(mctx, ox, oy, dir - innerHalf, dir + innerHalf, this.maxRange, this.intensity);

      mctx.restore();

      ctx.save();
      ctx.drawImage(this._maskCanvas, 0, 0, this.width, this.height);
      ctx.restore();
    }

    // 3. Subtle radiant sensing beam tint along the cone
    ctx.save();
    ctx.globalCompositeOperation = 'screen';
    const beamGrad = ctx.createRadialGradient(ox, oy, 2, ox, oy, this.maxRange);
    beamGrad.addColorStop(0, 'rgba(125, 211, 252, 0.22)');
    beamGrad.addColorStop(0.35, 'rgba(56, 189, 248, 0.10)');
    beamGrad.addColorStop(0.75, 'rgba(56, 189, 248, 0.03)');
    beamGrad.addColorStop(1, 'rgba(56, 189, 248, 0)');

    ctx.fillStyle = beamGrad;
    ctx.beginPath();
    ctx.moveTo(ox, oy);
    ctx.arc(ox, oy, this.maxRange, dir - halfAngle, dir + halfAngle);
    ctx.closePath();
    ctx.fill();
    ctx.restore();
  }

  /**
   * Draws a radial-falloff cone wedge on the mask context.
   * @param {CanvasRenderingContext2D} mctx
   * @param {number} ox
   * @param {number} oy
   * @param {number} startAngle
   * @param {number} endAngle
   * @param {number} range
   * @param {number} alpha
   */
  _drawRadialConeWedge(mctx, ox, oy, startAngle, endAngle, range, alpha) {
    const grad = mctx.createRadialGradient(ox, oy, 2, ox, oy, range);
    grad.addColorStop(0, `rgba(0, 0, 0, ${alpha.toFixed(3)})`);
    grad.addColorStop(0.65, `rgba(0, 0, 0, ${(alpha * 0.78).toFixed(3)})`);
    grad.addColorStop(1, 'rgba(0, 0, 0, 0)');

    mctx.fillStyle = grad;
    mctx.beginPath();
    mctx.moveTo(ox, oy);
    mctx.arc(ox, oy, range, startAngle, endAngle);
    mctx.closePath();
    mctx.fill();
  }
}

