/**
 * DYNAMO BOLOMETER - Thermal Detection Engine (Phase 19)
 * Calculates directional thermal detection from Bolometer aperture position,
 * sensor orientation, BolometerDriveSystem output, and active ThermalSource properties.
 * Independent of SpotlightSystem visibility rendering.
 * Note: Thermal scanning, capture, and mapping are NOT implemented in Phase 19.
 */

import { THERMAL_CONFIG } from '../config/GameConfig.js';
import { BOLOMETER_OPERATING_STATES } from './BolometerDriveSystem.js';

const LOG_PREFIX = '[DYNAMO BOLOMETER]';

function clamp(value, min, max) {
  if (typeof value !== 'number' || !Number.isFinite(value)) {
    return min;
  }
  return Math.min(max, Math.max(min, value));
}

function positiveOrFallback(value, fallback) {
  return typeof value === 'number' && Number.isFinite(value) && value > 0 ? value : fallback;
}

function normalizeAngleDiff(angleA, angleB) {
  return Math.abs(Math.atan2(Math.sin(angleA - angleB), Math.cos(angleA - angleB)));
}

export class ThermalDetectionSystem {
  /**
   * @param {{ getApertureCenter: () => { x: number, y: number }, getOrientation: () => number }} bolometer
   * @param {{ getState: () => { coilOutput: number, operatingState: string } }} driveSystem
   * @param {{ getActiveSourceData: () => Array<object> }} thermalSourceManager
   * @param {{
   *   maxDetectionRange?: number,
   *   sensorFovRad?: number,
   *   minSignalThreshold?: number,
   *   insufficientDriveScale?: number,
   *   signalSmoothingRate?: number,
   *   maxDeltaTime?: number
   * }} [options]
   */
  constructor(bolometer, driveSystem, thermalSourceManager, options = {}) {
    if (!bolometer || typeof bolometer.getApertureCenter !== 'function' || typeof bolometer.getOrientation !== 'function') {
      throw new Error(`${LOG_PREFIX} ThermalDetectionSystem requires a Bolometer with getApertureCenter() and getOrientation().`);
    }
    if (!driveSystem || typeof driveSystem.getState !== 'function') {
      throw new Error(`${LOG_PREFIX} ThermalDetectionSystem requires a BolometerDriveSystem with getState().`);
    }
    if (!thermalSourceManager || typeof thermalSourceManager.getActiveSourceData !== 'function') {
      throw new Error(`${LOG_PREFIX} ThermalDetectionSystem requires a ThermalSourceManager with getActiveSourceData().`);
    }

    this.bolometer = bolometer;
    this.driveSystem = driveSystem;
    this.thermalSourceManager = thermalSourceManager;

    const cfg = THERMAL_CONFIG.detection;
    this.maxDetectionRange = positiveOrFallback(options.maxDetectionRange, cfg.maxDetectionRange);
    this.sensorFovRad = positiveOrFallback(options.sensorFovRad, cfg.sensorFovRad);
    this.minSignalThreshold = clamp(options.minSignalThreshold ?? cfg.minSignalThreshold, 0, 1);
    this.insufficientDriveScale = clamp(options.insufficientDriveScale ?? cfg.insufficientDriveScale, 0, 1);
    this.signalSmoothingRate = positiveOrFallback(options.signalSmoothingRate, cfg.signalSmoothingRate);
    this.maxDeltaTime = positiveOrFallback(options.maxDeltaTime, cfg.maxDeltaTime);

    this._detections = new Map();
    this._thermalSignal = 0;
    this._powerFactor = 0;
    this._operatingState = BOLOMETER_OPERATING_STATES.UNPOWERED;
    this.hazardSystem = options.hazardSystem ?? null;
  }

  setHazardSystem(hazardSystem) {
    this.hazardSystem = hazardSystem ?? null;
  }

  /**
   * Computes power factor from BolometerDriveSystem output and operating state.
   * @param {{ coilOutput: number, operatingState: string }} driveState
   * @returns {number}
   */
  _computePowerFactor(driveState) {
    if (!driveState || driveState.operatingState === BOLOMETER_OPERATING_STATES.UNPOWERED) {
      return 0;
    }

    const normalized = clamp((driveState.coilOutput ?? 0) / 100, 0, 1);
    if (normalized <= 0) {
      return 0;
    }

    if (driveState.operatingState === BOLOMETER_OPERATING_STATES.INSUFFICIENT_DRIVE) {
      return normalized * this.insufficientDriveScale;
    }

    return normalized;
  }

