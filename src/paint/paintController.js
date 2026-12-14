import { state } from "../core/state.js";
import {
  isOpenPalm,
  isSpiderManSign,
  getPinchStrength,
} from "../interaction/gestures.js";
import {
  updateGestureHUD,
  updateColorButtonUI,
} from "../UI/ui.js";
import {
  openColorPicker,
  closeColorPicker,
  isColorPickerOpen,
  updateColorPickerHand,
  syncColorPickerSelection,
} from "../UI/colorPicker.js";
import {
  hideHandCursor,
  updateUniversalHandCursor,
} from "../UI/handCursor.js";
import * as THREE from "three";
import {
  PAINT,
  COLOR,
  COLOR_PALETTE,
  CLAY_POT,
  raycaster,
  mouse,
} from "../core/constants.js";
import { paintHighlight } from "../scene/create.js";

const COLOR_SELECT_COOLDOWN = 500; // 0.5s grace period after choosing a color (not while painting)
let paintBlockedUntil = 0;

function blockPaintingFor(ms = COLOR_SELECT_COOLDOWN) {
  paintBlockedUntil = Math.max(paintBlockedUntil, performance.now() + ms);
}

export function setSelectedColor(index) {
  if (index < 0 || index >= COLOR.length) {
    return;
  }

  state.paint.selectedColorIndex = index;
  state.paint.selectedColor = COLOR[index];

  syncColorPickerSelection(index);
  updateColorButtonUI(COLOR_PALETTE[index]);
  blockPaintingFor(COLOR_SELECT_COOLDOWN);
}

export function openPaintColorPicker({ force = false } = {}) {
  const opened = openColorPicker({
    force,
    onSelect: (idx) => {
      setSelectedColor(idx);
      state.paint.colorPickerActive = false;
      blockPaintingFor(COLOR_SELECT_COOLDOWN);
    },
    onClose: () => {
      state.paint.colorPickerActive = false;
      blockPaintingFor(COLOR_SELECT_COOLDOWN);
    },
  });
  if (!opened) {
    return false;
  }
  state.paint.colorPickerActive = true;
  return true;
}

export function closePaintColorPicker({ force = false } = {}) {
  if (!closeColorPicker({ force })) {
    return false;
  }
  state.paint.colorPickerActive = false;
  blockPaintingFor(COLOR_SELECT_COOLDOWN);
  return true;
}

// PAINT CLAY — HORIZONTAL RING
const paintTargetColor = new THREE.Color();
const paintCurrentColor = new THREE.Color();

const MAX_PAINT_UNDO = 20;
const PAINT_STROKE_GAP_MS = 450;
const paintColorHistory = [];
let lastPaintStrokeTime = 0;

export function undoPaintColor(geometry) {
  if (paintColorHistory.length === 0 || !geometry?.attributes?.color) {
    return false;
  }

  const previous = paintColorHistory.pop();
  const colors = geometry.attributes.color;
  const count = Math.min(previous.length, colors.array.length);

  for (let i = 0; i < count; i++) {
    colors.array[i] = previous[i];
  }

  colors.needsUpdate = true;
  lastPaintStrokeTime = 0;
  return true;
}

export function paintHorizontalRing(centerY, geometry) {
  // Only suppress painting during the 0.5s window right after choosing a color;
  // continuous painting has zero interval delay.
  if (performance.now() < paintBlockedUntil) {
    return false;
  }

  const colors = geometry.attributes.color;
  const positions = geometry.attributes.position;

  const now = performance.now();
  if (now - lastPaintStrokeTime > PAINT_STROKE_GAP_MS) {
    paintColorHistory.push(new Float32Array(colors.array));
    if (paintColorHistory.length > MAX_PAINT_UNDO) {
      paintColorHistory.shift();
    }
  }
  lastPaintStrokeTime = now;

  const clampedY = THREE.MathUtils.clamp(centerY, 0, CLAY_POT.MAX_HEIGHT);

  // Constant for every vertex; hoisted out of the hot loop.
  const rowHeight = CLAY_POT.INITIAL_HEIGHT / 40;
  const brushHeight = rowHeight * PAINT.RING_WIDTH;

  // One Color instance reused for every vertex instead of thousands of
  // allocations per painted frame.
  paintTargetColor.set(state.paint.selectedColor);

  for (let i = 0; i < positions.count; i++) {
    const vertexY = positions.getY(i);
    const distance = Math.abs(vertexY - clampedY);
    if (distance > brushHeight) {
      continue;
    }
    const strength = 1 - distance / brushHeight;
    paintCurrentColor.fromBufferAttribute(colors, i);
    paintCurrentColor.lerp(paintTargetColor, strength * 0.35);
    colors.setXYZ(
      i,
      paintCurrentColor.r,
      paintCurrentColor.g,
      paintCurrentColor.b,
    );
  }
  colors.needsUpdate = true;
  return true;
}

const paintPoint = new THREE.Vector3();
const paintNormal = new THREE.Vector3();

// Reuses the hit already produced by the caller instead of raycasting twice.
export function updateFingerPointer(hit, pot, targetFinger, finger) {
  state.sculpt.point = paintPoint.copy(hit.point);

  paintNormal
    .copy(hit.face.normal)
    .transformDirection(pot.matrixWorld);

  targetFinger.copy(hit.point);
  targetFinger.addScaledVector(paintNormal, 0.03);
  finger.visible = true;
}

