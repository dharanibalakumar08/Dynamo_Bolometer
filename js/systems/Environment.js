/**
 * DYNAMO BOLOMETER - Industrial Hydroelectric Turbine Pit Environment (Phase 06)
 * Renders static layered chamber architecture, turbine machinery housings,
 * pressure piping, walkways, ladders, and industrial surface details in 1280x720 space.
 */

import { ENVIRONMENT_CONFIG } from '../config/GameConfig.js';

const PALETTE = Object.freeze({
  concreteDark: '#0b1016',
  concreteMid: '#131b24',
  concreteLight: '#1c2633',
  concreteJoint: '#070a0f',
  steelDark: '#16202c',
  steelMid: '#233142',
  steelLight: '#33465c',
  steelHighlight: '#4a607a',
  pipeDark: '#192430',
  pipeMid: '#2a3a4c',
  pipeLight: '#3e536b',
  amber: '#d97706',
  amberMuted: '#92400e',
  hazardDark: '#11161d',
  rivet: '#526882',
  labelMuted: 'rgba(148, 163, 184, 0.45)',
});

export class Environment {
  /**
   * @param {{ width?: number, height?: number }} [options]
   */
  constructor(options = {}) {
    const bounds = ENVIRONMENT_CONFIG.chamberBounds;
    this.width = options.width ?? bounds.width;
    this.height = options.height ?? bounds.height;
    this.layoutId = options.layoutId ?? 'sector_01_calm';
    this.sectorLabel = options.sectorLabel ?? 'SECTOR 01 // GUIDED STARTER PIT';
    this.unitLabel = options.unitLabel ?? 'HYDRO-CHAMBER UNIT 01';
    this._cachedGradients = null;
    this._activityTime = 0;
  }

  /**
   * Advances dynamic turbine machinery animations while simulation is running.
   * @param {number} deltaTime
   */
  update(deltaTime) {
    if (!Number.isFinite(deltaTime) || deltaTime <= 0) return;
    const speedByLayout = {
      sector_00_training: 0.35,
      sector_01_calm: 0.5,
      sector_02_expanded: 0.9,
      sector_03_multi_node: 1.4,
      sector_04_dynamic_turbine: 2.4,
      sector_05_maximum_torque: 3.2,
    };
    const speed = speedByLayout[this.layoutId] ?? 1.0;
    this._activityTime += Math.min(deltaTime, 0.05) * speed;
  }

  /**
   * Configures the environment layout for the active level.
   * @param {{ layoutId?: string, sectorLabel?: string, unitLabel?: string }} config
   */
  setLayout(config = {}) {
    if (typeof config.layoutId === 'string') {
      this.layoutId = config.layoutId;
    }
    if (typeof config.sectorLabel === 'string') {
      this.sectorLabel = config.sectorLabel;
    }
    if (typeof config.unitLabel === 'string') {
      this.unitLabel = config.unitLabel;
    }
  }

  /** @returns {string} */
  getLayoutId() {
    return this.layoutId;
  }

  /**
   * Lazily initializes reusable Canvas gradients once to avoid per-frame allocations.
   * @param {CanvasRenderingContext2D} ctx
   */
  _ensureResources(ctx) {
    if (this._cachedGradients) {
      return;
    }

    const w = this.width;
    const h = this.height;

    const wallGrad = ctx.createLinearGradient(0, 0, 0, h);
    wallGrad.addColorStop(0, '#0a0f15');
    wallGrad.addColorStop(0.45, '#121a24');
    wallGrad.addColorStop(1, '#080c11');

    const pitRecessGrad = ctx.createLinearGradient(0, 120, 0, 650);
    pitRecessGrad.addColorStop(0, '#070b10');
    pitRecessGrad.addColorStop(0.6, '#0d141d');
    pitRecessGrad.addColorStop(1, '#06090d');

    const turbineCasingGrad = ctx.createRadialGradient(w * 0.5 - 35, 425, 25, w * 0.5, 455, 155);
    turbineCasingGrad.addColorStop(0, '#3a4d63');
    turbineCasingGrad.addColorStop(0.55, '#223040');
    turbineCasingGrad.addColorStop(1, '#121a24');

    const floorGrad = ctx.createLinearGradient(0, 646, 0, h);
    floorGrad.addColorStop(0, '#1e2936');
    floorGrad.addColorStop(0.25, '#131b24');
    floorGrad.addColorStop(1, '#090d12');

    this._cachedGradients = {
      wallGrad,
      pitRecessGrad,
      turbineCasingGrad,
      floorGrad,
    };
  }

