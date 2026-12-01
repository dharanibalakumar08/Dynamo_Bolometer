/**
 * DYNAMO BOLOMETER - Technician Physics System (Phase 09)
 * Handles frame-independent horizontal movement, friction, gravity,
 * grounding, and static chamber/platform surface constraints.
 */

import { PHYSICS_CONFIG } from '../config/GameConfig.js';

const LOG_PREFIX = '[DYNAMO BOLOMETER]';

/**
 * Returns a positive finite number or the provided fallback.
 * @param {unknown} value
 * @param {number} fallback
 * @returns {number}
 */
function positiveOrFallback(value, fallback) {
  return typeof value === 'number' && Number.isFinite(value) && value > 0 ? value : fallback;
}

export class PhysicsSystem {
  /**
   * @param {{
   *   getPosition: () => { x: number, y: number },
   *   setPosition: (x: number, y: number) => void,
   *   getDimensions?: () => { width: number, height: number },
   *   setFacing?: (dir: number) => void
   * }} entity
   * @param {{
   *   acceleration?: number,
   *   maxSpeed?: number,
   *   groundFriction?: number,
   *   gravity?: number,
   *   maxFallSpeed?: number,
   *   maxDeltaTime?: number,
   *   chamberBounds?: { minX: number, maxX: number, floorY: number },
   *   surfaces?: Array<{ id: string, x1: number, x2: number, y: number, type: string }>,
   *   enabled?: boolean
   * }} [options]
   */
  constructor(entity, options = {}) {
    if (!entity || typeof entity.getPosition !== 'function' || typeof entity.setPosition !== 'function') {
      throw new Error(`${LOG_PREFIX} PhysicsSystem requires an entity with getPosition() and setPosition().`);
    }

    this.entity = entity;

    this.acceleration = positiveOrFallback(options.acceleration, PHYSICS_CONFIG.acceleration);
    this.maxSpeed = positiveOrFallback(options.maxSpeed, PHYSICS_CONFIG.maxSpeed);
    this.groundFriction = positiveOrFallback(options.groundFriction, PHYSICS_CONFIG.groundFriction);
    this.gravity = positiveOrFallback(options.gravity, PHYSICS_CONFIG.gravity);
    this.maxFallSpeed = positiveOrFallback(options.maxFallSpeed, PHYSICS_CONFIG.maxFallSpeed);
    this.maxDeltaTime = positiveOrFallback(options.maxDeltaTime, PHYSICS_CONFIG.maxDeltaTime);

    this.bounds = {
      minX: options.chamberBounds?.minX ?? PHYSICS_CONFIG.chamberBounds.minX,
      maxX: options.chamberBounds?.maxX ?? PHYSICS_CONFIG.chamberBounds.maxX,
      floorY: options.chamberBounds?.floorY ?? PHYSICS_CONFIG.chamberBounds.floorY,
    };

    this.surfaces = [];
    this.setSurfaces(options.surfaces ?? PHYSICS_CONFIG.surfaces);

    this.vx = 0;
    this.vy = 0;
    this.ax = 0;
    this.ay = 0;
    this.grounded = false;
    this.direction = 0;
    this.currentSurface = null;
    this.enabled = options.enabled !== false;
  }

  /**
   * Enables or disables physics simulation.
   * @param {boolean} enabled
   */
  setEnabled(enabled) {
    this.enabled = Boolean(enabled);
    if (!this.enabled) {
      this.ax = 0;
      this.ay = 0;
    }
  }

  /**
   * @returns {boolean}
   */
  isEnabled() {
    return this.enabled;
  }

  /**
   * Replaces active static walkable surface definitions.
   * @param {Array<{ id: string, x1: number, x2: number, y: number, type: string }>} surfaces
   */
  setSurfaces(surfaces) {
    if (!Array.isArray(surfaces)) {
      this.surfaces = [];
      return;
    }

    this.surfaces = surfaces
      .filter((s) => s && Number.isFinite(s.x1) && Number.isFinite(s.x2) && Number.isFinite(s.y))
      .map((s) => ({
        id: String(s.id ?? 'surface'),
        x1: Math.min(s.x1, s.x2),
        x2: Math.max(s.x1, s.x2),
        y: s.y,
        type: String(s.type ?? 'platform'),
      }));
  }

