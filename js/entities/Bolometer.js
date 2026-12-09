/**
 * DYNAMO BOLOMETER - Radiant Bolometer Assembly Entity (Phase 13)
 * Static 2D industrial radiant bolometer installation with machined sensor enclosure,
 * optical collection barrel, radiant sensing aperture, mechanical pivot, cable conduit,
 * and bolted instrumentation pedestal.
 * Note: Thermal detection, flywheel-bolometer coupling, and torque mechanics are NOT implemented in Phase 16.
 */

import { BOLOMETER_CONFIG } from '../config/GameConfig.js';

function positiveOrFallback(value, fallback) {
  return typeof value === 'number' && Number.isFinite(value) && value > 0 ? value : fallback;
}

function finiteOrFallback(value, fallback) {
  return typeof value === 'number' && Number.isFinite(value) ? value : fallback;
}

const PALETTE = Object.freeze({
  outline: '#090d12',
  shadow: 'rgba(2, 5, 9, 0.55)',
  steelDark: '#161f2a',
  steelMid: '#283748',
  steelLight: '#435870',
  steelHighlight: '#748aa3',
  machinedRim: '#94a3b8',
  cavityDark: '#060a0f',
  sensorLens: '#0284c7',
  sensorCore: '#38bdf8',
  amberAccent: '#d97706',
  amberMuted: '#92400e',
  cable: '#111821',
  bolt: '#cbd5e1',
});

export class Bolometer {
  /**
   * @param {{
   *   x?: number,
   *   y?: number,
   *   floorY?: number,
   *   scale?: number,
   *   orientation?: number,
   *   barrelLength?: number,
   *   apertureRadius?: number,
   *   width?: number,
   *   height?: number,
   *   visible?: boolean
   * }} [options]
   */
  constructor(options = {}) {
    const minRail = finiteOrFallback(options.minX, BOLOMETER_CONFIG.reposition.minX);
    const maxRail = finiteOrFallback(options.maxX, BOLOMETER_CONFIG.reposition.maxX);
    this.minX = Math.min(minRail, maxRail);
    this.maxX = Math.max(minRail, maxRail);

    const rawX = finiteOrFallback(options.x, BOLOMETER_CONFIG.position.x);
    this._initialX = Math.min(Math.max(rawX, this.minX), this.maxX);
    this.x = this._initialX;
    this.y = options.y ?? BOLOMETER_CONFIG.position.y;
    this.floorY = options.floorY ?? BOLOMETER_CONFIG.floorY;
    this.scale = options.scale ?? BOLOMETER_CONFIG.scale;

    this.repositionSpeed = positiveOrFallback(options.moveSpeed, BOLOMETER_CONFIG.reposition.moveSpeed);
    this.repositionAccel = positiveOrFallback(options.repositionAcceleration, BOLOMETER_CONFIG.reposition.acceleration);
    this.repositionDecel = positiveOrFallback(options.repositionDeceleration, BOLOMETER_CONFIG.reposition.deceleration);
    this.repositionVelocity = 0;
    this._repositionInput = 0;

    const minLimit = finiteOrFallback(options.minOrientation, BOLOMETER_CONFIG.minOrientationRad);
    const maxLimit = finiteOrFallback(options.maxOrientation, BOLOMETER_CONFIG.maxOrientationRad);
    this.minOrientation = Math.min(minLimit, maxLimit);
    this.maxOrientation = Math.max(minLimit, maxLimit);

    const rawOrientation = finiteOrFallback(options.orientation, BOLOMETER_CONFIG.initialOrientationRad);
    this._initialOrientation = Math.min(Math.max(rawOrientation, this.minOrientation), this.maxOrientation);
    this.orientation = this._initialOrientation;
    this.torqueDisturbanceRad = 0;
    this.rotationSpeed = positiveOrFallback(options.rotationSpeed, BOLOMETER_CONFIG.rotationSpeedRadPerSec);
    this.maxDeltaTime = positiveOrFallback(options.maxDeltaTime, BOLOMETER_CONFIG.maxDeltaTime);
    this.angularVelocity = 0;

    this.barrelLength = options.barrelLength ?? BOLOMETER_CONFIG.barrelLength;
    this.apertureRadius = options.apertureRadius ?? BOLOMETER_CONFIG.apertureRadius;
    this.width = options.width ?? BOLOMETER_CONFIG.dimensions.width;
    this.height = options.height ?? BOLOMETER_CONFIG.dimensions.height;
    this.visible = options.visible ?? true;

    this.coilOutput = 0;
    this.operatingState = 'UNPOWERED';

    this._resources = null;
  }

