/**
 * Player character entity for Emberfall Vale.
 * Handles movement, health, hunger, stamina, equipment, and combat feedback.
 */

import { WORLD_WIDTH, WORLD_HEIGHT } from './world.js';
import { playEatSound, playBiteSound } from './audio.js';

export class Player {
  /**
   * @param {number} x
   * @param {number} y
   */
  constructor(x = WORLD_WIDTH / 2, y = WORLD_HEIGHT / 2) {
    this.x = x;
    this.y = y;
    this.radius = 16;
    this.speed = 150; // pixels per second
    this.sprintMultiplier = 1.45;

    // Core Vitals
    this.health = 100;
    this.maxHealth = 100;
    this.hunger = 100;
    this.maxHunger = 100;
    this.stamina = 100;
    this.maxStamina = 100;

    // Visuals & Animation
    this.facing = 'down'; // 'up', 'down', 'left', 'right'
    this.walkAnimTimer = 0;
    this.isMoving = false;
    this.swingTimer = 0; // For axe swing animation
    this.swingDuration = 0.22; // seconds
    this.hurtFlashTimer = 0; // Red flash timer
    this.knockbackVx = 0;
    this.knockbackVy = 0;

    // Equipment state
    this.hasTorchEquipped = false;
    this.torchFuel = 120; // seconds of light
    this.isNearWarmth = false; // Near lit campfire or lean-to shelter
  }

  /**
   * Updates player position, vitals, stamina, and combat states.
   * @param {number} dt seconds
   * @param {{ x: number, y: number }} moveDir
   * @param {boolean} isNight
   * @param {boolean} nearWarmth
   */
  update(dt, moveDir, isNight, nearWarmth = false) {
    this.isNearWarmth = nearWarmth;

    // Decay knockback velocity
    if (Math.abs(this.knockbackVx) > 1 || Math.abs(this.knockbackVy) > 1) {
      this.x += this.knockbackVx * dt;
      this.y += this.knockbackVy * dt;
      this.knockbackVx *= Math.exp(-10 * dt);
      this.knockbackVy *= Math.exp(-10 * dt);
    }

    // Process player movement
    this.isMoving = moveDir.x !== 0 || moveDir.y !== 0;
    if (this.isMoving) {
      let currentSpeed = this.speed;

      this.x += moveDir.x * currentSpeed * dt;
      this.y += moveDir.y * currentSpeed * dt;

      // Update facing direction
      if (Math.abs(moveDir.x) > Math.abs(moveDir.y)) {
        this.facing = moveDir.x > 0 ? 'right' : 'left';
      } else {
        this.facing = moveDir.y > 0 ? 'down' : 'up';
      }

      this.walkAnimTimer += dt * 8;
    } else {
      this.walkAnimTimer = 0;
    }

    // Constrain within world boundaries
    this.x = Math.max(30, Math.min(WORLD_WIDTH - 30, this.x));
    this.y = Math.max(30, Math.min(WORLD_HEIGHT - 30, this.y));

    // Update swing animation
    if (this.swingTimer > 0) {
      this.swingTimer -= dt;
    }

    // Update hurt flash
    if (this.hurtFlashTimer > 0) {
      this.hurtFlashTimer -= dt;
    }

    // Hunger drain mechanics:
    // Base daytime drain: 0.35/s. Night cold increases drain to 0.85/s.
    // Proximity to lit campfire or lean-to shelter mitigates cold by 50% (0.42/s)!
    let hungerDrainRate = 0.35;
    if (isNight) {
      hungerDrainRate = nearWarmth ? 0.42 : 0.85;
    }
    this.hunger = Math.max(0, this.hunger - hungerDrainRate * dt);

    // Starvation damage
    if (this.hunger <= 0) {
      this.health = Math.max(0, this.health - 2.8 * dt);
    } else if (this.hunger > 80 && this.health < this.maxHealth) {
      // Natural health regeneration when well fed and warm
      const regenRate = nearWarmth ? 1.8 : 1.2;
      this.health = Math.min(this.maxHealth, this.health + regenRate * dt);
    }

    // Stamina recovery
    if (this.stamina < this.maxStamina) {
      this.stamina = Math.min(this.maxStamina, this.stamina + 22 * dt);
    }

    // Torch fuel consumption
    if (this.hasTorchEquipped && this.torchFuel > 0) {
      this.torchFuel -= dt;
      if (this.torchFuel <= 0) {
        this.hasTorchEquipped = false;
      }
    }
  }

  /**
   * Starts axe swing animation and consumes stamina.
   * @returns {boolean} whether swing was performed
   */
  swingAxe() {
    if (this.swingTimer > 0) return false;
    this.swingTimer = this.swingDuration;
    this.stamina = Math.max(0, this.stamina - 6);
    return true;
  }

  /**
   * Applies damage, red flash, and knockback to player from wolf attack.
   * @param {number} amount
   * @param {number} sourceX
   * @param {number} sourceY
   */
  takeDamage(amount, sourceX, sourceY) {
    this.health = Math.max(0, this.health - amount);
    this.hurtFlashTimer = 0.45;
    playBiteSound();

    // Calculate knockback direction away from attacker
    const dx = this.x - sourceX;
    const dy = this.y - sourceY;
    const dist = Math.hypot(dx, dy) || 1;
    const knockbackForce = 220;
    this.knockbackVx = (dx / dist) * knockbackForce;
    this.knockbackVy = (dy / dist) * knockbackForce;
  }

  /**
   * Consumes food item to restore hunger and health.
   * @param {'raw_berries'|'cooked_food'} foodType
   * @returns {boolean}
   */
  eatFood(foodType) {
    if (this.hunger >= this.maxHunger && this.health >= this.maxHealth) return false;

    if (foodType === 'raw_berries') {
      this.hunger = Math.min(this.maxHunger, this.hunger + 10);
      playEatSound();
      return true;
    } else if (foodType === 'cooked_food') {
      this.hunger = Math.min(this.maxHunger, this.hunger + 40);
      this.health = Math.min(this.maxHealth, this.health + 15);
      playEatSound();
      return true;
    }
    return false;
  }

  /**
   * Returns current torch light if equipped.
   * @returns {{ x: number, y: number, radius: number }|null}
   */
  getTorchLight() {
    if (!this.hasTorchEquipped) return null;
    return {
      x: this.x,
      y: this.y,
      radius: 125,
    };
  }
}