  /**
   * Renders the complete static hydroelectric turbine pit environment.
   * @param {CanvasRenderingContext2D} ctx
   */
  render(ctx) {
    this._ensureResources(ctx);
    ctx.save();

    this._drawChamberBackground(ctx);
    this._drawSupportColumns(ctx);
    this._drawCeilingTrusses(ctx);
    this._drawPipingNetwork(ctx);
    this._drawTurbineMachinery(ctx);
    this._drawWalkwaysAndLadders(ctx);
    this._drawMainFloor(ctx);
    this._drawSurfaceDetails(ctx);

    ctx.restore();
  }

  /**
   * Draws concrete chamber walls, panel joints, and recessed turbine pit bay.
   * @param {CanvasRenderingContext2D} ctx
   */
  _drawChamberBackground(ctx) {
    const w = this.width;
    const h = this.height;

    ctx.fillStyle = this._cachedGradients.wallGrad;
    ctx.fillRect(0, 0, w, h);

    // Concrete wall panel grid
    ctx.strokeStyle = PALETTE.concreteJoint;
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    for (let x = 160; x < w; x += 160) {
      ctx.moveTo(x, 68);
      ctx.lineTo(x, 648);
    }
    for (let y = 160; y < 648; y += 120) {
      ctx.moveTo(40, y);
      ctx.lineTo(w - 40, y);
    }
    ctx.stroke();

    // Recessed central turbine bay sized by level complexity
    let bayX = 220;
    let bayW = 840;
    if (this.layoutId === 'sector_01_calm' || this.layoutId === 'sector_00_training') {
      bayX = 340;
      bayW = 600;
    } else if (this.layoutId === 'sector_03_multi_node') {
      bayX = 160;
      bayW = 960;
    } else if (this.layoutId === 'sector_04_dynamic_turbine') {
      bayX = 120;
      bayW = 1040;
    } else if (this.layoutId === 'sector_05_maximum_torque') {
      bayX = 80;
      bayW = 1120;
    }
    ctx.fillStyle = this._cachedGradients.pitRecessGrad;
    ctx.fillRect(bayX, 110, bayW, 538);
    ctx.strokeStyle = PALETTE.steelDark;
    ctx.lineWidth = 2;
    ctx.strokeRect(bayX, 110, bayW, 538);

    if (this.layoutId === 'sector_00_training') {
      ctx.save();
      ctx.strokeStyle = 'rgba(56, 189, 248, 0.22)';
      ctx.lineWidth = 1.5;
      ctx.strokeRect(bayX + 10, 120, bayW - 20, 518);
      ctx.fillStyle = 'rgba(56, 189, 248, 0.35)';
      ctx.font = 'bold 12px Consolas, "Courier New", monospace';
      ctx.textAlign = 'center';
      ctx.fillText('TRAINING BAY // GUIDED APPARATUS CALIBRATION', bayX + bayW / 2, 142);
      ctx.restore();
    }

    // Outer thick concrete retaining walls (left & right boundaries)
    ctx.fillStyle = PALETTE.concreteMid;
    ctx.fillRect(0, 0, 44, h);
    ctx.fillRect(w - 44, 0, 44, h);
    ctx.fillStyle = PALETTE.concreteLight;
    ctx.fillRect(42, 0, 4, h);
    ctx.fillRect(w - 46, 0, 4, h);
  }

  /**
   * Draws heavy vertical structural support columns with bolted base plates.
   * @param {CanvasRenderingContext2D} ctx
   */
  _drawSupportColumns(ctx) {
    const columnPositions = [110, 266, 986, 1142];
    const topY = 66;
    const bottomY = 648;
    const colW = 28;

    for (let i = 0; i < columnPositions.length; i += 1) {
      const x = columnPositions[i];

      // Column web & flanges (I-beam silhouette)
      ctx.fillStyle = PALETTE.steelDark;
      ctx.fillRect(x, topY, colW, bottomY - topY);

      ctx.fillStyle = PALETTE.steelMid;
      ctx.fillRect(x, topY, 6, bottomY - topY);
      ctx.fillRect(x + colW - 6, topY, 6, bottomY - topY);

      ctx.fillStyle = PALETTE.steelLight;
      ctx.fillRect(x + 6, topY, 2, bottomY - topY);

      // Horizontal stiffener plates along column
      ctx.fillStyle = PALETTE.steelLight;
      for (let y = 160; y < bottomY - 40; y += 120) {
        ctx.fillRect(x - 2, y, colW + 4, 6);
      }

      // Base gusset plate
      ctx.fillStyle = PALETTE.steelMid;
      ctx.fillRect(x - 8, bottomY - 18, colW + 16, 18);
      this._drawRivets(ctx, x - 4, bottomY - 12, colW + 8, 3);
    }
  }

