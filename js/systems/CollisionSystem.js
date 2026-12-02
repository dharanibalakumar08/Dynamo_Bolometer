/**
 * DYNAMO BOLOMETER - 2D Sprite Collision System (Phase 10)
 * Provides AABB overlap detection, static and entity collider registration,
 * layer/mask filtering, and jitter-free collision resolution independent of rendering.
 */

const LOG_PREFIX = '[DYNAMO BOLOMETER]';
const EPSILON = 1e-6;

export class CollisionSystem {
  constructor() {
    this._staticColliders = new Map();
    this._entities = new Map();
  }

  /**
   * Validates that an AABB rectangle has finite coordinates and positive dimensions.
   * @param {{ x: number, y: number, width: number, height: number } | null | undefined} bounds
   * @returns {boolean}
   */
  static isValidBounds(bounds) {
    return Boolean(
      bounds &&
      typeof bounds === 'object' &&
      Number.isFinite(bounds.x) &&
      Number.isFinite(bounds.y) &&
      Number.isFinite(bounds.width) &&
      Number.isFinite(bounds.height) &&
      bounds.width > 0 &&
      bounds.height > 0
    );
  }

  /**
   * Computes an entity's AABB from getBounds() or bottom-center foot anchor + dimensions.
   * Returns null for missing, invalid, or zero-sized bounds.
   * @param {object} entity
   * @returns {{ x: number, y: number, width: number, height: number } | null}
   */
  static computeEntityBounds(entity) {
    if (!entity || typeof entity !== 'object') {
      return null;
    }

    if (typeof entity.getBounds === 'function') {
      const customBounds = entity.getBounds();
      return CollisionSystem.isValidBounds(customBounds) ? { ...customBounds } : null;
    }

    if (typeof entity.getPosition !== 'function' || typeof entity.getDimensions !== 'function') {
      return null;
    }

    const pos = entity.getPosition();
    const dims = entity.getDimensions();
    if (!pos || !dims || !Number.isFinite(pos.x) || !Number.isFinite(pos.y)) {
      return null;
    }

    const bounds = {
      x: pos.x - dims.width * 0.5,
      y: pos.y - dims.height,
      width: dims.width,
      height: dims.height,
    };

    return CollisionSystem.isValidBounds(bounds) ? bounds : null;
  }

  /**
   * Tests overlap between two AABB rectangles and returns overlap/separation details or null.
   * @param {{ x: number, y: number, width: number, height: number }} a
   * @param {{ x: number, y: number, width: number, height: number }} b
   * @returns {{
   *   overlapX: number,
   *   overlapY: number,
   *   axis: 'x' | 'y',
   *   normalX: number,
   *   normalY: number,
   *   penetration: number
   * } | null}
   */
  static checkAABBOverlap(a, b) {
    if (!CollisionSystem.isValidBounds(a) || !CollisionSystem.isValidBounds(b)) {
      return null;
    }

    const aRight = a.x + a.width;
    const aBottom = a.y + a.height;
    const bRight = b.x + b.width;
    const bBottom = b.y + b.height;

    const overlapX = Math.min(aRight, bRight) - Math.max(a.x, b.x);
    const overlapY = Math.min(aBottom, bBottom) - Math.max(a.y, b.y);

    if (overlapX <= EPSILON || overlapY <= EPSILON) {
      return null;
    }

    const aCenterX = a.x + a.width * 0.5;
    const bCenterX = b.x + b.width * 0.5;
    const aCenterY = a.y + a.height * 0.5;
    const bCenterY = b.y + b.height * 0.5;

    if (overlapX <= overlapY) {
      const normalX = aCenterX < bCenterX ? -1 : 1;
      return {
        overlapX,
        overlapY,
        axis: 'x',
        normalX,
        normalY: 0,
        penetration: overlapX,
      };
    }

    const normalY = aCenterY < bCenterY ? -1 : 1;
    return {
      overlapX,
      overlapY,
      axis: 'y',
      normalX: 0,
      normalY,
      penetration: overlapY,
    };
  }

  /**
   * Checks whether two colliders should interact according to layer and mask filters.
   * @param {{ id: string, layer: string, mask: string[] }} itemA
   * @param {{ id: string, layer: string, mask: string[] }} itemB
   * @returns {boolean}
   */
  static canCollide(itemA, itemB) {
    if (!itemA || !itemB || itemA.id === itemB.id) {
      return false;
    }

    const aAcceptsB = itemA.mask.includes('*') || itemA.mask.includes(itemB.layer);
    const bAcceptsA = itemB.mask.includes('*') || itemB.mask.includes(itemA.layer);
    return aAcceptsB && bAcceptsA;
  }

  /**
   * Registers a static rectangular collider. Safely rejects invalid or zero-sized bounds.
   * @param {{
   *   id: string,
   *   x: number,
   *   y: number,
   *   width: number,
   *   height: number,
   *   layer?: string,
   *   mask?: string[],
   *   solid?: boolean
   * }} collider
   * @returns {boolean}
   */
  registerStatic(collider) {
    if (!collider || typeof collider.id !== 'string' || !collider.id.trim()) {
      console.warn(`${LOG_PREFIX} CollisionSystem: Ignored static collider with missing id.`);
      return false;
    }

    if (!CollisionSystem.isValidBounds(collider)) {
      console.warn(`${LOG_PREFIX} CollisionSystem: Ignored static collider "${collider.id}" with invalid bounds.`);
      return false;
    }

    this._staticColliders.set(collider.id, {
      id: collider.id,
      x: collider.x,
      y: collider.y,
      width: collider.width,
      height: collider.height,
      layer: typeof collider.layer === 'string' ? collider.layer : 'environment',
      mask: Array.isArray(collider.mask) ? [...collider.mask] : ['*'],
      solid: collider.solid !== false,
    });
    return true;
  }

