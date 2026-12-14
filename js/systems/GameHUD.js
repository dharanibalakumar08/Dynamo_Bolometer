/**
 * DYNAMO BOLOMETER - Industrial Simulation Gameplay HUD (Phase 22)
 * Renders live telemetry from Flywheel, Bolometer, BolometerDriveSystem,
 * SpotlightSystem, ThermalDetectionSystem, ThermalScanningSystem, and ThermalMappingSystem.
 * Never modifies underlying simulation systems or invents unavailable values.
 */

import { GAME_CONFIG, HUD_CONFIG, FLYWHEEL_CONFIG } from '../config/GameConfig.js';

function safeFinite(value, fallback = 0) {
  return typeof value === 'number' && Number.isFinite(value) ? value : fallback;
}

function formatDeg(radians) {
  const deg = (safeFinite(radians, 0) * 180) / Math.PI;
  return `${Math.round(deg)}°`;
}

export class GameHUD {
  /**
   * @param {{
   *   gameState?: { getState: () => string },
   *   flywheel?: { getRPM: () => number, getPhysicsState?: () => object },
   *   bolometer?: { getOrientation: () => number, getRepositionState?: () => object },
   *   driveSystem?: { getState: () => object },
   *   spotlightSystem?: { getConeState: () => object, isEnabled: () => boolean },
   *   detectionSystem?: { getThermalSignal: () => number, getDetectedSources: () => Array<object>, getDebugSummary?: () => object },
   *   scanningSystem?: { getActiveScanSource: () => object | null, getCaptureCount: () => number },
   *   mappingSystem?: { getMappingProgress: () => number, getCapturedCount: () => number, getRemainingCount: () => number, getTotalSourceCount: () => number }
   * }} systems
   * @param {object} [options]
   */
  constructor(systems = {}, options = {}) {
    this.systems = systems;
    this.visible = options.defaultVisible ?? HUD_CONFIG.defaultVisible;
    this._displayData = this._createEmptyData();
    this.update(0);
  }

  _createEmptyData() {
    return {
      mission: {
        gameName: GAME_CONFIG.name,
        stageLabel: 'CHAMBER TEST',
        objective: 'MAP HIDDEN HEAT SOURCES',
        status: 'UNKNOWN',
      },
      flywheel: {
        rpm: 0,
        maxRPM: FLYWHEEL_CONFIG.maxRPM,
        operatingState: 'STOPPED',
      },
      bolometer: {
        coilOutput: 0,
        operatingState: 'UNPOWERED',
        orientationRad: 0,
        orientationDeg: '0°',
        carriageX: 0,
        sensorTemperature: 'N/A',
      },
      spotlight: {
        enabled: false,
        directionDeg: '0°',
        maxRange: 0,
      },
      detection: {
        signal: 0,
        detectedCount: 0,
        strongestSourceId: 'NONE',
        strongestSignal: 0,
      },
      scanningAndMapping: {
        activeTargetId: 'NONE',
        scanProgress: 0,
        capturedCount: 0,
        mappedCount: 0,
        totalSources: 0,
        remainingSources: 0,
        mappingProgress: 0,
      },
      torque: {
        status: 'NOT ACTIVE',
        magnitude: 'N/A',
        warningState: 'AWAITING PHASE 26',
      },
    };
  }

