/**
 * Canvas 2D rendering engine for Emberfall Vale.
 * Renders atmospheric pine valley world, animated firelight, wildlife, character,
 * and survival HUD in a cohesive handcrafted visual style.
 */

import { TILE_SIZE, MAP_COLS, MAP_ROWS, WORLD_WIDTH, WORLD_HEIGHT, TILE_WATER, TILE_WATER_SHALLOW } from './world.js';
import { RECIPES } from './crafting.js';

export class GameRenderer {
  /**
   * @param {HTMLCanvasElement} canvas
   */
  constructor(canvas) {
    this.canvas = canvas;
    this.ctx = canvas.getContext('2d');
    this.width = canvas.width;
    this.height = canvas.height;

    // Offscreen lighting canvas for smooth darkness & firelight cutouts
    this.lightCanvas = document.createElement('canvas');
    this.lightCanvas.width = this.width;
    this.lightCanvas.height = this.height;
    this.lightCtx = this.lightCanvas.getContext('2d');

    this.cameraX = 0;
    this.cameraY = 0;
  }

  /**
   * Updates camera position smoothly centered on player.
   * @param {import('./player.js').Player} player
   */
  updateCamera(player) {
    const targetX = player.x - this.width / 2;
    const targetY = player.y - this.height / 2;
    this.cameraX = Math.max(0, Math.min(WORLD_WIDTH - this.width, targetX));
    this.cameraY = Math.max(0, Math.min(WORLD_HEIGHT - this.height, targetY));
  }

  /**
   * Main render pass.
   */
  render(world, player, wildlife, gather, inventory, gameState) {
    this.updateCamera(player);
    const ctx = this.ctx;
    const camX = this.cameraX;
    const camY = this.cameraY;

    ctx.clearRect(0, 0, this.width, this.height);

    ctx.save();
    ctx.translate(-camX, -camY);

    // 1. Render terrain tiles
    this.renderTerrain(ctx, world);

    // 2. Render built structures (shelters, campfires)
    this.renderStructures(ctx, world);

    // 3. Render harvestable resource nodes
    this.renderResourceNodes(ctx, gather);

    // 4. Render wildlife (wolves)
    this.renderWildlife(ctx, wildlife);

    // 5. Render player character
    this.renderPlayer(ctx, player);

    // 6. Render environment particles (embers, needles, fireflies)
    this.renderParticles(ctx, world);

    // 7. Render floating texts
    this.renderFloatingTexts(ctx, gather);

    ctx.restore();

    // 8. Render lighting, shadows, and darkness
    this.renderLighting(world, player);

    // 8.5. Render predatory wolf eyes piercing the darkness
    this.renderWolfEyes(wildlife);

    // 9. Render red hurt vignette if player damaged
    if (player.hurtFlashTimer > 0) {
      this.renderHurtVignette(player.hurtFlashTimer);
    }

    // 10. Render survival HUD (Health, Hunger, Stamina, Clock, Inventory, Crafting)
    this.renderHUD(world, player, inventory, gather);

    // 11. Render state overlays (Title, Paused, Dead, Won)
    if (gameState !== 'playing') {
      this.renderStateOverlay(gameState, world);
    }
  }

  /**
   * Draws ground terrain tiles and winding mountain stream.
   */
  renderTerrain(ctx, world) {
    const startCol = Math.floor(this.cameraX / TILE_SIZE);
    const endCol = Math.min(MAP_COLS - 1, Math.ceil((this.cameraX + this.width) / TILE_SIZE));
    const startRow = Math.floor(this.cameraY / TILE_SIZE);
    const endRow = Math.min(MAP_ROWS - 1, Math.ceil((this.cameraY + this.height) / TILE_SIZE));

    for (let r = startRow; r <= endRow; r++) {
      for (let c = startCol; c <= endCol; c++) {
        const x = c * TILE_SIZE;
        const y = r * TILE_SIZE;
        const tile = world.tiles[r * MAP_COLS + c];

        if (tile === TILE_WATER) {
          // Deep mountain stream
          ctx.fillStyle = '#2d5a7b';
          ctx.fillRect(x, y, TILE_SIZE, TILE_SIZE);

          // Animated water current ripples
          ctx.fillStyle = 'rgba(75, 138, 168, 0.45)';
          const rippleOffset = Math.sin(world.totalElapsed * 2.5 + r + c) * 4;
          ctx.fillRect(x + 4, y + 14 + rippleOffset, TILE_SIZE - 8, 3);
          ctx.fillStyle = 'rgba(175, 220, 245, 0.35)';
          ctx.fillRect(x + 10, y + 15 + rippleOffset, 12, 2);
        } else if (tile === TILE_WATER_SHALLOW) {
          // Stream bank shallows with riverbed pebbles
          ctx.fillStyle = '#426d7d';
          ctx.fillRect(x, y, TILE_SIZE, TILE_SIZE);
          ctx.fillStyle = '#32505a';
          ctx.beginPath();
          ctx.arc(x + 12, y + 20, 3, 0, Math.PI * 2);
          ctx.arc(x + 28, y + 14, 4, 0, Math.PI * 2);
          ctx.fill();
        } else {
          // Base forest floor
          if (tile === 0) ctx.fillStyle = '#263d23'; // Lush grass
          else if (tile === 1) ctx.fillStyle = '#2f492b'; // Forest moss
          else if (tile === 2) ctx.fillStyle = '#3c3527'; // Pine needle bed
          else ctx.fillStyle = '#343126'; // Forest soil

          ctx.fillRect(x, y, TILE_SIZE, TILE_SIZE);

          // Subtle grass blade tufts or pine needle details
          if ((c + r * 3) % 4 === 0) {
            ctx.fillStyle = '#1c2f1a';
            ctx.fillRect(x + 8, y + 10, 2, 5);
            ctx.fillRect(x + 10, y + 8, 2, 7);
          } else if ((c * 2 + r) % 5 === 0) {
            ctx.fillStyle = '#4a3d2b';
            ctx.fillRect(x + 22, y + 18, 6, 2);
            ctx.fillRect(x + 18, y + 26, 5, 2);
          }
        }
      }
    }
  }

