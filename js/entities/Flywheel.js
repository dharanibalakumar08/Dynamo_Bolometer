/**
 * DYNAMO BOLOMETER - Industrial Flywheel Assembly Entity (Phase 12)
 * Combines the 2D industrial flywheel assembly with SI-unit rotational physics
 * (radians, rad/s, rad/s^2, inertia, friction, and derived RPM).
 * Note: Backspin torque spikes are NOT implemented in Phase 12.
 */

import { FLYWHEEL_CONFIG } from '../config/GameConfig.js';

const TWO_PI = Math.PI * 2;
const RAD_TO_RPM = 60 / TWO_PI;
const RPM_TO_RAD = TWO_PI / 60;

const PALETTE = Object.freeze({
  outline: '#090d12',
  shadow: 'rgba(2, 5, 9, 0.55)',
  steelDark: '#17202b',
  steelMid: '#2c3b4d',
  steelLight: '#475b73',
  steelHighlight: '#748aa3',
  machinedRim: '#94a3b8',
  recessDark: '#0f161f',
  amberAccent: '#d97706',
  bolt: '#cbd5e1',
});

function positiveOrFallback(value, fallback) {
  return typeof value === 'number' && Number.isFinite(value) && value > 0 ? value : fallback;
}

function nonNegativeOrFallback(value, fallback) {
  return typeof value === 'number' && Number.isFinite(value) && value >= 0 ? value : fallback;
}

function normalizeAngle(angle) {
  const mod = angle % TWO_PI;
  return mod < 0 ? mod + TWO_PI : mod;
}

export class Flywheel {
  /**
   * @param {{
   *   x?: number,
   *   y?: number,
   *   outerRadius?: number,
   *   spokeCount?: number,
   *   floorY?: number,
   *   visible?: boolean,
   *   initialRPM?: number,
   *   minRPM?: number,
   *   maxRPM?: number,
   *   initialAngle?: number,
   *   angularAcceleration?: number,
   *   rotationalInertia?: number,
   *   rotationalFriction?: number,
   *   brakeDeceleration?: number,
   *   maxDeltaTime?: number
   * }} [options]
   */
  constructor(options = {}) {
    this.x = options.x ?? 895;
    this.y = options.y ?? 558;
    this.outerRadius = options.outerRadius ?? 72;
    this.spokeCount = options.spokeCount ?? 6;
    this.floorY = options.floorY ?? 648;
    this.visible = options.visible ?? true;

    this.width = this.outerRadius * 2 + 24;
    this.height = this.floorY - (this.y - this.outerRadius);

    // Rotational physics configuration (SI angular units)
    const minRPM = nonNegativeOrFallback(options.minRPM, FLYWHEEL_CONFIG.minRPM);
    const maxRPM = positiveOrFallback(options.maxRPM, FLYWHEEL_CONFIG.maxRPM);
    const initialRPM = nonNegativeOrFallback(options.initialRPM, FLYWHEEL_CONFIG.initialRPM);

    this.minAngularVelocity = minRPM * RPM_TO_RAD;
    this.maxAngularVelocity = Math.max(this.minAngularVelocity, maxRPM * RPM_TO_RAD);

    const clampedInitialRPM = Math.min(Math.max(initialRPM, minRPM), maxRPM);
    this._initialAngularVelocity = clampedInitialRPM * RPM_TO_RAD;
    this._initialAngle = normalizeAngle(
      typeof options.initialAngle === 'number' && Number.isFinite(options.initialAngle)
        ? options.initialAngle
        : FLYWHEEL_CONFIG.initialAngle
    );
    this.angularVelocity = this._initialAngularVelocity;
    this.angularAcceleration = 0;
    this.angle = this._initialAngle;

    this.driveAcceleration = positiveOrFallback(options.angularAcceleration, FLYWHEEL_CONFIG.angularAcceleration);
    this.rotationalInertia = positiveOrFallback(options.rotationalInertia, FLYWHEEL_CONFIG.rotationalInertia);
    this.rotationalFriction = nonNegativeOrFallback(options.rotationalFriction, FLYWHEEL_CONFIG.rotationalFriction);
    this.brakeDeceleration = positiveOrFallback(options.brakeDeceleration, FLYWHEEL_CONFIG.brakeDeceleration);
    this.maxDeltaTime = positiveOrFallback(options.maxDeltaTime, FLYWHEEL_CONFIG.maxDeltaTime);

    this._resources = null;
  }