  /**
   * Returns the mechanical pivot center in logical world coordinates.
   * @returns {{ x: number, y: number }}
   */
  getPosition() {
    return { x: this.x, y: this.y };
  }

  /**
   * Returns the floor-anchored mounting base position.
   * @returns {{ x: number, y: number }}
   */
  getMountingPosition() {
    return { x: this.x, y: this.floorY };
  }

  /**
   * Returns the scaled dimensions of the bolometer assembly.
   * @returns {{ width: number, height: number }}
   */
  getDimensions() {
    return {
      width: this.width * this.scale,
      height: this.height * this.scale,
    };
  }

  /**
   * Returns the axis-aligned bounding box of the assembly.
   * @returns {{ x: number, y: number, width: number, height: number }}
   */
  getBounds() {
    const dims = this.getDimensions();
    return {
      x: this.x - dims.width * 0.5,
      y: this.floorY - dims.height,
      width: dims.width,
      height: dims.height,
    };
  }

  /**
   * Sets horizontal carriage repositioning input (-1 left, 0 stop, +1 right).
   * @param {number} input
   */
  setRepositionInput(input) {
    this._repositionInput = input > 0 ? 1 : (input < 0 ? -1 : 0);
  }

  /**
   * Returns horizontal carriage track limits in logical pixels.
   * @returns {{ minX: number, maxX: number }}
   */
  getRepositionLimits() {
    return {
      minX: this.minX,
      maxX: this.maxX,
    };
  }

  /**
   * Returns a read-only snapshot of current carriage repositioning state.
   */
  getRepositionState() {
    return {
      x: this.x,
      y: this.floorY,
      velocityX: this.repositionVelocity,
      minX: this.minX,
      maxX: this.maxX,
      direction: this.repositionVelocity > 0 ? 1 : (this.repositionVelocity < 0 ? -1 : 0),
    };
  }

  /**
   * Advances sensor rotation around pivot and carriage repositioning along the mounting track.
   * @param {number} deltaTime
   * @param {number} [aimInput=0] - Negative for CCW, positive for CW, 0 to stop.
   * @param {number | null} [repositionInput=null] - Optional override for carriage input (-1, 0, +1).
   */
  update(deltaTime, aimInput = 0, repositionInput = null) {
    if (!Number.isFinite(deltaTime) || deltaTime <= 0) {
      this.angularVelocity = 0;
      return;
    }

    const dt = Math.min(deltaTime, this.maxDeltaTime);

    // 1. Sensor pivot rotation
    const dir = aimInput > 0 ? 1 : (aimInput < 0 ? -1 : 0);
    if (dir === 0) {
      this.angularVelocity = 0;
    } else {
      let nextOrientation = this.orientation + dir * this.rotationSpeed * dt;
      if (nextOrientation <= this.minOrientation) {
        nextOrientation = this.minOrientation;
        this.angularVelocity = 0;
      } else if (nextOrientation >= this.maxOrientation) {
        nextOrientation = this.maxOrientation;
        this.angularVelocity = 0;
      } else {
        this.angularVelocity = dir * this.rotationSpeed;
      }
      this.orientation = nextOrientation;
    }

    // 2. Mechanical track repositioning
    const activeReposition = repositionInput !== null ? repositionInput : this._repositionInput;
    const moveDir = activeReposition > 0 ? 1 : (activeReposition < 0 ? -1 : 0);

    if (moveDir !== 0) {
      this.repositionVelocity += moveDir * this.repositionAccel * dt;
      if (this.repositionVelocity > this.repositionSpeed) {
        this.repositionVelocity = this.repositionSpeed;
      } else if (this.repositionVelocity < -this.repositionSpeed) {
        this.repositionVelocity = -this.repositionSpeed;
      }
    } else {
      const decelStep = this.repositionDecel * dt;
      if (Math.abs(this.repositionVelocity) <= decelStep) {
        this.repositionVelocity = 0;
      } else {
        this.repositionVelocity -= Math.sign(this.repositionVelocity) * decelStep;
      }
    }

    let nextX = this.x + this.repositionVelocity * dt;
    if (nextX <= this.minX) {
      nextX = this.minX;
      if (this.repositionVelocity < 0) this.repositionVelocity = 0;
    } else if (nextX >= this.maxX) {
      nextX = this.maxX;
      if (this.repositionVelocity > 0) this.repositionVelocity = 0;
    }
    this.x = nextX;
  }

