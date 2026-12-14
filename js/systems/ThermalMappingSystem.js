/**
 * DYNAMO BOLOMETER - Live Thermal Mapping System (Phase 21)
 * Consumes completed capture events from ThermalScanningSystem, records
 * captured sources at their true chamber coordinates, tracks mapping progress,
 * and renders an industrial diagnostic thermal map interface.
 */

import { THERMAL_CONFIG } from '../config/GameConfig.js';

const LOG_PREFIX = '[DYNAMO BOLOMETER]';

function clamp(value, min, max) {
  if (typeof value !== 'number' || !Number.isFinite(value)) {
    return min;
  }
  return Math.min(max, Math.max(min, value));
}

export class ThermalMappingSystem {
  /**
   * @param {{ consumeCaptureEvents: () => Array<object> }} scanningSystem
   * @param {{
   *   getSourceById: (id: string) => { getPosition: () => {x:number,y:number}, getHeatIntensity: () => number, getType: () => string, getTemperature: () => number } | null,
   *   getActiveCount: () => number
   * }} thermalSourceManager
   * @param {object} [options]
   */
  constructor(scanningSystem, thermalSourceManager, options = {}) {
    if (!scanningSystem || typeof scanningSystem.consumeCaptureEvents !== 'function') {
      throw new Error(`${LOG_PREFIX} ThermalMappingSystem requires a valid ThermalScanningSystem.`);
    }
    if (!thermalSourceManager || typeof thermalSourceManager.getSourceById !== 'function') {
      throw new Error(`${LOG_PREFIX} ThermalMappingSystem requires a valid ThermalSourceManager.`);
    }

    this.scanningSystem = scanningSystem;
    this.thermalSourceManager = thermalSourceManager;
    this.bolometer = options.bolometer ?? null;

    const cfg = THERMAL_CONFIG.mapping;
    this.panelWidth = options.panelWidth ?? cfg.panelWidth;
    this.panelHeight = options.panelHeight ?? cfg.panelHeight;
    this.panelX = options.panelX ?? cfg.panelX;
    this.panelY = options.panelY ?? cfg.panelY;
    this.mapPadding = options.mapPadding ?? cfg.mapPadding;
    this.baseNodeRadius = options.baseNodeRadius ?? cfg.baseNodeRadius;
    this.maxHeatGlowRadius = options.maxHeatGlowRadius ?? cfg.maxHeatGlowRadius;
    this.chamberBounds = options.chamberBounds ?? cfg.chamberBounds;

    this._isOpen = Boolean(options.defaultOpen ?? cfg.defaultOpen);
    this._mappedSources = new Map();
  }

  /**
   * Consumes capture events once and records newly captured sources in the thermal map.
   * @param {number} [_deltaTime]
   */
  update(_deltaTime) {
    const captureEvents = this.scanningSystem.consumeCaptureEvents();
    if (!Array.isArray(captureEvents) || captureEvents.length === 0) {
      return;
    }

    for (let i = 0; i < captureEvents.length; i += 1) {
      const evt = captureEvents[i];
      if (!evt || typeof evt.sourceId !== 'string' || this._mappedSources.has(evt.sourceId)) {
        continue;
      }

      const source = this.thermalSourceManager.getSourceById(evt.sourceId);
      if (!source) {
        continue;
      }

      const pos = source.getPosition();
      this._mappedSources.set(evt.sourceId, {
        sourceId: evt.sourceId,
        x: pos.x,
        y: pos.y,
        type: source.getType(),
        heatIntensity: source.getHeatIntensity(),
        temperatureC: source.getTemperature(),
        finalSignal: evt.finalSignal ?? 0,
      });
    }
  }

  /**
   * Converts world chamber coordinates into diagnostic map coordinates.
   * @param {number} worldX
   * @param {number} worldY
   * @param {{ x: number, y: number, width: number, height: number }} [mapRect]
   * @returns {{ x: number, y: number }}
   */
  worldToMap(worldX, worldY, mapRect = this.getMapRect()) {
    const spanX = Math.max(1, this.chamberBounds.maxX - this.chamberBounds.minX);
    const spanY = Math.max(1, this.chamberBounds.maxY - this.chamberBounds.minY);
    const normX = clamp((worldX - this.chamberBounds.minX) / spanX, 0, 1);
    const normY = clamp((worldY - this.chamberBounds.minY) / spanY, 0, 1);

    return {
      x: mapRect.x + normX * mapRect.width,
      y: mapRect.y + normY * mapRect.height,
    };
  }

