/**
 * DYNAMO BOLOMETER - Centralized Game Configuration (Phase 05)
 *
 * Single source of truth for established specifications and clearly labeled
 * provisional defaults for future simulation systems.
 *
 * Note on value classification:
 * - [ESTABLISHED]: Explicitly specified by the Master Game Rulebook or verified core architecture.
 * - [PROVISIONAL DEFAULT]: Placeholder tuning value for future phases; subject to calibration.
 */

const LOG_PREFIX = '[DYNAMO BOLOMETER]';

/**
 * Recursively freezes an object graph to prevent accidental runtime mutation.
 * @template T
 * @param {T} obj
 * @returns {T}
 */
function deepFreeze(obj) {
  if (obj === null || typeof obj !== 'object') {
    return obj;
  }

  Object.freeze(obj);
  for (const key of Object.keys(obj)) {
    const value = obj[key];
    if (value !== null && typeof value === 'object' && !Object.isFrozen(value)) {
      deepFreeze(value);
    }
  }
  return obj;
}

/**
 * A. Core Game Configuration
 */
export const GAME_CONFIG = deepFreeze({
  name: 'DYNAMO BOLOMETER', // [ESTABLISHED]
  genre: 'Simulation', // [ESTABLISHED]
  difficulty: 'Hard', // [ESTABLISHED]
  logicalWidth: 1280, // [ESTABLISHED]
  logicalHeight: 720, // [ESTABLISHED]
  aspectRatio: 16 / 9, // [ESTABLISHED]
  targetFPS: 60, // [ESTABLISHED]
  maxDeltaTime: 0.1, // [ESTABLISHED] Frame-spike cap in seconds
  totalLevels: 5, // [ESTABLISHED] Exactly five planned levels
});

/**
 * B. Rendering Configuration (compatible with Renderer.js)
 */
export const RENDER_CONFIG = deepFreeze({
  logicalWidth: GAME_CONFIG.logicalWidth, // [ESTABLISHED]
  logicalHeight: GAME_CONFIG.logicalHeight, // [ESTABLISHED]
  aspectRatio: GAME_CONFIG.aspectRatio, // [ESTABLISHED]
  targetFPS: GAME_CONFIG.targetFPS, // [ESTABLISHED]
  maxDevicePixelRatio: 2, // [ESTABLISHED] HiDPI cap used by Renderer.js
  minViewportWidth: 320, // [ESTABLISHED]
  minViewportHeight: 180, // [ESTABLISHED]
  backgroundColor: '#070b10', // [PROVISIONAL DEFAULT]
});

/**
 * C. Input Configuration (compatible with InputManager.js)
 * Key bindings are structural placeholders only; no gameplay actions are bound in Phase 05.
 */
export const INPUT_CONFIG = deepFreeze({
  logicalWidth: GAME_CONFIG.logicalWidth, // [ESTABLISHED]
  logicalHeight: GAME_CONFIG.logicalHeight, // [ESTABLISHED]
  preventDefaultKeys: [], // [ESTABLISHED] Do not block ordinary browser shortcuts
  keyBindings: {
    // [PROVISIONAL DEFAULT] Future configurable KeyboardEvent.code placeholders
    repositionUp: ['KeyW', 'ArrowUp'],
    repositionDown: ['KeyS', 'ArrowDown'],
    repositionLeft: ['KeyA', 'ArrowLeft'],
    repositionRight: ['KeyD', 'ArrowRight'],
    flywheelAccelerate: ['KeyE', 'BracketRight'],
    flywheelDecelerate: ['KeyQ', 'BracketLeft'],
    sensorAimCCW: ['KeyJ'],
    sensorAimCW: ['KeyL'],
    sensorRepositionLeft: ['KeyU'],
    sensorRepositionRight: ['KeyO'],
    thermalScan: ['Space'],
    thermalMapToggle: ['KeyM'],
    hudToggle: ['KeyH'],
    spotlightToggle: ['KeyT'],
    pauseToggle: ['Escape', 'KeyP'],
  },
  mouse: {
    // [PROVISIONAL DEFAULT]
    primaryButton: 0,
    secondaryButton: 2,
  },
});

/**
 * D. Hydroelectric Turbine Pit Environment Configuration
 */
