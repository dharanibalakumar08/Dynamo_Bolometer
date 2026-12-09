/**
 * DYNAMO BOLOMETER - Visual Effects & Particle System (Phase 31)
 * Lightweight capped particle and shockwave-ring renderer for thermal capture
 * bursts, industrial steam wisps, and torque warning pulses.
 */

const MAX_PARTICLES = 64;

export class EffectsSystem {
  constructor() {
    this._particles = [];
    this._rings = [];
  }

  reset() {
    this._particles.length = 0;
    this._rings.length = 0;
  }

  /**
   * Spawns a thermal capture burst at the given logical coordinates.
   * @param {number} x
   * @param {number} y
   */
  emitCaptureBurst(x, y) {
    this._rings.push({
      x,
      y,
      radius: 10,
      maxRadius: 54,
      alpha: 0.95,
      color: '#38bdf8',
    });

    for (let i = 0; i < 14; i += 1) {
      if (this._particles.length >= MAX_PARTICLES) {
        this._particles.shift();
      }
      const angle = (i / 14) * Math.PI * 2;
      const speed = 45 + (i % 3) * 28;
      this._particles.push({
        x,
        y,
        vx: Math.cos(angle) * speed,
        vy: Math.sin(angle) * speed,
        life: 0.65,
        maxLife: 0.65,
        size: 2.5,
        color: i % 2 === 0 ? '#38bdf8' : '#f59e0b',
      });
    }
  }

  /**
   * Emits amber/red mechanical sparks during backspin torque spikes.
   * @param {number} x
   * @param {number} y
   */
  emitTorqueSparks(x, y) {
    for (let i = 0; i < 4; i += 1) {
      if (this._particles.length >= MAX_PARTICLES) {
        this._particles.shift();
      }
      const angle = -Math.PI * (0.2 + Math.random() * 0.6);
      const speed = 55 + Math.random() * 55;
      this._particles.push({
        x: x + (Math.random() - 0.5) * 16,
        y: y + (Math.random() - 0.5) * 10,
        vx: Math.cos(angle) * speed,
        vy: Math.sin(angle) * speed,
        life: 0.35,
        maxLife: 0.35,
        size: 2,
        color: i % 2 === 0 ? '#f59e0b' : '#ef4444',
      });
    }
  }

  /**
   * Emits a cyan/emerald damping ring when torque stabilization is engaged.
   * @param {number} x
   * @param {number} y
   */
  emitStabilizeRing(x, y) {
    if (this._rings.length > 10) return;
    this._rings.push({
      x,
      y,
      radius: 14,
      maxRadius: 42,
      alpha: 0.55,
      color: '#34d399',
    });
  }

  /**
   * Advances active particles and expanding rings.
   * @param {number} deltaTime
   */
  update(deltaTime) {
    if (!Number.isFinite(deltaTime) || deltaTime <= 0) {
      return;
    }
    const dt = Math.min(deltaTime, 0.05);

    for (let i = this._particles.length - 1; i >= 0; i -= 1) {
      const p = this._particles[i];
      p.life -= dt;
      if (p.life <= 0) {
        this._particles.splice(i, 1);
        continue;
      }
      p.x += p.vx * dt;
      p.y += p.vy * dt;
      p.vx *= 0.94;
      p.vy *= 0.94;
    }

    for (let i = this._rings.length - 1; i >= 0; i -= 1) {
      const r = this._rings[i];
      r.radius += 110 * dt;
      r.alpha -= 1.6 * dt;
      if (r.alpha <= 0 || r.radius >= r.maxRadius) {
        this._rings.splice(i, 1);
      }
    }
  }

  /**
   * Renders active capture bursts and particles.
   * @param {CanvasRenderingContext2D} ctx
   */
  render(ctx) {
    if (this._particles.length === 0 && this._rings.length === 0) {
      return;
    }

    ctx.save();
    for (let i = 0; i < this._rings.length; i += 1) {
      const r = this._rings[i];
      ctx.strokeStyle = r.color;
      ctx.globalAlpha = Math.max(0, r.alpha);
      ctx.lineWidth = 2.2;
      ctx.beginPath();
      ctx.arc(r.x, r.y, r.radius, 0, Math.PI * 2);
      ctx.stroke();
    }

    for (let i = 0; i < this._particles.length; i += 1) {
      const p = this._particles[i];
      ctx.fillStyle = p.color;
      ctx.globalAlpha = Math.max(0, p.life / p.maxLife);
      ctx.beginPath();
      ctx.arc(p.x, p.y, p.size, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.restore();
  }
}

