/**
 * Main game loop and lifecycle coordinator for Emberfall Vale.
 * Manages the state machine (title, playing, paused, dead, won),
 * time advancement, input dispatching, and debug inspection handles.
 */

import { GameWorld, DAY_LENGTH_SECONDS } from './world.js';
import { Player } from './player.js';
import { WildlifeManager } from './wildlife.js';
import { GatherManager } from './gather.js';
import { Inventory, RECIPES } from './crafting.js';
import { GameRenderer } from './render.js';
import {
  setupInput,
  getMovementDirection,
  isInteracting,
  isSwingTriggered,
  isNumberTriggered,
  isPauseTriggered,
  isRestartTriggered,
  getMouseState,
  consumeClick,
  clearFrameInputs,
} from './input.js';
import { initAudio, updateFireAudio } from './audio.js';
import { getSceneFromUrl, setupStagedScene } from './shots.js';

let canvas;
let renderer;
let world;
let player;
let wildlife;
let gather;
let inventory;

// Game state machine: 'title' | 'playing' | 'paused' | 'dead' | 'won'
let gameState = 'title';
let lastTime = 0;
let stagedSceneName = null;

/**
 * Initializes a new game session.
 * @param {number} seed
 */
function initGame(seed = 12345) {
  world = new GameWorld(seed);
  player = new Player(1200, 960);
  wildlife = new WildlifeManager(world);
  gather = new GatherManager(world);
  inventory = new Inventory();

  // Give initial basic starting resources
  inventory.addItem('wood', 1);
  inventory.addItem('berries', 2);
}

/**
 * Handles clicks on the HUD crafting and inventory areas.
 * @param {number} mx
 * @param {number} my
 * @returns {boolean} whether click was handled by HUD
 */
function handleHUDClick(mx, my) {
  // Check crafting menu clicks
  const craftX = renderer.width - 320;
  const craftY = renderer.height - 230;

  if (mx >= craftX && mx <= craftX + 300 && my >= craftY && my <= craftY + 140) {
    RECIPES.forEach((rec, idx) => {
      const ry = craftY + 28 + idx * 26;
      if (my >= ry && my <= ry + 24) {
        inventory.craft(rec.id, player, world);
      }
    });
    return true;
  }

  // Check inventory hotbar clicks (eating food or equipping torch)
  const slotCount = 6;
  const slotSize = 52;
  const slotSpacing = 8;
  const hotbarWidth = slotCount * slotSize + (slotCount - 1) * slotSpacing;
  const hotbarX = (renderer.width - hotbarWidth) / 2;
  const hotbarY = renderer.height - 76;

  if (mx >= hotbarX && mx <= hotbarX + hotbarWidth && my >= hotbarY && my <= hotbarY + slotSize) {
    const slotIdx = Math.floor((mx - hotbarX) / (slotSize + slotSpacing));
    if (slotIdx === 2 && inventory.getCount('berries') > 0) {
      if (player.eatFood('raw_berries')) {
        inventory.removeItem('berries', 1);
      }
    } else if (slotIdx === 4 && inventory.getCount('torch') > 0) {
      player.hasTorchEquipped = !player.hasTorchEquipped;
    } else if (slotIdx === 5 && inventory.getCount('cooked_food') > 0) {
      if (player.eatFood('cooked_food')) {
        inventory.removeItem('cooked_food', 1);
      }
    }
    return true;
  }

  return false;
}

/**
 * Primary game simulation step.
 * @param {number} dt seconds
 */