  /**
   * Resets bolometer carriage position, orientation, velocities, and drive state.
   */
  reset() {
    this.x = this._initialX;
    this.orientation = this._initialOrientation;
    this.torqueDisturbanceRad = 0;
    this.angularVelocity = 0;
    this.repositionVelocity = 0;
    this._repositionInput = 0;
    this.coilOutput = 0;
    this.operatingState = 'UNPOWERED';
  }

  /**
   * Sets angular disturbance offset from Backspin TorqueSystem (radians).
   * @param {number} rad
   */
  setTorqueDisturbance(rad) {
    this.torqueDisturbanceRad = typeof rad === 'number' && Number.isFinite(rad) ? rad : 0;
  }

  /**
   * Returns the current sensor orientation in radians (including active torque disturbance).
   * @returns {number}
   */
  getOrientation() {
    return this.orientation + this.torqueDisturbanceRad;
  }

  /**
   * Returns current angular rotation speed in rad/s (0 when stopped).
   * @returns {number}
   */
  getAngularVelocity() {
    return this.angularVelocity;
  }

  /**
   * Returns configured rotation speed in rad/s.
   * @returns {number}
   */
  getRotationSpeed() {
    return this.rotationSpeed;
  }

  /**
   * Returns mechanical orientation limits in radians.
   * @returns {{ min: number, max: number }}
   */
  getOrientationLimits() {
    return {
      min: this.minOrientation,
      max: this.maxOrientation,
    };
  }

  /**
   * Returns the world coordinates of the radiant sensing aperture center.
   * @returns {{ x: number, y: number }}
   */
  getApertureCenter() {
    const dist = this.barrelLength * this.scale;
    const effectiveAngle = this.getOrientation();
    return {
      x: this.x + Math.cos(effectiveAngle) * dist,
      y: this.y + Math.sin(effectiveAngle) * dist,
    };
  }

  /**
   * Sets whether the bolometer assembly is rendered.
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
   * Updates drive output and operating state supplied by BolometerDriveSystem.
   * @param {{ coilOutput: number, operatingState: string }} driveState
   */
  setDriveState(driveState) {
    if (!driveState || typeof driveState !== 'object') {
      return;
    }
    if (typeof driveState.coilOutput === 'number' && Number.isFinite(driveState.coilOutput)) {
      this.coilOutput = Math.min(BOLOMETER_CONFIG.coilOutputMax, Math.max(BOLOMETER_CONFIG.coilOutputMin, driveState.coilOutput));
    }
    if (typeof driveState.operatingState === 'string') {
      this.operatingState = driveState.operatingState;
    }
  }

