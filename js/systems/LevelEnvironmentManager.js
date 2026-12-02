/**
 * DYNAMO BOLOMETER - Level Environment Manager (Phase 24)
 * Configures Environment chamber layouts and EnvironmentLighting profiles
 * for each level, restoring them cleanly on level start or restart.
 */

const LEVEL_ENVIRONMENT_PROFILES = Object.freeze({
  1: Object.freeze({
    layoutId: 'sector_01_calm',
    sectorLabel: 'SECTOR 01 // GUIDED STARTER PIT',
    unitLabel: 'HYDRO-CHAMBER UNIT 01',
    ambientIntensity: 1.05,
  }),
  2: Object.freeze({
    layoutId: 'sector_02_expanded',
    sectorLabel: 'SECTOR 02 // EXPANDED HEAT BAY',
    unitLabel: 'HYDRO-CHAMBER UNIT 02',
    ambientIntensity: 0.92,
  }),
});

export class LevelEnvironmentManager {
  /**
   * @param {{ setLayout?: (cfg: object) => void }} environment
   * @param {{ setProfile?: (profile: object) => void }} [environmentLighting]
   */
  constructor(environment, environmentLighting = null) {
    this.environment = environment;
    this.environmentLighting = environmentLighting;
    this._activeLevelId = null;
  }

  /**
   * Applies the environment layout and lighting profile for the given level configuration.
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
      ambientIntensity: 0.9,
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
  }

  /** @returns {number | null} */
  getActiveLevelId() {
    return this._activeLevelId;
  }
}

