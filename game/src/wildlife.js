/**
 * Wildlife AI module for Emberfall Vale.
 * Implements predatory grey wolf behavior: prowling, stalking in darkness,
 * fleeing from lit campfires and torches, lunging attacks, and pack coordination.
 */

import { playWolfGrowl } from './audio.js';

export class Wolf {
  /**
   * @param {number} x
   * @param {number} y
   */
  constructor(x, y) {
    this.x = x;
    this.y = y;
    this.vx = 0;
    this.vy = 0;
    this.speed = 115;
    this.sprintSpeed = 205;
    this.health = 35;
    this.maxHealth = 35;
    this.radius = 15;

    // AI States: 'prowl', 'stalk', 'attack', 'flee'
    this.state = 'prowl';
    this.prowlTargetX = x;
    this.prowlTargetY = y;
    this.prowlTimer = 0;
    this.growlTimer = Math.random() * 5 + 3;
    this.attackCooldown = 0;
    this.hurtTimer = 0;
    this.facingAngle = 0;
  }

  /**
   * Updates wolf AI state, movement, and interactions.
   * @param {number} dt seconds
   * @param {import('./player.js').Player} player
   * @param {Array<{ x: number, y: number, radius: number }>} lightSources
   * @param {number} darknessLevel
   */
  update(dt, player, lightSources, darknessLevel) {
    if (this.attackCooldown > 0) this.attackCooldown -= dt;
    if (this.hurtTimer > 0) this.hurtTimer -= dt;
    if (this.growlTimer > 0) {
      this.growlTimer -= dt;
      if (this.growlTimer <= 0 && this.state !== 'flee' && darknessLevel > 0.5) {
        playWolfGrowl();
        this.growlTimer = 8 + Math.random() * 8;
      }
    }

    const distToPlayer = Math.hypot(player.x - this.x, player.y - this.y);

    // Check if wolf is inside or too close to any fire/torch light source
    let repellingLight = null;
    let minLightDist = Infinity;
    for (const light of lightSources) {
      const d = Math.hypot(light.x - this.x, light.y - this.y);
      if (d < light.radius + 20 && d < minLightDist) {
        minLightDist = d;
        repellingLight = light;
      }
    }

    // Determine state
    if (repellingLight) {
      // Lit campfire or brandished torch scares the wolf away!
      this.state = 'flee';
      const fleeDx = this.x - repellingLight.x;
      const fleeDy = this.y - repellingLight.y;
      const fleeDist = Math.hypot(fleeDx, fleeDy) || 1;
      this.vx = (fleeDx / fleeDist) * this.sprintSpeed;
      this.vy = (fleeDy / fleeDist) * this.sprintSpeed;
    } else if (darknessLevel > 0.45 && distToPlayer < 380) {
      // In twilight/night and player is within hunting range
      if (distToPlayer < 90 && this.attackCooldown <= 0) {
        this.state = 'attack';
        const lungeDx = player.x - this.x;
        const lungeDy = player.y - this.y;
        const lungeDist = Math.hypot(lungeDx, lungeDy) || 1;
        this.vx = (lungeDx / lungeDist) * this.sprintSpeed;
        this.vy = (lungeDy / lungeDist) * this.sprintSpeed;

        // Check if strike connects with player
        if (distToPlayer < (this.radius + player.radius + 4)) {
          player.takeDamage(18, this.x, this.y);
          this.attackCooldown = 1.6;
          // Leap back after biting
          this.vx = -this.vx * 0.8;
          this.vy = -this.vy * 0.8;
        }
      } else {
        // Stalk player from shadows
        this.state = 'stalk';
        const stalkDx = player.x - this.x;
        const stalkDy = player.y - this.y;
        const stalkDist = Math.hypot(stalkDx, stalkDy) || 1;

        // Circle at edge of vision
        const desiredDist = 120;
        let speedMult = 1.0;
        if (stalkDist > desiredDist) {
          speedMult = 1.1;
        } else if (stalkDist < desiredDist - 20) {
          speedMult = -0.6;
        }

        // Tangential circling component
        const perpX = -stalkDy / stalkDist;
        const perpY = stalkDx / stalkDist;
        const forwardX = stalkDx / stalkDist;
        const forwardY = stalkDy / stalkDist;

        this.vx = (forwardX * speedMult + perpX * 0.8) * this.speed;
        this.vy = (forwardY * speedMult + perpY * 0.8) * this.speed;
      }
    } else {
      // Prowl peacefully through the valley
      this.state = 'prowl';
      this.prowlTimer -= dt;
      if (this.prowlTimer <= 0) {
        this.prowlTargetX = this.x + (Math.random() - 0.5) * 300;
        this.prowlTargetY = this.y + (Math.random() - 0.5) * 300;
        this.prowlTimer = 3 + Math.random() * 4;
      }

      const dx = this.prowlTargetX - this.x;
      const dy = this.prowlTargetY - this.y;
      const d = Math.hypot(dx, dy) || 1;
      if (d > 10) {
        this.vx = (dx / d) * (this.speed * 0.45);
        this.vy = (dy / d) * (this.speed * 0.45);
      } else {
        this.vx = 0;
        this.vy = 0;
      }
    }

    // Apply movement
    this.x += this.vx * dt;
    this.y += this.vy * dt;

    if (Math.hypot(this.vx, this.vy) > 5) {
      this.facingAngle = Math.atan2(this.vy, this.vx);
    }
  }

