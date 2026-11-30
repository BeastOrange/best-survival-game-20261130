/**
 * Gathering system for Emberfall Vale.
 * Manages harvestable environmental resources (pines, rocks, berry bushes, fiber reeds),
 * harvest progress rings, drops, and floating reward notifications.
 */

import { playChopSound, playPickupSound } from './audio.js';
import { MAP_COLS, MAP_ROWS, TILE_SIZE, createRng } from './world.js';

export class ResourceNode {
  /**
   * @param {string} type 'pine' | 'rock' | 'berry_bush' | 'fiber_reed'
   * @param {number} x
   * @param {number} y
   */
  constructor(type, x, y) {
    this.type = type;
    this.x = x;
    this.y = y;
    this.radius = type === 'pine' ? 22 : type === 'rock' ? 18 : 16;
    this.maxHealth = type === 'pine' ? 3 : type === 'rock' ? 3 : 1;
    this.health = this.maxHealth;
    this.harvestProgress = 0; // 0.0 to 1.0
    this.requiredTime = type === 'pine' ? 1.1 : type === 'rock' ? 1.2 : 0.6; // seconds
    this.isDepleted = false;
    this.respawnTimer = 0;
  }
}

export class FloatingText {
  /**
   * @param {string} text
   * @param {number} x
   * @param {number} y
   * @param {string} color
   */
  constructor(text, x, y, color = '#ffdf6d') {
    this.text = text;
    this.x = x;
    this.y = y;
    this.vy = -35;
    this.alpha = 1.0;
    this.color = color;
    this.life = 1.2;
    this.maxLife = 1.2;
  }

  update(dt) {
    this.life -= dt;
    this.y += this.vy * dt;
    this.alpha = Math.max(0, this.life / this.maxLife);
    return this.life > 0;
  }
}

export class GatherManager {
  /**
   * @param {import('./world.js').GameWorld} world
   */
  constructor(world) {
    this.world = world;
    this.nodes = [];
    this.floatingTexts = [];
    this.activeHarvestNode = null;
    this.harvestTimer = 0;
    this.seed = world.seed;

    this.spawnInitialResources();
  }

  /**
   * Generates resource nodes across the map based on terrain and seeded distribution.
   */
  spawnInitialResources() {
    const rng = createRng(this.seed + 999);

    for (let r = 2; r < MAP_ROWS - 2; r += 2) {
      for (let c = 2; c < MAP_COLS - 2; c += 2) {
        if (this.world.isWater(c, r)) continue;

        const tileX = c * TILE_SIZE + TILE_SIZE / 2 + (rng() - 0.5) * 20;
        const tileY = r * TILE_SIZE + TILE_SIZE / 2 + (rng() - 0.5) * 20;

        const n = rng();
        // Check proximity to stream
        let nearStream = false;
        if (this.world.streamPoints[r]) {
          const streamCol = this.world.streamPoints[r].col;
          if (Math.abs(c - streamCol) < 5) nearStream = true;
        }

        if (nearStream && n < 0.45) {
          // Fiber reeds grow near water
          this.nodes.push(new ResourceNode('fiber_reed', tileX, tileY));
        } else if (nearStream && n < 0.70) {
          // Lush berry bushes near water
          this.nodes.push(new ResourceNode('berry_bush', tileX, tileY));
        } else if (n < 0.28) {
          // Tall pine trees
          this.nodes.push(new ResourceNode('pine', tileX, tileY));
        } else if (n < 0.40) {
          // Stone rocks
          this.nodes.push(new ResourceNode('rock', tileX, tileY));
        } else if (n < 0.48) {
          // Forest berry bushes
          this.nodes.push(new ResourceNode('berry_bush', tileX, tileY));
        }
      }
    }
  }

  /**
   * Finds the closest resource node to a point within interaction reach.
   * @param {number} x
   * @param {number} y
   * @param {number} maxDist
   * @returns {ResourceNode|null}
   */
  getNearbyNode(x, y, maxDist = 58) {
    let nearest = null;
    let minDist = maxDist;
    for (const node of this.nodes) {
      if (node.isDepleted) continue;
      const d = Math.hypot(node.x - x, node.y - y);
      if (d < minDist) {
        minDist = d;
        nearest = node;
      }
    }
    return nearest;
  }

  /**
   * Updates harvesting progress when player holds interact key near a node.
   * @param {number} dt
   * @param {import('./player.js').Player} player
   * @param {boolean} isInteracting
   * @param {import('./crafting.js').Inventory} inventory
   */
  update(dt, player, isInteracting, inventory) {
    // Update floating texts
    for (let i = this.floatingTexts.length - 1; i >= 0; i--) {
      if (!this.floatingTexts[i].update(dt)) {
        this.floatingTexts.splice(i, 1);
      }
    }

    // Update node respawns
    for (const node of this.nodes) {
      if (node.isDepleted) {
        node.respawnTimer -= dt;
        if (node.respawnTimer <= 0) {
          node.isDepleted = false;
          node.health = node.maxHealth;
          node.harvestProgress = 0;
        }
      }
    }

    const nearbyNode = this.getNearbyNode(player.x, player.y);

    if (isInteracting && nearbyNode) {
      if (this.activeHarvestNode !== nearbyNode) {
        this.activeHarvestNode = nearbyNode;
        this.harvestTimer = 0;
      }

      this.harvestTimer += dt;
      nearbyNode.harvestProgress = Math.min(1.0, this.harvestTimer / nearbyNode.requiredTime);

      // Play periodic chop sound while harvesting
      if (Math.floor(this.harvestTimer * 4) !== Math.floor((this.harvestTimer - dt) * 4)) {
        playChopSound();
        player.swingAxe();
      }

      // Check if harvest completed
      if (nearbyNode.harvestProgress >= 1.0) {
        this.completeHarvest(nearbyNode, inventory, player);
        this.harvestTimer = 0;
        this.activeHarvestNode = null;
      }
    } else {
      if (this.activeHarvestNode) {
        this.activeHarvestNode.harvestProgress = 0;
        this.activeHarvestNode = null;
      }
      this.harvestTimer = 0;
    }
  }

  /**
   * Completes node harvest, awards items, and spawns floating notification.
   * @param {ResourceNode} node
   * @param {import('./crafting.js').Inventory} inventory
   * @param {import('./player.js').Player} player
   */
  completeHarvest(node, inventory, player) {
    playPickupSound();

    let itemName = '';
    let count = 1;
    let label = '';
    let textColor = '#ffdf6d';

    if (node.type === 'pine') {
      itemName = 'wood';
      count = 2;
      label = '+2 Wood';
      textColor = '#e2ba78';
    } else if (node.type === 'rock') {
      itemName = 'stone';
      count = 2;
      label = '+2 Stone';
      textColor = '#b4bcc4';
    } else if (node.type === 'berry_bush') {
      itemName = 'berries';
      count = 3;
      label = '+3 Berries';
      textColor = '#f87171';
    } else if (node.type === 'fiber_reed') {
      itemName = 'fiber';
      count = 2;
      label = '+2 Fiber';
      textColor = '#86efac';
    }

    inventory.addItem(itemName, count);
    this.floatingTexts.push(new FloatingText(label, node.x, node.y - 25, textColor));

    node.health -= 1;
    if (node.health <= 0) {
      node.isDepleted = true;
      node.respawnTimer = 60; // 60s respawn
    }
    node.harvestProgress = 0;
  }
}
