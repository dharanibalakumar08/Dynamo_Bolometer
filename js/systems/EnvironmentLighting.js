/**
 * DYNAMO BOLOMETER - Environmental Lighting and Atmosphere System (Phase 07)
 * Provides static/ambient industrial illumination, contact shadows, ambient occlusion,
 * atmospheric depth, and restrained maintenance-light accents over the turbine pit.
 */

import { ENVIRONMENT_CONFIG } from '../config/GameConfig.js';

export class EnvironmentLighting {
  /**
   * @param {{ width?: number, height?: number }} [options]
   */
  constructor(options = {}) {
    const bounds = ENVIRONMENT_CONFIG.chamberBounds;
    this.width = options.width ?? bounds.width;
    this.height = options.height ?? bounds.height;
    this.ambientIntensity = options.ambientIntensity ?? 1.0;
    this._resources = null;
  }

  /**
   * Configures environmental lighting profile for the active level.
   * @param {{ ambientIntensity?: number }} [profile]
   */
  setProfile(profile = {}) {
    if (typeof profile.ambientIntensity === 'number' && Number.isFinite(profile.ambientIntensity)) {
      this.ambientIntensity = Math.min(1.5, Math.max(0.4, profile.ambientIntensity));
    }
  }

  /**
   * Lazily caches reusable gradients to avoid per-frame allocations.
   * @param {CanvasRenderingContext2D} ctx
   */
  _ensureResources(ctx) {
    if (this._resources) {
      return;
    }

    const w = this.width;
    const h = this.height;

    // Atmospheric depth gradient inside the recessed turbine bay
    const bayDepthGrad = ctx.createLinearGradient(0, 110, 0, 648);
    bayDepthGrad.addColorStop(0, 'rgba(5, 9, 14, 0.42)');
    bayDepthGrad.addColorStop(0.55, 'rgba(10, 17, 26, 0.14)');
    bayDepthGrad.addColorStop(1, 'rgba(4, 7, 11, 0.48)');

    // Ceiling & floor ambient occlusion bands
    const ceilingAO = ctx.createLinearGradient(0, 68, 0, 148);
    ceilingAO.addColorStop(0, 'rgba(3, 6, 10, 0.58)');
    ceilingAO.addColorStop(1, 'rgba(3, 6, 10, 0)');

    const floorAO = ctx.createLinearGradient(0, 610, 0, 650);
    floorAO.addColorStop(0, 'rgba(3, 6, 10, 0)');
    floorAO.addColorStop(1, 'rgba(3, 6, 10, 0.52)');

    // Left and right wall contact shadows
    const leftWallAO = ctx.createLinearGradient(44, 0, 118, 0);
    leftWallAO.addColorStop(0, 'rgba(4, 7, 11, 0.45)');
    leftWallAO.addColorStop(1, 'rgba(4, 7, 11, 0)');

    const rightWallAO = ctx.createLinearGradient(w - 44, 0, w - 118, 0);
    rightWallAO.addColorStop(0, 'rgba(4, 7, 11, 0.45)');
    rightWallAO.addColorStop(1, 'rgba(4, 7, 11, 0)');

    // Soft radial drop shadow behind central turbine casing
    const turbineShadow = ctx.createRadialGradient(640, 464, 95, 640, 464, 195);
    turbineShadow.addColorStop(0, 'rgba(2, 5, 8, 0.45)');
    turbineShadow.addColorStop(1, 'rgba(2, 5, 8, 0)');

    // Cool overhead industrial ambient light over central turbine bay
    const centralCoolGlow = ctx.createRadialGradient(640, 290, 30, 640, 380, 340);
    centralCoolGlow.addColorStop(0, 'rgba(56, 189, 248, 0.13)');
    centralCoolGlow.addColorStop(0.55, 'rgba(56, 189, 248, 0.05)');
    centralCoolGlow.addColorStop(1, 'rgba(56, 189, 248, 0)');

    // Subtle cool rim highlight on upper turbine casing
    const turbineRimGlow = ctx.createRadialGradient(625, 420, 20, 640, 450, 170);
    turbineRimGlow.addColorStop(0, 'rgba(125, 211, 252, 0.12)');
    turbineRimGlow.addColorStop(0.7, 'rgba(56, 189, 248, 0.03)');
    turbineRimGlow.addColorStop(1, 'rgba(56, 189, 248, 0)');

    // Restrained amber maintenance-light pools (wall cabinets & catwalk sconces)
    const amberLeftCabinet = ctx.createRadialGradient(91, 505, 4, 91, 505, 95);
    amberLeftCabinet.addColorStop(0, 'rgba(245, 158, 11, 0.18)');
    amberLeftCabinet.addColorStop(0.5, 'rgba(217, 119, 6, 0.06)');
    amberLeftCabinet.addColorStop(1, 'rgba(217, 119, 6, 0)');

    const amberRightCabinet = ctx.createRadialGradient(1189, 505, 4, 1189, 505, 95);
    amberRightCabinet.addColorStop(0, 'rgba(245, 158, 11, 0.18)');
    amberRightCabinet.addColorStop(0.5, 'rgba(217, 119, 6, 0.06)');
    amberRightCabinet.addColorStop(1, 'rgba(217, 119, 6, 0)');

    const amberLeftCatwalk = ctx.createRadialGradient(185, 215, 6, 185, 228, 125);
    amberLeftCatwalk.addColorStop(0, 'rgba(245, 158, 11, 0.12)');
    amberLeftCatwalk.addColorStop(1, 'rgba(245, 158, 11, 0)');

    const amberRightCatwalk = ctx.createRadialGradient(1095, 215, 6, 1095, 228, 125);
    amberRightCatwalk.addColorStop(0, 'rgba(245, 158, 11, 0.12)');
    amberRightCatwalk.addColorStop(1, 'rgba(245, 158, 11, 0)');

    // Chamber edge vignette
    const vignette = ctx.createRadialGradient(w * 0.5, h * 0.5, h * 0.38, w * 0.5, h * 0.5, w * 0.72);
    vignette.addColorStop(0, 'rgba(4, 7, 11, 0)');
    vignette.addColorStop(0.7, 'rgba(4, 7, 11, 0.18)');
    vignette.addColorStop(1, 'rgba(3, 5, 9, 0.55)');

    this._resources = {
      bayDepthGrad,
      ceilingAO,
      floorAO,
      leftWallAO,
      rightWallAO,
      turbineShadow,
      centralCoolGlow,
      turbineRimGlow,
      amberLeftCabinet,
      amberRightCabinet,
      amberLeftCatwalk,
      amberRightCatwalk,
      vignette,
    };
  }