function update(dt) {
  if (gameState === 'title') {
    if (consumeClick() || isInteracting() || isSwingTriggered()) {
      initAudio();
      gameState = 'playing';
    }
    return;
  }

  if (gameState === 'dead' || gameState === 'won') {
    if (isRestartTriggered() || consumeClick()) {
      initGame();
      gameState = 'playing';
    }
    return;
  }

  if (isPauseTriggered()) {
    gameState = gameState === 'playing' ? 'paused' : 'playing';
    return;
  }

  if (gameState === 'paused') {
    return;
  }

  // Handle hotkeys 1-4 for crafting
  if (isNumberTriggered(1)) inventory.craft('campfire', player, world);
  if (isNumberTriggered(2)) inventory.craft('torch', player, world);
  if (isNumberTriggered(3)) inventory.craft('shelter', player, world);
  if (isNumberTriggered(4)) inventory.craft('cooked_food', player, world);

  // Handle mouse click
  const mouse = getMouseState();
  if (mouse.justClicked) {
    const wasHUD = handleHUDClick(mouse.x, mouse.y);
    if (!wasHUD) {
      initAudio();
    }
  }

  // Check manual swing axe
  if (isSwingTriggered()) {
    initAudio();
    player.swingAxe();

    // Damage wolves within swing reach
    for (const wolf of wildlife.wolves) {
      const d = Math.hypot(wolf.x - player.x, wolf.y - player.y);
      if (d < 45) {
        wolf.takeDamage(20, player.x, player.y);
      }
    }
  }

  // In staged scene mode, freeze dynamic updates to preserve exact scene composition
  if (stagedSceneName) {
    renderer.render(world, player, wildlife, gather, inventory, 'playing');
    clearFrameInputs();
    return;
  }

  // Update world day/night cycle
  world.update(dt);

  // Check victory condition: dawn of Day 4
  if (world.dayNumber >= 4) {
    gameState = 'won';
    return;
  }

  // Update player
  const moveDir = getMovementDirection();
  const isNight = world.getDarknessLevel() > 0.5;

  // Check if player is near active warmth (lit campfire or shelter)
  let nearWarmth = false;
  for (const s of world.structures) {
    const d = Math.hypot(s.x - player.x, s.y - player.y);
    if ((s.type === 'campfire' && s.isLit && d < 170) || (s.type === 'shelter' && d < 120)) {
      nearWarmth = true;
      break;
    }
  }
  player.update(dt, moveDir, isNight, nearWarmth);

  // Check player death
  if (player.health <= 0) {
    gameState = 'dead';
    return;
  }

  // Update gathering and harvesting
  const interacting = isInteracting() || (mouse.isDown && !handleHUDClick(mouse.x, mouse.y));
  gather.update(dt, player, interacting, inventory);

  // Update wildlife
  wildlife.update(dt, player);

  // Update campfire crackle audio based on closest lit campfire
  let minFireDist = Infinity;
  for (const s of world.structures) {
    if (s.type === 'campfire' && s.isLit) {
      const d = Math.hypot(s.x - player.x, s.y - player.y);
      if (d < minFireDist) minFireDist = d;
    }
  }
  const fireVolume = minFireDist < 250 ? 1 - (minFireDist / 250) : 0;
  updateFireAudio(fireVolume);

  clearFrameInputs();
}

/**
 * Main animation loop.
 * @param {number} timestamp
 */
function gameLoop(timestamp) {
  if (!lastTime) lastTime = timestamp;
  const dt = Math.min((timestamp - lastTime) / 1000, 0.1);
  lastTime = timestamp;

  update(dt);

  if (!stagedSceneName) {
    renderer.render(world, player, wildlife, gather, inventory, gameState);
  }

  requestAnimationFrame(gameLoop);
}

/**
 * Initializes and starts Emberfall Vale.
 */
function start() {
  canvas = document.getElementById('viewport-canvas');
  if (!canvas) return;

  setupInput(canvas);
  renderer = new GameRenderer(canvas);
  initGame();

  // Expose debug handle for automated testing and verification
  window.__emberfall = {
    getState: () => ({
      state: gameState,
      day: world.dayNumber,
      timeOfDay: world.timeOfDay,
      health: player.health,
      hunger: player.hunger,
      stamina: player.stamina,
      inventory: { ...inventory.items },
      wolfCount: wildlife.wolves.length,
      structuresCount: world.structures.length,
      playerX: player.x,
      playerY: player.y,
    }),
    advanceTime: (seconds) => {
      world.update(seconds);
      let nearWarmth = false;
      for (const s of world.structures) {
        const d = Math.hypot(s.x - player.x, s.y - player.y);
        if ((s.type === 'campfire' && s.isLit && d < 170) || (s.type === 'shelter' && d < 120)) {
          nearWarmth = true;
          break;
        }
      }
      player.update(seconds, { x: 0, y: 0 }, world.getDarknessLevel() > 0.5, nearWarmth);
      wildlife.update(seconds, player);
    },
    craft: (recipeId) => inventory.craft(recipeId, player, world),
    eat: (foodType) => player.eatFood(foodType),
    setState: (newState) => { gameState = newState; },
  };

  // Check URL for staged screenshot scenes
  stagedSceneName = getSceneFromUrl();
  if (stagedSceneName) {
    gameState = 'playing';
    setupStagedScene(stagedSceneName, world, player, wildlife, gather, inventory);
  }

  requestAnimationFrame(gameLoop);
}

window.addEventListener('DOMContentLoaded', start);