export const ENVIRONMENT_CONFIG = deepFreeze({
  environmentType: 'Hydroelectric Turbine Pits', // [ESTABLISHED]
  visualAtmosphere: 'Dark Industrial Chambers', // [ESTABLISHED]
  visibilityMode: 'Restricted Rotating Spotlight Cone', // [ESTABLISHED]
  chamberBounds: {
    // [ESTABLISHED] Logical 2D chamber space
    x: 0,
    y: 0,
    width: GAME_CONFIG.logicalWidth,
    height: GAME_CONFIG.logicalHeight,
  },
  ambientDarknessAlpha: 0.92, // [PROVISIONAL DEFAULT]
  gridMinorStep: 40, // [PROVISIONAL DEFAULT]
  gridMajorStep: 160, // [PROVISIONAL DEFAULT]
});

/**
 * E. Flywheel Configuration (provisional operational placeholders)
 */
export const FLYWHEEL_CONFIG = deepFreeze({
  initialRPM: 1200, // [PROVISIONAL DEFAULT]
  minRPM: 0, // [PROVISIONAL DEFAULT]
  maxRPM: 3600, // [PROVISIONAL DEFAULT]
  nominalRPM: 1800, // [PROVISIONAL DEFAULT]
  baseAngularSpeed: 1.5, // [PROVISIONAL DEFAULT] radians/sec baseline
  initialAngle: 0, // [PROVISIONAL DEFAULT] radians
  angularAcceleration: 28.0, // [PROVISIONAL DEFAULT] rad/s^2 drive torque input
  rotationalInertia: 2.5, // [PROVISIONAL DEFAULT] kg*m^2 equivalent inertia factor
  rotationalFriction: 2.2, // [PROVISIONAL DEFAULT] rad/s^2 passive drag
  brakeDeceleration: 36.0, // [PROVISIONAL DEFAULT] rad/s^2 active braking torque
  maxDeltaTime: 0.05, // [PROVISIONAL DEFAULT] seconds physics step clamp
  backspinTorqueSensitivity: 1.0, // [PROVISIONAL DEFAULT]
});

/**
 * F. Flywheel-Coil Bolometer Assembly Configuration (provisional placeholders)
 */
export const BOLOMETER_CONFIG = deepFreeze({
  coilOutputMin: 0, // [PROVISIONAL DEFAULT]
  coilOutputMax: 100, // [PROVISIONAL DEFAULT]
  coilNominalOutput: 65, // [PROVISIONAL DEFAULT]
  sensorBaseTemp: 24, // [PROVISIONAL DEFAULT] °C
  sensorMaxTemp: 120, // [PROVISIONAL DEFAULT] °C
  sensorOverheatThreshold: 95, // [PROVISIONAL DEFAULT] °C
  thermalSignalMin: 0, // [PROVISIONAL DEFAULT]
  thermalSignalMax: 1, // [PROVISIONAL DEFAULT] Normalized signal strength
  aimAlignmentToleranceRad: 0.12, // [PROVISIONAL DEFAULT]
  position: { x: 768, y: 582 }, // [PROVISIONAL DEFAULT] Mechanical pivot center
  floorY: 648, // [ESTABLISHED] Main chamber floor Y
  scale: 1, // [PROVISIONAL DEFAULT]
  initialOrientationRad: -2.356, // [PROVISIONAL DEFAULT] -135 deg (up-left into pit)
  rotationSpeedRadPerSec: 1.4, // [PROVISIONAL DEFAULT] Sensor angular rotation speed
  minOrientationRad: -2.967, // [PROVISIONAL DEFAULT] -170 deg mechanical CCW limit
  maxOrientationRad: -0.175, // [PROVISIONAL DEFAULT] -10 deg mechanical CW limit
  maxDeltaTime: 0.05, // [PROVISIONAL DEFAULT] Physics step clamp in seconds
  barrelLength: 42, // [PROVISIONAL DEFAULT] Distance from pivot to aperture center
  apertureRadius: 11, // [PROVISIONAL DEFAULT] Radiant aperture radius in px
  dimensions: { width: 76, height: 104 }, // [PROVISIONAL DEFAULT]
  reposition: {
    minX: 468, // [PROVISIONAL DEFAULT] Left carriage stop (clear of technician/ladders)
    maxX: 768, // [PROVISIONAL DEFAULT] Right carriage stop (clear of flywheel)
    initialX: 768, // [PROVISIONAL DEFAULT]
    moveSpeed: 160, // [PROVISIONAL DEFAULT] Max carriage speed in px/s
    acceleration: 1200, // [PROVISIONAL DEFAULT] Carriage acceleration in px/s^2
    deceleration: 1600, // [PROVISIONAL DEFAULT] Carriage deceleration in px/s^2
    maxDeltaTime: 0.05, // [PROVISIONAL DEFAULT] Physics step clamp in seconds
  },
  drive: {
    minOperationalRPM: 600, // [PROVISIONAL DEFAULT] Minimum RPM for normal bolometer operation
    fullOutputRPM: 2400, // [PROVISIONAL DEFAULT] Flywheel RPM producing 100% coil output
    responseRate: 6.0, // [PROVISIONAL DEFAULT] Coil output smoothing rate (1/s)
    maxDeltaTime: 0.05, // [PROVISIONAL DEFAULT] Integration step clamp in seconds
  },
});

