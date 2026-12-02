/**
 * DYNAMO BOLOMETER - Industrial Environmental Hazards System (Phase 28)
 * Manages periodic steam release vents and electrical arc warning zones
 * across the turbine pits with clear telegraphing and fair gameplay impact.
 */

import { HAZARD_CONFIG } from '../config/GameConfig.js';

export class HazardSystem {
  constructor() {
    this._hazards = [];
    this._elapsed = 0;
    this._levelId = 1;
  }

  /**
   * Loads hazards configured for the specified level ID.
   * @param {number} levelId
   */
  loadForLevel(levelId) {
    this._levelId = levelId;
    this._elapsed = 0;
    const list = HAZARD_CONFIG.levelHazards[levelId] ?? [];
    this._hazards = list.map((h) => ({
      ...h,
      state: 'IDLE', // 'IDLE' | 'TELEGRAPH' | 'ACTIVE'
      intensity: 0,
    }));
  }

  reset() {
    this.loadForLevel(this._levelId);
  }

  /**
   * Advances hazard cycles while gameplay is running.
   * @param {number} deltaTime
   */
  update(deltaTime) {
    if (!Number.isFinite(deltaTime) || deltaTime <= 0) {
      return;
    }
    this._elapsed += deltaTime;

    for (let i = 0; i < this._hazards.length; i += 1) {
      const h = this._hazards[i];
      const isSteam = h.type === 'STEAM_VENT';
      const cycle = isSteam ? HAZARD_CONFIG.steamCycleSec : HAZARD_CONFIG.arcCycleSec;
      const activeDur = isSteam ? HAZARD_CONFIG.steamActiveSec : HAZARD_CONFIG.arcActiveSec;
      const telegraphDur = 1.4;

      const t = (this._elapsed + (h.phaseOffset || 0)) % cycle;
      if (t < activeDur) {
        h.state = 'ACTIVE';
        h.intensity = 1;
      } else if (t >= cycle - telegraphDur) {
        h.state = 'TELEGRAPH';
        h.intensity = (t - (cycle - telegraphDur)) / telegraphDur;
      } else {
        h.state = 'IDLE';
        h.intensity = 0;
      }
    }
  }

  /**
   * Returns active hazards list.
   */
  getHazards() {
    return this._hazards.map((h) => ({ ...h }));
  }

  /**
   * Computes thermal/visibility interference factor [0, 0.35] if a ray/point passes near active steam.
   * Never makes a level impossible to complete.
   * @param {number} x
   * @param {number} y
   * @returns {number}
   */
  getInterferenceAt(x, y) {
    let interference = 0;
    for (let i = 0; i < this._hazards.length; i += 1) {
      const h = this._hazards[i];
      if (h.state !== 'ACTIVE') {
        continue;
      }
      const dist = Math.hypot(x - h.x, y - h.y);
      if (dist < h.radius * 1.4) {
        interference = Math.max(interference, h.type === 'STEAM_VENT' ? 0.25 : 0.2);
      }
    }
    return interference;
  }

  /**
   * Samples along the segment from aperture to target source to compute active steam/arc attenuation [0, 0.35].
   * @param {{ x: number, y: number }} aperture
   * @param {{ x: number, y: number }} targetPos
   * @returns {number}
   */
  getBeamInterference(aperture, targetPos) {
    if (!aperture || !targetPos || this._hazards.length === 0) {
      return 0;
    }
    let maxInterference = 0;
    const steps = 6;
    for (let s = 1; s <= steps; s += 1) {
      const t = s / steps;
      const px = aperture.x + (targetPos.x - aperture.x) * t;
      const py = aperture.y + (targetPos.y - aperture.y) * t;
      maxInterference = Math.max(maxInterference, this.getInterferenceAt(px, py));
    }
    return Math.min(0.35, maxInterference);
  }

  /**
   * Evaluates whether an active electrical arc is interfering with the bolometer or technician.
   * @param {{ x: number, y: number }} [bolometerPos]
   * @param {{ x: number, y: number }} [technicianPos]
   * @returns {{ active: boolean, torqueJoltRate: number, scanScale: number }}
   */
  getActiveElectricalImpact(bolometerPos, technicianPos) {
    for (let i = 0; i < this._hazards.length; i += 1) {
      const h = this._hazards[i];
      if (h.type !== 'ELECTRICAL_ARC' || h.state !== 'ACTIVE') {
        continue;
      }
      const range = h.radius * 1.5;
      const nearBolo = bolometerPos && Math.hypot(bolometerPos.x - h.x, bolometerPos.y - h.y) <= range;
      const nearTech = technicianPos && Math.hypot(technicianPos.x - h.x, technicianPos.y - h.y) <= range;
      if (nearBolo || nearTech) {
        return { active: true, torqueJoltRate: 14, scanScale: 0.7 };
      }
    }
    return { active: false, torqueJoltRate: 0, scanScale: 1 };
  }

