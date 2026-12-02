/**
 * DYNAMO BOLOMETER - Industrial Flywheel Assembly Entity (Phase 11)
 * Static 2D heavy industrial flywheel assembly with machined outer/inner rims,
 * radial spokes, central hub & shaft, bearing housing, mounting brackets, and base.
 * Note: Flywheel physics and rotation are NOT implemented in Phase 11.
 */

const PALETTE = Object.freeze({
  outline: '#090d12',
  shadow: 'rgba(2, 5, 9, 0.55)',
  steelDark: '#17202b',
  steelMid: '#2c3b4d',
  steelLight: '#475b73',
  steelHighlight: '#748aa3',
  machinedRim: '#94a3b8',
  recessDark: '#0f161f',
  amberAccent: '#d97706',
  bolt: '#cbd5e1',
});

export class Flywheel {
  /**
   * @param {{
   *   x?: number,
   *   y?: number,
   *   outerRadius?: number,
   *   spokeCount?: number,
   *   floorY?: number,
   *   visible?: boolean
   * }} [options]
   */
  constructor(options = {}) {
    this.x = options.x ?? 895;
    this.y = options.y ?? 558;
    this.outerRadius = options.outerRadius ?? 72;
    this.spokeCount = options.spokeCount ?? 6;
    this.floorY = options.floorY ?? 648;
    this.visible = options.visible ?? true;

    this.width = this.outerRadius * 2 + 24;
    this.height = (this.floorY - (this.y - this.outerRadius));
    this._resources = null;
  }

  /**
   * Returns the center point of the flywheel assembly.
   * @returns {{ x: number, y: number }}
   */
  getPosition() {
    return { x: this.x, y: this.y };
  }

  /**
   * Returns the overall assembly dimensions and outer radius.
   * @returns {{ width: number, height: number, outerRadius: number }}
   */
  getDimensions() {
    return {
      width: this.width,
      height: this.height,
      outerRadius: this.outerRadius,
    };
  }

  /**
   * Returns the bounding box covering the wheel and its mounting pedestal.
   * @returns {{ x: number, y: number, width: number, height: number }}
   */
  getBounds() {
    return {
      x: this.x - this.width * 0.5,
      y: this.y - this.outerRadius,
      width: this.width,
      height: this.height,
    };
  }

  /**
   * Sets whether the flywheel assembly is rendered.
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
   * @returns {number}
   */
  getSpokeCount() {
    return this.spokeCount;
  }

  /**
   * Lazily caches metallic gradients to avoid per-frame allocations.
   * @param {CanvasRenderingContext2D} ctx
   */
  _ensureResources(ctx) {
    if (this._resources) {
      return;
    }

    const r = this.outerRadius;
    const rimGrad = ctx.createLinearGradient(-r, -r, r, r);
    rimGrad.addColorStop(0, '#647891');
    rimGrad.addColorStop(0.45, '#3b4d63');
    rimGrad.addColorStop(1, '#1d2836');

    const hubGrad = ctx.createRadialGradient(-4, -4, 2, 0, 0, 22);
    hubGrad.addColorStop(0, '#94a3b8');
    hubGrad.addColorStop(0.55, '#475b73');
    hubGrad.addColorStop(1, '#1e2936');

    const pedestalGrad = ctx.createLinearGradient(0, 0, 0, this.floorY - this.y);
    pedestalGrad.addColorStop(0, '#334457');
    pedestalGrad.addColorStop(1, '#17202b');

    this._resources = {
      rimGrad,
      hubGrad,
      pedestalGrad,
    };
  }

  /**
   * Renders the static flywheel assembly in 1280x720 logical coordinates.
   * @param {CanvasRenderingContext2D} ctx
   */
  render(ctx) {
    if (!this.visible) {
      return;
    }

    this._ensureResources(ctx);

    ctx.save();
    ctx.translate(this.x, this.y);

    this._drawBackMountingFrame(ctx);
    this._drawWheelRecess(ctx);
    this._drawRadialSpokes(ctx);
    this._drawOuterAndInnerRims(ctx);
    this._drawCentralHubAndShaft(ctx);
    this._drawBearingSupportPedestal(ctx);

    ctx.restore();
  }

  _drawBackMountingFrame(ctx) {
    const baseOffsetY = this.floorY - this.y;

    // Floor contact shadow under pedestal
    ctx.fillStyle = PALETTE.shadow;
    ctx.beginPath();
    ctx.ellipse(0, baseOffsetY, 58, 5, 0, 0, Math.PI * 2);
    ctx.fill();

    // Rear structural mounting frame behind the wheel
    ctx.fillStyle = PALETTE.steelDark;
    ctx.strokeStyle = PALETTE.outline;
    ctx.lineWidth = 1.5;
    ctx.fillRect(-44, 10, 88, baseOffsetY - 10);
    ctx.strokeRect(-44, 10, 88, baseOffsetY - 10);
  }

  _drawWheelRecess(ctx) {
    const r = this.outerRadius;
    ctx.fillStyle = PALETTE.recessDark;
    ctx.beginPath();
    ctx.arc(0, 0, r - 12, 0, Math.PI * 2);
    ctx.fill();
  }