  /**
   * Draws campfires and lean-to shelters.
   */
  renderStructures(ctx, world) {
    for (const struct of world.structures) {
      if (struct.type === 'campfire') {
        // Drop shadow
        ctx.fillStyle = 'rgba(0, 0, 0, 0.4)';
        ctx.beginPath();
        ctx.ellipse(struct.x, struct.y + 6, 24, 12, 0, 0, Math.PI * 2);
        ctx.fill();

        // Stone ring
        ctx.fillStyle = '#4b5563';
        const stoneCount = 8;
        for (let i = 0; i < stoneCount; i++) {
          const angle = (i / stoneCount) * Math.PI * 2;
          const sx = struct.x + Math.cos(angle) * 16;
          const sy = struct.y + Math.sin(angle) * 10;
          ctx.beginPath();
          ctx.arc(sx, sy, 5, 0, Math.PI * 2);
          ctx.fill();
        }

        // Charred wood logs
        ctx.fillStyle = '#261b11';
        ctx.save();
        ctx.translate(struct.x, struct.y);
        ctx.rotate(0.6);
        ctx.fillRect(-12, -3, 24, 6);
        ctx.rotate(-1.2);
        ctx.fillRect(-12, -3, 24, 6);
        ctx.restore();

        // Lively campfire flame layers if lit
        if (struct.isLit) {
          const flicker = Math.sin(world.totalElapsed * 16) * 3;
          // Outer flame
          ctx.fillStyle = '#e63946';
          ctx.beginPath();
          ctx.moveTo(struct.x - 10, struct.y + 2);
          ctx.quadraticCurveTo(struct.x, struct.y - 28 + flicker, struct.x + 10, struct.y + 2);
          ctx.fill();

          // Mid flame
          ctx.fillStyle = '#f59e0b';
          ctx.beginPath();
          ctx.moveTo(struct.x - 7, struct.y + 2);
          ctx.quadraticCurveTo(struct.x, struct.y - 22 + flicker * 0.8, struct.x + 7, struct.y + 2);
          ctx.fill();

          // Inner white-hot core
          ctx.fillStyle = '#fef08a';
          ctx.beginPath();
          ctx.moveTo(struct.x - 4, struct.y + 2);
          ctx.quadraticCurveTo(struct.x, struct.y - 14 + flicker * 0.5, struct.x + 4, struct.y + 2);
          ctx.fill();
        }
      } else if (struct.type === 'shelter') {
        // Lean-to shelter
        ctx.fillStyle = 'rgba(0, 0, 0, 0.45)';
        ctx.beginPath();
        ctx.ellipse(struct.x, struct.y + 12, 38, 16, 0, 0, Math.PI * 2);
        ctx.fill();

        // Bedroll inside
        ctx.fillStyle = '#856a4b';
        ctx.fillRect(struct.x - 18, struct.y - 4, 36, 12);
        ctx.fillStyle = '#c7b299';
        ctx.fillRect(struct.x - 14, struct.y - 8, 12, 6);

        // Heavy timber support frame
        ctx.strokeStyle = '#4a3319';
        ctx.lineWidth = 5;
        ctx.beginPath();
        ctx.moveTo(struct.x - 30, struct.y + 12);
        ctx.lineTo(struct.x - 15, struct.y - 24);
        ctx.lineTo(struct.x + 28, struct.y - 18);
        ctx.lineTo(struct.x + 22, struct.y + 14);
        ctx.stroke();

        // Pine bough thatched roof
        ctx.fillStyle = '#1e381b';
        ctx.beginPath();
        ctx.moveTo(struct.x - 34, struct.y + 12);
        ctx.lineTo(struct.x - 16, struct.y - 28);
        ctx.lineTo(struct.x + 32, struct.y - 22);
        ctx.lineTo(struct.x + 24, struct.y + 12);
        ctx.closePath();
        ctx.fill();

        // Roof foliage layers
        ctx.fillStyle = '#284e24';
        ctx.beginPath();
        ctx.moveTo(struct.x - 28, struct.y + 6);
        ctx.lineTo(struct.x - 12, struct.y - 24);
        ctx.lineTo(struct.x + 24, struct.y - 19);
        ctx.lineTo(struct.x + 18, struct.y + 7);
        ctx.closePath();
        ctx.fill();
      }
    }
  }

