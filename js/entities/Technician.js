/**
 * DYNAMO BOLOMETER - Industrial Maintenance Technician Entity (Phase 08)
 * Renders a 2D hydroelectric plant maintenance technician in Canvas 2D
 * with configurable position, scale, visibility, facing direction, and dimensions.
 */

const PALETTE = Object.freeze({
  outline: '#0b1017',
  shadow: 'rgba(2, 5, 9, 0.5)',
  skin: '#c99e82',
  skinShadow: '#a87d63',
  helmetBase: '#d97706',
  helmetHighlight: '#f59e0b',
  helmetShade: '#92400e',
  headlampBody: '#334155',
  headlampLens: '#7dd3fc',
  coverallBase: '#2b3e52',
  coverallDark: '#1c2a38',
  coverallLight: '#3a5169',
  trouserBase: '#1f2e3d',
  trouserDark: '#16212c',
  reflectiveSilver: '#cbd5e1',
  reflectiveAmber: '#f59e0b',
  belt: '#121820',
  buckle: '#94a3b8',
  gloveBase: '#334155',
  gloveCuff: '#b45309',
  bootBase: '#141a22',
  bootSole: '#080b0f',
  bootToe: '#3b4a5e',
});

export class Technician {
  /**
   * @param {{
   *   x?: number,
   *   y?: number,
   *   scale?: number,
   *   visible?: boolean,
   *   facing?: 1 | -1,
   *   width?: number,
   *   height?: number
   * }} [options]
   */
  constructor(options = {}) {
    this.x = options.x ?? 340;
    this.y = options.y ?? 648;
    this.scale = options.scale ?? 1;
    this.visible = options.visible ?? true;
    this.facing = options.facing === -1 ? -1 : 1;
    this.width = options.width ?? 28;
    this.height = options.height ?? 68;
  }

  /**
   * Sets the technician's bottom-center world position.
   * @param {number} x
   * @param {number} y
   */
  setPosition(x, y) {
    if (Number.isFinite(x)) {
      this.x = x;
    }
    if (Number.isFinite(y)) {
      this.y = y;
    }
  }

  /**
   * Returns the technician's bottom-center world position.
   * @returns {{ x: number, y: number }}
   */
  getPosition() {
    return { x: this.x, y: this.y };
  }

  /**
   * Sets whether the technician is rendered.
   * @param {boolean} visible
   */
  setVisible(visible) {
    this.visible = Boolean(visible);
  }

  /**
   * @returns {boolean}
   */
  isVisible() {
    return this.visible;
  }

  /**
   * Sets facing direction (1 = right, -1 = left).
   * @param {number} direction
   */
  setFacing(direction) {
    this.facing = direction < 0 ? -1 : 1;
  }

  /**
   * @returns {1 | -1}
   */
  getFacing() {
    return this.facing;
  }

  /**
   * Returns scaled bounding dimensions.
   * @returns {{ width: number, height: number }}
   */
  getDimensions() {
    return {
      width: this.width * this.scale,
      height: this.height * this.scale,
    };
  }

  /**
   * Renders the technician in 1280x720 logical coordinates.
   * Origin (0, 0) in local space corresponds to bottom-center foot contact.
   * @param {CanvasRenderingContext2D} ctx
   */
  render(ctx) {
    if (!this.visible) {
      return;
    }

    ctx.save();
    ctx.translate(this.x, this.y);
    ctx.scale(this.facing * this.scale, this.scale);

    this._drawContactShadow(ctx);
    this._drawBackArm(ctx);
    this._drawLegsAndBoots(ctx);
    this._drawTorso(ctx);
    this._drawFrontArm(ctx);
    this._drawHeadAndHelmet(ctx);

    ctx.restore();
  }

  _drawContactShadow(ctx) {
    ctx.fillStyle = PALETTE.shadow;
    ctx.beginPath();
    ctx.ellipse(0, 0, 14, 3.5, 0, 0, Math.PI * 2);
    ctx.fill();
  }

