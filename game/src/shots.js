/**
 * Staged scene setup for deterministic, high-fidelity screenshot generation.
 * Reads URL ?scene=day-gather | night-fire | crafting | wolf-threat
 * and configures the exact game state with reproducible conditions.
 */

import { DAY_LENGTH_SECONDS } from './world.js';
import { FloatingText, ResourceNode } from './gather.js';
import { Wolf } from './wildlife.js';

/**
 * Checks URL query parameter for staged scene.
 * @returns {string|null}
 */
export function getSceneFromUrl() {
  if (typeof window === 'undefined') return null;
  const params = new URLSearchParams(window.location.search);
  return params.get('scene');
}

/**
 * Removes existing nodes within a radius of a point.
 * @param {import('./gather.js').GatherManager} gather
 * @param {number} x
 * @param {number} y
 * @param {number} radius
 */
function clearNearbyNodes(gather, x, y, radius = 90) {
  gather.nodes = gather.nodes.filter((n) => Math.hypot(n.x - x, n.y - y) > radius);
}

/**
 * Configures the game state for the requested staged screenshot scene.
 * @param {string} sceneName
 * @param {import('./world.js').GameWorld} world
 * @param {import('./player.js').Player} player
 * @param {import('./wildlife.js').WildlifeManager} wildlife
 * @param {import('./gather.js').GatherManager} gather
 * @param {import('./crafting.js').Inventory} inventory
 */
export function setupStagedScene(sceneName, world, player, wildlife, gather, inventory) {
  // Center player in a clear meadow away from stream
  player.x = 1080;
  player.y = 960;

  // Clear random nodes around player for clean staging
  clearNearbyNodes(gather, player.x, player.y, 110);
  world.structures = [];

  if (sceneName === 'day-gather') {
    // Scene 1: Midday, bright emerald valley, chopping a tall pine tree
    world.totalElapsed = 0.30 * DAY_LENGTH_SECONDS;
    world.timeOfDay = 0.30;
    world.dayNumber = 1;

    player.health = 96;
    player.hunger = 84;
    player.facing = 'right';
    player.swingTimer = 0.12; // Mid-axe swing
    player.isMoving = false;

    inventory.items.wood = 4;
    inventory.items.stone = 2;
    inventory.items.berries = 5;
    inventory.items.fiber = 3;
    inventory.items.torch = 0;
    inventory.items.cooked_food = 0;

    // Place a prominent pine tree right in front of the player
    const targetPine = new ResourceNode('pine', player.x + 36, player.y);
    targetPine.harvestProgress = 0.70;
    gather.nodes.unshift(targetPine);

    // Floating harvest notification
    gather.floatingTexts.push(new FloatingText('+2 Wood', targetPine.x, targetPine.y - 32, '#e2ba78'));
  } else if (sceneName === 'night-fire') {
    // Scene 2: Deep night, warm lit campfire, two wolves circling outside firelight
    world.totalElapsed = 0.82 * DAY_LENGTH_SECONDS;
    world.timeOfDay = 0.82;
    world.dayNumber = 1;

    player.health = 90;
    player.hunger = 72;
    player.facing = 'down';
    player.hasTorchEquipped = true;
    player.torchFuel = 100;
    player.isNearWarmth = true;

    inventory.items.wood = 6;
    inventory.items.stone = 4;
    inventory.items.berries = 4;
    inventory.items.fiber = 2;
    inventory.items.torch = 1;
    inventory.items.cooked_food = 0;

    // Active lit campfire next to player
    const fire = world.addStructure('campfire', player.x - 35, player.y + 12);
    fire.fuel = 85;
    fire.isLit = true;

    // Two wolves hesitating at the outer rim of the firelight
    const wolf1 = new Wolf(player.x + 175, player.y - 65);
    wolf1.state = 'stalk';
    wolf1.facingAngle = Math.atan2(player.y - wolf1.y, player.x - wolf1.x);

    const wolf2 = new Wolf(player.x - 165, player.y + 75);
    wolf2.state = 'flee';
    wolf2.facingAngle = Math.atan2(wolf2.y - fire.y, wolf2.x - fire.x);

    wildlife.wolves = [wolf1, wolf2];
  } else if (sceneName === 'crafting') {
    // Scene 3: Dusk, lean-to shelter + campfire constructed, inventory stocked, crafting menu open
    world.totalElapsed = 0.58 * DAY_LENGTH_SECONDS;
    world.timeOfDay = 0.58;
    world.dayNumber = 2;

    player.health = 100;
    player.hunger = 88;
    player.facing = 'down';
    player.isNearWarmth = true;

    // Constructed structures visible in world
    world.addStructure('shelter', player.x - 75, player.y - 12);
    const fire = world.addStructure('campfire', player.x + 48, player.y + 16);
    fire.fuel = 90;
    fire.isLit = true;

    inventory.items.wood = 7;
    inventory.items.stone = 5;
    inventory.items.berries = 8;
    inventory.items.fiber = 4;
    inventory.items.torch = 1;
    inventory.items.cooked_food = 2;
  } else if (sceneName === 'wolf-threat') {
    // Scene 4: Night, wolf lunging close to player, low health, red flash vignette, torch illuminating the strike
    world.totalElapsed = 0.86 * DAY_LENGTH_SECONDS;
    world.timeOfDay = 0.86;
    world.dayNumber = 2;

    player.health = 38;
    player.hunger = 45;
    player.hurtFlashTimer = 0.40; // Active red damage vignette
    player.swingTimer = 0.16; // Raising axe in defense
    player.facing = 'right';
    player.hasTorchEquipped = true;
    player.torchFuel = 50;

    inventory.items.wood = 2;
    inventory.items.stone = 1;
    inventory.items.berries = 1;
    inventory.items.fiber = 0;
    inventory.items.torch = 1;
    inventory.items.cooked_food = 0;

    // Wolf lunging right at the player
    const lungingWolf = new Wolf(player.x + 36, player.y + 4);
    lungingWolf.state = 'attack';
    lungingWolf.facingAngle = Math.PI;

    // Second wolf stalking nearby in shadows
    const stalkWolf = new Wolf(player.x - 135, player.y + 75);
    stalkWolf.state = 'stalk';
    stalkWolf.facingAngle = Math.atan2(player.y - stalkWolf.y, player.x - stalkWolf.x);

    wildlife.wolves = [lungingWolf, stalkWolf];

    // Floating damage text
    gather.floatingTexts.push(new FloatingText('-18 HP', player.x, player.y - 32, '#ef4444'));
  }
}