  /**
   * Draws pines, rocks, berry bushes, and fiber reeds.
   */
  renderResourceNodes(ctx, gather) {
    for (const node of gather.nodes) {
      if (node.isDepleted) continue;

      if (node.type === 'pine') {
        // Drop shadow
        ctx.fillStyle = 'rgba(0, 0, 0, 0.35)';
        ctx.beginPath();
        ctx.ellipse(node.x, node.y + 14, 20, 10, 0, 0, Math.PI * 2);
        ctx.fill();

        // Trunk
        ctx.fillStyle = '#3a2717';
        ctx.fillRect(node.x - 5, node.y - 10, 10, 24);

        // Tiered pine foliage
        const tiers = [
          { y: node.y - 10, w: 32, h: 26, color: '#16351b' },
          { y: node.y - 28, w: 26, h: 24, color: '#1f4825' },
          { y: node.y - 46, w: 18, h: 22, color: '#2b5f33' },
          { y: node.y - 62, w: 10, h: 18, color: '#387343' },
        ];
        for (const t of tiers) {
          ctx.fillStyle = t.color;
          ctx.beginPath();
          ctx.moveTo(node.x - t.w, t.y);
          ctx.lineTo(node.x, t.y - t.h);
          ctx.lineTo(node.x + t.w, t.y);
          ctx.closePath();
          ctx.fill();
        }
      } else if (node.type === 'rock') {
        // Boulder shadow
        ctx.fillStyle = 'rgba(0, 0, 0, 0.35)';
        ctx.beginPath();
        ctx.ellipse(node.x, node.y + 8, 22, 10, 0, 0, Math.PI * 2);
        ctx.fill();

        // Chiseled rock facets
        ctx.fillStyle = '#475159';
        ctx.beginPath();
        ctx.moveTo(node.x - 18, node.y + 6);
        ctx.lineTo(node.x - 12, node.y - 12);
        ctx.lineTo(node.x + 8, node.y - 14);
        ctx.lineTo(node.x + 18, node.y + 4);
        ctx.lineTo(node.x + 10, node.y + 12);
        ctx.lineTo(node.x - 10, node.y + 12);
        ctx.closePath();
        ctx.fill();

        // Lighter highlight facet
        ctx.fillStyle = '#65737d';
        ctx.beginPath();
        ctx.moveTo(node.x - 8, node.y - 12);
        ctx.lineTo(node.x + 6, node.y - 13);
        ctx.lineTo(node.x + 2, node.y - 2);
        ctx.lineTo(node.x - 10, node.y + 1);
        ctx.closePath();
        ctx.fill();
      } else if (node.type === 'berry_bush') {
        // Bush shadow
        ctx.fillStyle = 'rgba(0, 0, 0, 0.3)';
        ctx.beginPath();
        ctx.ellipse(node.x, node.y + 8, 18, 9, 0, 0, Math.PI * 2);
        ctx.fill();

        // Dense bush foliage
        ctx.fillStyle = '#1e4324';
        ctx.beginPath();
        ctx.arc(node.x - 8, node.y, 11, 0, Math.PI * 2);
        ctx.arc(node.x + 8, node.y, 11, 0, Math.PI * 2);
        ctx.arc(node.x, node.y - 7, 12, 0, Math.PI * 2);
        ctx.fill();

        ctx.fillStyle = '#2e5b35';
        ctx.beginPath();
        ctx.arc(node.x - 3, node.y - 4, 9, 0, Math.PI * 2);
        ctx.arc(node.x + 4, node.y - 2, 8, 0, Math.PI * 2);
        ctx.fill();

        // Bright red berries
        ctx.fillStyle = '#ef4444';
        const berryOffsets = [
          [-7, -6], [6, -8], [-2, -1], [7, 2], [-8, 3]
        ];
        for (const [bx, by] of berryOffsets) {
          ctx.beginPath();
          ctx.arc(node.x + bx, node.y + by, 3, 0, Math.PI * 2);
          ctx.fill();
        }
      } else if (node.type === 'fiber_reed') {
        // Tall river reeds
        ctx.fillStyle = '#4d7c0f';
        for (let i = -2; i <= 2; i++) {
          const sway = Math.sin(node.x + i) * 3;
          ctx.beginPath();
          ctx.moveTo(node.x + i * 5, node.y + 6);
          ctx.quadraticCurveTo(node.x + i * 5 + sway, node.y - 10, node.x + i * 6 + sway * 1.5, node.y - 24);
          ctx.lineWidth = 3;
          ctx.strokeStyle = '#65a30d';
          ctx.stroke();

          // Seed head
          ctx.fillStyle = '#ca8a04';
          ctx.fillRect(node.x + i * 6 + sway * 1.5 - 2, node.y - 28, 4, 7);
        }
      }

      // Draw harvest progress ring if being harvested
      if (node.harvestProgress > 0) {
        ctx.save();
        ctx.beginPath();
        ctx.arc(node.x, node.y - 20, 16, 0, Math.PI * 2);
        ctx.fillStyle = 'rgba(15, 23, 42, 0.75)';
        ctx.fill();
        ctx.strokeStyle = '#334155';
        ctx.lineWidth = 3;
        ctx.stroke();

        ctx.beginPath();
        ctx.arc(node.x, node.y - 20, 16, -Math.PI / 2, -Math.PI / 2 + node.harvestProgress * Math.PI * 2);
        ctx.strokeStyle = '#f59e0b';
        ctx.lineWidth = 3.5;
        ctx.stroke();
        ctx.restore();
      }
    }
  }