  /**
   * Updates live thermal signal and stabilization indicator state for rendering.
   * @param {{ signalLevel?: number, isStabilizing?: boolean }} telemetry
   */
  setTelemetryState(telemetry = {}) {
    if (typeof telemetry.signalLevel === 'number' && Number.isFinite(telemetry.signalLevel)) {
      this.signalLevel = Math.min(1, Math.max(0, telemetry.signalLevel));
    }
    if (typeof telemetry.isStabilizing === 'boolean') {
      this.isStabilizing = telemetry.isStabilizing;
    }
  }

  /**
   * Returns current bolometer drive output and operating state.
   * @returns {{ coilOutput: number, operatingState: string }}
   */
  getDriveState() {
    return {
      coilOutput: this.coilOutput,
      operatingState: this.operatingState,
    };
  }

  /**
   * Lazily initializes reusable gradients to avoid per-frame allocations.
   * @param {CanvasRenderingContext2D} ctx
   */
  _ensureResources(ctx) {
    if (this._resources) {
      return;
    }

    const pedestalGrad = ctx.createLinearGradient(0, 0, 0, this.floorY - this.y);
    pedestalGrad.addColorStop(0, '#334457');
    pedestalGrad.addColorStop(1, '#161f2a');

    const barrelGrad = ctx.createLinearGradient(0, -14, 0, 14);
    barrelGrad.addColorStop(0, '#516780');
    barrelGrad.addColorStop(0.5, '#2b3b4e');
    barrelGrad.addColorStop(1, '#141d28');

    const apertureGlow = ctx.createRadialGradient(0, 0, 1, 0, 0, this.apertureRadius);
    apertureGlow.addColorStop(0, PALETTE.sensorCore);
    apertureGlow.addColorStop(0.55, PALETTE.sensorLens);
    apertureGlow.addColorStop(1, PALETTE.cavityDark);

    this._resources = {
      pedestalGrad,
      barrelGrad,
      apertureGlow,
    };
  }

  /**
   * Renders the static radiant bolometer assembly in 1280x720 logical coordinates.
   * @param {CanvasRenderingContext2D} ctx
   */
  render(ctx) {
    if (!this.visible) {
      return;
    }

    this._ensureResources(ctx);

    ctx.save();
    this._drawMountingRail(ctx);
    ctx.translate(this.x, this.y);
    ctx.scale(this.scale, this.scale);

    this._drawPedestalAndBase(ctx);
    this._drawCableConduit(ctx);
    this._drawOrientedSensorHead(ctx);
    this._drawPivotTrunnion(ctx);

    ctx.restore();
  }

  /**
   * Draws the fixed horizontal industrial mounting rail and end-stop bumpers.
   * @param {CanvasRenderingContext2D} ctx
   */
  _drawMountingRail(ctx) {
    const railLeft = this.minX - 30;
    const railRight = this.maxX + 30;
    const railW = railRight - railLeft;
    const railY = this.floorY - 6;

    ctx.fillStyle = PALETTE.steelDark;
    ctx.strokeStyle = PALETTE.outline;
    ctx.lineWidth = 1.2;
    ctx.fillRect(railLeft, railY, railW, 6);
    ctx.strokeRect(railLeft, railY, railW, 6);

    ctx.fillStyle = PALETTE.steelLight;
    ctx.fillRect(railLeft, railY, railW, 2);

    // End-stop bumpers
    ctx.fillStyle = PALETTE.amberMuted;
    ctx.fillRect(railLeft, railY - 4, 6, 10);
    ctx.fillRect(railRight - 6, railY - 4, 6, 10);
  }