  /**
   * Advances flywheel rotational physics by deltaTime seconds.
   * @param {number} deltaTime
   * @param {number} [throttleInput=0] - Positive to accelerate, negative to brake, 0 to coast.
   */
  update(deltaTime, throttleInput = 0) {
    if (!Number.isFinite(deltaTime) || deltaTime <= 0) {
      this.angularAcceleration = 0;
      return;
    }

    const dt = Math.min(deltaTime, this.maxDeltaTime);
    const throttle = throttleInput > 0 ? 1 : (throttleInput < 0 ? -1 : 0);

    let netAccel = 0;
    if (throttle > 0) {
      const drive = this.driveAcceleration / this.rotationalInertia;
      const drag = this.angularVelocity > 0 ? this.rotationalFriction : 0;
      netAccel = drive - drag;
    } else if (throttle < 0) {
      const brake = this.brakeDeceleration / this.rotationalInertia;
      netAccel = -(brake + this.rotationalFriction);
    } else if (this.angularVelocity > 0) {
      netAccel = -this.rotationalFriction;
    }

    let nextVelocity = this.angularVelocity + netAccel * dt;

    if (nextVelocity <= this.minAngularVelocity) {
      nextVelocity = this.minAngularVelocity;
      netAccel = 0;
    } else if (nextVelocity >= this.maxAngularVelocity) {
      nextVelocity = this.maxAngularVelocity;
      netAccel = 0;
    }

    this.angularAcceleration = netAccel;
    this.angularVelocity = nextVelocity;
    this.angle = normalizeAngle(this.angle + this.angularVelocity * dt);
  }

  /**
   * Resets flywheel angle, angular velocity, and acceleration to initial defaults.
   */
  reset() {
    this.angularVelocity = this._initialAngularVelocity;
    this.angularAcceleration = 0;
    this.angle = this._initialAngle;
  }

  /**
   * Returns current rotation angle in radians [0, 2π).
   * @returns {number}
   */
  getAngle() {
    return this.angle;
  }

  /**
   * Returns current angular velocity in rad/s.
   * @returns {number}
   */
  getAngularVelocity() {
    return this.angularVelocity;
  }

  /**
   * Returns current angular acceleration in rad/s^2.
   * @returns {number}
   */
  getAngularAcceleration() {
    return this.angularAcceleration;
  }

  /**
   * Returns RPM derived strictly from angularVelocity: RPM = angularVelocity * 60 / (2 * π).
   * @returns {number}
   */
  getRPM() {
    return this.angularVelocity * RAD_TO_RPM;
  }

  /**
   * Returns a read-only snapshot of flywheel physics state.
   */
  getPhysicsState() {
    return {
      angle: this.angle,
      angularVelocity: this.angularVelocity,
      angularAcceleration: this.angularAcceleration,
      rpm: this.getRPM(),
      minRPM: this.minAngularVelocity * RAD_TO_RPM,
      maxRPM: this.maxAngularVelocity * RAD_TO_RPM,
    };
  }

  /**
   * Returns the center point of the flywheel assembly.
   * @returns {{ x: number, y: number }}
   */
  getPosition() {
    return { x: this.x, y: this.y };
  }

  /**
   * Returns the overall assembly dimensions and outer radius.
   * @returns {{ width: number, height: number, outerRadius: number }}
   */
  getDimensions() {
    return {
      width: this.width,
      height: this.height,
      outerRadius: this.outerRadius,
    };
  }

  /**
   * Returns the bounding box covering the wheel and its mounting pedestal.
   * @returns {{ x: number, y: number, width: number, height: number }}
   */
  getBounds() {
    return {
      x: this.x - this.width * 0.5,
      y: this.y - this.outerRadius,
      width: this.width,
      height: this.height,
    };
  }

  /**
   * Sets whether the flywheel assembly is rendered.
   * @param {boolean} visible
   */
  setVisible(visible) {
    this.visible = Boolean(visible);
  }

  /**
   * @returns {boolean}
   */
  isVisible() {
    return this.visible;
  }

  /**
   * @returns {number}
   */
  getSpokeCount() {
    return this.spokeCount;
  }

  /**
   * Sets normalized backspin torque stress [0..1] for visual feedback.
   * @param {number} ratio
   */
  setTorqueStress(ratio) {
    this._torqueRatio = typeof ratio === 'number' && Number.isFinite(ratio)
      ? Math.min(1, Math.max(0, ratio))
      : 0;
  }

