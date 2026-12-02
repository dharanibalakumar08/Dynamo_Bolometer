/**
 * DYNAMO BOLOMETER - Hidden Thermal Source Entity (Phase 18)
 * Represents a concealed industrial heat-generating component within the turbine pit.
 * Remains invisible during normal gameplay; optional debug rendering is off by default.
 * Note: Thermal detection, scanning, and mapping are NOT implemented in Phase 18.
 */

import { THERMAL_CONFIG } from '../config/GameConfig.js';

const LOG_PREFIX = '[DYNAMO BOLOMETER]';

export const THERMAL_SOURCE_TYPES = THERMAL_CONFIG.sourceTypes;

function clamp(value, min, max) {
  return Math.min(max, Math.max(min, value));
}

export class ThermalSource {
  /**
   * @param {{
   *   id: string,
   *   x: number,
   *   y: number,
   *   heatIntensity?: number,
   *   detectionRadius?: number,
   *   type?: string,
   *   active?: boolean,
   *   debugVisible?: boolean,
   *   temperatureC?: number,
   *   bounds?: { minX: number, maxX: number, minY: number, maxY: number }
   * }} config
   */
  constructor(config) {
    if (!config || typeof config.id !== 'string' || !config.id.trim()) {
      throw new Error(`${LOG_PREFIX} ThermalSource requires a non-empty string id.`);
    }

    this.id = config.id.trim();

    const bounds = config.bounds ?? { minX: 44, maxX: 1236, minY: 68, maxY: 648 };
    const rawX = typeof config.x === 'number' && Number.isFinite(config.x) ? config.x : (bounds.minX + bounds.maxX) * 0.5;
    const rawY = typeof config.y === 'number' && Number.isFinite(config.y) ? config.y : (bounds.minY + bounds.maxY) * 0.5;

    this.x = clamp(rawX, bounds.minX, bounds.maxX);
    this.y = clamp(rawY, bounds.minY, bounds.maxY);

    const rawIntensity = typeof config.heatIntensity === 'number' && Number.isFinite(config.heatIntensity)
      ? config.heatIntensity
      : 0.75;
    this.heatIntensity = clamp(rawIntensity, 0, 1);

    const rawRadius = typeof config.detectionRadius === 'number' && Number.isFinite(config.detectionRadius) && config.detectionRadius > 0
      ? config.detectionRadius
      : 42;
    this.detectionRadius = rawRadius;

    const validTypes = Object.values(THERMAL_SOURCE_TYPES);
    this.type = validTypes.includes(config.type) ? config.type : THERMAL_SOURCE_TYPES.OVERHEATED_BEARING;

    this.active = config.active !== false;
    this.debugVisible = Boolean(config.debugVisible ?? THERMAL_CONFIG.defaultDebugVisible);
    this.temperatureC = typeof config.temperatureC === 'number' && Number.isFinite(config.temperatureC)
      ? config.temperatureC
      : 85;

    this._elapsed = 0;
  }

  /**
   * Advances internal thermal source state while active.
   * @param {number} deltaTime
   */
  update(deltaTime) {
    if (!this.active || !Number.isFinite(deltaTime) || deltaTime <= 0) {
      return;
    }
    this._elapsed += deltaTime;
  }

  /**
   * Hidden in normal gameplay. Renders a minimal marker ONLY when debugVisible is true.
   * @param {CanvasRenderingContext2D} ctx
   */
  render(ctx) {
    if (!this.debugVisible || !this.active) {
      return;
    }

    ctx.save();
    ctx.strokeStyle = 'rgba(249, 115, 22, 0.85)';
    ctx.lineWidth = 1.5;
    ctx.setLineDash([4, 4]);
    ctx.beginPath();
    ctx.arc(this.x, this.y, this.detectionRadius, 0, Math.PI * 2);
    ctx.stroke();

    ctx.setLineDash([]);
    ctx.fillStyle = 'rgba(249, 115, 22, 0.9)';
    ctx.beginPath();
    ctx.arc(this.x, this.y, 4, 0, Math.PI * 2);
    ctx.fill();

    ctx.font = '10px Consolas, "Courier New", monospace';
    ctx.textAlign = 'center';
    ctx.fillText(this.id, this.x, this.y - this.detectionRadius - 6);
    ctx.restore();
  }

  /** @returns {string} */
  getId() {
    return this.id;
  }

  /** @returns {{ x: number, y: number }} */
  getPosition() {
    return { x: this.x, y: this.y };
  }

  /** @returns {number} */
  getHeatIntensity() {
    return this.heatIntensity;
  }

  /** @returns {number} */
  getDetectionRadius() {
    return this.detectionRadius;
  }

  /** @returns {string} */
  getType() {
    return this.type;
  }

  /** @returns {number} */
  getTemperature() {
    return this.temperatureC;
  }

  /** @returns {boolean} */
  isActive() {
    return this.active;
  }

  /** @param {boolean} active */
  setActive(active) {
    this.active = Boolean(active);
  }

  /** @returns {boolean} */
  isDebugVisible() {
    return this.debugVisible;
  }

  /** @param {boolean} visible */
  setDebugVisible(visible) {
    this.debugVisible = Boolean(visible);
  }
}