  _drawBackArm(ctx) {
    // Slightly behind torso in neutral 3/4 resting pose
    ctx.fillStyle = PALETTE.coverallDark;
    ctx.strokeStyle = PALETTE.outline;
    ctx.lineWidth = 1.2;

    this._drawRoundedRect(ctx, 4, -47, 6, 17, 2);
    ctx.fill();
    ctx.stroke();

    // Glove
    ctx.fillStyle = PALETTE.gloveBase;
    this._drawRoundedRect(ctx, 4.5, -31, 5.5, 6, 2);
    ctx.fill();
    ctx.stroke();
  }

  _drawLegsAndBoots(ctx) {
    // Back (right) leg
    this._drawSingleLeg(ctx, 1, -27, true);
    // Front (left) leg
    this._drawSingleLeg(ctx, -8, -27, false);
  }

  _drawSingleLeg(ctx, x, topY, isBack) {
    ctx.strokeStyle = PALETTE.outline;
    ctx.lineWidth = 1.3;

    // Trouser leg
    ctx.fillStyle = isBack ? PALETTE.trouserDark : PALETTE.trouserBase;
    this._drawRoundedRect(ctx, x, topY, 8, 20, 2);
    ctx.fill();
    ctx.stroke();

    // Reinforced knee patch
    ctx.fillStyle = PALETTE.coverallDark;
    ctx.fillRect(x + 1, topY + 7, 6, 5);

    // Reflective ankle strip
    ctx.fillStyle = PALETTE.reflectiveSilver;
    ctx.fillRect(x + 0.5, topY + 16, 7, 2);

    // Safety boot
    ctx.fillStyle = PALETTE.bootBase;
    this._drawRoundedRect(ctx, x - 0.5, -8, 10, 6.5, 2);
    ctx.fill();
    ctx.stroke();

    // Steel-toe cap accent
    ctx.fillStyle = PALETTE.bootToe;
    ctx.fillRect(x + 5.5, -6.5, 3.5, 4);

    // Boot treaded sole
    ctx.fillStyle = PALETTE.bootSole;
    ctx.fillRect(x - 1, -2, 11, 2.5);
  }

  _drawTorso(ctx) {
    ctx.strokeStyle = PALETTE.outline;
    ctx.lineWidth = 1.4;

    // Main coverall torso
    ctx.fillStyle = PALETTE.coverallBase;
    this._drawRoundedRect(ctx, -9.5, -50, 19, 25, 3);
    ctx.fill();
    ctx.stroke();

    // Reinforced chest/shoulder yoke
    ctx.fillStyle = PALETTE.coverallLight;
    ctx.fillRect(-8.5, -49, 17, 7);

    // Subtle center coverall seam
    ctx.strokeStyle = PALETTE.coverallDark;
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.moveTo(1, -48);
    ctx.lineTo(1, -30);
    ctx.stroke();

    // High-visibility reflective safety strips
    ctx.fillStyle = PALETTE.reflectiveAmber;
    ctx.fillRect(-8.5, -42, 17, 2);
    ctx.fillStyle = PALETTE.reflectiveSilver;
    ctx.fillRect(-8.5, -40, 17, 2);

    // Utility belt
    ctx.fillStyle = PALETTE.belt;
    ctx.fillRect(-10, -30, 20, 4.5);
    ctx.strokeStyle = PALETTE.outline;
    ctx.lineWidth = 1;
    ctx.strokeRect(-10, -30, 20, 4.5);

    // Metallic belt buckle & equipment pockets
    ctx.fillStyle = PALETTE.buckle;
    ctx.fillRect(-1.5, -29.5, 4, 3.5);

    ctx.fillStyle = PALETTE.coverallDark;
    ctx.fillRect(-9, -29.5, 5, 5.5);
    ctx.fillRect(4.5, -29.5, 4.5, 5);
  }