  /**
   * Lazily caches metallic gradients to avoid per-frame allocations.
   * @param {CanvasRenderingContext2D} ctx
   */
  _ensureResources(ctx) {
    if (this._resources) {
      return;
    }

    const r = this.outerRadius;
    const rimGrad = ctx.createLinearGradient(-r, -r, r, r);
    rimGrad.addColorStop(0, '#647891');
    rimGrad.addColorStop(0.45, '#3b4d63');
    rimGrad.addColorStop(1, '#1d2836');

    const hubGrad = ctx.createRadialGradient(-4, -4, 2, 0, 0, 22);
    hubGrad.addColorStop(0, '#94a3b8');
    hubGrad.addColorStop(0.55, '#475b73');
    hubGrad.addColorStop(1, '#1e2936');

    const pedestalGrad = ctx.createLinearGradient(0, 0, 0, this.floorY - this.y);
    pedestalGrad.addColorStop(0, '#334457');
    pedestalGrad.addColorStop(1, '#17202b');

    this._resources = {
      rimGrad,
      hubGrad,
      pedestalGrad,
    };
  }

  /**
   * Renders stationary housing/pedestal and rotating wheel/hub/shaft components.
   * @param {CanvasRenderingContext2D} ctx
   */
  render(ctx) {
    if (!this.visible) {
      return;
    }

    this._ensureResources(ctx);

    ctx.save();
    ctx.translate(this.x, this.y);

    // Stationary housing & floor shadow
    this._drawBackMountingFrame(ctx);
    this._drawWheelRecess(ctx);

    // Rotating wheel, spokes, rims, bolts, hub, and drive shaft
    ctx.save();
    ctx.rotate(this.angle);
    this._drawRadialSpokes(ctx);
    this._drawOuterAndInnerRims(ctx);
    this._drawCentralHubAndShaft(ctx);
    ctx.restore();

    // Stationary bearing housing, pedestal, and base plate
    this._drawBearingSupportPedestal(ctx);

    // Dynamo coil energization ring at operating RPM & torque stress ring
    const rpmRatio = this.maxRPM > 0 ? Math.min(1, Math.max(0, this.getRPM() / this.maxRPM)) : 0;
    if (rpmRatio > 0.2) {
      ctx.strokeStyle = `rgba(56, 189, 248, ${(0.12 + rpmRatio * 0.45).toFixed(2)})`;
      ctx.lineWidth = 2.5;
      ctx.beginPath();
      ctx.arc(0, 0, this.outerRadius + 4, -Math.PI * 0.85, -Math.PI * 0.85 + Math.PI * 1.7 * rpmRatio);
      ctx.stroke();
    }
    if ((this._torqueRatio ?? 0) >= 0.6) {
      ctx.strokeStyle = this._torqueRatio >= 0.8 ? 'rgba(239, 68, 68, 0.75)' : 'rgba(245, 158, 11, 0.65)';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.arc(0, 0, 26, 0, Math.PI * 2);
      ctx.stroke();
    }

    ctx.restore();
  }

  _drawBackMountingFrame(ctx) {
    const baseOffsetY = this.floorY - this.y;

    ctx.fillStyle = PALETTE.shadow;
    ctx.beginPath();
    ctx.ellipse(0, baseOffsetY, 58, 5, 0, 0, Math.PI * 2);
    ctx.fill();

    ctx.fillStyle = PALETTE.steelDark;
    ctx.strokeStyle = PALETTE.outline;
    ctx.lineWidth = 1.5;
    ctx.fillRect(-44, 10, 88, baseOffsetY - 10);
    ctx.strokeRect(-44, 10, 88, baseOffsetY - 10);
  }

  _drawWheelRecess(ctx) {
    const r = this.outerRadius;
    ctx.fillStyle = PALETTE.recessDark;
    ctx.beginPath();
    ctx.arc(0, 0, r - 12, 0, Math.PI * 2);
    ctx.fill();
  }

  _drawRadialSpokes(ctx) {
    const innerR = 18;
    const outerR = this.outerRadius - 14;
    const count = this.spokeCount;

    for (let i = 0; i < count; i += 1) {
      const angle = (i * Math.PI * 2) / count;
      ctx.save();
      ctx.rotate(angle);

      ctx.fillStyle = PALETTE.steelMid;
      ctx.strokeStyle = PALETTE.outline;
      ctx.lineWidth = 1.4;
      ctx.beginPath();
      ctx.moveTo(innerR, -6.5);
      ctx.lineTo(outerR, -4.5);
      ctx.lineTo(outerR, 4.5);
      ctx.lineTo(innerR, 6.5);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();

      ctx.fillStyle = PALETTE.steelLight;
      ctx.fillRect(innerR + 4, -1.5, outerR - innerR - 8, 3);

      ctx.restore();
    }
  }