  /**
   * Returns a compact hazard warning summary for HUD display.
   */
  getWarningSummary() {
    let activeCount = 0;
    let telegraphCount = 0;
    let label = 'CLEAR';
    for (let i = 0; i < this._hazards.length; i += 1) {
      const h = this._hazards[i];
      if (h.state === 'ACTIVE') {
        activeCount += 1;
        label = h.type === 'ELECTRICAL_ARC' ? 'ARC ACTIVE' : 'STEAM ACTIVE';
      } else if (h.state === 'TELEGRAPH') {
        telegraphCount += 1;
        if (activeCount === 0) {
          label = h.type === 'ELECTRICAL_ARC' ? 'ARC WARN' : 'STEAM WARN';
        }
      }
    }
    return { activeCount, telegraphCount, label };
  }

  /**
   * Renders telegraphed and active industrial hazard indicators in the chamber.
   * @param {CanvasRenderingContext2D} ctx
   */
  render(ctx) {
    if (this._hazards.length === 0) {
      return;
    }

    ctx.save();
    for (let i = 0; i < this._hazards.length; i += 1) {
      const h = this._hazards[i];
      if (h.state === 'IDLE') {
        continue;
      }

      if (h.type === 'STEAM_VENT') {
        const alpha = h.state === 'ACTIVE' ? 0.34 : 0.14 * h.intensity;
        const grad = ctx.createRadialGradient(h.x, h.y, 4, h.x, h.y, h.radius);
        grad.addColorStop(0, `rgba(203, 213, 225, ${alpha})`);
        grad.addColorStop(0.6, `rgba(148, 163, 184, ${(alpha * 0.5).toFixed(3)})`);
        grad.addColorStop(1, 'rgba(148, 163, 184, 0)');
        ctx.fillStyle = grad;
        ctx.beginPath();
        ctx.arc(h.x, h.y, h.radius, 0, Math.PI * 2);
        ctx.fill();

        if (h.state === 'TELEGRAPH') {
          ctx.strokeStyle = 'rgba(245, 158, 11, 0.55)';
          ctx.setLineDash([4, 4]);
          ctx.lineWidth = 1.5;
          ctx.beginPath();
          ctx.arc(h.x, h.y, h.radius * 0.5, 0, Math.PI * 2);
          ctx.stroke();
          ctx.setLineDash([]);
        }
      } else if (h.type === 'ELECTRICAL_ARC') {
        const color = h.state === 'ACTIVE' ? 'rgba(56, 189, 248, 0.65)' : 'rgba(245, 158, 11, 0.5)';
        ctx.strokeStyle = color;
        ctx.lineWidth = h.state === 'ACTIVE' ? 2.2 : 1.2;
        ctx.beginPath();
        ctx.arc(h.x, h.y, h.radius * 0.65, 0, Math.PI * 2);
        ctx.stroke();

        if (h.state === 'ACTIVE') {
          ctx.beginPath();
          ctx.moveTo(h.x - 14, h.y - 6);
          ctx.lineTo(h.x - 3, h.y + 4);
          ctx.lineTo(h.x + 4, h.y - 5);
          ctx.lineTo(h.x + 15, h.y + 7);
          ctx.stroke();
        }
      }

      ctx.font = 'bold 10px Consolas, "Courier New", monospace';
      ctx.textAlign = 'center';
      ctx.fillStyle = h.state === 'ACTIVE'
        ? (h.type === 'ELECTRICAL_ARC' ? '#38bdf8' : '#e2e8f0')
        : '#f59e0b';
      const tag = h.type === 'ELECTRICAL_ARC'
        ? (h.state === 'ACTIVE' ? 'ARC ACTIVE' : 'ARC WARN')
        : (h.state === 'ACTIVE' ? 'STEAM ACTIVE' : 'STEAM WARN');
      ctx.fillText(tag, h.x, h.y - h.radius - 6);
    }
    ctx.restore();
  }
}

