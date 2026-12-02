/**
 * DYNAMO BOLOMETER - Flywheel-Bolometer Drive Integration System (Phase 17)
 * Couples Flywheel rotational speed (RPM) to Bolometer coil operating output
 * and operating state (UNPOWERED, INSUFFICIENT_DRIVE, OPERATING_NORMAL).
 */

import { BOLOMETER_CONFIG } from '../config/GameConfig.js';

const LOG_PREFIX = '[DYNAMO BOLOMETER]';

export const BOLOMETER_OPERATING_STATES = Object.freeze({
  UNPOWERED: 'UNPOWERED',
  INSUFFICIENT_DRIVE: 'INSUFFICIENT_DRIVE',
  OPERATING_NORMAL: 'OPERATING_NORMAL',
});

function positiveOrFallback(value, fallback) {
  return typeof value === 'number' && Number.isFinite(value) && value > 0 ? value : fallback;
}

function nonNegativeOrFallback(value, fallback) {
  return typeof value === 'number' && Number.isFinite(value) && value >= 0 ? value : fallback;
}

export class BolometerDriveSystem {
  /**
   * @param {{ getRPM: () => number }} flywheel
   * @param {{
   *   getOrientation: () => number,
   *   setDriveState: (state: { coilOutput: number, operatingState: string }) => void
   * }} bolometer
   * @param {{
   *   minOperationalRPM?: number,
   *   fullOutputRPM?: number,
   *   coilOutputMin?: number,
   *   coilOutputMax?: number,
   *   responseRate?: number,
   *   maxDeltaTime?: number
   * }} [options]
   */
  constructor(flywheel, bolometer, options = {}) {
    if (!flywheel || typeof flywheel.getRPM !== 'function') {
      throw new Error(`${LOG_PREFIX} BolometerDriveSystem requires a Flywheel with getRPM().`);
    }
    if (!bolometer || typeof bolometer.getOrientation !== 'function' || typeof bolometer.setDriveState !== 'function') {
      throw new Error(`${LOG_PREFIX} BolometerDriveSystem requires a Bolometer with getOrientation() and setDriveState().`);
    }

    this.flywheel = flywheel;
    this.bolometer = bolometer;

    this.minOperationalRPM = nonNegativeOrFallback(options.minOperationalRPM, BOLOMETER_CONFIG.drive.minOperationalRPM);
    this.fullOutputRPM = positiveOrFallback(options.fullOutputRPM, BOLOMETER_CONFIG.drive.fullOutputRPM);
    this.coilOutputMin = nonNegativeOrFallback(options.coilOutputMin, BOLOMETER_CONFIG.coilOutputMin);
    this.coilOutputMax = positiveOrFallback(options.coilOutputMax, BOLOMETER_CONFIG.coilOutputMax);
    this.responseRate = positiveOrFallback(options.responseRate, BOLOMETER_CONFIG.drive.responseRate);
    this.maxDeltaTime = positiveOrFallback(options.maxDeltaTime, BOLOMETER_CONFIG.drive.maxDeltaTime);

    this._coilOutput = 0;
    this._targetOutput = 0;
    this._operatingState = BOLOMETER_OPERATING_STATES.UNPOWERED;

    this.syncImmediate();
  }

  /**
   * Computes target coil output from flywheel RPM, clamped to configured bounds.
   * @param {number} rpm
   * @returns {number}
   */
  _computeTargetOutput(rpm) {
    if (!Number.isFinite(rpm) || rpm <= 0) {
      return 0;
    }

    const ratio = Math.min(1, Math.max(0, rpm / this.fullOutputRPM));
    const raw = this.coilOutputMin + (this.coilOutputMax - this.coilOutputMin) * ratio;
    return Math.min(this.coilOutputMax, Math.max(this.coilOutputMin, raw));
  }

  /**
   * Determines operating state from flywheel RPM and current coil output.
   * @param {number} rpm
   * @param {number} coilOutput
   * @returns {string}
   */
  _resolveOperatingState(rpm, coilOutput) {
    if ((!Number.isFinite(rpm) || rpm <= 0) && coilOutput <= 0.05) {
      return BOLOMETER_OPERATING_STATES.UNPOWERED;
    }
    if (rpm < this.minOperationalRPM) {
      return BOLOMETER_OPERATING_STATES.INSUFFICIENT_DRIVE;
    }
    return BOLOMETER_OPERATING_STATES.OPERATING_NORMAL;
  }

  /**
   * Immediately synchronizes coil output and operating state to current flywheel RPM.
   */
  syncImmediate() {
    const rawRpm = this.flywheel.getRPM();
    const rpm = Number.isFinite(rawRpm) && rawRpm > 0 ? rawRpm : 0;

    this._targetOutput = this._computeTargetOutput(rpm);
    this._coilOutput = this._targetOutput;
    this._operatingState = this._resolveOperatingState(rpm, this._coilOutput);

    this.bolometer.setDriveState({
      coilOutput: this._coilOutput,
      operatingState: this._operatingState,
    });
  }

  /**
   * Smoothly updates bolometer drive output and operating state from live flywheel RPM.
   * @param {number} deltaTime
   */
  update(deltaTime) {
    if (!Number.isFinite(deltaTime) || deltaTime <= 0) {
      return;
    }

    const dt = Math.min(deltaTime, this.maxDeltaTime);
    const rawRpm = this.flywheel.getRPM();
    const rpm = Number.isFinite(rawRpm) && rawRpm > 0 ? rawRpm : 0;

    this._targetOutput = this._computeTargetOutput(rpm);

    const blend = 1 - Math.exp(-this.responseRate * dt);
    this._coilOutput += (this._targetOutput - this._coilOutput) * blend;

    if (rpm <= 0 && this._coilOutput < 0.05) {
      this._coilOutput = 0;
    }

    this._coilOutput = Math.min(this.coilOutputMax, Math.max(this.coilOutputMin, this._coilOutput));
    this._operatingState = this._resolveOperatingState(rpm, this._coilOutput);

    this.bolometer.setDriveState({
      coilOutput: this._coilOutput,
      operatingState: this._operatingState,
    });
  }

  /**
   * Returns a read-only snapshot of the integrated flywheel-bolometer drive state.
   */
  getState() {
    const rawRpm = this.flywheel.getRPM();
    return {
      flywheelRPM: Number.isFinite(rawRpm) ? rawRpm : 0,
      coilOutput: this._coilOutput,
      targetOutput: this._targetOutput,
      operatingState: this._operatingState,
      bolometerOrientation: this.bolometer.getOrientation(),
    };
  }
}