  /**
   * Renders atmospheric depth, shadows, ambient occlusion, and static/slowly varying lighting.
   * @param {CanvasRenderingContext2D} ctx
   * @param {number} [elapsedTime=0]
   */
  render(ctx, elapsedTime = 0) {
    this._ensureResources(ctx);

    ctx.save();
    this._drawRecessedBayDepth(ctx);
    this._drawContactShadowsAndAO(ctx);
    this._drawAmbientIllumination(ctx, elapsedTime);
    this._drawEdgeVignette(ctx);
    ctx.restore();
  }

  /**
   * Adds subtle distant structural silhouettes and atmospheric depth inside the recessed bay.
   * @param {CanvasRenderingContext2D} ctx
   */
  _drawRecessedBayDepth(ctx) {
    ctx.fillStyle = this._resources.bayDepthGrad;
    ctx.fillRect(280, 110, 720, 538);

    // Distant background cross-bracing silhouette inside recessed pit
    ctx.strokeStyle = 'rgba(30, 45, 62, 0.22)';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(320, 140);
    ctx.lineTo(520, 340);
    ctx.moveTo(520, 140);
    ctx.lineTo(320, 340);

    ctx.moveTo(760, 140);
    ctx.lineTo(960, 340);
    ctx.moveTo(960, 140);
    ctx.lineTo(760, 340);
    ctx.stroke();
  }

  /**
   * Draws structural contact shadows and ambient occlusion gradients.
   * @param {CanvasRenderingContext2D} ctx
   */
  _drawContactShadowsAndAO(ctx) {
    const w = this.width;

    ctx.fillStyle = this._resources.ceilingAO;
    ctx.fillRect(44, 68, w - 88, 80);

    ctx.fillStyle = this._resources.floorAO;
    ctx.fillRect(44, 610, w - 88, 40);

    ctx.fillStyle = this._resources.leftWallAO;
    ctx.fillRect(44, 68, 74, 580);

    ctx.fillStyle = this._resources.rightWallAO;
    ctx.fillRect(w - 118, 68, 74, 580);

    // Under-platform drop shadows
    ctx.fillStyle = 'rgba(3, 6, 10, 0.34)';
    ctx.fillRect(44, 244, 300, 16);
    ctx.fillRect(936, 244, 300, 16);
    ctx.fillRect(44, 412, 240, 16);
    ctx.fillRect(996, 412, 240, 16);

    // Machinery depth shadow behind central turbine
    ctx.fillStyle = this._resources.turbineShadow;
    ctx.beginPath();
    ctx.arc(640, 464, 195, 0, Math.PI * 2);
    ctx.fill();
  }

  /**
   * Draws cool industrial ambient illumination and restrained amber maintenance lights.
   * @param {CanvasRenderingContext2D} ctx
   * @param {number} elapsedTime
   */
  _drawAmbientIllumination(ctx, elapsedTime) {
    const w = this.width;
    const h = this.height;

    // Gentle ambient pulse for maintenance indicators (non-gameplay, static placement)
    const subtlePulse = (0.92 + 0.08 * Math.sin(elapsedTime * 1.6)) * this.ambientIntensity;

    ctx.save();
    ctx.globalCompositeOperation = 'screen';

    // Cool overhead industrial glow
    ctx.fillStyle = this._resources.centralCoolGlow;
    ctx.fillRect(280, 68, 720, 580);

    // Subtle turbine rim illumination
    ctx.fillStyle = this._resources.turbineRimGlow;
    ctx.fillRect(450, 260, 380, 380);

    // Restrained amber maintenance light pools
    ctx.globalAlpha = subtlePulse;
    ctx.fillStyle = this._resources.amberLeftCabinet;
    ctx.fillRect(0, 400, 200, 210);

    ctx.fillStyle = this._resources.amberRightCabinet;
    ctx.fillRect(w - 200, 400, 200, 210);

    ctx.fillStyle = this._resources.amberLeftCatwalk;
    ctx.fillRect(44, 95, 280, 260);

    ctx.fillStyle = this._resources.amberRightCatwalk;
    ctx.fillRect(w - 324, 95, 280, 260);

    // Small amber status indicator LEDs on wall control cabinets
    ctx.globalCompositeOperation = 'source-over';
    ctx.fillStyle = `rgba(245, 158, 11, ${(0.75 * subtlePulse).toFixed(3)})`;
    ctx.beginPath();
    ctx.arc(105, 496, 3, 0, Math.PI * 2);
    ctx.arc(1203, 496, 3, 0, Math.PI * 2);
    ctx.fill();

    ctx.restore();
  }

  /**
   * Applies a soft darkening vignette toward chamber edges.
   * @param {CanvasRenderingContext2D} ctx
   */
  _drawEdgeVignette(ctx) {
    ctx.fillStyle = this._resources.vignette;
    ctx.fillRect(0, 0, this.width, this.height);
  }
}