/**
 * G. Rotating Spotlight Cone Configuration
 */
export const SPOTLIGHT_CONFIG = deepFreeze({
  enabled: true, // [PROVISIONAL DEFAULT]
  visibilityRestricted: true, // [ESTABLISHED] Areas outside spotlight remain dark/obscured
  coneAngleRad: Math.PI / 5, // [PROVISIONAL DEFAULT] 36° cone
  maxRange: 640, // [PROVISIONAL DEFAULT] Logical pixels
  coneRange: 640, // [PROVISIONAL DEFAULT] Alias for maxRange
  rotationSpeedRadPerSec: 0.85, // [PROVISIONAL DEFAULT]
  intensity: 0.92, // [PROVISIONAL DEFAULT] Peak cutout/illumination factor (0..1)
  edgeSoftness: 0.28, // [PROVISIONAL DEFAULT] Angular edge feathering ratio
  ambientDarkness: 0.86, // [PROVISIONAL DEFAULT] Darkness alpha outside spotlight cone
});

/**
 * H. Thermal Source & Mapping Configuration (provisional placeholders)
 */
export const THERMAL_CONFIG = deepFreeze({
  maxPlannedHeatSources: 8, // [PROVISIONAL DEFAULT] Upper bound across levels
  detectionRange: 480, // [PROVISIONAL DEFAULT] Logical pixels
  signalThreshold: 0.35, // [PROVISIONAL DEFAULT] Minimum normalized signal to register
  mappingLockDurationSec: 1.5, // [PROVISIONAL DEFAULT] Hold time to confirm mapping
  heatDecayRate: 0.25, // [PROVISIONAL DEFAULT]
  defaultDebugVisible: false, // [ESTABLISHED] Sources must remain hidden during normal gameplay
  detection: {
    maxDetectionRange: 640, // [PROVISIONAL DEFAULT] Maximum sensor detection range in px
    sensorFovRad: Math.PI / 5, // [PROVISIONAL DEFAULT] 36 deg sensor field of view
    minSignalThreshold: 0.12, // [PROVISIONAL DEFAULT] Minimum normalized signal to register detection
    minPowerFactor: 0, // [PROVISIONAL DEFAULT] Unpowered bolometer power factor
    insufficientDriveScale: 0.45, // [PROVISIONAL DEFAULT] Signal attenuation under INSUFFICIENT_DRIVE
    signalSmoothingRate: 10.0, // [PROVISIONAL DEFAULT] Signal smoothing rate (1/s)
    maxDeltaTime: 0.05, // [PROVISIONAL DEFAULT] Integration step clamp in seconds
  },
  scanning: {
    scanDurationSec: 2.0, // [PROVISIONAL DEFAULT] Nominal time in seconds to reach 100% capture
    minScanSignal: 0.14, // [PROVISIONAL DEFAULT] Minimum thermal signal required to scan
    minCoilOutput: 20, // [PROVISIONAL DEFAULT] Minimum bolometer coil output (0..100) to scan
    maxAlignmentErrorRad: 0.28, // [PROVISIONAL DEFAULT] Max angular error for stable scan lock
    insufficientDriveScanScale: 0.35, // [PROVISIONAL DEFAULT] Scan speed multiplier under INSUFFICIENT_DRIVE (0 disables)
    progressDecayRate: 35, // [PROVISIONAL DEFAULT] Progress % lost per second when scan lock is lost
    maxDeltaTime: 0.05, // [PROVISIONAL DEFAULT] Integration step clamp in seconds
  },
  mapping: {
    panelWidth: 760, // [PROVISIONAL DEFAULT] Diagnostic map panel width in logical px
    panelHeight: 450, // [PROVISIONAL DEFAULT] Diagnostic map panel height in logical px
    panelX: 260, // [PROVISIONAL DEFAULT] Centered horizontally in 1280px
    panelY: 135, // [PROVISIONAL DEFAULT] Centered vertically in 720px
    mapPadding: 34, // [PROVISIONAL DEFAULT] Inner schematic padding
    defaultOpen: false, // [ESTABLISHED] Map starts closed
    baseNodeRadius: 8, // [PROVISIONAL DEFAULT] Minimum mapped node marker radius
    maxHeatGlowRadius: 28, // [PROVISIONAL DEFAULT] Additional thermal glow radius at 100% intensity
    chamberBounds: {
      minX: 44, // [ESTABLISHED]
      maxX: 1236, // [ESTABLISHED]
      minY: 68, // [ESTABLISHED]
      maxY: 648, // [ESTABLISHED]
    },
  },
  sourceTypes: {
    OVERHEATED_BEARING: 'OVERHEATED_BEARING',
    HOT_SHAFT_HOUSING: 'HOT_SHAFT_HOUSING',
    HEATED_PIPE_JOINT: 'HEATED_PIPE_JOINT',
    ELECTRICAL_EQUIPMENT: 'ELECTRICAL_EQUIPMENT',
    HOT_MECHANICAL_COUPLING: 'HOT_MECHANICAL_COUPLING',
  },
  defaultTestSources: [
    // [PROVISIONAL DEFAULT] Controlled Phase 18 chamber test layout anchored to industrial structures
    {
      id: 'src_bearing_01',
      type: 'OVERHEATED_BEARING',
      x: 640,
      y: 452,
      heatIntensity: 0.85,
      detectionRadius: 48,
      temperatureC: 112,
      active: true,
    },
    {
      id: 'src_pipe_joint_01',
      type: 'HEATED_PIPE_JOINT',
      x: 404,
      y: 162,
      heatIntensity: 0.72,
      detectionRadius: 42,
      temperatureC: 94,
      active: true,
    },
    {
      id: 'src_shaft_01',
      type: 'HOT_SHAFT_HOUSING',
      x: 640,
      y: 260,
      heatIntensity: 0.78,
      detectionRadius: 44,
      temperatureC: 102,
      active: true,
    },
    {
      id: 'src_electrical_01',
      type: 'ELECTRICAL_EQUIPMENT',
      x: 91,
      y: 505,
      heatIntensity: 0.65,
      detectionRadius: 40,
      temperatureC: 84,
      active: true,
    },
  ],
});