  /**
   * Updates chamber horizontal/floor bounds.
   * @param {{ minX?: number, maxX?: number, floorY?: number }} bounds
   */
  setBounds(bounds) {
    if (!bounds || typeof bounds !== 'object') {
      return;
    }
    if (Number.isFinite(bounds.minX)) this.bounds.minX = bounds.minX;
    if (Number.isFinite(bounds.maxX)) this.bounds.maxX = bounds.maxX;
    if (Number.isFinite(bounds.floorY)) this.bounds.floorY = bounds.floorY;
  }

  /**
   * Resets velocity and acceleration vectors.
   */
  resetVelocity() {
    this.vx = 0;
    this.vy = 0;
    this.ax = 0;
    this.ay = 0;
  }

  /**
   * Returns a snapshot of current physics state.
   */
  getState() {
    return {
      position: this.entity.getPosition(),
      velocity: { vx: this.vx, vy: this.vy },
      acceleration: { ax: this.ax, ay: this.ay },
      grounded: this.grounded,
      direction: this.direction,
      currentSurface: this.currentSurface ? { ...this.currentSurface } : null,
      enabled: this.enabled,
    };
  }

  /**
   * Advances physics state by deltaTime seconds using horizontal input direction (-1, 0, 1).
   * @param {number} deltaTime
   * @param {number} [inputDirection=0]
   */
  update(deltaTime, inputDirection = 0) {
    if (!this.enabled || !Number.isFinite(deltaTime) || deltaTime <= 0) {
      return;
    }

    const dt = Math.min(deltaTime, this.maxDeltaTime);
    const pos = this.entity.getPosition();
    const dims = typeof this.entity.getDimensions === 'function'
      ? this.entity.getDimensions()
      : { width: 28, height: 68 };
    const halfWidth = Math.max(0, (dims.width || 28) * 0.5);

    // 1. Horizontal acceleration, speed cap, and ground friction deceleration
    const moveDir = inputDirection > 0 ? 1 : (inputDirection < 0 ? -1 : 0);
    this.direction = moveDir;

    if (moveDir !== 0) {
      this.ax = moveDir * this.acceleration;
      this.vx += this.ax * dt;
      if (this.vx > this.maxSpeed) {
        this.vx = this.maxSpeed;
      } else if (this.vx < -this.maxSpeed) {
        this.vx = -this.maxSpeed;
      }

      if (typeof this.entity.setFacing === 'function') {
        this.entity.setFacing(moveDir);
      }
    } else {
      this.ax = 0;
      const frictionStep = this.groundFriction * dt;
      if (Math.abs(this.vx) <= frictionStep) {
        this.vx = 0;
      } else {
        this.vx -= Math.sign(this.vx) * frictionStep;
      }
    }

    // 2. Vertical gravity & fall speed clamp
    this.ay = this.gravity;
    this.vy = Math.min(this.vy + this.ay * dt, this.maxFallSpeed);

    // 3. Integrate position
    const prevY = pos.y;
    let nextX = pos.x + this.vx * dt;
    let nextY = pos.y + this.vy * dt;

    // 4. Chamber horizontal boundary constraints
    const minAllowedX = this.bounds.minX + halfWidth;
    const maxAllowedX = this.bounds.maxX - halfWidth;
    if (nextX <= minAllowedX) {
      nextX = minAllowedX;
      if (this.vx < 0) this.vx = 0;
    } else if (nextX >= maxAllowedX) {
      nextX = maxAllowedX;
      if (this.vx > 0) this.vx = 0;
    }

    // 5. Static floor & platform surface contact detection
    let landedSurface = null;
    if (this.vy >= 0) {
      for (let i = 0; i < this.surfaces.length; i += 1) {
        const surface = this.surfaces[i];
        if (nextX >= surface.x1 && nextX <= surface.x2) {
          if (prevY <= surface.y + 2 && nextY >= surface.y) {
            if (!landedSurface || surface.y < landedSurface.y) {
              landedSurface = surface;
            }
          }
        }
      }
    }

    if (landedSurface) {
      nextY = landedSurface.y;
      this.vy = 0;
      this.grounded = true;
      this.currentSurface = landedSurface;
    } else if (nextY >= this.bounds.floorY) {
      // Safety fallback floor constraint
      nextY = this.bounds.floorY;
      this.vy = 0;
      this.grounded = true;
      this.currentSurface = {
        id: 'chamber_floor_fallback',
        x1: this.bounds.minX,
        x2: this.bounds.maxX,
        y: this.bounds.floorY,
        type: 'floor',
      };
    } else {
      this.grounded = false;
      this.currentSurface = null;
    }

    this.entity.setPosition(nextX, nextY);
  }
}