  _drawOuterAndInnerRims(ctx) {
    const r = this.outerRadius;
    const innerRimR = r - 14;
    const structRingR = r - 21;

    ctx.fillStyle = this._resources.rimGrad;
    ctx.strokeStyle = PALETTE.outline;
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.arc(0, 0, r, 0, Math.PI * 2);
    ctx.arc(0, 0, innerRimR, 0, Math.PI * 2, true);
    ctx.fill('evenodd');

    ctx.beginPath();
    ctx.arc(0, 0, r, 0, Math.PI * 2);
    ctx.stroke();

    ctx.beginPath();
    ctx.arc(0, 0, innerRimR, 0, Math.PI * 2);
    ctx.stroke();

    ctx.strokeStyle = PALETTE.machinedRim;
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    ctx.arc(0, 0, r - 2.5, Math.PI * 0.85, Math.PI * 1.75);
    ctx.stroke();

    ctx.strokeStyle = PALETTE.steelLight;
    ctx.lineWidth = 2.5;
    ctx.beginPath();
    ctx.arc(0, 0, structRingR, 0, Math.PI * 2);
    ctx.stroke();

    const boltRadius = r - 7;
    ctx.fillStyle = PALETTE.bolt;
    for (let i = 0; i < 12; i += 1) {
      const angle = (i * Math.PI * 2) / 12;
      ctx.beginPath();
      ctx.arc(Math.cos(angle) * boltRadius, Math.sin(angle) * boltRadius, 2, 0, Math.PI * 2);
      ctx.fill();
    }
  }

  _drawCentralHubAndShaft(ctx) {
    ctx.fillStyle = this._resources.hubGrad;
    ctx.strokeStyle = PALETTE.outline;
    ctx.lineWidth = 1.6;
    ctx.beginPath();
    ctx.arc(0, 0, 21, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();

    ctx.fillStyle = PALETTE.bolt;
    for (let i = 0; i < 6; i += 1) {
      const angle = (i * Math.PI * 2) / 6;
      ctx.beginPath();
      ctx.arc(Math.cos(angle) * 14.5, Math.sin(angle) * 14.5, 1.8, 0, Math.PI * 2);
      ctx.fill();
    }

    ctx.fillStyle = PALETTE.steelDark;
    ctx.beginPath();
    ctx.arc(0, 0, 8.5, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = PALETTE.steelHighlight;
    ctx.lineWidth = 1.5;
    ctx.stroke();

    ctx.fillStyle = PALETTE.amberAccent;
    ctx.fillRect(-1.5, -8, 3, 4);
  }

  _drawBearingSupportPedestal(ctx) {
    const baseOffsetY = this.floorY - this.y;

    ctx.fillStyle = this._resources.pedestalGrad;
    ctx.strokeStyle = PALETTE.outline;
    ctx.lineWidth = 1.6;
    ctx.beginPath();
    ctx.moveTo(-18, 12);
    ctx.lineTo(18, 12);
    ctx.lineTo(36, baseOffsetY - 12);
    ctx.lineTo(-36, baseOffsetY - 12);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();

    ctx.fillStyle = PALETTE.steelHighlight;
    ctx.fillRect(-3, 22, 6, baseOffsetY - 38);

    ctx.fillStyle = PALETTE.steelMid;
    ctx.fillRect(-20, 8, 40, 14);
    ctx.strokeRect(-20, 8, 40, 14);

    ctx.fillStyle = PALETTE.bolt;
    ctx.beginPath();
    ctx.arc(-14, 15, 2, 0, Math.PI * 2);
    ctx.arc(14, 15, 2, 0, Math.PI * 2);
    ctx.fill();

    ctx.fillStyle = PALETTE.steelLight;
    ctx.fillRect(-48, baseOffsetY - 12, 96, 12);
    ctx.strokeRect(-48, baseOffsetY - 12, 96, 12);

    ctx.fillStyle = PALETTE.bolt;
    for (const bx of [-40, -24, 24, 40]) {
      ctx.beginPath();
      ctx.arc(bx, baseOffsetY - 6, 2, 0, Math.PI * 2);
      ctx.fill();
    }
  }
}