  /**
   * Draws grey wolves with menacing postures, amber eyes, and attack cues.
   */
  renderWildlife(ctx, wildlife) {
    for (const wolf of wildlife.wolves) {
      ctx.save();
      ctx.translate(wolf.x, wolf.y);

      // Drop shadow
      ctx.fillStyle = 'rgba(0, 0, 0, 0.4)';
      ctx.beginPath();
      ctx.ellipse(0, 6, 18, 9, 0, 0, Math.PI * 2);
      ctx.fill();

      // Orient wolf along facing angle
      ctx.rotate(wolf.facingAngle);

      // Hurt flash
      if (wolf.hurtTimer > 0) {
        ctx.fillStyle = '#dc2626';
      } else {
        ctx.fillStyle = '#4b5563'; // Grey wolf pelt
      }

      // Body torso
      ctx.beginPath();
      ctx.ellipse(0, 0, 16, 9, 0, 0, Math.PI * 2);
      ctx.fill();

      // Fluffy tail
      ctx.fillStyle = '#374151';
      ctx.beginPath();
      ctx.ellipse(-16, 0, 9, 4, 0.2, 0, Math.PI * 2);
      ctx.fill();

      // Head & snout
      ctx.fillStyle = wolf.hurtTimer > 0 ? '#ef4444' : '#525d6b';
      ctx.beginPath();
      ctx.arc(14, 0, 7, 0, Math.PI * 2);
      ctx.fill();

      // Pointed snout
      ctx.beginPath();
      ctx.moveTo(15, -4);
      ctx.lineTo(23, 0);
      ctx.lineTo(15, 4);
      ctx.closePath();
      ctx.fill();

      // Wolf ears
      ctx.fillStyle = '#1f2937';
      ctx.beginPath();
      ctx.moveTo(11, -7);
      ctx.lineTo(15, -12);
      ctx.lineTo(17, -6);
      ctx.fill();
      ctx.beginPath();
      ctx.moveTo(11, 7);
      ctx.lineTo(15, 12);
      ctx.lineTo(17, 6);
      ctx.fill();

      // Glowing amber eyes (visible and striking in darkness)
      ctx.fillStyle = '#fbbf24';
      ctx.beginPath();
      ctx.arc(17, -3, 1.8, 0, Math.PI * 2);
      ctx.arc(17, 3, 1.8, 0, Math.PI * 2);
      ctx.fill();

      // Bared fangs if attacking
      if (wolf.state === 'attack') {
        ctx.fillStyle = '#ffffff';
        ctx.fillRect(20, -2, 2, 4);
      }

      ctx.restore();

      // State indicator icon above wolf when aggressive
      if (wolf.state === 'attack') {
        ctx.fillStyle = '#ef4444';
        ctx.font = 'bold 12px monospace';
        ctx.textAlign = 'center';
        ctx.fillText('!', wolf.x, wolf.y - 18);
      } else if (wolf.state === 'flee') {
        ctx.fillStyle = '#38bdf8';
        ctx.font = '10px monospace';
        ctx.textAlign = 'center';
        ctx.fillText('flee', wolf.x, wolf.y - 18);
      }
    }
  }