  /**
   * Refreshes the HUD's read-only telemetry snapshot from actual game systems.
   * @param {number} [_deltaTime=0]
   */
  update(_deltaTime = 0) {
    const s = this.systems;
    const data = this._displayData;

    // 1. Mission & Level
    const lvlCfg = typeof s.levelManager?.getCurrentLevelConfig === 'function'
      ? s.levelManager.getCurrentLevelConfig()
      : null;
    if (lvlCfg) {
      data.mission.stageLabel = lvlCfg.isTraining
        ? `LVL 0: ${lvlCfg.name.toUpperCase()}`
        : `LVL ${lvlCfg.levelNumber}: ${lvlCfg.name.toUpperCase()} (${lvlCfg.difficulty.toUpperCase()})`;
      const obj = lvlCfg.mappingObjective || 'MAP HIDDEN HEAT SOURCES';
      data.mission.objective = obj.length > 48 ? `${obj.slice(0, 45)}...` : obj.toUpperCase();
    } else {
      data.mission.stageLabel = 'CHAMBER TEST';
      data.mission.objective = 'MAP HIDDEN HEAT SOURCES';
    }

    const baseStatus = typeof s.gameState?.getState === 'function' ? s.gameState.getState() : 'UNKNOWN';
    if (lvlCfg?.isTraining) {
      data.mission.status = `${baseStatus} // TRAINING`;
    } else if (s.levelManager?.isCampaignCompleted?.()) {
      data.mission.status = 'CAMPAIGN COMPLETE';
    } else if (lvlCfg && s.levelManager?.isLevelCompleted?.(lvlCfg.id)) {
      data.mission.status = `${baseStatus} // LEVEL COMPLETE`;
    } else {
      data.mission.status = baseStatus;
    }

    // 2. Flywheel
    const fwState = typeof s.flywheel?.getPhysicsState === 'function' ? s.flywheel.getPhysicsState() : null;
    const rpm = safeFinite(fwState?.rpm ?? s.flywheel?.getRPM?.(), 0);
    data.flywheel.rpm = Math.max(0, rpm);
    data.flywheel.maxRPM = safeFinite(fwState?.maxRPM, FLYWHEEL_CONFIG.maxRPM);
    if (data.flywheel.rpm <= 1) {
      data.flywheel.operatingState = 'STOPPED';
    } else if (data.flywheel.rpm < 600) {
      data.flywheel.operatingState = 'LOW RPM';
    } else {
      data.flywheel.operatingState = 'SPINNING';
    }

    // 3. Bolometer & Drive
    const drive = typeof s.driveSystem?.getState === 'function' ? s.driveSystem.getState() : null;
    const repos = typeof s.bolometer?.getRepositionState === 'function' ? s.bolometer.getRepositionState() : null;
    const orientation = safeFinite(s.bolometer?.getOrientation?.(), 0);
    data.bolometer.coilOutput = Math.min(100, Math.max(0, safeFinite(drive?.coilOutput, 0)));
    data.bolometer.operatingState = typeof drive?.operatingState === 'string'
      ? drive.operatingState.replace(/_/g, ' ')
      : 'UNPOWERED';
    data.bolometer.orientationRad = orientation;
    data.bolometer.orientationDeg = formatDeg(orientation);
    data.bolometer.carriageX = Math.round(safeFinite(repos?.x, 0));
    data.bolometer.sensorTemperature = 'N/A';

    // 4. Spotlight
    const cone = typeof s.spotlightSystem?.getConeState === 'function' ? s.spotlightSystem.getConeState() : null;
    data.spotlight.enabled = Boolean(cone?.enabled ?? s.spotlightSystem?.isEnabled?.());
    data.spotlight.directionDeg = formatDeg(cone?.direction ?? orientation);
    data.spotlight.maxRange = Math.round(safeFinite(cone?.maxRange, 0));

    // 5. Thermal Detection
    const detectedList = typeof s.detectionSystem?.getDetectedSources === 'function'
      ? s.detectionSystem.getDetectedSources()
      : [];
    const signal = Math.min(1, Math.max(0, safeFinite(s.detectionSystem?.getThermalSignal?.(), 0)));
    data.detection.signal = signal;
    data.detection.detectedCount = detectedList.length;
    data.detection.strongestSourceId = detectedList[0]?.sourceId ?? 'NONE';
    data.detection.strongestSignal = Math.min(1, Math.max(0, safeFinite(detectedList[0]?.signal, 0)));
    if (detectedList.length > 0 && signal >= 0.45) {
      data.detection.signalTier = 'LOCKED';
    } else if (signal >= 0.45) {
      data.detection.signalTier = 'STRONG';
    } else if (detectedList.length > 0 || signal >= 0.12) {
      data.detection.signalTier = 'DETECTABLE';
    } else if (signal > 0.01) {
      data.detection.signalTier = 'WEAK';
    } else {
      data.detection.signalTier = 'NO SIGNAL';
    }

    const hazardSummary = typeof s.hazardSystem?.getWarningSummary === 'function'
      ? s.hazardSystem.getWarningSummary()
      : { activeCount: 0, telegraphCount: 0, label: 'CLEAR' };
    data.detection.hazardLabel = hazardSummary.label;

    // 6. Scanning & Mapping
    const activeScan = typeof s.scanningSystem?.getActiveScanSource === 'function'
      ? s.scanningSystem.getActiveScanSource()
      : null;
    data.scanningAndMapping.activeTargetId = activeScan?.sourceId ?? 'NONE';
    data.scanningAndMapping.scanProgress = Math.min(100, Math.max(0, safeFinite(activeScan?.progress, 0)));
    data.scanningAndMapping.capturedCount = Math.max(0, Math.round(safeFinite(s.scanningSystem?.getCaptureCount?.(), 0)));
    data.scanningAndMapping.mappedCount = Math.max(0, Math.round(safeFinite(s.mappingSystem?.getCapturedCount?.(), 0)));
    data.scanningAndMapping.totalSources = Math.max(0, Math.round(safeFinite(s.mappingSystem?.getTotalSourceCount?.(), 0)));
    data.scanningAndMapping.remainingSources = Math.max(0, Math.round(safeFinite(s.mappingSystem?.getRemainingCount?.(), 0)));
    data.scanningAndMapping.mappingProgress = Math.min(100, Math.max(0, safeFinite(s.mappingSystem?.getMappingProgress?.(), 0)));

    // 7. Torque (Phases 26-27 live telemetry)
    const tState = typeof s.torqueSystem?.getState === 'function' ? s.torqueSystem.getState() : null;
    if (tState && tState.enabled) {
      const val = Math.round(safeFinite(tState.torque, 0));
      data.torque.status = tState.isStabilizing ? 'STABILIZING' : tState.warningLevel;
      data.torque.magnitude = `${val}%`;
      data.torque.warningState = tState.isSpiking ? 'TORQUE SPIKE [R]' : (tState.warningLevel === 'NOMINAL' ? 'STABLE' : 'HOLD [R] / LOWER RPM');
      data.torque.rawTorque = val;
    } else {
      data.torque.status = 'NOT ACTIVE';
      data.torque.magnitude = 'N/A';
      data.torque.warningState = 'DISABLED';
      data.torque.rawTorque = 0;
    }
  }