  /**
   * Wolf takes damage from player axe swing.
   * @param {number} amount
   * @param {number} sourceX
   * @param {number} sourceY
   */
  takeDamage(amount, sourceX, sourceY) {
    this.health -= amount;
    this.hurtTimer = 0.3;
    const dx = this.x - sourceX;
    const dy = this.y - sourceY;
    const d = Math.hypot(dx, dy) || 1;
    this.vx = (dx / d) * 220;
    this.vy = (dy / d) * 220;
  }
}

export class WildlifeManager {
  /**
   * @param {import('./world.js').GameWorld} world
   */
  constructor(world) {
    this.world = world;
    this.wolves = [];
    this.spawnTimer = 0;
    this.initPacks();
  }

  /**
   * Initializes initial wolf packs across the valley.
   */
  initPacks() {
    // Spawn 3 initial wolves at distances away from spawn
    const spawnPositions = [
      { x: 500, y: 400 },
      { x: 1900, y: 550 },
      { x: 1800, y: 1400 },
    ];
    for (const pos of spawnPositions) {
      this.wolves.push(new Wolf(pos.x, pos.y));
    }
  }

  /**
   * Updates all wolves and spawns night reinforcements.
   * @param {number} dt seconds
   * @param {import('./player.js').Player} player
   */
  update(dt, player) {
    const darkness = this.world.getDarknessLevel();
    const lightSources = this.world.getLightSources();

    const torch = player.getTorchLight();
    if (torch) {
      lightSources.push(torch);
    }

    // Spawn wolves at night if pack count is low
    if (darkness > 0.6) {
      this.spawnTimer += dt;
      if (this.spawnTimer > 18 && this.wolves.length < 5) {
        this.spawnTimer = 0;
        const angle = Math.random() * Math.PI * 2;
        const spawnX = player.x + Math.cos(angle) * 600;
        const spawnY = player.y + Math.sin(angle) * 600;
        this.wolves.push(new Wolf(spawnX, spawnY));
      }
    }

    // Update wolves and remove dead ones
    for (let i = this.wolves.length - 1; i >= 0; i--) {
      const wolf = this.wolves[i];
      wolf.update(dt, player, lightSources, darkness);
      if (wolf.health <= 0) {
        this.wolves.splice(i, 1);
      }
    }
  }
}