/**
 * I. Backspin Torque Spike Configuration
 */
export const TORQUE_CONFIG = deepFreeze({
  enabled: true, // [ESTABLISHED] Core mandatory gameplay challenge
  minTorque: 0, // [PROVISIONAL DEFAULT]
  maxTorque: 100, // [PROVISIONAL DEFAULT]
  warningThreshold: 60, // [PROVISIONAL DEFAULT]
  spikeThreshold: 80, // [PROVISIONAL DEFAULT]
  recoveryRate: 15, // [PROVISIONAL DEFAULT] Units per second
  stabilizationDamping: 0.85, // [PROVISIONAL DEFAULT]
});

/**
 * J. Five-Level Structure Configuration
 * Level IDs, names, difficulties, and core focus reflect the Master Rulebook.
 * Numeric intensity and heat-source counts are provisional defaults for balancing.
 */
export const LEVEL_CONFIG = deepFreeze({
  totalLevels: GAME_CONFIG.totalLevels, // [ESTABLISHED]
  initialUnlockedLevelId: 1, // [ESTABLISHED] Level 1 unlocked by default
  requiredMappingPercent: 100, // [ESTABLISHED] Full mapping required to complete a level
  levels: [
    {
      id: 1, // [ESTABLISHED]
      levelNumber: 1, // [ESTABLISHED]
      name: 'Guided Starter Stage', // [ESTABLISHED]
      difficulty: 'Easy', // [ESTABLISHED]
      description: 'Calm hydroelectric turbine pit introduction to flywheel-coil bolometer aiming and basic thermal mapping.',
      environmentId: 'turbine_pit_sector_01', // [PROVISIONAL DEFAULT]
      environmentLayout: 'sector_01_calm', // [PROVISIONAL DEFAULT]
      plannedHeatSourceCount: 2, // [ESTABLISHED]
      requiredMappingPercent: 100, // [ESTABLISHED]
      plannedTorqueIntensity: 0.15, // [PROVISIONAL DEFAULT]
      spotlightRestrictions: 'wide_calm_cone', // [PROVISIONAL DEFAULT]
      mappingObjective: 'Learn to operate the flywheel-coil bolometer and map hidden heat sources in a calm turbine pit.', // [ESTABLISHED]
      sources: [
        // [PROVISIONAL DEFAULT] Level 1: 2 accessible hidden thermal sources
        {
          id: 'l1_bearing_01',
          type: 'OVERHEATED_BEARING',
          x: 640,
          y: 452,
          heatIntensity: 0.90,
          detectionRadius: 48,
          temperatureC: 108,
          active: true,
        },
        {
          id: 'l1_pipe_joint_01',
          type: 'HEATED_PIPE_JOINT',
          x: 404,
          y: 162,
          heatIntensity: 0.85,
          detectionRadius: 44,
          temperatureC: 92,
          active: true,
        },
      ],
    },
    {
      id: 2, // [ESTABLISHED]
      levelNumber: 2, // [ESTABLISHED]
      name: 'Basic Heat Mapping', // [ESTABLISHED]
      difficulty: 'Easy', // [ESTABLISHED]
      description: 'Expanded turbine chamber inspection requiring independent sensor aiming and repositioning.',
      environmentId: 'turbine_pit_sector_02', // [PROVISIONAL DEFAULT]
      environmentLayout: 'sector_02_expanded', // [PROVISIONAL DEFAULT]
      plannedHeatSourceCount: 3, // [ESTABLISHED]
      requiredMappingPercent: 100, // [ESTABLISHED]
      plannedTorqueIntensity: 0.25, // [PROVISIONAL DEFAULT]
      spotlightRestrictions: 'standard_rotating_cone', // [PROVISIONAL DEFAULT]
      mappingObjective: 'Detect and map additional heat sources while independently aiming and repositioning the sensor.', // [ESTABLISHED]
      sources: [
        // [PROVISIONAL DEFAULT] Level 2: 3 hidden thermal sources across varied distances and angles
        {
          id: 'l2_bearing_01',
          type: 'OVERHEATED_BEARING',
          x: 640,
          y: 452,
          heatIntensity: 0.85,
          detectionRadius: 46,
          temperatureC: 114,
          active: true,
        },
        {
          id: 'l2_shaft_01',
          type: 'HOT_SHAFT_HOUSING',
          x: 640,
          y: 260,
          heatIntensity: 0.82,
          detectionRadius: 44,
          temperatureC: 104,
          active: true,
        },
        {
          id: 'l2_electrical_01',
          type: 'ELECTRICAL_EQUIPMENT',
          x: 240,
          y: 396,
          heatIntensity: 0.84,
          detectionRadius: 44,
          temperatureC: 96,
          active: true,
        },
      ],
    },
    {
      id: 3, // [ESTABLISHED]
      levelNumber: 3, // [ESTABLISHED]
      name: 'Multi-Node Detection', // [ESTABLISHED]
      difficulty: 'Medium', // [ESTABLISHED]
      description: 'Complex turbine pit layout with multiple concealed thermal nodes requiring accurate alignment.',
      environmentId: 'turbine_pit_sector_03', // [PROVISIONAL DEFAULT]
      plannedHeatSourceCount: 4, // [PROVISIONAL DEFAULT]
      requiredMappingPercent: 100, // [PROVISIONAL DEFAULT]
      plannedTorqueIntensity: 0.45, // [PROVISIONAL DEFAULT]
      spotlightRestrictions: 'narrowed_rotating_cone', // [PROVISIONAL DEFAULT]
      mappingObjective: 'Locate multiple hidden thermal sources across complex chamber layouts using accurate aiming.', // [ESTABLISHED]
    },
    {
      id: 4, // [ESTABLISHED]
      levelNumber: 4, // [ESTABLISHED]
      name: 'Dynamic Turbine Chambers', // [ESTABLISHED]
      difficulty: 'Medium', // [ESTABLISHED]
      description: 'Dynamic mechanical conditions and moderate backspin torque demanding active sensor repositioning.',
      environmentId: 'turbine_pit_sector_04', // [PROVISIONAL DEFAULT]
      plannedHeatSourceCount: 5, // [PROVISIONAL DEFAULT]
      requiredMappingPercent: 100, // [PROVISIONAL DEFAULT]
      plannedTorqueIntensity: 0.70, // [PROVISIONAL DEFAULT]
      spotlightRestrictions: 'restricted_dynamic_cone', // [PROVISIONAL DEFAULT]
      mappingObjective: 'Operate under demanding mechanical conditions with dynamic activity and moderate backspin.', // [ESTABLISHED]
    },
    {
      id: 5, // [ESTABLISHED]
      levelNumber: 5, // [ESTABLISHED]
      name: 'Maximum Torque Challenge', // [ESTABLISHED]
      difficulty: 'Hard', // [ESTABLISHED]
      description: 'Final hydroelectric chamber with restricted visibility, rapid repositioning, and maximum torque spikes.',
      environmentId: 'turbine_pit_sector_05', // [PROVISIONAL DEFAULT]
      plannedHeatSourceCount: 6, // [PROVISIONAL DEFAULT]
      requiredMappingPercent: 100, // [PROVISIONAL DEFAULT]
      plannedTorqueIntensity: 1.0, // [PROVISIONAL DEFAULT]
      spotlightRestrictions: 'tight_high_restriction_cone', // [PROVISIONAL DEFAULT]
      mappingObjective: 'Complete thermal mapping with multiple sources, restricted visibility, and strong backspin torque.', // [ESTABLISHED]
    },
  ],
});