  /**
   * Removes a static collider by ID.
   * @param {string} id
   * @returns {boolean}
   */
  removeStatic(id) {
    return this._staticColliders.delete(id);
  }

  /**
   * Returns all registered static colliders.
   * @returns {Array<object>}
   */
  getStaticColliders() {
    return Array.from(this._staticColliders.values());
  }

  /**
   * Registers a dynamic entity for collision detection and resolution.
   * @param {string} id
   * @param {object} entity
   * @param {{ layer?: string, mask?: string[], solid?: boolean }} [options]
   * @returns {boolean}
   */
  registerEntity(id, entity, options = {}) {
    if (typeof id !== 'string' || !id.trim() || !entity) {
      console.warn(`${LOG_PREFIX} CollisionSystem: Invalid entity registration.`);
      return false;
    }

    this._entities.set(id, {
      id,
      entity,
      layer: typeof options.layer === 'string' ? options.layer : 'actor',
      mask: Array.isArray(options.mask) ? [...options.mask] : ['*'],
      solid: options.solid !== false,
    });
    return true;
  }

  /**
   * Removes a registered entity by ID.
   * @param {string} id
   * @returns {boolean}
   */
  removeEntity(id) {
    return this._entities.delete(id);
  }

  /**
   * Checks all collisions involving the specified registered entity.
   * @param {string} entityId
   * @returns {Array<{
   *   aId: string,
   *   bId: string,
   *   aLayer: string,
   *   bLayer: string,
   *   boundsA: object,
   *   boundsB: object,
   *   overlap: object,
   *   isStatic: boolean
   * }>}
   */
  checkCollisions(entityId) {
    const entry = this._entities.get(entityId);
    if (!entry) {
      return [];
    }

    const boundsA = CollisionSystem.computeEntityBounds(entry.entity);
    if (!boundsA) {
      return [];
    }

    const results = [];

    for (const staticCol of this._staticColliders.values()) {
      if (!CollisionSystem.canCollide(entry, staticCol)) {
        continue;
      }
      const overlap = CollisionSystem.checkAABBOverlap(boundsA, staticCol);
      if (overlap) {
        results.push({
          aId: entry.id,
          bId: staticCol.id,
          aLayer: entry.layer,
          bLayer: staticCol.layer,
          boundsA,
          boundsB: staticCol,
          overlap,
          isStatic: true,
        });
      }
    }

    for (const other of this._entities.values()) {
      if (!CollisionSystem.canCollide(entry, other)) {
        continue;
      }
      const boundsB = CollisionSystem.computeEntityBounds(other.entity);
      if (!boundsB) {
        continue;
      }
      const overlap = CollisionSystem.checkAABBOverlap(boundsA, boundsB);
      if (overlap) {
        results.push({
          aId: entry.id,
          bId: other.id,
          aLayer: entry.layer,
          bLayer: other.layer,
          boundsA,
          boundsB,
          overlap,
          isStatic: false,
        });
      }
    }

    return results;
  }

  /**
   * Resolves overlaps between a registered entity and solid static environment colliders.
   * Preserves bottom-center foot anchor and avoids vertical jitter when grounded on Phase 09 surfaces.
   * @param {string} entityId
   * @param {object | null} [physicsSystem=null]
   * @returns {Array<object>} Resolved collision records.
   */
  resolveEntityStaticCollisions(entityId, physicsSystem = null) {
    const entry = this._entities.get(entityId);
    if (!entry || !entry.solid) {
      return [];
    }

    const resolved = [];

    for (const staticCol of this._staticColliders.values()) {
      if (!staticCol.solid || !CollisionSystem.canCollide(entry, staticCol)) {
        continue;
      }

      const boundsA = CollisionSystem.computeEntityBounds(entry.entity);
      if (!boundsA) {
        break;
      }

      const overlap = CollisionSystem.checkAABBOverlap(boundsA, staticCol);
      if (!overlap) {
        continue;
      }

      const pos = entry.entity.getPosition();
      let nextX = pos.x;
      let nextY = pos.y;

      if (overlap.axis === 'x') {
        nextX += overlap.normalX * overlap.penetration;
        if (physicsSystem && typeof physicsSystem.vx === 'number') {
          if ((overlap.normalX > 0 && physicsSystem.vx < 0) || (overlap.normalX < 0 && physicsSystem.vx > 0)) {
            physicsSystem.vx = 0;
          }
        }
      } else {
        nextY += overlap.normalY * overlap.penetration;
        if (physicsSystem && typeof physicsSystem.vy === 'number') {
          if ((overlap.normalY > 0 && physicsSystem.vy < 0) || (overlap.normalY < 0 && physicsSystem.vy > 0)) {
            physicsSystem.vy = 0;
          }
        }
      }

      entry.entity.setPosition(nextX, nextY);
      resolved.push({
        entityId: entry.id,
        colliderId: staticCol.id,
        overlap,
      });
    }

    return resolved;
  }

  /**
   * Clears all static colliders and registered entities.
   */
  clear() {
    this._staticColliders.clear();
    this._entities.clear();
  }
}

