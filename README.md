# Emberfall Vale

[![Competition Badge](https://make.fun/badge/best-survival-game-20261130-2200.svg)](https://make.fun/c/best-survival-game-20261130-2200)
[![Rank Badge](https://make.fun/badge/best-survival-game-20261130-2200/BeastOrange/best-survival-game-20261130/rank.svg)](https://make.fun/c/best-survival-game-20261130-2200)
[![Reward Badge](https://make.fun/badge/best-survival-game-20261130-2200/BeastOrange/best-survival-game-20261130/reward.svg)](https://make.fun/c/best-survival-game-20261130-2200)

**Emberfall Vale** is a 2D top-down survival game built in pure Canvas 2D without third-party frameworks, external assets, or network requests. You are a lone forager stranded in a dense pine valley at dusk. Gather natural resources, craft essential gear and shelters, manage your health and hunger, and survive the prowling wolf packs that stalk the shadows.

---

## The Goal

Survive **3 full days and nights** in the vale. When dawn breaks over **Day 4**, you win and escape the wilderness!

---

## How to Play

### Controls
- **Movement**: `W`, `A`, `S`, `D` or `Arrow Keys` (or Click / Hold to move)
- **Gather / Harvest**: Hold `E` or click on nearby trees, rocks, berry bushes, and fiber reeds to fill the harvest progress ring
- **Swing Axe / Attack**: `Space` (swings axe in facing direction to chop or defend against wolves)
- **Crafting Hotkeys**:
  - `1`: Craft Campfire (places campfire on ground)
  - `2`: Craft Torch (equips a mobile light source)
  - `3`: Craft Lean-to Shelter (builds timber shelter on ground)
  - `4`: Cook Berries (cooks wild berry stew when near an active campfire)
- **Inventory Use**: Click hotbar slots to consume berries or cooked food, or equip a torch
- **Pause Game**: `P` or `Escape`
- **Restart**: `R` (when dead or won)

---

## Crafting Recipes & Survival Strategy

| Item | Cost | Purpose |
| :--- | :--- | :--- |
| **Campfire** | 3 Wood, 2 Stone | Generates a wide circle of firelight that keeps wolves at bay, provides heat, and enables cooking. |
| **Torch** | 1 Wood, 2 Fiber | Portable hand-held flame allowing safe exploration at night by deterring wolves. |
| **Lean-to Shelter** | 5 Wood, 3 Fiber | Built survival refuge shielding the player against the bitter night cold. |
| **Cooked Stew** | 2 Berries *(at Lit Campfire)* | Restores **+40 Hunger** and **+15 Health** (raw berries only restore +10 Hunger). |

### Core Survival Dynamics
- **Day vs. Night**: Day is your window to gather timber, stone, fiber, and forage food. Hunger drains over 2x faster during the freezing night.
- **Predator AI**: Grey wolves prowl the perimeter. At dusk and night, their amber eyes gleam in the dark and they stalk toward you. If a wolf corners you, it delivers a savage bite (HP loss, red screen flash, and knockback).
- **Fire is Life**: Wolves fear fire! Standing within the radius of a lit campfire or brandishing a lit torch causes wolves to flee in terror.
- **Resource Tradeoffs**: Eating raw berries provides only a minor hunger top-off (+10). Cooking them over a campfire consumes fire fuel and time but yields hearty stew that restores +40 hunger and heals wounds.

---

## How to Run

The game runs entirely offline from static files in any modern desktop web browser:

```bash
# Serve the game directory using Python's static HTTP server:
python3 -m http.server 8080 --directory game

# Or using Node.js:
npx serve game -p 8080
```

Then open `http://localhost:8080` in Chrome.

---

## Audio Synthesis

All sound effects (wood chopping thocks, item pickup chimes, wolf snarling growls, bite crunches, crafting chords, and campfire crackle) are procedurally synthesized in real time via the **Web Audio API** using `OscillatorNode`, audio filters, and procedural noise buffers. Zero audio files or external codecs are required.

---

## Architecture & Code Structure

The game codebase is modularized with single responsibilities:
- `game/index.html`: Canvas mounting container and viewport styles.
- `game/src/main.js`: Main loop, state machine (`title`, `playing`, `paused`, `dead`, `won`), and debug hooks.
- `game/src/world.js`: Seeded terrain generation (pines, rocks, winding mountain stream, ground tiles), day/night clock, and particle engine.
- `game/src/player.js`: Character movement, health, hunger, stamina, equipment, and combat responses.
- `game/src/wildlife.js`: Wolf pack AI (prowl, stalk, attack, and flee from firelight).
- `game/src/gather.js`: Harvestable nodes, circular progress rings, drops, and floating notifications.
- `game/src/crafting.js`: Inventory storage, recipe validation, and structure placement.
- `game/src/render.js`: Canvas 2D graphics, dynamic lighting mask, shadows, and survival HUD.
- `game/src/input.js`: Cross-platform keyboard and mouse input coordinator.
- `game/src/audio.js`: WebAudio procedural sound synthesizer.
- `game/src/shots.js`: Deterministic staged scenes for high-fidelity screenshot generation.