/**
 * K. Technician Movement & Environment Physics Configuration (provisional placeholders)
 */
export const PHYSICS_CONFIG = deepFreeze({
  acceleration: 1400, // [PROVISIONAL DEFAULT] px/s^2
  maxSpeed: 220, // [PROVISIONAL DEFAULT] px/s
  groundFriction: 1800, // [PROVISIONAL DEFAULT] px/s^2 deceleration
  gravity: 1200, // [PROVISIONAL DEFAULT] px/s^2
  maxFallSpeed: 650, // [PROVISIONAL DEFAULT] px/s
  maxDeltaTime: 0.05, // [PROVISIONAL DEFAULT] Physics step delta clamp in seconds
  chamberBounds: {
    minX: 44, // [ESTABLISHED] Left concrete wall inner edge
    maxX: 1236, // [ESTABLISHED] Right concrete wall inner edge
    floorY: 648, // [ESTABLISHED] Main chamber floor Y
  },
  surfaces: [
    { id: 'main_floor', x1: 44, x2: 1236, y: 648, type: 'floor' },
    { id: 'catwalk_upper_left', x1: 44, x2: 344, y: 228, type: 'walkway' },
    { id: 'catwalk_upper_right', x1: 936, x2: 1236, y: 228, type: 'walkway' },
    { id: 'platform_mid_left', x1: 44, x2: 284, y: 396, type: 'platform' },
    { id: 'platform_mid_right', x1: 996, x2: 1236, y: 396, type: 'platform' },
  ],
});