  /**
   * Draws the bolted mounting pedestal, caution strip, and junction box.
   * @param {CanvasRenderingContext2D} ctx
   */
  _drawPedestalAndBase(ctx) {
    const baseOffsetY = (this.floorY - this.y) / this.scale;

    // Floor contact shadow
    ctx.fillStyle = PALETTE.shadow;
    ctx.beginPath();
    ctx.ellipse(0, baseOffsetY, 32, 4, 0, 0, Math.PI * 2);
    ctx.fill();

    // Pedestal column
    ctx.fillStyle = this._resources.pedestalGrad;
    ctx.strokeStyle = PALETTE.outline;
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    ctx.moveTo(-12, 8);
    ctx.lineTo(12, 8);
    ctx.lineTo(19, baseOffsetY - 10);
    ctx.lineTo(-19, baseOffsetY - 10);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();

    // Industrial junction box & identification label on pedestal
    ctx.fillStyle = PALETTE.steelDark;
    ctx.fillRect(-13, 24, 26, 22);
    ctx.strokeRect(-13, 24, 26, 22);

    // Restrained amber safety stripe
    ctx.fillStyle = PALETTE.amberAccent;
    ctx.fillRect(-12, 25, 24, 3);

    // Label stencil
    ctx.fillStyle = PALETTE.machinedRim;
    ctx.font = 'bold 7px Consolas, "Courier New", monospace';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText('BOL-01', 0, 36);

    // Operating-state status LED on junction box
    let ledColor = '#1e293b';
    if (this.operatingState === 'OPERATING_NORMAL') {
      ledColor = PALETTE.sensorCore;
    } else if (this.operatingState === 'INSUFFICIENT_DRIVE') {
      ledColor = PALETTE.amberAccent;
    }
    ctx.fillStyle = ledColor;
    ctx.beginPath();
    ctx.arc(8.5, 42, 2, 0, Math.PI * 2);
    ctx.fill();

    // Bolted floor mounting plate
    ctx.fillStyle = PALETTE.steelLight;
    ctx.fillRect(-26, baseOffsetY - 10, 52, 10);
    ctx.strokeRect(-26, baseOffsetY - 10, 52, 10);

    ctx.fillStyle = PALETTE.bolt;
    for (const bx of [-20, -10, 10, 20]) {
      ctx.beginPath();
      ctx.arc(bx, baseOffsetY - 5, 1.7, 0, Math.PI * 2);
      ctx.fill();
    }
  }

  /**
   * Draws armored cable connection from sensor rear to pedestal junction box.
   * @param {CanvasRenderingContext2D} ctx
   */
  _drawCableConduit(ctx) {
    const cos = Math.cos(this.orientation);
    const sin = Math.sin(this.orientation);
    const rearX = -cos * 20;
    const rearY = -sin * 20;

    ctx.strokeStyle = PALETTE.cable;
    ctx.lineWidth = 4.5;
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(rearX, rearY);
    ctx.quadraticCurveTo(rearX + 14, rearY + 26, 11, 34);
    ctx.stroke();

    ctx.strokeStyle = PALETTE.steelLight;
    ctx.lineWidth = 1.5;
    ctx.stroke();
    ctx.lineCap = 'butt';

    // Junction connector collar
    ctx.fillStyle = PALETTE.steelHighlight;
    ctx.fillRect(8, 30, 6, 8);
  }

