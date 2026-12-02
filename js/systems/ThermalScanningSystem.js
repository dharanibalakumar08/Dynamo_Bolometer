/**
 * DYNAMO BOLOMETER - Thermal Scanning and Capture System (Phase 20)
 * Accumulates scan progress when the player holds scan input on a detected,
 * aligned, and powered thermal source, registering completed captures once.
 * Note: Live thermal mapping and full HUD are NOT implemented in Phase 20.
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

function nonNegativeOrFallback(value, fallback) {
  return typeof value === 'number' && Number.isFinite(value) && value >= 0 ? value : fallback;
}

export class ThermalScanningSystem {
  /**
   * @param {{
   *   getDetectedSources: () => Array<object>,
   *   getDetectionForSource: (id: string) => object | null
   * }} detectionSystem
   * @param {{ getState: () => { coilOutput: number, operatingState: string } }} driveSystem
   * @param {{ getSourceById: (id: string) => { isActive: () => boolean } | null }} thermalSourceManager
   * @param {{
   *   scanDurationSec?: number,
   *   minScanSignal?: number,
   *   minCoilOutput?: number,
   *   maxAlignmentErrorRad?: number,
   *   insufficientDriveScanScale?: number,
   *   progressDecayRate?: number,
   *   maxDeltaTime?: number
   * }} [options]
   */
  constructor(detectionSystem, driveSystem, thermalSourceManager, options = {}) {
    if (!detectionSystem || typeof detectionSystem.getDetectedSources !== 'function' || typeof detectionSystem.getDetectionForSource !== 'function') {
      throw new Error(`${LOG_PREFIX} ThermalScanningSystem requires a valid ThermalDetectionSystem.`);
    }
    if (!driveSystem || typeof driveSystem.getState !== 'function') {
      throw new Error(`${LOG_PREFIX} ThermalScanningSystem requires a valid BolometerDriveSystem.`);
    }
    if (!thermalSourceManager || typeof thermalSourceManager.getSourceById !== 'function') {
      throw new Error(`${LOG_PREFIX} ThermalScanningSystem requires a valid ThermalSourceManager.`);
    }

    this.detectionSystem = detectionSystem;
    this.driveSystem = driveSystem;
    this.thermalSourceManager = thermalSourceManager;

    const cfg = THERMAL_CONFIG.scanning;
    this.scanDurationSec = positiveOrFallback(options.scanDurationSec, cfg.scanDurationSec);
    this.minScanSignal = clamp(options.minScanSignal ?? cfg.minScanSignal, 0, 1);
    this.minCoilOutput = nonNegativeOrFallback(options.minCoilOutput, cfg.minCoilOutput);
    this.maxAlignmentErrorRad = positiveOrFallback(options.maxAlignmentErrorRad, cfg.maxAlignmentErrorRad);
    this.insufficientDriveScanScale = clamp(options.insufficientDriveScanScale ?? cfg.insufficientDriveScanScale, 0, 1);
    this.progressDecayRate = nonNegativeOrFallback(options.progressDecayRate, cfg.progressDecayRate);
    this.maxDeltaTime = positiveOrFallback(options.maxDeltaTime, cfg.maxDeltaTime);

    this._scanProgress = new Map();
    this._capturedSources = new Map();
    this._activeScanSourceId = null;
    this._isScanning = false;
    this._pendingCaptureEvents = [];
    this.hazardSystem = options.hazardSystem ?? null;
  }

  setHazardSystem(hazardSystem) {
    this.hazardSystem = hazardSystem ?? null;
  }

  /**
   * Computes drive-rate multiplier based on BolometerDriveSystem output and operating state.
   * @param {{ coilOutput: number, operatingState: string }} driveState
   * @returns {number}
   */
  _computeDriveFactor(driveState) {
    if (!driveState || driveState.operatingState === BOLOMETER_OPERATING_STATES.UNPOWERED) {
      return 0;
    }
    if (!Number.isFinite(driveState.coilOutput) || driveState.coilOutput < this.minCoilOutput) {
      return 0;
    }
    if (driveState.operatingState === BOLOMETER_OPERATING_STATES.INSUFFICIENT_DRIVE) {
      return this.insufficientDriveScanScale;
    }
    return 1;
  }

  /**
   * Checks whether a detection record meets all scanning eligibility conditions.
   * @param {object | null} record
   * @returns {boolean}
   */
  _isRecordEligible(record) {
    if (!record || !record.detected || this._capturedSources.has(record.sourceId)) {
      return false;
    }
    const source = this.thermalSourceManager.getSourceById(record.sourceId);
    if (!source || !source.isActive()) {
      return false;
    }
    return (
      record.signal >= this.minScanSignal &&
      record.angularDifference <= this.maxAlignmentErrorRad
    );
  }

  /**
   * Selects the best eligible source, preferring the current active target if still locked.
   * @returns {object | null}
   */
  _selectTargetRecord() {
    if (this._activeScanSourceId) {
      const current = this.detectionSystem.getDetectionForSource(this._activeScanSourceId);
      if (this._isRecordEligible(current)) {
        return current;
      }
    }

    const detected = this.detectionSystem.getDetectedSources();
    for (let i = 0; i < detected.length; i += 1) {
      if (this._isRecordEligible(detected[i])) {
        return detected[i];
      }
    }

    return null;
  }

  /**
   * Advances thermal scanning progress and capture registration.
   * @param {number} deltaTime
   * @param {boolean} [isScanInputActive=false]
   */
  update(deltaTime, isScanInputActive = false) {
    if (!Number.isFinite(deltaTime) || deltaTime < 0) {
      return;
    }

    const dt = Math.min(deltaTime, this.maxDeltaTime);
    const driveFactor = this._computeDriveFactor(this.driveSystem.getState());
    const targetRecord = (isScanInputActive && driveFactor > 0) ? this._selectTargetRecord() : null;

    let scannedId = null;

    if (targetRecord) {
      scannedId = targetRecord.sourceId;
      this._isScanning = true;
      this._activeScanSourceId = scannedId;

      const baseRate = 100 / this.scanDurationSec;
      const signalMultiplier = 0.6 + 0.4 * clamp(targetRecord.signal, 0, 1);
      const srcObj = this.thermalSourceManager?.getSourceById?.(scannedId);
      const hazardInterference = (srcObj && this.hazardSystem?.getInterferenceAt)
        ? this.hazardSystem.getInterferenceAt(srcObj.x, srcObj.y)
        : 0;
      const hazardScale = 1 - Math.min(0.4, hazardInterference);
      const rate = baseRate * signalMultiplier * driveFactor * hazardScale;

      const prevProgress = this._scanProgress.get(scannedId) ?? 0;
      const nextProgress = clamp(prevProgress + rate * dt, 0, 100);
      this._scanProgress.set(scannedId, nextProgress);

      if (nextProgress >= 100 && !this._capturedSources.has(scannedId)) {
        const captureRecord = {
          sourceId: scannedId,
          type: targetRecord.type,
          temperatureC: targetRecord.temperatureC,
          finalSignal: targetRecord.signal,
        };
        this._capturedSources.set(scannedId, captureRecord);
        this._pendingCaptureEvents.push({ ...captureRecord });
        this._isScanning = false;
        this._activeScanSourceId = null;
      }
    } else {
      this._isScanning = false;
      this._activeScanSourceId = null;
    }

    // Decay progress on uncaptured sources not actively being scanned
    if (this.progressDecayRate > 0 && dt > 0) {
      for (const [sourceId, progress] of this._scanProgress.entries()) {
        if (sourceId === scannedId || this._capturedSources.has(sourceId)) {
          continue;
        }
        const decayed = Math.max(0, progress - this.progressDecayRate * dt);
        if (decayed <= 0) {
          this._scanProgress.delete(sourceId);
        } else {
          this._scanProgress.set(sourceId, decayed);
        }
      }
    }
  }

  /**
   * Renders a minimal aperture scan-progress ring only while actively scanning.
   * Does not reveal hidden source positions.
   * @param {CanvasRenderingContext2D} ctx
   * @param {{ getApertureCenter: () => { x: number, y: number } }} bolometer
   */
  render(ctx, bolometer) {
    if (!this._isScanning || !this._activeScanSourceId || !bolometer) {
      return;
    }

    const progress = this.getScanProgress(this._activeScanSourceId);
    if (progress <= 0) {
      return;
    }

    const aperture = bolometer.getApertureCenter();
    const ratio = progress / 100;
    const startAngle = -Math.PI * 0.5;
    const endAngle = startAngle + Math.PI * 2 * ratio;

    ctx.save();
    ctx.strokeStyle = 'rgba(15, 23, 42, 0.75)';
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.arc(aperture.x, aperture.y, 17, 0, Math.PI * 2);
    ctx.stroke();

    ctx.strokeStyle = '#38bdf8';
    ctx.lineWidth = 2.5;
    ctx.beginPath();
    ctx.arc(aperture.x, aperture.y, 17, startAngle, endAngle);
    ctx.stroke();
    ctx.restore();
  }

  /**
   * Returns current scan progress [0, 100] for a source ID.
   * @param {string} sourceId
   * @returns {number}
   */
  getScanProgress(sourceId) {
    if (this._capturedSources.has(sourceId)) {
      return 100;
    }
    return this._scanProgress.get(sourceId) ?? 0;
  }

  /**
   * Returns active scan target summary or null when not scanning.
   */
  getActiveScanSource() {
    if (!this._isScanning || !this._activeScanSourceId) {
      return null;
    }
    const record = this.detectionSystem.getDetectionForSource(this._activeScanSourceId);
    return {
      sourceId: this._activeScanSourceId,
      progress: this.getScanProgress(this._activeScanSourceId),
      signal: record?.signal ?? 0,
      type: record?.type ?? null,
    };
  }

  /**
   * Returns all captured source records for the current session.
   * @returns {Array<object>}
   */
  getCapturedSources() {
    return Array.from(this._capturedSources.values()).map((c) => ({ ...c }));
  }

  /**
   * @param {string} sourceId
   * @returns {boolean}
   */
  isSourceCaptured(sourceId) {
    return this._capturedSources.has(sourceId);
  }

  /**
   * @returns {number}
   */
  getCaptureCount() {
    return this._capturedSources.size;
  }

  /**
   * Returns and clears queued capture completion events so each event is processed once.
   * @returns {Array<object>}
   */
  consumeCaptureEvents() {
    if (this._pendingCaptureEvents.length === 0) {
      return [];
    }
    const events = this._pendingCaptureEvents.map((e) => ({ ...e }));
    this._pendingCaptureEvents.length = 0;
    return events;
  }

  /**
   * Returns diagnostic scanning state without exposing hidden source positions.
   */
  getDebugSummary() {
    return {
      isScanning: this._isScanning,
      activeSourceId: this._activeScanSourceId,
      activeProgress: this._activeScanSourceId ? this.getScanProgress(this._activeScanSourceId) : 0,
      captureCount: this._capturedSources.size,
      capturedIds: Array.from(this._capturedSources.keys()),
    };
  }

  /**
   * Resets all scan progress and captured source registrations.
   */
  reset() {
    this._scanProgress.clear();
    this._capturedSources.clear();
    this._activeScanSourceId = null;
    this._isScanning = false;
    this._pendingCaptureEvents.length = 0;
  }
}

