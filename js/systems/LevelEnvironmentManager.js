/**
 * DYNAMO BOLOMETER - Level Environment Manager (Phase 25)
 * Configures Environment chamber layouts, EnvironmentLighting profiles,
 * and SpotlightSystem visibility profiles across all five campaign levels.
 */

import { SPOTLIGHT_CONFIG } from '../config/GameConfig.js';

const LEVEL_ENVIRONMENT_PROFILES = Object.freeze({
  0: Object.freeze({
    layoutId: 'sector_00_training',
    sectorLabel: 'SECTOR 00 // TRAINING BAY',
    unitLabel: 'TRAINING SIMULATION // LEVEL 0',
    ambientIntensity: 1.2,
    coneAngleRad: Math.PI / 3.6,
    ambientDarkness: 0.62,
  }),
  1: Object.freeze({
    layoutId: 'sector_01_calm',
    sectorLabel: 'SECTOR 01 // GUIDED STARTER PIT',
    unitLabel: 'HYDRO-CHAMBER UNIT 01',
    ambientIntensity: 1.05,
    coneAngleRad: SPOTLIGHT_CONFIG.coneAngleRad,
    ambientDarkness: 0.82,
  }),
  2: Object.freeze({
    layoutId: 'sector_02_expanded',
    sectorLabel: 'SECTOR 02 // EXPANDED HEAT BAY',
    unitLabel: 'HYDRO-CHAMBER UNIT 02',
    ambientIntensity: 0.92,
    coneAngleRad: SPOTLIGHT_CONFIG.coneAngleRad,
    ambientDarkness: 0.85,
  }),
  3: Object.freeze({
    layoutId: 'sector_03_multi_node',
    sectorLabel: 'SECTOR 03 // MULTI-NODE PIT',
    unitLabel: 'HYDRO-CHAMBER UNIT 03',
    ambientIntensity: 0.84,
    coneAngleRad: Math.PI / 5.5,
    ambientDarkness: 0.87,
  }),
  4: Object.freeze({
    layoutId: 'sector_04_dynamic_turbine',
    sectorLabel: 'SECTOR 04 // DYNAMIC TURBINE BAY',
    unitLabel: 'HYDRO-CHAMBER UNIT 04',
    ambientIntensity: 0.76,
    coneAngleRad: Math.PI / 5.8,
    ambientDarkness: 0.89,
  }),
  5: Object.freeze({
    layoutId: 'sector_05_maximum_torque',
    sectorLabel: 'SECTOR 05 // MAX TORQUE CHAMBER',
    unitLabel: 'HYDRO-CHAMBER UNIT 05',
    ambientIntensity: 0.68,
    coneAngleRad: Math.PI / 6.2,
    ambientDarkness: 0.91,
  }),
});

export class LevelEnvironmentManager {
  /**
   * @param {{ setLayout?: (cfg: object) => void }} environment
   * @param {{ setProfile?: (profile: object) => void }} [environmentLighting]
   * @param {{ setProfile?: (profile: object) => void }} [spotlightSystem]
   */
  constructor(environment, environmentLighting = null, spotlightSystem = null) {
    this.environment = environment;
    this.environmentLighting = environmentLighting;
    this.spotlightSystem = spotlightSystem;
    this._activeLevelId = null;
  }

  /**
   * Applies the environment layout, lighting, and spotlight profile for the given level.
   * @param {{ id: number, environmentLayout?: string, name?: string }} levelConfig
   */
  applyLevel(levelConfig) {
    if (!levelConfig || typeof levelConfig.id !== 'number') {
      return;
    }

    this._activeLevelId = levelConfig.id;
    const profile = LEVEL_ENVIRONMENT_PROFILES[levelConfig.id] ?? {
      layoutId: levelConfig.environmentLayout ?? 'sector_02_expanded',
      sectorLabel: `SECTOR 0${levelConfig.id} // ${(levelConfig.name || 'TURBINE PIT').toUpperCase()}`,
      unitLabel: `HYDRO-CHAMBER UNIT 0${levelConfig.id}`,
      ambientIntensity: 0.85,
      coneAngleRad: SPOTLIGHT_CONFIG.coneAngleRad,
      ambientDarkness: SPOTLIGHT_CONFIG.ambientDarkness,
    };

    if (this.environment && typeof this.environment.setLayout === 'function') {
      this.environment.setLayout({
        layoutId: profile.layoutId,
        sectorLabel: profile.sectorLabel,
        unitLabel: profile.unitLabel,
      });
    }

    if (this.environmentLighting && typeof this.environmentLighting.setProfile === 'function') {
      this.environmentLighting.setProfile({
        ambientIntensity: profile.ambientIntensity,
      });
    }

    if (this.spotlightSystem && typeof this.spotlightSystem.setProfile === 'function') {
      this.spotlightSystem.setProfile({
        coneAngleRad: profile.coneAngleRad,
        ambientDarkness: profile.ambientDarkness,
      });
    }
  }

  /** @returns {number | null} */
  getActiveLevelId() {
    return this._activeLevelId;
  }
}
