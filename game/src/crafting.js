/**
 * Crafting and inventory system for Emberfall Vale.
 * Contains survival recipes, resource management, and structure placement logic.
 */

import { playCraftSound } from './audio.js';

export const RECIPES = [
  {
    id: 'campfire',
    name: 'Campfire',
    hotkey: '1',
    cost: { wood: 3, stone: 2 },
    description: 'Provides heat, light to repel wolves, and enables cooking food.',
    requiresCampfire: false,
  },
  {
    id: 'torch',
    name: 'Torch',
    hotkey: '2',
    cost: { wood: 1, fiber: 2 },
    description: 'Equippable light source that wards off wolves in the dark.',
    requiresCampfire: false,
  },
  {
    id: 'shelter',
    name: 'Lean-to Shelter',
    hotkey: '3',
    cost: { wood: 5, fiber: 3 },
    description: 'Timber & pine bough refuge for surviving cold valley nights.',
    requiresCampfire: false,
  },
  {
    id: 'cooked_food',
    name: 'Cook Berries',
    hotkey: '4',
    cost: { berries: 2 },
    description: 'Cooked wild berry stew (+40 Hunger, +15 HP). Requires lit campfire.',
    requiresCampfire: true,
  },
];

export class Inventory {
  constructor() {
    this.items = {
      wood: 0,
      stone: 0,
      berries: 0,
      fiber: 0,
      torch: 0,
      cooked_food: 0,
    };
  }

  /**
   * Adds quantity of item to inventory.
   * @param {string} item
   * @param {number} count
   */
  addItem(item, count = 1) {
    if (this.items[item] !== undefined) {
      this.items[item] += count;
    }
  }

  /**
   * Removes quantity of item from inventory.
   * @param {string} item
   * @param {number} count
   * @returns {boolean}
   */
  removeItem(item, count = 1) {
    if ((this.items[item] || 0) >= count) {
      this.items[item] -= count;
      return true;
    }
    return false;
  }

  /**
   * Returns current count of an item.
   * @param {string} item
   * @returns {number}
   */
  getCount(item) {
    return this.items[item] || 0;
  }

  /**
   * Checks if player has required resources for a recipe.
   * @param {object} recipe
   * @param {boolean} nearActiveFire
   * @returns {boolean}
   */
  canCraft(recipe, nearActiveFire = false) {
    if (recipe.requiresCampfire && !nearActiveFire) {
      return false;
    }
    for (const [res, needed] of Object.entries(recipe.cost)) {
      if ((this.items[res] || 0) < needed) {
        return false;
      }
    }
    return true;
  }

  /**
   * Crafts an item or builds a structure.
   * @param {string} recipeId
   * @param {import('./player.js').Player} player
   * @param {import('./world.js').GameWorld} world
   * @returns {{ success: boolean, message: string }}
   */
  craft(recipeId, player, world) {
    const recipe = RECIPES.find((r) => r.id === recipeId);
    if (!recipe) return { success: false, message: 'Unknown recipe' };

    // Check proximity to active lit campfire
    let nearActiveFire = false;
    for (const struct of world.structures) {
      if (struct.type === 'campfire' && struct.isLit) {
        const d = Math.hypot(struct.x - player.x, struct.y - player.y);
        if (d < 150) {
          nearActiveFire = true;
          break;
        }
      }
    }

    if (recipe.requiresCampfire && !nearActiveFire) {
      return { success: false, message: 'Must be near a lit campfire to cook!' };
    }

    if (!this.canCraft(recipe, nearActiveFire)) {
      return { success: false, message: 'Missing resources!' };
    }

    // Deduct cost
    for (const [res, needed] of Object.entries(recipe.cost)) {
      this.removeItem(res, needed);
    }

    playCraftSound();

    // Place structure or add item
    if (recipe.id === 'campfire') {
      const offsetX = player.facing === 'left' ? -45 : player.facing === 'right' ? 45 : 0;
      const offsetY = player.facing === 'up' ? -45 : player.facing === 'down' ? 45 : 0;
      world.addStructure('campfire', player.x + offsetX, player.y + offsetY);
      return { success: true, message: 'Built campfire!' };
    } else if (recipe.id === 'shelter') {
      const offsetX = player.facing === 'left' ? -60 : player.facing === 'right' ? 60 : 0;
      const offsetY = player.facing === 'up' ? -60 : player.facing === 'down' ? 60 : 0;
      world.addStructure('shelter', player.x + offsetX, player.y + offsetY);
      return { success: true, message: 'Built lean-to shelter!' };
    } else if (recipe.id === 'torch') {
      this.addItem('torch', 1);
      player.hasTorchEquipped = true;
      player.torchFuel = 120;
      return { success: true, message: 'Crafted & equipped torch!' };
    } else if (recipe.id === 'cooked_food') {
      this.addItem('cooked_food', 1);
      return { success: true, message: 'Cooked wild berry stew!' };
    }

    return { success: true, message: 'Crafted item' };
  }
}