  /** @param {boolean} visible */
  setVisible(visible) {
    this.visible = Boolean(visible);
  }

  /** @returns {boolean} */
  isVisible() {
    return this.visible;
  }

  /** @returns {boolean} */
  toggle() {
    this.visible = !this.visible;
    return this.visible;
  }

  /**
   * Returns a read-only copy of current HUD telemetry values.
   */
  getDisplayData() {
    if (typeof structuredClone === 'function') {
      return structuredClone(this._displayData);
    }
    return JSON.parse(JSON.stringify(this._displayData));
  }

  /**
   * Renders all six industrial HUD panels in the top and bottom chamber margins.
   * @param {CanvasRenderingContext2D} ctx
   */
  render(ctx) {
    if (!this.visible) {
      return;
    }

    const c = HUD_CONFIG.colors;
    const ty = HUD_CONFIG.topBarY;
    const th = HUD_CONFIG.topBarHeight;
    const by = HUD_CONFIG.bottomBarY;
    const bh = HUD_CONFIG.bottomBarHeight;
    const d = this._displayData;

    ctx.save();

    // --- TOP STRIP ---
    // 1. Mission Panel
    this._drawPanel(ctx, 14, ty, 386, th, c.amber);
    ctx.fillStyle = c.textPrimary;
    ctx.font = HUD_CONFIG.fonts.title;
    ctx.textAlign = 'left';
    ctx.textBaseline = 'top';
    ctx.fillText(`${d.mission.gameName}  //  ${d.mission.stageLabel}`, 24, ty + 8);

    ctx.fillStyle = c.textMuted;
    ctx.font = HUD_CONFIG.fonts.label;
    ctx.fillText(`OBJ: ${d.mission.objective}`, 24, ty + 25);

    ctx.fillStyle = d.mission.status === 'RUNNING' ? c.cyan : c.amber;
    ctx.fillText(`STATE: ${d.mission.status}`, 24, ty + 40);

    // 2. Flywheel Panel
    this._drawPanel(ctx, 410, ty, 270, th, c.cyan);
    this._drawRpmGauge(ctx, 440, ty + th * 0.5 + 1, HUD_CONFIG.rpmGaugeRadius, d.flywheel.rpm, d.flywheel.maxRPM);
    ctx.fillStyle = c.textMuted;
    ctx.font = HUD_CONFIG.fonts.label;
    ctx.fillText('FLYWHEEL', 470, ty + 8);
    ctx.fillStyle = c.textPrimary;
    ctx.font = HUD_CONFIG.fonts.value;
    ctx.fillText(`${Math.round(d.flywheel.rpm)} RPM`, 470, ty + 22);
    ctx.fillStyle = d.flywheel.operatingState === 'SPINNING' ? c.cyan : c.amber;
    ctx.font = HUD_CONFIG.fonts.label;
    ctx.fillText(`STATE: ${d.flywheel.operatingState}`, 470, ty + 40);

    // 3. Bolometer Panel
    const boloAccent = d.bolometer.operatingState === 'OPERATING NORMAL'
      ? c.cyan
      : (d.bolometer.operatingState === 'INSUFFICIENT DRIVE' ? c.amber : c.red);
    this._drawPanel(ctx, 690, ty, 344, th, boloAccent);
    ctx.fillStyle = c.textMuted;
    ctx.font = HUD_CONFIG.fonts.label;
    ctx.fillText(`BOLOMETER  |  TEMP: ${d.bolometer.sensorTemperature}`, 702, ty + 8);
    ctx.fillStyle = c.textPrimary;
    ctx.font = HUD_CONFIG.fonts.value;
    ctx.fillText(`OUT ${Math.round(d.bolometer.coilOutput)}%  |  AIM ${d.bolometer.orientationDeg}  |  X ${d.bolometer.carriageX}`, 702, ty + 23);
    ctx.fillStyle = boloAccent;
    ctx.font = HUD_CONFIG.fonts.label;
    ctx.fillText(`DRIVE: ${d.bolometer.operatingState}`, 702, ty + 40);

    // 4. Torque Monitoring Panel
    const torqueColor = d.torque.status === 'CRITICAL'
      ? c.red
      : (d.torque.status === 'WARNING' ? c.amber : c.cyan);
    this._drawPanel(ctx, 1044, ty, 222, th, torqueColor);
    ctx.fillStyle = c.textMuted;
    ctx.font = HUD_CONFIG.fonts.label;
    ctx.fillText(`BACKSPIN TORQUE  |  ${d.torque.magnitude}`, 1054, ty + 8);
    ctx.fillStyle = torqueColor;
    ctx.font = HUD_CONFIG.fonts.value;
    ctx.fillText(d.torque.status, 1054, ty + 22);
    this._drawProgressBar(ctx, 1054, ty + 40, 202, 10, (d.torque.rawTorque || 0) / 100, torqueColor);

    // --- BOTTOM STRIP ---
    // 5. Spotlight & Thermal Detection Panel
    this._drawPanel(ctx, 14, by, 616, bh, c.cyan);
    ctx.fillStyle = c.textMuted;
    ctx.font = HUD_CONFIG.fonts.label;
    ctx.fillText(
      `SPOTLIGHT: ${d.spotlight.enabled ? 'ON' : 'OFF'} (${d.spotlight.directionDeg})  |  DET: ${d.detection.detectedCount} (${d.detection.strongestSourceId})  |  HAZ: ${d.detection.hazardLabel ?? 'CLEAR'}`,
      24,
      by + 10
    );

    const sigPct = Math.round(d.detection.signal * 100);
    ctx.fillStyle = c.textPrimary;
    ctx.font = HUD_CONFIG.fonts.value;
    ctx.fillText(`SIGNAL: ${sigPct}% (${d.detection.signalTier ?? 'NO SIGNAL'})`, 24, by + 29);
    this._drawProgressBar(ctx, 250, by + 31, 364, 12, d.detection.signal, c.amber);

    // 6. Scanning & Thermal Mapping Panel
    this._drawPanel(ctx, 640, by, 626, bh, c.amber);
    ctx.fillStyle = c.textMuted;
    ctx.font = HUD_CONFIG.fonts.label;
    ctx.fillText(
      `SCAN TARGET: ${d.scanningAndMapping.activeTargetId} (${Math.round(d.scanningAndMapping.scanProgress)}%)   |   CAPTURED: ${d.scanningAndMapping.capturedCount}   |   [H] HUD  [M] MAP`,
      650,
      by + 10
    );

    const mapPct = Math.round(d.scanningAndMapping.mappingProgress);
    ctx.fillStyle = c.textPrimary;
    ctx.font = HUD_CONFIG.fonts.value;
    ctx.fillText(
      `MAPPED: ${d.scanningAndMapping.mappedCount}/${d.scanningAndMapping.totalSources} (${mapPct}%)  REM: ${d.scanningAndMapping.remainingSources}`,
      650,
      by + 29
    );
    this._drawProgressBar(ctx, 940, by + 31, 312, 12, mapPct / 100, c.cyan);

    ctx.restore();
  }