  /**
   * Draws the cylindrical sensor enclosure, cooling fins, optical barrel, and radiant aperture.
   * @param {CanvasRenderingContext2D} ctx
   */
  _drawOrientedSensorHead(ctx) {
    const len = this.barrelLength;
    const apR = this.apertureRadius;

    ctx.save();
    ctx.rotate(this.getOrientation());

    // Rear cylindrical housing with cooling fins
    ctx.fillStyle = this._resources.barrelGrad;
    ctx.strokeStyle = PALETTE.outline;
    ctx.lineWidth = 1.5;
    ctx.fillRect(-22, -11, 28, 22);
    ctx.strokeRect(-22, -11, 28, 22);

    ctx.fillStyle = PALETTE.steelDark;
    for (const fx of [-18, -13, -8]) {
      ctx.fillRect(fx, -13, 2.5, 26);
    }

    // Protective armored upper/lower shroud
    ctx.fillStyle = PALETTE.steelMid;
    ctx.fillRect(4, -12, 16, 24);
    ctx.strokeRect(4, -12, 16, 24);

    // Live signal-lock LED on shroud
    const sig = this.signalLevel ?? 0;
    ctx.fillStyle = sig >= 0.45 ? '#38bdf8' : (sig >= 0.12 ? '#f59e0b' : '#334155');
    ctx.beginPath();
    ctx.arc(12, 0, 3.2, 0, Math.PI * 2);
    ctx.fill();

    // Active stabilization damper glow when KeyR is engaged
    if (this.isStabilizing) {
      ctx.strokeStyle = '#34d399';
      ctx.lineWidth = 2;
      ctx.strokeRect(2, -14, 20, 28);
    }

    // Precision optical collection barrel
    ctx.fillStyle = this._resources.barrelGrad;
    ctx.fillRect(18, -9, len - 22, 18);
    ctx.strokeRect(18, -9, len - 22, 18);

    // Subtle radiant alignment reticle ray when signal is detected
    if (sig >= 0.12) {
      ctx.save();
      ctx.strokeStyle = sig >= 0.45 ? 'rgba(56, 189, 248, 0.55)' : 'rgba(245, 158, 11, 0.4)';
      ctx.lineWidth = 1.5;
      ctx.setLineDash([5, 5]);
      ctx.beginPath();
      ctx.moveTo(len + 4, 0);
      ctx.lineTo(len + 88, 0);
      ctx.stroke();
      ctx.restore();
    }

    // Amber alignment band on barrel
    ctx.fillStyle = PALETTE.amberAccent;
    ctx.fillRect(24, -9, 3, 18);

    // Flared radiant sensing aperture bezel at barrel tip
    ctx.fillStyle = PALETTE.steelLight;
    ctx.beginPath();
    ctx.moveTo(len - 5, -9);
    ctx.lineTo(len + 2, -apR - 2);
    ctx.lineTo(len + 2, apR + 2);
    ctx.lineTo(len - 5, 9);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();

    // Recessed radiant sensor element visible at aperture (intensity reflects drive state)
    let elementAlpha = 0.15;
    if (this.operatingState === 'OPERATING_NORMAL') {
      elementAlpha = 1.0;
    } else if (this.operatingState === 'INSUFFICIENT_DRIVE') {
      elementAlpha = 0.45;
    }
    ctx.save();
    ctx.translate(len, 0);
    ctx.fillStyle = PALETTE.cavityDark;
    ctx.beginPath();
    ctx.ellipse(0, 0, 4.5, apR - 1, 0, 0, Math.PI * 2);
    ctx.fill();

    ctx.globalAlpha = elementAlpha;
    ctx.fillStyle = this._resources.apertureGlow;
    ctx.beginPath();
    ctx.ellipse(0, 0, 3.2, apR - 3, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.globalAlpha = 1;

    ctx.strokeStyle = PALETTE.machinedRim;
    ctx.lineWidth = 1.2;
    ctx.beginPath();
    ctx.ellipse(0, 0, 4.5, apR - 1, 0, 0, Math.PI * 2);
    ctx.stroke();
    ctx.restore();

    ctx.restore();
  }

  /**
   * Draws the stationary trunnion yoke and rotary adjustment pivot joint.
   * @param {CanvasRenderingContext2D} ctx
   */
  _drawPivotTrunnion(ctx) {
    // Support yoke arms
    ctx.fillStyle = PALETTE.steelMid;
    ctx.strokeStyle = PALETTE.outline;
    ctx.lineWidth = 1.4;
    ctx.fillRect(-7, -2, 14, 14);
    ctx.strokeRect(-7, -2, 14, 14);

    // Rotary pivot housing & graduated dial ring
    ctx.fillStyle = PALETTE.steelLight;
    ctx.beginPath();
    ctx.arc(0, 0, 9.5, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();

    ctx.fillStyle = PALETTE.steelDark;
    ctx.beginPath();
    ctx.arc(0, 0, 4.5, 0, Math.PI * 2);
    ctx.fill();

    ctx.fillStyle = PALETTE.bolt;
    ctx.beginPath();
    ctx.arc(0, 0, 1.8, 0, Math.PI * 2);
    ctx.fill();
  }
}