  _drawFrontArm(ctx) {
    ctx.strokeStyle = PALETTE.outline;
    ctx.lineWidth = 1.3;

    // Upper & lower sleeve in natural resting position
    ctx.fillStyle = PALETTE.coverallLight;
    this._drawRoundedRect(ctx, -11, -47, 6.5, 17, 2.5);
    ctx.fill();
    ctx.stroke();

    // Reflective cuff strip
    ctx.fillStyle = PALETTE.reflectiveSilver;
    ctx.fillRect(-10.5, -34, 5.5, 2);

    // Protective work glove
    ctx.fillStyle = PALETTE.gloveCuff;
    ctx.fillRect(-10.5, -31.5, 5.5, 2.5);

    ctx.fillStyle = PALETTE.gloveBase;
    this._drawRoundedRect(ctx, -10.5, -29.5, 5.5, 6, 2);
    ctx.fill();
    ctx.stroke();
  }

  _drawHeadAndHelmet(ctx) {
    // Neck collar
    ctx.fillStyle = PALETTE.coverallDark;
    ctx.fillRect(-4, -53, 8, 4);

    // Head & face profile
    ctx.fillStyle = PALETTE.skin;
    ctx.strokeStyle = PALETTE.outline;
    ctx.lineWidth = 1.2;
    ctx.beginPath();
    ctx.arc(0, -56.5, 6.2, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();

    // Subtle ear/jaw shading
    ctx.fillStyle = PALETTE.skinShadow;
    ctx.fillRect(-4.5, -57, 2.5, 4);

    // Simple eye detail facing forward
    ctx.fillStyle = PALETTE.outline;
    ctx.fillRect(2.5, -57.5, 1.5, 1.5);

    // Industrial safety helmet dome
    ctx.fillStyle = PALETTE.helmetBase;
    ctx.strokeStyle = PALETTE.outline;
    ctx.lineWidth = 1.3;
    ctx.beginPath();
    ctx.arc(0, -59.5, 7.6, Math.PI, 0);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();

    // Helmet top highlight ridge
    ctx.fillStyle = PALETTE.helmetHighlight;
    ctx.beginPath();
    ctx.arc(-0.5, -60.5, 5.2, Math.PI * 1.15, Math.PI * 1.85);
    ctx.fill();

    // Helmet brim
    ctx.fillStyle = PALETTE.helmetShade;
    this._drawRoundedRect(ctx, -8, -60, 17.5, 2.6, 1);
    ctx.fill();
    ctx.stroke();

    // Helmet-mounted headlamp unit
    ctx.fillStyle = PALETTE.headlampBody;
    ctx.fillRect(4.5, -64, 4.5, 4);
    ctx.strokeRect(4.5, -64, 4.5, 4);

    ctx.fillStyle = PALETTE.headlampLens;
    ctx.fillRect(8.2, -63.4, 1.8, 2.8);
  }

  /**
   * Helper to trace a rounded rectangle path without allocating objects.
   * @param {CanvasRenderingContext2D} ctx
   * @param {number} x
   * @param {number} y
   * @param {number} w
   * @param {number} h
   * @param {number} r
   */
  _drawRoundedRect(ctx, x, y, w, h, r) {
    const radius = Math.min(r, w * 0.5, h * 0.5);
    ctx.beginPath();
    ctx.moveTo(x + radius, y);
    ctx.lineTo(x + w - radius, y);
    ctx.quadraticCurveTo(x + w, y, x + w, y + radius);
    ctx.lineTo(x + w, y + h - radius);
    ctx.quadraticCurveTo(x + w, y + h, x + w - radius, y + h);
    ctx.lineTo(x + radius, y + h);
    ctx.quadraticCurveTo(x, y + h, x, y + h - radius);
    ctx.lineTo(x, y + radius);
    ctx.quadraticCurveTo(x, y, x + radius, y);
    ctx.closePath();
  }
}