  _drawPanel(ctx, x, y, w, h, topAccentColor) {
    const c = HUD_CONFIG.colors;
    ctx.fillStyle = c.panelBg;
    ctx.strokeStyle = c.panelBorder;
    ctx.lineWidth = 1.2;
    ctx.fillRect(x, y, w, h);
    ctx.strokeRect(x, y, w, h);

    ctx.fillStyle = topAccentColor;
    ctx.fillRect(x, y, w, 2.5);
  }

  _drawRpmGauge(ctx, cx, cy, r, rpm, maxRPM) {
    const c = HUD_CONFIG.colors;
    const ratio = maxRPM > 0 ? Math.min(1, Math.max(0, rpm / maxRPM)) : 0;
    const start = Math.PI * 0.75;
    const span = Math.PI * 1.5;

    ctx.strokeStyle = c.trackBg;
    ctx.lineWidth = 4;
    ctx.beginPath();
    ctx.arc(cx, cy, r, start, start + span);
    ctx.stroke();

    ctx.strokeStyle = ratio >= 0.75 ? c.amber : c.cyan;
    ctx.beginPath();
    ctx.arc(cx, cy, r, start, start + span * ratio);
    ctx.stroke();
  }

  _drawProgressBar(ctx, x, y, w, h, ratio, fillColor) {
    const c = HUD_CONFIG.colors;
    const clamped = Math.min(1, Math.max(0, safeFinite(ratio, 0)));

    ctx.fillStyle = c.trackBg;
    ctx.strokeStyle = c.panelBorder;
    ctx.lineWidth = 1;
    ctx.fillRect(x, y, w, h);
    ctx.strokeRect(x, y, w, h);

    if (clamped > 0) {
      ctx.fillStyle = fillColor;
      ctx.fillRect(x + 1, y + 1, Math.max(0, (w - 2) * clamped), h - 2);
    }
  }
}