export function updatePaintHighlight(y, geometry = null) {
  const clampedY = THREE.MathUtils.clamp(y, 0.1, CLAY_POT.MAX_HEIGHT - 0.1);
  paintHighlight.position.set(0, clampedY, 0);

  if (geometry?.attributes?.position) {
    const pos = geometry.attributes.position;
    let maxRadius = 0;
    for (let i = 0; i < pos.count; i++) {
      if (Math.abs(pos.getY(i) - clampedY) <= PAINT.RADIUS) {
        const r = Math.hypot(pos.getX(i), pos.getZ(i));
        if (r > maxRadius) {
          maxRadius = r;
        }
      }
    }
    if (maxRadius > 0) {
      const scale = (maxRadius + 0.03) / 0.76;
      paintHighlight.scale.set(scale, 1, scale);
    } else {
      paintHighlight.scale.set(1, 1, 1);
    }
  } else {
    paintHighlight.scale.set(1, 1, 1);
  }
}

let spiderHoldFrames = 0;
const SPIDER_HOLD_FRAMES = 4;

// PAINTING HAND INPUT
export function updatePaintingHandInput({
  hand,
  camera,
  pot,
  geometry,
  targetFinger,
  finger,
}) {
  // ==========================================================
  // PAINT ROOM
  // ==========================================================

  const index = hand[8];
  const pinch = getPinchStrength(hand);
  const openPalm = isOpenPalm(hand);
  const spiderSign = isSpiderManSign(hand);

  // ==========================================================
  // SPIDER-MAN SIGN → TOGGLE COLOR PICKER (4-frame debounce)
  // ==========================================================

  if (spiderSign) {
    spiderHoldFrames++;
  } else {
    spiderHoldFrames = 0;
  }

  if (spiderHoldFrames === SPIDER_HOLD_FRAMES) {
    if (state.paint.colorPickerActive || isColorPickerOpen()) {
      closePaintColorPicker();
    } else {
      openPaintColorPicker();
    }

    console.log(
      "Color picker:",
      state.paint.colorPickerActive ? "ON" : "OFF",
    );
  }

  state.paint.lastSpiderSign = spiderSign;

  // ==========================================================
  // COLOR PICKER MODE (HAND CURSOR + PINCH TO SELECT + SCROLL)
  // ==========================================================

  if (state.paint.colorPickerActive && isColorPickerOpen()) {
    const hoveredColor = updateColorPickerHand(hand);
    const current = COLOR_PALETTE[state.paint.selectedColorIndex];
    let label = `Current: ${current ? current.name : state.paint.selectedColor}`;
    if (hoveredColor && hoveredColor.scrolling) {
      label = hoveredColor.scrolling === "up" ? "Scrolling Up..." : "Scrolling Down...";
    } else if (hoveredColor) {
      label = `Pinch: ${hoveredColor.name}`;
    }

    updateGestureHUD(
      "Color Picker",
      label,
      "Paint Room",
      "droplet",
    );

    finger.visible = false;
    paintHighlight.visible = false;
    return;
  }

  // ==========================================================
  // OPEN PALM → CAMERA CONTROL
  // ==========================================================

  if (openPalm && pinch <= 0.5) {
    hideHandCursor();
    paintHighlight.visible = false;
    finger.visible = false;

    updateGestureHUD(
      "Open Palm",
      "Camera Rotation",
      "Paint Room",
      "edit-3",
    );

    const palmX =
      (hand[0].x + hand[5].x + hand[9].x + hand[13].x + hand[17].x) / 5;

    const palmY =
      (hand[0].y + hand[5].y + hand[9].y + hand[13].y + hand[17].y) / 5;

    state.camera.targetAngle = THREE.MathUtils.mapLinear(
      palmX,
      0.15,
      0.85,
      -Math.PI,
      Math.PI,
    );

    state.camera.targetVerticalAngle = THREE.MathUtils.mapLinear(
      palmY,
      0.15,
      0.85,
      0.8,
      -0.5,
    );

    state.camera.targetVerticalAngle = THREE.MathUtils.clamp(
      state.camera.targetVerticalAngle,
      state.camera.minVerticalAngle,
      state.camera.maxVerticalAngle,
    );

    return;
  }

  // ==========================================================
  // INDEX → RAYCAST TO POT
  // ==========================================================

  mouse.x = 1 - index.x * 2;
  mouse.y = 1 - index.y * 2;

  raycaster.setFromCamera(mouse, camera);

  const hit = raycaster.intersectObject(pot);

  if (!hit.length) {
    paintHighlight.visible = false;
    finger.visible = false;
    // Red dot exceeded outside pot -> show universal 2D hand cursor
    updateUniversalHandCursor(hand);
    return;
  }

  hideHandCursor();

  // ==========================================================
  // ACTUAL 3D PAINT HEIGHT
  // ==========================================================

  const point = hit[0].point;
  const paintY = THREE.MathUtils.clamp(point.y, 0, CLAY_POT.MAX_HEIGHT);

  // ==========================================================
  // SHOW PAINT AREA
  // ==========================================================

  updatePaintHighlight(paintY, geometry);
  paintHighlight.visible = true;

  // ==========================================================
  // PINCH → PAINT
  // ==========================================================

  if (pinch > 0.5 && !openPalm) {
    if (paintHorizontalRing(paintY, geometry)) {
      updateGestureHUD("Pinch", "Painting", "Paint Room", "pen-tool");
    }
  }

  // ==========================================================
  // FINGER POINTER
  // ==========================================================

  updateFingerPointer(hit[0], pot, targetFinger, finger);
}