  _drawRadialSpokes(ctx) {
    const innerR = 18;
    const outerR = this.outerRadius - 14;
    const count = this.spokeCount;

    for (let i = 0; i < count; i += 1) {
      const angle = (i * Math.PI * 2) / count;
      ctx.save();
      ctx.rotate(angle);

      // Tapered industrial spoke
      ctx.fillStyle = PALETTE.steelMid;
      ctx.strokeStyle = PALETTE.outline;
      ctx.lineWidth = 1.4;
      ctx.beginPath();
      ctx.moveTo(innerR, -6.5);
      ctx.lineTo(outerR, -4.5);
      ctx.lineTo(outerR, 4.5);
      ctx.lineTo(innerR, 6.5);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();

      // Center machined rib on spoke
      ctx.fillStyle = PALETTE.steelLight;
      ctx.fillRect(innerR + 4, -1.5, outerR - innerR - 8, 3);

      ctx.restore();
    }
  }

  _drawOuterAndInnerRims(ctx) {
    const r = this.outerRadius;
    const innerRimR = r - 14;
    const structRingR = r - 21;

    // Outer heavy steel rim ring (donut via evenodd)
    ctx.fillStyle = this._resources.rimGrad;
    ctx.strokeStyle = PALETTE.outline;
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.arc(0, 0, r, 0, Math.PI * 2);
    ctx.arc(0, 0, innerRimR, 0, Math.PI * 2, true);
    ctx.fill('evenodd');

    // Outer & inner rim outlines
    ctx.beginPath();
    ctx.arc(0, 0, r, 0, Math.PI * 2);
    ctx.stroke();

    ctx.beginPath();
    ctx.arc(0, 0, innerRimR, 0, Math.PI * 2);
    ctx.stroke();

    // Machined outer bevel highlight
    ctx.strokeStyle = PALETTE.machinedRim;
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    ctx.arc(0, 0, r - 2.5, Math.PI * 0.85, Math.PI * 1.75);
    ctx.stroke();

    // Inner structural ring
    ctx.strokeStyle = PALETTE.steelLight;
    ctx.lineWidth = 2.5;
    ctx.beginPath();
    ctx.arc(0, 0, structRingR, 0, Math.PI * 2);
    ctx.stroke();

    // Perimeter fastening bolts around outer rim
    const boltRadius = r - 7;
    ctx.fillStyle = PALETTE.bolt;
    for (let i = 0; i < 12; i += 1) {
      const angle = (i * Math.PI * 2) / 12;
      ctx.beginPath();
      ctx.arc(Math.cos(angle) * boltRadius, Math.sin(angle) * boltRadius, 2, 0, Math.PI * 2);
      ctx.fill();
    }
  }

  _drawCentralHubAndShaft(ctx) {
    // Central hub body
    ctx.fillStyle = this._resources.hubGrad;
    ctx.strokeStyle = PALETTE.outline;
    ctx.lineWidth = 1.6;
    ctx.beginPath();
    ctx.arc(0, 0, 21, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();

    // Hub flange bolts
    ctx.fillStyle = PALETTE.bolt;
    for (let i = 0; i < 6; i += 1) {
      const angle = (i * Math.PI * 2) / 6;
      ctx.beginPath();
      ctx.arc(Math.cos(angle) * 14.5, Math.sin(angle) * 14.5, 1.8, 0, Math.PI * 2);
      ctx.fill();
    }

    // Central drive shaft & keyway
    ctx.fillStyle = PALETTE.steelDark;
    ctx.beginPath();
    ctx.arc(0, 0, 8.5, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = PALETTE.steelHighlight;
    ctx.lineWidth = 1.5;
    ctx.stroke();

    // Static shaft keyway notch
    ctx.fillStyle = PALETTE.amberAccent;
    ctx.fillRect(-1.5, -8, 3, 4);
  }

  _drawBearingSupportPedestal(ctx) {
    const baseOffsetY = this.floorY - this.y;

    // A-frame supporting pedestal from bearing housing down to floor
    ctx.fillStyle = this._resources.pedestalGrad;
    ctx.strokeStyle = PALETTE.outline;
    ctx.lineWidth = 1.6;
    ctx.beginPath();
    ctx.moveTo(-18, 12);
    ctx.lineTo(18, 12);
    ctx.lineTo(36, baseOffsetY - 12);
    ctx.lineTo(-36, baseOffsetY - 12);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();

    // Center support web rib
    ctx.fillStyle = PALETTE.steelHighlight;
    ctx.fillRect(-3, 22, 6, baseOffsetY - 38);

    // Split pillow-block bearing housing cap over hub lower/center bracket
    ctx.fillStyle = PALETTE.steelMid;
    ctx.fillRect(-20, 8, 40, 14);
    ctx.strokeRect(-20, 8, 40, 14);

    // Bearing cap bolts
    ctx.fillStyle = PALETTE.bolt;
    ctx.beginPath();
    ctx.arc(-14, 15, 2, 0, Math.PI * 2);
    ctx.arc(14, 15, 2, 0, Math.PI * 2);
    ctx.fill();

    // Heavy floor mounting base plate & anchor bolts
    ctx.fillStyle = PALETTE.steelLight;
    ctx.fillRect(-48, baseOffsetY - 12, 96, 12);
    ctx.strokeRect(-48, baseOffsetY - 12, 96, 12);

    ctx.fillStyle = PALETTE.bolt;
    for (const bx of [-40, -24, 24, 40]) {
      ctx.beginPath();
      ctx.arc(bx, baseOffsetY - 6, 2, 0, Math.PI * 2);
      ctx.fill();
    }
  }
}