/**
 * L. Static Environment Collision Configuration
 * Bounds match Environment.js architectural structures; layer/mask rules are provisional defaults.
 */
export const COLLISION_CONFIG = deepFreeze({
  technicianLayer: 'technician', // [PROVISIONAL DEFAULT]
  technicianMask: ['wall', 'machinery'], // [PROVISIONAL DEFAULT]
  staticColliders: [
    { id: 'wall_left', x: 0, y: 0, width: 44, height: 720, layer: 'wall', solid: true }, // [ESTABLISHED]
    { id: 'wall_right', x: 1236, y: 0, width: 44, height: 720, layer: 'wall', solid: true }, // [ESTABLISHED]
    { id: 'ceiling_header', x: 44, y: 0, width: 1192, height: 68, layer: 'wall', solid: true }, // [ESTABLISHED]
    { id: 'aux_unit_left', x: 136, y: 540, width: 108, height: 108, layer: 'machinery', solid: true }, // [ESTABLISHED]
    { id: 'aux_unit_right', x: 1036, y: 540, width: 108, height: 108, layer: 'machinery', solid: true }, // [ESTABLISHED]
  ],
});

/**
 * M. Gameplay HUD Configuration (provisional layout & styling placeholders)
 */
export const HUD_CONFIG = deepFreeze({
  defaultVisible: true, // [PROVISIONAL DEFAULT]
  padding: 14, // [PROVISIONAL DEFAULT]
  panelGap: 10, // [PROVISIONAL DEFAULT]
  topBarY: 8, // [PROVISIONAL DEFAULT]
  topBarHeight: 58, // [PROVISIONAL DEFAULT]
  bottomBarY: 652, // [PROVISIONAL DEFAULT]
  bottomBarHeight: 60, // [PROVISIONAL DEFAULT]
  rpmGaugeRadius: 19, // [PROVISIONAL DEFAULT]
  fonts: {
    // [PROVISIONAL DEFAULT]
    title: 'bold 12px Consolas, "Courier New", monospace',
    label: '10px Consolas, "Courier New", monospace',
    value: 'bold 12px Consolas, "Courier New", monospace',
  },
  colors: {
    // [PROVISIONAL DEFAULT]
    panelBg: 'rgba(9, 14, 21, 0.88)',
    panelBorder: '#33465c',
    divider: '#1e293b',
    textPrimary: '#e2e8f0',
    textMuted: '#8b9bb0',
    cyan: '#38bdf8',
    amber: '#f59e0b',
    red: '#ef4444',
    trackBg: '#0b1118',
  },
});