  /**
   * Evaluates thermal detection across all active sources for the current frame.
   * @param {number} deltaTime
   */
  update(deltaTime) {
    if (!Number.isFinite(deltaTime) || deltaTime < 0) {
      return;
    }

    const dt = Math.min(deltaTime, this.maxDeltaTime);
    const aperture = this.bolometer.getApertureCenter();
    const sensorAngle = this.bolometer.getOrientation();
    const driveState = this.driveSystem.getState();

    this._operatingState = driveState?.operatingState ?? BOLOMETER_OPERATING_STATES.UNPOWERED;
    this._powerFactor = this._computePowerFactor(driveState);

    const activeSources = this.thermalSourceManager.getActiveSourceData();
    const halfFov = this.sensorFovRad * 0.5;

    this._detections.clear();
    let peakSignal = 0;

    for (let i = 0; i < activeSources.length; i += 1) {
      const source = activeSources[i];
      const dx = source.x - aperture.x;
      const dy = source.y - aperture.y;
      const distance = Math.hypot(dx, dy);

      const effectiveMaxRange = this.maxDetectionRange + source.detectionRadius;
      const distanceFactor = distance > effectiveMaxRange
        ? 0
        : clamp(1 - Math.max(0, distance - source.detectionRadius * 0.5) / this.maxDetectionRange, 0, 1);

      const angleToSource = Math.atan2(dy, dx);
      const angularDifference = normalizeAngleDiff(angleToSource, sensorAngle);
      const radiusAngleBonus = distance > 1 ? Math.atan2(source.detectionRadius * 0.35, distance) : halfFov;
      const effectiveHalfFov = halfFov + radiusAngleBonus;

      const angularFactor = angularDifference > effectiveHalfFov
        ? 0
        : clamp(1 - angularDifference / effectiveHalfFov, 0, 1);

      const hazardAtten = this.hazardSystem && typeof this.hazardSystem.getBeamInterference === 'function'
        ? this.hazardSystem.getBeamInterference(aperture, source)
        : 0;

      const rawSignal = clamp(
        source.heatIntensity * distanceFactor * angularFactor * this._powerFactor * (1 - hazardAtten),
        0,
        1
      );

      const detected =
        this._powerFactor > 0 &&
        distance <= effectiveMaxRange &&
        angularDifference <= effectiveHalfFov &&
        rawSignal >= this.minSignalThreshold;

      if (rawSignal > peakSignal) {
        peakSignal = rawSignal;
      }

      this._detections.set(source.id, {
        sourceId: source.id,
        type: source.type,
        temperatureC: source.temperatureC,
        detected,
        signal: rawSignal,
        distance,
        angularDifference,
      });
    }

    if (this._powerFactor <= 0) {
      this._thermalSignal = 0;
      return;
    }

    if (dt === 0) {
      this._thermalSignal = peakSignal;
      return;
    }

    const blend = 1 - Math.exp(-this.signalSmoothingRate * dt);
    this._thermalSignal = clamp(this._thermalSignal + (peakSignal - this._thermalSignal) * blend, 0, 1);
    if (peakSignal === 0 && this._thermalSignal < 0.005) {
      this._thermalSignal = 0;
    }
  }

  /**
   * Returns all currently detected sources sorted by strongest signal.
   * @returns {Array<object>}
   */
  getDetectedSources() {
    const detected = [];
    for (const record of this._detections.values()) {
      if (record.detected) {
        detected.push({ ...record });
      }
    }
    detected.sort((a, b) => b.signal - a.signal);
    return detected;
  }

  /**
   * Returns detection details for a specific source ID, or null if inactive/unknown.
   * @param {string} sourceId
   * @returns {object | null}
   */
  getDetectionForSource(sourceId) {
    const record = this._detections.get(sourceId);
    return record ? { ...record } : null;
  }

  /**
   * Returns the smoothed strongest thermal signal [0, 1].
   * @returns {number}
   */
  getThermalSignal() {
    return this._thermalSignal;
  }

  /**
   * Returns whether the given source ID is currently detected.
   * @param {string} sourceId
   * @returns {boolean}
   */
  isSourceDetected(sourceId) {
    return Boolean(this._detections.get(sourceId)?.detected);
  }

  /**
   * Returns development/diagnostic summary without exposing raw hidden source coordinates.
   */
  getDebugSummary() {
    const detected = this.getDetectedSources();
    return {
      detectedCount: detected.length,
      strongestSignal: this._thermalSignal,
      detectedIds: detected.map((d) => d.sourceId),
      powerFactor: this._powerFactor,
      operatingState: this._operatingState,
    };
  }

  /**
   * Resets all detection state.
   */
  reset() {
    this._detections.clear();
    this._thermalSignal = 0;
    this._powerFactor = 0;
  }
}

