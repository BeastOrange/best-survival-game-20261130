/**
 * World generation, terrain, day-night cycle, and environment lighting for Emberfall Vale.
 * Uses seeded pseudo-random generation for deterministic reproducible landscapes.
 */

// Simple, reliable Mulberry32 PRNG
export function createRng(seed) {
  let s = Math.floor(seed) >>> 0;
  return function() {
    s = (s + 0x6D2B79F5) >>> 0;
    let t = Math.imul(s ^ (s >>> 15), 1 | s);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

export const TILE_SIZE = 40;
export const MAP_COLS = 64;
export const MAP_ROWS = 48;
export const WORLD_WIDTH = MAP_COLS * TILE_SIZE;  // 2560 px
export const WORLD_HEIGHT = MAP_ROWS * TILE_SIZE; // 1920 px

export const DAY_LENGTH_SECONDS = 75; // 75 seconds per full day-night cycle

export const TILE_GRASS = 0;
export const TILE_MOSS = 1;
export const TILE_PINE_NEEDLES = 2;
export const TILE_DIRT = 3;
export const TILE_WATER = 4;
export const TILE_WATER_SHALLOW = 5;

export class GameWorld {
  /**
   * @param {number} seed
   */
  constructor(seed = 12345) {
    this.seed = seed;
    this.rng = createRng(seed);
    this.tiles = new Uint8Array(MAP_COLS * MAP_ROWS);
    this.structures = []; // Campfires, lean-tos
    this.particles = [];
    this.timeOfDay = 0.25; // 0.0 = dawn, 0.25 = midday, 0.5 = dusk, 0.75 = midnight
    this.dayNumber = 1;
    this.totalElapsed = 0;
    this.streamPoints = [];

    this.generateTerrain();
  }

  /**
   * Generates deterministic terrain featuring grass, moss, pine needles, and a winding stream.
   */
  generateTerrain() {
    const rng = this.rng;

    // Generate winding stream spline points from top to bottom
    const streamStartCol = Math.floor(MAP_COLS * 0.45);
    let streamCol = streamStartCol;
    for (let r = 0; r < MAP_ROWS; r++) {
      streamCol += (rng() - 0.48) * 1.5;
      streamCol = Math.max(8, Math.min(MAP_COLS - 8, streamCol));
      this.streamPoints.push({ col: streamCol, row: r });
    }

    // Fill base ground tiles
    for (let r = 0; r < MAP_ROWS; r++) {
      for (let c = 0; c < MAP_COLS; c++) {
        const idx = r * MAP_COLS + c;
        const n = rng();
        if (n < 0.50) {
          this.tiles[idx] = TILE_GRASS;
        } else if (n < 0.75) {
          this.tiles[idx] = TILE_MOSS;
        } else if (n < 0.90) {
          this.tiles[idx] = TILE_PINE_NEEDLES;
        } else {
          this.tiles[idx] = TILE_DIRT;
        }
      }
    }

    // Carve stream onto map
    for (let r = 0; r < MAP_ROWS; r++) {
      const centerCol = this.streamPoints[r].col;
      for (let c = 0; c < MAP_COLS; c++) {
        const dist = Math.abs(c - centerCol);
        const idx = r * MAP_COLS + c;
        if (dist <= 1.4) {
          this.tiles[idx] = TILE_WATER;
        } else if (dist <= 2.2) {
          this.tiles[idx] = TILE_WATER_SHALLOW;
        }
      }
    }
  }

  /**
   * Checks if a tile is water.
   * @param {number} col
   * @param {number} row
   * @returns {boolean}
   */
  isWater(col, row) {
    if (col < 0 || col >= MAP_COLS || row < 0 || row >= MAP_ROWS) return true;
    return this.tiles[row * MAP_COLS + col] === TILE_WATER;
  }

  /**
   * Adds a built structure to the world.
   * @param {'campfire'|'shelter'} type
   * @param {number} x
   * @param {number} y
   */
  addStructure(type, x, y) {
    const struct = {
      id: `struct_${Date.now()}_${Math.floor(this.rng() * 1000)}`,
      type,
      x,
      y,
      fuel: type === 'campfire' ? 90 : 0, // seconds of fuel
      isLit: type === 'campfire',
      health: 100,
    };
    this.structures.push(struct);
    return struct;
  }

  /**
   * Advances the day/night cycle and updates environment particles.
   * @param {number} dt seconds
   */
  update(dt) {
    this.totalElapsed += dt;
    this.timeOfDay = (this.totalElapsed / DAY_LENGTH_SECONDS) % 1.0;
    this.dayNumber = 1 + Math.floor(this.totalElapsed / DAY_LENGTH_SECONDS);

    // Update structures (campfire fuel consumption)
    for (let i = this.structures.length - 1; i >= 0; i--) {
      const s = this.structures[i];
      if (s.type === 'campfire' && s.isLit) {
        s.fuel -= dt;
        if (s.fuel <= 0) {
          s.isLit = false;
        }
        // Emit campfire spark particles
        if (Math.random() < 0.4) {
          this.particles.push({
            x: s.x + (Math.random() - 0.5) * 20,
            y: s.y - 8,
            vx: (Math.random() - 0.5) * 15,
            vy: -25 - Math.random() * 25,
            color: Math.random() < 0.5 ? '#ffae19' : '#ff4d00',
            size: 2 + Math.random() * 2,
            life: 0.8 + Math.random() * 0.6,
            maxLife: 1.2,
          });
        }
      }
    }

    // Spawn ambient atmosphere particles (pine needles in day, fireflies at dusk/night)
    if (this.particles.length < 40 && Math.random() < 0.25) {
      const isNight = this.getDarknessLevel() > 0.5;
      this.particles.push({
        x: Math.random() * WORLD_WIDTH,
        y: Math.random() * WORLD_HEIGHT,
        vx: isNight ? (Math.random() - 0.5) * 10 : 25 + Math.random() * 20,
        vy: isNight ? (Math.random() - 0.5) * 8 : 12 + Math.random() * 15,
        color: isNight ? '#a7f3d0' : '#8d6e3f',
        size: isNight ? 2 : 3,
        life: 2.5 + Math.random() * 3,
        maxLife: 5.5,
        glow: isNight,
      });
    }

    // Update particles
    for (let i = this.particles.length - 1; i >= 0; i--) {
      const p = this.particles[i];
      p.life -= dt;
      p.x += p.vx * dt;
      p.y += p.vy * dt;
      if (p.life <= 0) {
        this.particles.splice(i, 1);
      }
    }
  }

  /**
   * Returns current darkness level from 0.0 (full day) to 0.92 (pitch black night).
   * @returns {number}
   */
  getDarknessLevel() {
    const t = this.timeOfDay;
    // 0.0 - 0.20: Dawn (fading darkness)
    if (t < 0.20) {
      return (1 - (t / 0.20)) * 0.90;
    }
    // 0.20 - 0.50: Bright day
    if (t < 0.50) {
      return 0.0;
    }
    // 0.50 - 0.70: Dusk (encroaching darkness)
    if (t < 0.70) {
      return ((t - 0.50) / 0.20) * 0.90;
    }
    // 0.70 - 1.00: Deep night
    return 0.92;
  }

  /**
   * Returns sky tint color string for current time.
   * @returns {string}
   */
  getSkyTint() {
    const t = this.timeOfDay;
    if (t >= 0.15 && t <= 0.50) {
      return 'rgba(255, 255, 255, 0.0)'; // Clear daylight
    }
    if (t < 0.15) {
      // Dawn amber/rose
      return 'rgba(255, 170, 110, 0.18)';
    }
    if (t >= 0.50 && t < 0.68) {
      // Dusk purple/orange
      return 'rgba(180, 80, 120, 0.25)';
    }
    // Deep midnight indigo
    return 'rgba(10, 14, 35, 0.4)';
  }

  /**
   * Returns formatted time string e.g. "Day 1 - 14:30 (Day)"
   * @returns {{ day: number, clock: string, phase: string }}
   */
  getTimeInfo() {
    const t = this.timeOfDay;
    const hour = Math.floor(t * 24);
    const minute = Math.floor((t * 24 - hour) * 60);
    const clock = `${String(hour).padStart(2, '0')}:${String(minute).padStart(2, '0')}`;

    let phase = 'Day';
    if (t < 0.20) phase = 'Dawn';
    else if (t < 0.50) phase = 'Midday';
    else if (t < 0.70) phase = 'Dusk';
    else phase = 'Night';

    return {
      day: this.dayNumber,
      clock,
      phase,
    };
  }

  /**
   * Gets list of all active light sources in the world.
   * @returns {Array<{ x: number, y: number, radius: number, intensity: number }>}
   */
  getLightSources() {
    const sources = [];
    for (const s of this.structures) {
      if (s.type === 'campfire' && s.isLit) {
        // Flicker radius slightly
        const flicker = Math.sin(this.totalElapsed * 10 + s.x) * 6;
        sources.push({
          x: s.x,
          y: s.y,
          radius: 170 + flicker,
          intensity: 1.0,
        });
      }
    }
    return sources;
  }
}
