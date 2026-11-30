/**
 * Input handling module for Emberfall Vale.
 * Tracks keyboard and mouse inputs, mapping them cleanly to game coordinates and actions.
 */

const keys = {};
const justPressedKeys = {};
let mouseX = 640;
let mouseY = 400;
let isMouseDown = false;
let mouseJustClicked = false;
let targetCanvas = null;

/**
 * Attaches event listeners to the canvas and window.
 * @param {HTMLCanvasElement} canvas
 */
export function setupInput(canvas) {
  targetCanvas = canvas;

  window.addEventListener('keydown', (e) => {
    // Prevent default scrolling for arrows and space
    if (['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'Space'].includes(e.code)) {
      e.preventDefault();
    }
    if (!keys[e.code]) {
      justPressedKeys[e.code] = true;
    }
    keys[e.code] = true;
  });

  window.addEventListener('keyup', (e) => {
    keys[e.code] = false;
  });

  const updateMousePos = (e) => {
    if (!targetCanvas) return;
    const rect = targetCanvas.getBoundingClientRect();
    const scaleX = targetCanvas.width / rect.width;
    const scaleY = targetCanvas.height / rect.height;
    mouseX = (e.clientX - rect.left) * scaleX;
    mouseY = (e.clientY - rect.top) * scaleY;
  };

  canvas.addEventListener('mousemove', updateMousePos);

  canvas.addEventListener('mousedown', (e) => {
    updateMousePos(e);
    if (e.button === 0) {
      isMouseDown = true;
      mouseJustClicked = true;
    }
  });

  window.addEventListener('mouseup', (e) => {
    if (e.button === 0) {
      isMouseDown = false;
    }
  });

  // Touch support for mobile/pointer devices
  canvas.addEventListener('touchstart', (e) => {
    if (e.touches.length > 0) {
      const touch = e.touches[0];
      const rect = targetCanvas.getBoundingClientRect();
      mouseX = (touch.clientX - rect.left) * (targetCanvas.width / rect.width);
      mouseY = (touch.clientY - rect.top) * (targetCanvas.height / rect.height);
      isMouseDown = true;
      mouseJustClicked = true;
    }
  }, { passive: true });

  canvas.addEventListener('touchend', () => {
    isMouseDown = false;
  });
}

/**
 * Returns movement direction vector from keyboard inputs.
 * @returns {{ x: number, y: number }}
 */
export function getMovementDirection() {
  let dx = 0;
  let dy = 0;

  if (keys['KeyW'] || keys['ArrowUp']) dy -= 1;
  if (keys['KeyS'] || keys['ArrowDown']) dy += 1;
  if (keys['KeyA'] || keys['ArrowLeft']) dy -= 1;
  if (keys['KeyD'] || keys['ArrowRight']) dy += 1;

  if (dx !== 0 && dy !== 0) {
    const inv = 1 / Math.SQRT2;
    dx *= inv;
    dy *= inv;
  }

  return { x: dx, y: dy };
}

/**
 * Checks whether an interaction key (E or Space) is held.
 * @returns {boolean}
 */
export function isInteracting() {
  return !!(keys['KeyE'] || keys['Space']);
}

/**
 * Checks whether swing axe (Space) was just pressed.
 * @returns {boolean}
 */
export function isSwingTriggered() {
  return !!justPressedKeys['Space'];
}

/**
 * Checks if key 1-4 was just pressed.
 * @param {number} num 1 to 4
 * @returns {boolean}
 */
export function isNumberTriggered(num) {
  return !!(justPressedKeys[`Digit${num}`] || justPressedKeys[`Numpad${num}`]);
}

/**
 * Checks if Pause (P or Escape) was just pressed.
 * @returns {boolean}
 */
export function isPauseTriggered() {
  return !!(justPressedKeys['KeyP'] || justPressedKeys['Escape']);
}

/**
 * Checks if Restart (R) was just pressed.
 * @returns {boolean}
 */
export function isRestartTriggered() {
  return !!justPressedKeys['KeyR'];
}

/**
 * Returns mouse coordinates and click state.
 * @returns {{ x: number, y: number, isDown: boolean, justClicked: boolean }}
 */
export function getMouseState() {
  return {
    x: mouseX,
    y: mouseY,
    isDown: isMouseDown,
    justClicked: mouseJustClicked,
  };
}

/**
 * Consumes the single-frame click event.
 * @returns {boolean}
 */
export function consumeClick() {
  const clicked = mouseJustClicked;
  mouseJustClicked = false;
  return clicked;
}

/**
 * Clears single-frame keypress triggers at end of each game frame.
 */
export function clearFrameInputs() {
  for (const k in justPressedKeys) {
    delete justPressedKeys[k];
  }
  mouseJustClicked = false;
}