  /**
   * Draws the player character: hooded cloak, pack, axe swing, and equipped torch.
   */
  renderPlayer(ctx, player) {
    ctx.save();
    ctx.translate(player.x, player.y);

    // Drop shadow
    ctx.fillStyle = 'rgba(0, 0, 0, 0.45)';
    ctx.beginPath();
    ctx.ellipse(0, 10, 14, 7, 0, 0, Math.PI * 2);
    ctx.fill();

    // Walking vertical bobbing animation
    const bob = player.isMoving ? Math.sin(player.walkAnimTimer) * 2.5 : 0;

    // Backpack
    ctx.fillStyle = '#3f2e1e';
    ctx.fillRect(-8, -12 + bob, 16, 10);
    ctx.fillStyle = '#594129';
    ctx.fillRect(-6, -10 + bob, 12, 6);

    // Hooded cloak body
    ctx.fillStyle = player.hurtFlashTimer > 0 ? '#b91c1c' : '#7c3a21'; // Earthen cloak
    ctx.beginPath();
    ctx.ellipse(0, bob, 11, 14, 0, 0, Math.PI * 2);
    ctx.fill();

    // Warm fur collar
    ctx.fillStyle = '#d4b996';
    ctx.beginPath();
    ctx.arc(0, -7 + bob, 8, 0, Math.PI * 2);
    ctx.fill();

    // Face / Hood shadow
    ctx.fillStyle = '#321d12';
    ctx.beginPath();
    ctx.arc(0, -9 + bob, 6, 0, Math.PI * 2);
    ctx.fill();

    // Equipped torch in off-hand
    if (player.hasTorchEquipped) {
      const torchX = player.facing === 'left' ? -14 : 14;
      ctx.fillStyle = '#5c4033';
      ctx.fillRect(torchX - 2, -6 + bob, 4, 16);

      // Flickering torch flame
      ctx.fillStyle = '#ff7700';
      ctx.beginPath();
      ctx.arc(torchX, -10 + bob, 5, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#ffea00';
      ctx.beginPath();
      ctx.arc(torchX, -10 + bob, 3, 0, Math.PI * 2);
      ctx.fill();
    }

    // Woodcutter's Axe
    ctx.save();
    let axeAngle = 0;
    if (player.swingTimer > 0) {
      const swingPct = 1 - (player.swingTimer / player.swingDuration);
      axeAngle = -Math.PI / 4 + swingPct * Math.PI * 0.9;
    }
    const handX = player.facing === 'left' ? -12 : 12;
    ctx.translate(handX, bob);
    ctx.rotate(player.facing === 'left' ? -axeAngle : axeAngle);

    // Axe shaft
    ctx.fillStyle = '#6b4f2c';
    ctx.fillRect(-2, -18, 4, 22);

    // Steel axe blade
    ctx.fillStyle = '#cbd5e1';
    ctx.beginPath();
    ctx.moveTo(2, -18);
    ctx.lineTo(10, -22);
    ctx.lineTo(11, -12);
    ctx.lineTo(2, -14);
    ctx.closePath();
    ctx.fill();

    ctx.restore();
    ctx.restore();
  }

  /**
   * Draws drifting embers and pine needle particles.
   */
  renderParticles(ctx, world) {
    for (const p of world.particles) {
      ctx.save();
      ctx.fillStyle = p.color;
      ctx.globalAlpha = Math.max(0, p.life / p.maxLife);
      ctx.beginPath();
      ctx.arc(p.x, p.y, p.size, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    }
  }

  /**
   * Draws floating item pickup notifications.
   */
  renderFloatingTexts(ctx, gather) {
    ctx.save();
    ctx.font = 'bold 14px -apple-system, sans-serif';
    ctx.textAlign = 'center';

    for (const ft of gather.floatingTexts) {
      ctx.fillStyle = `rgba(0, 0, 0, ${ft.alpha * 0.7})`;
      ctx.fillText(ft.text, ft.x + 1, ft.y + 1);

      ctx.fillStyle = ft.color;
      ctx.globalAlpha = ft.alpha;
      ctx.fillText(ft.text, ft.x, ft.y);
    }
    ctx.restore();
  }

  /**
   * Renders nighttime darkness and radial firelight / torch illumination.
   */
  renderLighting(world, player) {
    const darkness = world.getDarknessLevel();
    const lCtx = this.lightCtx;

    // Clear offscreen lighting canvas
    lCtx.clearRect(0, 0, this.width, this.height);

    if (darkness <= 0.02) {
      // Daylight: apply subtle sky tint if any
      const skyTint = world.getSkyTint();
      this.ctx.fillStyle = skyTint;
      this.ctx.fillRect(0, 0, this.width, this.height);
      return;
    }

    // Fill darkness layer
    lCtx.fillStyle = `rgba(8, 12, 22, ${darkness})`;
    lCtx.fillRect(0, 0, this.width, this.height);

    // Cut out campfire firelight radiuses
    lCtx.globalCompositeOperation = 'destination-out';

    const lightSources = world.getLightSources();
    const torch = player.getTorchLight();
    if (torch) lightSources.push(torch);

    for (const src of lightSources) {
      const screenX = src.x - this.cameraX;
      const screenY = src.y - this.cameraY;

      // Skip offscreen lights
      if (screenX < -200 || screenX > this.width + 200 || screenY < -200 || screenY > this.height + 200) {
        continue;
      }

      const grad = lCtx.createRadialGradient(screenX, screenY, 15, screenX, screenY, src.radius);
      grad.addColorStop(0, 'rgba(0, 0, 0, 1.0)');
      grad.addColorStop(0.4, 'rgba(0, 0, 0, 0.9)');
      grad.addColorStop(0.75, 'rgba(0, 0, 0, 0.4)');
      grad.addColorStop(1, 'rgba(0, 0, 0, 0)');

      lCtx.fillStyle = grad;
      lCtx.beginPath();
      lCtx.arc(screenX, screenY, src.radius, 0, Math.PI * 2);
      lCtx.fill();
    }

    lCtx.globalCompositeOperation = 'source-over';

    // Draw darkness layer onto main canvas
    this.ctx.drawImage(this.lightCanvas, 0, 0);

    // Warm ambient fire glow tint over illuminated regions
    this.ctx.save();
    for (const src of lightSources) {
      const screenX = src.x - this.cameraX;
      const screenY = src.y - this.cameraY;
      const warmGrad = this.ctx.createRadialGradient(screenX, screenY, 10, screenX, screenY, src.radius);
      warmGrad.addColorStop(0, 'rgba(255, 140, 20, 0.22)');
      warmGrad.addColorStop(0.6, 'rgba(255, 90, 0, 0.08)');
      warmGrad.addColorStop(1, 'rgba(255, 60, 0, 0)');
      this.ctx.fillStyle = warmGrad;
      this.ctx.beginPath();
      this.ctx.arc(screenX, screenY, src.radius, 0, Math.PI * 2);
      this.ctx.fill();
    }
    this.ctx.restore();
  }

  /**
   * Renders predatory wolf eyes that pierce through the darkness.
   * @param {import('./wildlife.js').WildlifeManager} wildlife
   */
  renderWolfEyes(wildlife) {
    const ctx = this.ctx;
    ctx.save();
    for (const wolf of wildlife.wolves) {
      const screenX = wolf.x - this.cameraX;
      const screenY = wolf.y - this.cameraY;
      ctx.save();
      ctx.translate(screenX, screenY);
      ctx.rotate(wolf.facingAngle);

      // Glowing amber eye glow
      ctx.fillStyle = '#f59e0b';
      ctx.shadowColor = '#fbbf24';
      ctx.shadowBlur = 8;
      ctx.beginPath();
      ctx.arc(17, -3, 2.2, 0, Math.PI * 2);
      ctx.arc(17, 3, 2.2, 0, Math.PI * 2);
      ctx.fill();

      // Bright white-hot center of eyes
      ctx.fillStyle = '#fffbeb';
      ctx.beginPath();
      ctx.arc(17, -3, 1.0, 0, Math.PI * 2);
      ctx.arc(17, 3, 1.0, 0, Math.PI * 2);
      ctx.fill();

      ctx.restore();
    }
    ctx.restore();
  }

  /**
   * Renders red screen border vignette when player receives damage.
   * @param {number} timer
   */
  renderHurtVignette(timer) {
    const ctx = this.ctx;
    ctx.save();
    const alpha = Math.min(0.6, timer * 1.5);
    const grad = ctx.createRadialGradient(
      this.width / 2, this.height / 2, this.width * 0.3,
      this.width / 2, this.height / 2, this.width * 0.7
    );
    grad.addColorStop(0, 'rgba(220, 38, 38, 0)');
    grad.addColorStop(1, `rgba(220, 38, 38, ${alpha})`);
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, this.width, this.height);
    ctx.restore();
  }

  /**
   * Renders survival HUD: Health & Hunger meters, Clock dial, Inventory hotbar, Quick Crafting.
   */
  renderHUD(world, player, inventory, gather) {
    const ctx = this.ctx;
    ctx.save();

    // 1. TOP-LEFT: Health and Hunger Bars
    const hudX = 24;
    const hudY = 24;

    // Background panel
    ctx.fillStyle = 'rgba(15, 23, 30, 0.85)';
    ctx.strokeStyle = player.isNearWarmth ? '#f59e0b' : '#334155';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.roundRect(hudX - 10, hudY - 10, 260, player.isNearWarmth ? 98 : 80, 8);
    ctx.fill();
    ctx.stroke();

    // Health Bar
    ctx.fillStyle = '#450a0a';
    ctx.fillRect(hudX + 50, hudY, 180, 18);
    const hpPct = Math.max(0, player.health / player.maxHealth);
    ctx.fillStyle = '#ef4444';
    ctx.fillRect(hudX + 50, hudY, 180 * hpPct, 18);

    ctx.fillStyle = '#ffffff';
    ctx.font = 'bold 11px sans-serif';
    ctx.textAlign = 'left';
    ctx.fillText('HP', hudX + 8, hudY + 13);
    ctx.textAlign = 'center';
    ctx.fillText(`${Math.round(player.health)} / 100`, hudX + 140, hudY + 14);

    // Hunger Bar
    const hungerY = hudY + 28;
    ctx.fillStyle = '#451a03';
    ctx.fillRect(hudX + 50, hungerY, 180, 18);
    const hungerPct = Math.max(0, player.hunger / player.maxHunger);
    ctx.fillStyle = '#f59e0b';
    ctx.fillRect(hudX + 50, hungerY, 180 * hungerPct, 18);

    ctx.fillStyle = '#ffffff';
    ctx.textAlign = 'left';
    ctx.fillText('FOOD', hudX + 8, hungerY + 13);
    ctx.textAlign = 'center';
    ctx.fillText(`${Math.round(player.hunger)} / 100`, hudX + 140, hungerY + 14);

    // Warmth bonus status indicator
    if (player.isNearWarmth) {
      ctx.fillStyle = '#fbbf24';
      ctx.font = 'bold 11px sans-serif';
      ctx.textAlign = 'center';
      ctx.fillText('🔥 Warmth Buff: -50% Cold Hunger & +HP Regen', hudX + 120, hudY + 68);
    }

    // 2. TOP-RIGHT: Day / Night Compass & Objective
    const timeInfo = world.getTimeInfo();
    const rightPanelX = this.width - 240;
    const rightPanelY = 24;

    ctx.fillStyle = 'rgba(15, 23, 30, 0.85)';
    ctx.strokeStyle = '#334155';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.roundRect(rightPanelX, rightPanelY - 10, 216, 75, 8);
    ctx.fill();
    ctx.stroke();

    ctx.fillStyle = '#38bdf8';
    ctx.font = 'bold 15px sans-serif';
    ctx.textAlign = 'left';
    ctx.fillText(`DAY ${timeInfo.day}  •  ${timeInfo.clock}`, rightPanelX + 16, rightPanelY + 16);

    ctx.font = '12px sans-serif';
    ctx.fillStyle = '#94a3b8';
    ctx.fillText(`Phase: ${timeInfo.phase}`, rightPanelX + 16, rightPanelY + 36);

    ctx.fillStyle = '#fbbf24';
    ctx.font = 'bold 11px sans-serif';
    ctx.fillText('Goal: Survive 3 Days to Win', rightPanelX + 16, rightPanelY + 54);

    // 3. BOTTOM-CENTER: Inventory Hotbar
    const slotCount = 6;
    const slotSize = 52;
    const slotSpacing = 8;
    const hotbarWidth = slotCount * slotSize + (slotCount - 1) * slotSpacing;
    const hotbarX = (this.width - hotbarWidth) / 2;
    const hotbarY = this.height - 76;

    const itemsList = [
      { id: 'wood', label: 'Wood', color: '#b45309' },
      { id: 'stone', label: 'Stone', color: '#94a3b8' },
      { id: 'berries', label: 'Berries', color: '#ef4444' },
      { id: 'fiber', label: 'Fiber', color: '#84cc16' },
      { id: 'torch', label: 'Torch', color: '#f97316' },
      { id: 'cooked_food', label: 'Stew', color: '#ec4899' },
    ];

    for (let i = 0; i < slotCount; i++) {
      const sx = hotbarX + i * (slotSize + slotSpacing);
      const itemInfo = itemsList[i];
      const count = inventory.getCount(itemInfo.id);

      // Slot border and background
      ctx.fillStyle = 'rgba(15, 23, 42, 0.9)';
      ctx.strokeStyle = count > 0 ? '#64748b' : '#334155';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.roundRect(sx, hotbarY, slotSize, slotSize, 6);
      ctx.fill();
      ctx.stroke();

      // Item icon representation
      ctx.fillStyle = itemInfo.color;
      ctx.beginPath();
      ctx.arc(sx + slotSize / 2, hotbarY + slotSize / 2 - 4, 12, 0, Math.PI * 2);
      ctx.fill();

      // Count badge
      ctx.fillStyle = '#ffffff';
      ctx.font = 'bold 12px monospace';
      ctx.textAlign = 'right';
      ctx.fillText(`${count}`, sx + slotSize - 6, hotbarY + slotSize - 6);

      // Slot label
      ctx.font = '9px sans-serif';
      ctx.fillStyle = '#cbd5e1';
      ctx.textAlign = 'center';
      ctx.fillText(itemInfo.label, sx + slotSize / 2, hotbarY + 12);
    }

    // 4. BOTTOM-RIGHT: Quick Crafting Menu
    const craftX = this.width - 320;
    const craftY = this.height - 230;

    ctx.fillStyle = 'rgba(15, 23, 42, 0.92)';
    ctx.strokeStyle = '#475569';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.roundRect(craftX, craftY, 300, 140, 8);
    ctx.fill();
    ctx.stroke();

    ctx.fillStyle = '#f8fafc';
    ctx.font = 'bold 12px sans-serif';
    ctx.textAlign = 'left';
    ctx.fillText('CRAFTING [Press 1-4 or Click]', craftX + 12, craftY + 18);

    RECIPES.forEach((rec, idx) => {
      const ry = craftY + 28 + idx * 26;
      const canCraft = inventory.canCraft(rec, true);

      ctx.fillStyle = canCraft ? 'rgba(34, 197, 94, 0.15)' : 'rgba(0, 0, 0, 0.2)';
      ctx.fillRect(craftX + 8, ry, 284, 22);

      ctx.fillStyle = canCraft ? '#4ade80' : '#94a3b8';
      ctx.font = 'bold 11px sans-serif';
      ctx.textAlign = 'left';
      ctx.fillText(`[${rec.hotkey}] ${rec.name}`, craftX + 12, ry + 15);

      // Recipe cost summary
      const costStr = Object.entries(rec.cost)
        .map(([k, v]) => `${v} ${k}`)
        .join(', ');
      ctx.font = '10px monospace';
      ctx.textAlign = 'right';
      ctx.fillStyle = canCraft ? '#e2e8f0' : '#64748b';
      ctx.fillText(costStr, craftX + 286, ry + 15);
    });

    // 5. INTERACT PROMPT if near node
    const nearbyNode = gather.getNearbyNode(player.x, player.y);
    if (nearbyNode) {
      let actionLabel = 'Chop Pine [E]';
      if (nearbyNode.type === 'rock') actionLabel = 'Mine Stone [E]';
      else if (nearbyNode.type === 'berry_bush') actionLabel = 'Pick Berries [E]';
      else if (nearbyNode.type === 'fiber_reed') actionLabel = 'Gather Fiber [E]';

      ctx.fillStyle = 'rgba(15, 23, 42, 0.9)';
      ctx.strokeStyle = '#f59e0b';
      ctx.lineWidth = 1.5;
      const promptX = this.width / 2 - 90;
      const promptY = this.height - 130;
      ctx.beginPath();
      ctx.roundRect(promptX, promptY, 180, 30, 6);
      ctx.fill();
      ctx.stroke();

      ctx.fillStyle = '#fef08a';
      ctx.font = 'bold 12px sans-serif';
      ctx.textAlign = 'center';
      ctx.fillText(actionLabel, this.width / 2, promptY + 19);
    }

    ctx.restore();
  }

  /**
   * Renders Title, Paused, Dead, and Victory overlays.
   */
  renderStateOverlay(state, world) {
    const ctx = this.ctx;
    ctx.save();

    ctx.fillStyle = 'rgba(11, 15, 25, 0.82)';
    ctx.fillRect(0, 0, this.width, this.height);

    ctx.textAlign = 'center';

    if (state === 'title') {
      ctx.fillStyle = '#f59e0b';
      ctx.font = 'bold 44px Georgia, serif';
      ctx.fillText('EMBERFALL VALE', this.width / 2, this.height / 2 - 70);

      ctx.fillStyle = '#cbd5e1';
      ctx.font = '16px -apple-system, sans-serif';
      ctx.fillText('Stranded in a pine valley at dusk. Gather, craft fire, and survive the wolves.', this.width / 2, this.height / 2 - 20);

      ctx.fillStyle = '#94a3b8';
      ctx.font = '14px monospace';
      ctx.fillText('WASD / Arrows : Move   |   E / Space : Gather & Swing Axe', this.width / 2, this.height / 2 + 30);
      ctx.fillText('1-4 : Craft (Campfire, Torch, Shelter, Cook)   |   P : Pause', this.width / 2, this.height / 2 + 55);

      ctx.fillStyle = '#38bdf8';
      ctx.font = 'bold 18px sans-serif';
      ctx.fillText('Press SPACE or CLICK to Begin Survival', this.width / 2, this.height / 2 + 120);
    } else if (state === 'paused') {
      ctx.fillStyle = '#f8fafc';
      ctx.font = 'bold 36px sans-serif';
      ctx.fillText('GAME PAUSED', this.width / 2, this.height / 2 - 20);
      ctx.font = '16px sans-serif';
      ctx.fillStyle = '#94a3b8';
      ctx.fillText('Press P or ESCAPE to resume', this.width / 2, this.height / 2 + 25);
    } else if (state === 'dead') {
      ctx.fillStyle = '#ef4444';
      ctx.font = 'bold 44px Georgia, serif';
      ctx.fillText('YOU PERISHED IN THE VALE', this.width / 2, this.height / 2 - 40);

      ctx.fillStyle = '#fca5a5';
      ctx.font = '16px sans-serif';
      ctx.fillText(`You succumbed to the wilderness on Day ${world.dayNumber}.`, this.width / 2, this.height / 2 + 10);

      ctx.fillStyle = '#f8fafc';
      ctx.font = 'bold 18px sans-serif';
      ctx.fillText('Press [R] to Restart', this.width / 2, this.height / 2 + 70);
    } else if (state === 'won') {
      ctx.fillStyle = '#fbbf24';
      ctx.font = 'bold 44px Georgia, serif';
      ctx.fillText('YOU SURVIVED THE VALE', this.width / 2, this.height / 2 - 40);

      ctx.fillStyle = '#fef08a';
      ctx.font = '18px sans-serif';
      ctx.fillText('Dawn breaks over Day 4. The wolves retreat into the high pines.', this.width / 2, this.height / 2 + 10);

      ctx.fillStyle = '#f8fafc';
      ctx.font = 'bold 18px sans-serif';
      ctx.fillText('Press [R] to Play Again', this.width / 2, this.height / 2 + 70);
    }

    ctx.restore();
  }
}