  /**
   * Returns the inner schematic rectangle within the diagnostic panel.
   * @returns {{ x: number, y: number, width: number, height: number }}
   */
  getMapRect() {
    const headerH = 44;
    const footerH = 34;
    return {
      x: this.panelX + this.mapPadding,
      y: this.panelY + headerH + 14,
      width: this.panelWidth - this.mapPadding * 2,
      height: this.panelHeight - headerH - footerH - 28,
    };
  }

  /** @returns {boolean} */
  toggle() {
    this._isOpen = !this._isOpen;
    return this._isOpen;
  }

  /** @param {boolean} open */
  setOpen(open) {
    this._isOpen = Boolean(open);
  }

  /** @returns {boolean} */
  isOpen() {
    return this._isOpen;
  }

  /** @returns {Array<object>} */
  getMappedSources() {
    return Array.from(this._mappedSources.values()).map((entry) => ({ ...entry }));
  }

  /**
   * @param {string} sourceId
   * @returns {object | null}
   */
  getMappedSource(sourceId) {
    const entry = this._mappedSources.get(sourceId);
    return entry ? { ...entry } : null;
  }

  /** @returns {boolean} */
  isSourceMapped(sourceId) {
    return this._mappedSources.has(sourceId);
  }

  /** @returns {number} */
  getCapturedCount() {
    return this._mappedSources.size;
  }

  /** @returns {number} */
  getTotalSourceCount() {
    const active = this.thermalSourceManager.getActiveCount();
    return Math.max(active, this._mappedSources.size);
  }

  /** @returns {number} */
  getRemainingCount() {
    return Math.max(0, this.getTotalSourceCount() - this.getCapturedCount());
  }

  /**
   * Calculates mapping completion percentage [0, 100].
   * @returns {number}
   */
  getMappingProgress() {
    const total = this.getTotalSourceCount();
    if (total <= 0) {
      return 0;
    }
    return Math.min(100, (this.getCapturedCount() / total) * 100);
  }

  /**
   * Resets all mapped thermal records for a new session.
   */
  reset() {
    this._mappedSources.clear();
  }

