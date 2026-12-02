/**
 * DYNAMO BOLOMETER - Thermal Source Manager (Phase 18)
 * Creates, stores, updates, and resets hidden ThermalSource entities within
 * the hydroelectric turbine chamber boundaries.
 */

import { THERMAL_CONFIG, PHYSICS_CONFIG } from '../config/GameConfig.js';
import { ThermalSource } from '../entities/ThermalSource.js';

const LOG_PREFIX = '[DYNAMO BOLOMETER]';

export class ThermalSourceManager {
  /**
   * @param {{
   *   sources?: Array<object>,
   *   bounds?: { minX: number, maxX: number, minY: number, maxY: number },
   *   debugVisible?: boolean
   * }} [options]
   */
  constructor(options = {}) {
    this.bounds = options.bounds ?? {
      minX: PHYSICS_CONFIG.chamberBounds.minX,
      maxX: PHYSICS_CONFIG.chamberBounds.maxX,
      minY: 68,
      maxY: PHYSICS_CONFIG.chamberBounds.floorY,
    };

    this.debugVisible = Boolean(options.debugVisible ?? THERMAL_CONFIG.defaultDebugVisible);
    this._sources = new Map();
    this._initialConfigs = [];

    const initialList = Array.isArray(options.sources) ? options.sources : THERMAL_CONFIG.defaultTestSources;
    this.loadSources(initialList);
  }

  /**
   * Replaces managed sources with a new configuration list.
   * @param {Array<object>} sourceConfigs
   */
  loadSources(sourceConfigs) {
    this._sources.clear();
    this._initialConfigs = Array.isArray(sourceConfigs)
      ? sourceConfigs.map((cfg) => ({ ...cfg }))
      : [];

    for (const cfg of this._initialConfigs) {
      this.addSource(cfg);
    }
  }

  /**
   * Creates and registers a ThermalSource, enforcing unique IDs.
   * @param {object} config
   * @returns {ThermalSource}
   */
  addSource(config) {
    const source = new ThermalSource({
      ...config,
      bounds: this.bounds,
      debugVisible: config?.debugVisible ?? this.debugVisible,
    });

    if (this._sources.has(source.getId())) {
      throw new Error(`${LOG_PREFIX} ThermalSourceManager: Duplicate source id "${source.getId()}".`);
    }

    this._sources.set(source.getId(), source);
    return source;
  }

  /**
   * Removes a source by ID.
   * @param {string} id
   * @returns {boolean}
   */
  removeSource(id) {
    return this._sources.delete(id);
  }

  /**
   * Retrieves a source by ID.
   * @param {string} id
   * @returns {ThermalSource|null}
   */
  getSourceById(id) {
    return this._sources.get(id) ?? null;
  }

  /**
   * Returns all managed ThermalSource instances.
   * @returns {ThermalSource[]}
   */
  getAllSources() {
    return Array.from(this._sources.values());
  }

  /**
   * Returns only active ThermalSource instances.
   * @returns {ThermalSource[]}
   */
  getActiveSources() {
    return this.getAllSources().filter((source) => source.isActive());
  }

  /**
   * Returns safe read-only snapshots of active thermal sources for future detection systems.
   * @returns {Array<{
   *   id: string,
   *   x: number,
   *   y: number,
   *   heatIntensity: number,
   *   detectionRadius: number,
   *   type: string,
   *   temperatureC: number
   * }>}
   */
  getActiveSourceData() {
    return this.getActiveSources().map((source) => {
      const pos = source.getPosition();
      return {
        id: source.getId(),
        x: pos.x,
        y: pos.y,
        heatIntensity: source.getHeatIntensity(),
        detectionRadius: source.getDetectionRadius(),
        type: source.getType(),
        temperatureC: source.getTemperature(),
      };
    });
  }

  /** @returns {number} */
  getSourceCount() {
    return this._sources.size;
  }

  /** @returns {number} */
  getActiveCount() {
    return this.getActiveSources().length;
  }

  /**
   * Sets debug-only visibility across all managed sources.
   * @param {boolean} visible
   */
  setDebugVisible(visible) {
    this.debugVisible = Boolean(visible);
    for (const source of this._sources.values()) {
      source.setDebugVisible(this.debugVisible);
    }
  }

  /**
   * Resets all sources back to their initial or supplied configuration.
   * @param {Array<object>} [sourceConfigs]
   */
  reset(sourceConfigs) {
    const targetConfigs = Array.isArray(sourceConfigs) ? sourceConfigs : this._initialConfigs;
    this.loadSources(targetConfigs);
  }

  /**
   * Updates all active thermal sources while the simulation is running.
   * @param {number} deltaTime
   */
  update(deltaTime) {
    if (!Number.isFinite(deltaTime) || deltaTime <= 0) {
      return;
    }

    for (const source of this._sources.values()) {
      if (source.isActive()) {
        source.update(deltaTime);
      }
    }
  }

  /**
   * Renders sources (no-op in normal gameplay when debugVisible is false).
   * @param {CanvasRenderingContext2D} ctx
   */
  render(ctx) {
    if (!this.debugVisible) {
      return;
    }

    for (const source of this._sources.values()) {
      source.render(ctx);
    }
  }
}