/**
 * Validates critical invariants required by the Master Rulebook.
 */
function validateConfiguration() {
  if (GAME_CONFIG.name !== 'DYNAMO BOLOMETER') {
    throw new Error(`${LOG_PREFIX} Invalid GAME_CONFIG.name.`);
  }
  if (GAME_CONFIG.logicalWidth !== 1280 || GAME_CONFIG.logicalHeight !== 720) {
    throw new Error(`${LOG_PREFIX} Logical resolution must remain 1280x720.`);
  }
  if (GAME_CONFIG.targetFPS !== 60) {
    throw new Error(`${LOG_PREFIX} Target frame rate must be 60 FPS.`);
  }
  if (GAME_CONFIG.maxDeltaTime <= 0 || GAME_CONFIG.maxDeltaTime > 0.25) {
    throw new Error(`${LOG_PREFIX} Invalid maxDeltaTime.`);
  }
  if (LEVEL_CONFIG.totalLevels !== 5 || LEVEL_CONFIG.levels.length !== 5) {
    throw new Error(`${LOG_PREFIX} LEVEL_CONFIG must define exactly 5 levels.`);
  }
}

validateConfiguration();

export const CONFIG = deepFreeze({
  GAME: GAME_CONFIG,
  RENDER: RENDER_CONFIG,
  INPUT: INPUT_CONFIG,
  ENVIRONMENT: ENVIRONMENT_CONFIG,
  FLYWHEEL: FLYWHEEL_CONFIG,
  BOLOMETER: BOLOMETER_CONFIG,
  SPOTLIGHT: SPOTLIGHT_CONFIG,
  THERMAL: THERMAL_CONFIG,
  TORQUE: TORQUE_CONFIG,
  LEVEL: LEVEL_CONFIG,
  PHYSICS: PHYSICS_CONFIG,
  COLLISION: COLLISION_CONFIG,
  HUD: HUD_CONFIG,
});