  /**
   * Draws reinforced steel ceiling beams and diagonal truss bracing.
   * @param {CanvasRenderingContext2D} ctx
   */
  _drawCeilingTrusses(ctx) {
    const w = this.width;

    // Upper concrete header
    ctx.fillStyle = PALETTE.concreteDark;
    ctx.fillRect(0, 0, w, 68);

    // Main horizontal steel I-beam girder
    ctx.fillStyle = PALETTE.steelMid;
    ctx.fillRect(0, 46, w, 22);
    ctx.fillStyle = PALETTE.steelLight;
    ctx.fillRect(0, 46, w, 4);
    ctx.fillRect(0, 64, w, 4);

    // Truss diagonal struts
    ctx.strokeStyle = PALETTE.steelMid;
    ctx.lineWidth = 4;
    ctx.beginPath();
    for (let x = 44; x < w - 80; x += 80) {
      ctx.moveTo(x, 12);
      ctx.lineTo(x + 40, 46);
      ctx.lineTo(x + 80, 12);
    }
    ctx.stroke();

    // Overhead crane rail accent
    ctx.fillStyle = PALETTE.amberMuted;
    ctx.fillRect(44, 68, w - 88, 3);
  }

  /**
   * Draws large pressure penstocks, elbow runs, conduit pipes, brackets, and static valves.
   * @param {CanvasRenderingContext2D} ctx
   */
  _drawPipingNetwork(ctx) {
    // 1. Left main intake pressure pipe (penstock) with 90-degree elbow into turbine casing
    this._drawHorizontalPipe(ctx, 44, 146, 360, 32);
    this._drawPipeElbow(ctx, 404, 162, 32, 'top-to-bottom-left');
    this._drawVerticalPipe(ctx, 404, 162, 230, 32);
    this._drawHorizontalPipe(ctx, 404, 376, 130, 32);

    // Pipe flanges & brackets on left intake
    this._drawPipeFlange(ctx, 180, 142, 10, 40);
    this._drawPipeFlange(ctx, 330, 142, 10, 40);
    this._drawPipeBracket(ctx, 266, 140, 28, 44);
    this._drawStaticValve(ctx, 225, 146, 32);

    // 2. Right discharge pressure pipe exiting turbine casing
    this._drawHorizontalPipe(ctx, 748, 456, 310, 34);
    this._drawPipeElbow(ctx, 1058, 473, 34, 'left-to-bottom');
    this._drawVerticalPipe(ctx, 1041, 473, 175, 34);

    this._drawPipeFlange(ctx, 840, 452, 10, 42);
    this._drawPipeFlange(ctx, 955, 452, 10, 42);
    this._drawPipeBracket(ctx, 986, 450, 28, 46);
    this._drawStaticValve(ctx, 900, 456, 34);

    // 3. Secondary upper/side coolant & hydraulic conduit runs
    this._drawHorizontalPipe(ctx, 44, 96, 1192, 12);
    this._drawVerticalPipe(ctx, 152, 108, 120, 10);
    this._drawVerticalPipe(ctx, 1118, 108, 120, 10);

    // Vertical drop conduits flanking central bay
    this._drawVerticalPipe(ctx, 326, 110, 430, 12);
    this._drawVerticalPipe(ctx, 942, 110, 430, 12);
  }