  /**
   * Renders the industrial diagnostic thermal map overlay when open.
   * Only captured sources are rendered; uncaptured sources remain hidden.
   * @param {CanvasRenderingContext2D} ctx
   */
  render(ctx) {
    if (!this._isOpen) {
      return;
    }

    const px = this.panelX;
    const py = this.panelY;
    const pw = this.panelWidth;
    const ph = this.panelHeight;
    const mapRect = this.getMapRect();

    ctx.save();

    // Dimmed backdrop behind diagnostic instrument
    ctx.fillStyle = 'rgba(3, 6, 10, 0.72)';
    ctx.fillRect(0, 0, 1280, 720);

    // Main instrument frame
    ctx.fillStyle = '#0c131c';
    ctx.strokeStyle = '#33465c';
    ctx.lineWidth = 2;
    ctx.fillRect(px, py, pw, ph);
    ctx.strokeRect(px, py, pw, ph);

    // Top amber accent bar
    ctx.fillStyle = '#d97706';
    ctx.fillRect(px, py, pw, 3);

    // Header
    ctx.fillStyle = '#e2e8f0';
    ctx.font = 'bold 14px Consolas, "Courier New", monospace';
    ctx.textAlign = 'left';
    ctx.textBaseline = 'middle';
    ctx.fillText('THERMAL DIAGNOSTIC MAP // TURBINE PIT', px + 18, py + 24);

    const captured = this.getCapturedCount();
    const total = this.getTotalSourceCount();
    const pct = Math.round(this.getMappingProgress());

    ctx.fillStyle = '#38bdf8';
    ctx.textAlign = 'right';
    ctx.fillText(`MAPPED ${captured}/${total} (${pct}%)  |  [M] CLOSE`, px + pw - 18, py + 24);

    // Schematic chamber area
    ctx.fillStyle = '#070b10';
    ctx.strokeStyle = '#1e293b';
    ctx.lineWidth = 1.5;
    ctx.fillRect(mapRect.x, mapRect.y, mapRect.width, mapRect.height);
    ctx.strokeRect(mapRect.x, mapRect.y, mapRect.width, mapRect.height);

    // Subtle schematic grid
    ctx.strokeStyle = 'rgba(56, 189, 248, 0.08)';
    ctx.lineWidth = 1;
    ctx.beginPath();
    for (let i = 1; i < 8; i += 1) {
      const gx = mapRect.x + (mapRect.width * i) / 8;
      ctx.moveTo(gx, mapRect.y);
      ctx.lineTo(gx, mapRect.y + mapRect.height);
    }
    for (let j = 1; j < 4; j += 1) {
      const gy = mapRect.y + (mapRect.height * j) / 4;
      ctx.moveTo(mapRect.x, gy);
      ctx.lineTo(mapRect.x + mapRect.width, gy);
    }
    ctx.stroke();

    // Schematic reference silhouette of central turbine casing (640, 452)
    const turb = this.worldToMap(640, 452, mapRect);
    ctx.strokeStyle = 'rgba(100, 116, 139, 0.28)';
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    ctx.arc(turb.x, turb.y, mapRect.height * 0.22, 0, Math.PI * 2);
    ctx.stroke();

    // Live bolometer carriage & aim direction on schematic map
    if (this.bolometer && typeof this.bolometer.getPosition === 'function') {
      const bPos = this.bolometer.getPosition();
      const bAngle = this.bolometer.getOrientation?.() ?? -Math.PI * 0.5;
      const bp = this.worldToMap(bPos.x, bPos.y, mapRect);
      ctx.save();
      ctx.strokeStyle = 'rgba(56, 189, 248, 0.45)';
      ctx.lineWidth = 1.5;
      ctx.setLineDash([4, 4]);
      ctx.beginPath();
      ctx.moveTo(bp.x, bp.y);
      ctx.lineTo(bp.x + Math.cos(bAngle) * 58, bp.y + Math.sin(bAngle) * 58);
      ctx.stroke();
      ctx.setLineDash([]);
      ctx.fillStyle = '#38bdf8';
      ctx.beginPath();
      ctx.arc(bp.x, bp.y, 4, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    }

    // Render ONLY captured/mapped thermal sources
    for (const src of this._mappedSources.values()) {
      const pt = this.worldToMap(src.x, src.y, mapRect);
      const glowRadius = this.baseNodeRadius + src.heatIntensity * this.maxHeatGlowRadius;

      const grad = ctx.createRadialGradient(pt.x, pt.y, 2, pt.x, pt.y, glowRadius);
      grad.addColorStop(0, `rgba(249, 115, 22, ${(0.45 + 0.4 * src.heatIntensity).toFixed(2)})`);
      grad.addColorStop(0.55, 'rgba(245, 158, 11, 0.22)');
      grad.addColorStop(1, 'rgba(245, 158, 11, 0)');
      ctx.fillStyle = grad;
      ctx.beginPath();
      ctx.arc(pt.x, pt.y, glowRadius, 0, Math.PI * 2);
      ctx.fill();

      // Category-distinct node marker
      ctx.fillStyle = '#f97316';
      ctx.strokeStyle = '#fef3c7';
      ctx.lineWidth = 1.5;
      this._drawCategoryMarker(ctx, pt.x, pt.y, src.type);

      // Node label with temperature & intensity
      ctx.fillStyle = '#e2e8f0';
      ctx.font = '10px Consolas, "Courier New", monospace';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'bottom';
      ctx.fillText(`${src.sourceId} (${src.temperatureC}°C)`, pt.x, pt.y - 10);
    }

    // Footer status + category legend
    ctx.fillStyle = '#8b9bb0';
    ctx.font = '11px Consolas, "Courier New", monospace';
    ctx.textAlign = 'left';
    ctx.textBaseline = 'middle';
    ctx.fillText(`REMAINING UNMAPPED: ${this.getRemainingCount()}`, px + 18, py + ph - 18);

    ctx.fillStyle = '#64748b';
    ctx.textAlign = 'right';
    ctx.fillText('◆ BEARING   ■ ELECTRICAL   ● PIPE/SHAFT   • SENSOR', px + pw - 18, py + ph - 18);

    ctx.restore();
  }

  _drawCategoryMarker(ctx, x, y, type) {
    ctx.beginPath();
    if (type === 'OVERHEATED_BEARING') {
      ctx.moveTo(x, y - 6);
      ctx.lineTo(x + 6, y);
      ctx.lineTo(x, y + 6);
      ctx.lineTo(x - 6, y);
      ctx.closePath();
    } else if (type === 'ELECTRICAL_EQUIPMENT') {
      ctx.rect(x - 5, y - 5, 10, 10);
    } else {
      ctx.arc(x, y, 5, 0, Math.PI * 2);
    }
    ctx.fill();
    ctx.stroke();
  }
}