  /**
   * Draws central hydroelectric turbine housing, mounting cradle, and flanking auxiliary units.
   * @param {CanvasRenderingContext2D} ctx
   */
  _drawTurbineMachinery(ctx) {
    const cx = 640;
    const cy = 452;

    // Upper generator / shaft housing column connecting turbine to ceiling truss
    ctx.fillStyle = PALETTE.steelDark;
    ctx.fillRect(cx - 46, 68, 92, 270);
    ctx.fillStyle = PALETTE.steelMid;
    ctx.fillRect(cx - 34, 68, 68, 270);
    ctx.fillStyle = PALETTE.steelLight;
    ctx.fillRect(cx - 24, 68, 10, 270);

    // Collar rings on upper shaft housing
    ctx.fillStyle = PALETTE.steelHighlight;
    ctx.fillRect(cx - 52, 150, 104, 14);
    ctx.fillRect(cx - 52, 260, 104, 14);

    // Heavy concrete & steel turbine mounting base
    ctx.fillStyle = PALETTE.concreteLight;
    ctx.fillRect(cx - 210, 560, 420, 88);
    ctx.fillStyle = PALETTE.steelMid;
    ctx.fillRect(cx - 190, 542, 380, 22);
    this._drawHazardStripeBand(ctx, cx - 210, 560, 420, 10);

    // Main circular turbine spiral casing
    ctx.fillStyle = this._cachedGradients.turbineCasingGrad;
    ctx.beginPath();
    ctx.arc(cx, cy, 132, 0, Math.PI * 2);
    ctx.fill();

    ctx.lineWidth = 4;
    ctx.strokeStyle = PALETTE.steelHighlight;
    ctx.stroke();

    // Outer bolted flange ring
    ctx.lineWidth = 2;
    ctx.strokeStyle = PALETTE.steelDark;
    ctx.beginPath();
    ctx.arc(cx, cy, 114, 0, Math.PI * 2);
    ctx.stroke();

    // Radial casing ribs
    ctx.strokeStyle = PALETTE.steelLight;
    ctx.lineWidth = 3;
    for (let i = 0; i < 8; i += 1) {
      const angle = (i * Math.PI) / 4;
      ctx.beginPath();
      ctx.moveTo(cx + Math.cos(angle) * 58, cy + Math.sin(angle) * 58);
      ctx.lineTo(cx + Math.cos(angle) * 112, cy + Math.sin(angle) * 112);
      ctx.stroke();
    }

    // Inner mechanical hub & animated rotor impeller
    ctx.fillStyle = PALETTE.steelDark;
    ctx.beginPath();
    ctx.arc(cx, cy, 56, 0, Math.PI * 2);
    ctx.fill();

    // Rotating turbine impeller blades inside hub
    ctx.save();
    ctx.translate(cx, cy);
    ctx.rotate(this._activityTime);
    ctx.strokeStyle = PALETTE.steelHighlight;
    ctx.lineWidth = 3;
    for (let i = 0; i < 6; i += 1) {
      const a = (i * Math.PI) / 3;
      ctx.beginPath();
      ctx.moveTo(Math.cos(a) * 14, Math.sin(a) * 14);
      ctx.lineTo(Math.cos(a) * 48, Math.sin(a) * 48);
      ctx.stroke();
    }
    ctx.fillStyle = PALETTE.amberMuted;
    ctx.beginPath();
    ctx.arc(0, 0, 14, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();

    ctx.strokeStyle = PALETTE.steelHighlight;
    ctx.lineWidth = 2.5;
    ctx.stroke();

    ctx.fillStyle = PALETTE.steelMid;
    ctx.beginPath();
    ctx.arc(cx, cy, 24, 0, Math.PI * 2);
    ctx.fill();

    // Perimeter bolts on main casing ring
    ctx.fillStyle = PALETTE.rivet;
    for (let i = 0; i < 16; i += 1) {
      const angle = (i * Math.PI) / 8;
      const bx = cx + Math.cos(angle) * 123;
      const by = cy + Math.sin(angle) * 123;
      ctx.beginPath();
      ctx.arc(bx, by, 2.6, 0, Math.PI * 2);
      ctx.fill();
    }

    // Flanking auxiliary pump/governor housings (expanded in Levels 2-5)
    this._drawAuxEquipmentUnit(ctx, 136, 540, 108, 108);
    this._drawAuxEquipmentUnit(ctx, 1036, 540, 108, 108);
    if (this.layoutId !== 'sector_01_calm' && this.layoutId !== 'sector_00_training') {
      this._drawAuxEquipmentUnit(ctx, 1030, 316, 86, 80);
    }
    if (this.layoutId === 'sector_03_multi_node' || this.layoutId === 'sector_04_dynamic_turbine' || this.layoutId === 'sector_05_maximum_torque') {
      this._drawAuxEquipmentUnit(ctx, 146, 316, 86, 80);
    }
    if (this.layoutId === 'sector_04_dynamic_turbine' || this.layoutId === 'sector_05_maximum_torque') {
      this._drawAuxEquipmentUnit(ctx, 326, 412, 76, 84);
      this._drawAuxEquipmentUnit(ctx, 880, 340, 76, 84);
    }
    if (this.layoutId === 'sector_05_maximum_torque') {
      this._drawAuxEquipmentUnit(ctx, 224, 168, 72, 60);
      this._drawAuxEquipmentUnit(ctx, 944, 168, 72, 60);
    }
  }

  /**
   * Draws an auxiliary metallic equipment housing with mounting frame and hatch.
   * @param {CanvasRenderingContext2D} ctx
   * @param {number} x
   * @param {number} y
   * @param {number} w
   * @param {number} h
   */
  _drawAuxEquipmentUnit(ctx, x, y, w, h) {
    ctx.fillStyle = PALETTE.steelDark;
    ctx.fillRect(x, y, w, h);
    ctx.strokeStyle = PALETTE.steelLight;
    ctx.lineWidth = 2;
    ctx.strokeRect(x, y, w, h);

    ctx.fillStyle = PALETTE.steelMid;
    ctx.fillRect(x + 12, y + 14, w - 24, h - 32);
    ctx.strokeStyle = PALETTE.steelHighlight;
    ctx.lineWidth = 1;
    ctx.strokeRect(x + 12, y + 14, w - 24, h - 32);

    this._drawRivets(ctx, x + 16, y + 20, w - 32, 4);
  }

  /**
   * Draws elevated metal walkways, railings, grating, and static access ladders.
   * @param {CanvasRenderingContext2D} ctx
   */
  _drawWalkwaysAndLadders(ctx) {
    if (this.layoutId === 'sector_01_calm' || this.layoutId === 'sector_00_training') {
      // Calm starter chamber: streamlined left inspection walkway and single access ladder
      this._drawPlatform(ctx, 44, 228, 256, 16, true);
      this._drawPlatform(ctx, 44, 396, 220, 16, true);
      this._drawLadder(ctx, 64, 228, 168);
      this._drawLadder(ctx, 212, 396, 252);
      return;
    }

    // Expanded chamber (Level 2+): dual upper & mid-level catwalks with ladders on both sides
    this._drawPlatform(ctx, 44, 228, 300, 16, true);
    this._drawPlatform(ctx, 936, 228, 300, 16, true);

    this._drawPlatform(ctx, 44, 396, 240, 16, true);
    this._drawPlatform(ctx, 996, 396, 240, 16, true);

    this._drawLadder(ctx, 64, 228, 168);
    this._drawLadder(ctx, 212, 396, 252);
    this._drawLadder(ctx, 1184, 228, 168);
    this._drawLadder(ctx, 1012, 396, 252);

    // Additional central overhead bridge in Levels 3-5
    if (this.layoutId === 'sector_03_multi_node' || this.layoutId === 'sector_04_dynamic_turbine' || this.layoutId === 'sector_05_maximum_torque') {
      this._drawPlatform(ctx, 344, 228, 240, 14, true);
      this._drawPlatform(ctx, 696, 228, 240, 14, true);
    }
  }

  /**
   * Draws an elevated steel walkway with structural grating and safety railing.
   * @param {CanvasRenderingContext2D} ctx
   * @param {number} x
   * @param {number} y
   * @param {number} w
   * @param {number} h
   * @param {boolean} withRailing
   */
  _drawPlatform(ctx, x, y, w, h, withRailing) {
    // Support beam & grating deck
    ctx.fillStyle = PALETTE.steelMid;
    ctx.fillRect(x, y, w, h);
    ctx.fillStyle = PALETTE.steelHighlight;
    ctx.fillRect(x, y, w, 3);

    // Grating slots
    ctx.strokeStyle = PALETTE.concreteJoint;
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    for (let gx = x + 8; gx < x + w - 4; gx += 10) {
      ctx.moveTo(gx, y + 4);
      ctx.lineTo(gx, y + h - 3);
    }
    ctx.stroke();

    // Diagonal under-deck support brackets
    ctx.strokeStyle = PALETTE.steelLight;
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.moveTo(x + 20, y + h);
    ctx.lineTo(x + 2, y + h + 26);
    ctx.moveTo(x + w - 20, y + h);
    ctx.lineTo(x + w - 2, y + h + 26);
    ctx.stroke();

    if (withRailing) {
      const railTopY = y - 34;
      const railMidY = y - 17;

      ctx.strokeStyle = PALETTE.steelHighlight;
      ctx.lineWidth = 2;
      ctx.beginPath();
      // Horizontal rails
      ctx.moveTo(x, railTopY);
      ctx.lineTo(x + w, railTopY);
      ctx.moveTo(x, railMidY);
      ctx.lineTo(x + w, railMidY);
      // Vertical stanchions
      for (let sx = x + 4; sx <= x + w - 4; sx += 46) {
        ctx.moveTo(sx, y);
        ctx.lineTo(sx, railTopY);
      }
      ctx.stroke();

      // Restrained amber top-rail accent
      ctx.fillStyle = PALETTE.amberMuted;
      ctx.fillRect(x, railTopY - 1, w, 2);
    }
  }

  /**
   * Draws a static vertical steel ladder.
   * @param {CanvasRenderingContext2D} ctx
   * @param {number} x
   * @param {number} y
   * @param {number} height
   */
  _drawLadder(ctx, x, y, height) {
    const width = 26;
    ctx.strokeStyle = PALETTE.steelHighlight;
    ctx.lineWidth = 2.5;
    ctx.beginPath();
    ctx.moveTo(x, y);
    ctx.lineTo(x, y + height);
    ctx.moveTo(x + width, y);
    ctx.lineTo(x + width, y + height);

    for (let ry = y + 14; ry < y + height - 6; ry += 18) {
      ctx.moveTo(x, ry);
      ctx.lineTo(x + width, ry);
    }
    ctx.stroke();
  }

  /**
   * Draws the main industrial concrete and steel floor structure.
   * @param {CanvasRenderingContext2D} ctx
   */
  _drawMainFloor(ctx) {
    const w = this.width;
    const floorY = 648;

    ctx.fillStyle = this._cachedGradients.floorGrad;
    ctx.fillRect(0, floorY, w, this.height - floorY);

    // Top steel deck lip
    ctx.fillStyle = PALETTE.steelHighlight;
    ctx.fillRect(0, floorY, w, 4);

    // Floor plate divisions and bolted grating trenches
    ctx.strokeStyle = PALETTE.concreteJoint;
    ctx.lineWidth = 2;
    ctx.beginPath();
    for (let x = 160; x < w; x += 160) {
      ctx.moveTo(x, floorY + 4);
      ctx.lineTo(x, this.height);
    }
    ctx.stroke();

    // Recessed floor grating covers
    this._drawFloorGrating(ctx, 296, floorY + 12, 120, 22);
    this._drawFloorGrating(ctx, 864, floorY + 12, 120, 22);
  }

  /**
   * Draws static surface details: control panels, maintenance stencils, and bolted plates.
   * @param {CanvasRenderingContext2D} ctx
   */
  _drawSurfaceDetails(ctx) {
    // Wall-mounted static equipment panels
    this._drawControlCabinet(ctx, 64, 476, 54, 72);
    this._drawControlCabinet(ctx, 1162, 476, 54, 72);

    // Maintenance sector stencil markings
    ctx.fillStyle = PALETTE.labelMuted;
    ctx.font = 'bold 12px Consolas, "Courier New", monospace';
    ctx.textAlign = 'left';
    ctx.textBaseline = 'top';
    ctx.fillText(this.sectorLabel, 62, 118);

    ctx.textAlign = 'right';
    ctx.fillText(this.unitLabel, this.width - 62, 118);
  }

  _drawHorizontalPipe(ctx, x, y, w, diameter) {
    ctx.fillStyle = PALETTE.pipeDark;
    ctx.fillRect(x, y, w, diameter);
    ctx.fillStyle = PALETTE.pipeMid;
    ctx.fillRect(x, y + 3, w, diameter - 8);
    ctx.fillStyle = PALETTE.pipeLight;
    ctx.fillRect(x, y + Math.floor(diameter * 0.22), w, Math.max(2, Math.floor(diameter * 0.18)));
  }

  _drawVerticalPipe(ctx, x, y, h, diameter) {
    ctx.fillStyle = PALETTE.pipeDark;
    ctx.fillRect(x, y, diameter, h);
    ctx.fillStyle = PALETTE.pipeMid;
    ctx.fillRect(x + 3, y, diameter - 8, h);
    ctx.fillStyle = PALETTE.pipeLight;
    ctx.fillRect(x + Math.floor(diameter * 0.22), y, Math.max(2, Math.floor(diameter * 0.18)), h);
  }

  _drawPipeElbow(ctx, x, y, diameter) {
    ctx.fillStyle = PALETTE.pipeMid;
    ctx.fillRect(x, y - Math.floor(diameter * 0.5), diameter, diameter);
    ctx.strokeStyle = PALETTE.pipeDark;
    ctx.lineWidth = 2;
    ctx.strokeRect(x, y - Math.floor(diameter * 0.5), diameter, diameter);
  }

  _drawPipeFlange(ctx, x, y, w, h) {
    ctx.fillStyle = PALETTE.steelHighlight;
    ctx.fillRect(x, y, w, h);
    ctx.strokeStyle = PALETTE.concreteJoint;
    ctx.lineWidth = 1;
    ctx.strokeRect(x, y, w, h);
  }

  _drawPipeBracket(ctx, x, y, w, h) {
    ctx.strokeStyle = PALETTE.steelLight;
    ctx.lineWidth = 3;
    ctx.strokeRect(x, y, w, h);
  }

  _drawStaticValve(ctx, x, y, pipeDiameter) {
    // Valve body collar
    ctx.fillStyle = PALETTE.steelHighlight;
    ctx.fillRect(x - 8, y - 4, 16, pipeDiameter + 8);
    // Stem
    ctx.fillStyle = PALETTE.steelLight;
    ctx.fillRect(x - 2, y - 16, 4, 12);
    // Static amber handwheel
    ctx.strokeStyle = PALETTE.amber;
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.moveTo(x - 14, y - 16);
    ctx.lineTo(x + 14, y - 16);
    ctx.stroke();
  }

  _drawHazardStripeBand(ctx, x, y, w, h) {
    ctx.save();
    ctx.beginPath();
    ctx.rect(x, y, w, h);
    ctx.clip();

    ctx.fillStyle = PALETTE.hazardDark;
    ctx.fillRect(x, y, w, h);

    ctx.fillStyle = PALETTE.amberMuted;
    for (let sx = x - h; sx < x + w + h; sx += 22) {
      ctx.beginPath();
      ctx.moveTo(sx, y + h);
      ctx.lineTo(sx + 10, y + h);
      ctx.lineTo(sx + 10 + h, y);
      ctx.lineTo(sx + h, y);
      ctx.closePath();
      ctx.fill();
    }
    ctx.restore();
  }

  _drawFloorGrating(ctx, x, y, w, h) {
    ctx.fillStyle = '#080c11';
    ctx.fillRect(x, y, w, h);
    ctx.strokeStyle = PALETTE.steelMid;
    ctx.lineWidth = 1.5;
    ctx.strokeRect(x, y, w, h);

    ctx.beginPath();
    for (let gx = x + 8; gx < x + w; gx += 8) {
      ctx.moveTo(gx, y);
      ctx.lineTo(gx, y + h);
    }
    ctx.stroke();
  }

  _drawControlCabinet(ctx, x, y, w, h) {
    ctx.fillStyle = PALETTE.steelMid;
    ctx.fillRect(x, y, w, h);
    ctx.strokeStyle = PALETTE.steelHighlight;
    ctx.lineWidth = 1.5;
    ctx.strokeRect(x, y, w, h);

    // Static recessed bezel & dial outlines
    ctx.fillStyle = PALETTE.concreteDark;
    ctx.fillRect(x + 8, y + 10, w - 16, 20);
    ctx.strokeStyle = PALETTE.amberMuted;
    ctx.strokeRect(x + 10, y + 38, w - 20, 22);
  }

  _drawRivets(ctx, startX, y, spanW, count) {
    ctx.fillStyle = PALETTE.rivet;
    const step = count > 1 ? spanW / (count - 1) : 0;
    for (let i = 0; i < count; i += 1) {
      ctx.beginPath();
      ctx.arc(startX + i * step, y, 2, 0, Math.PI * 2);
      ctx.fill();
    }
  }
}

