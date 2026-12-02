import { state } from "../core/state.js";
import { isOpenPalm, isHeightGesture, isPointingGesture, isSpiderManSign, getPinchStrength, getHandRotationDegrees } from "../interaction/gestures.js";
import { updateGestureHUD } from "../UI/ui.js";
import * as THREE from "three";
import {
  PAINT,
  COLOR,
  CLAY_POT,
  COLOR_COUNT,
  raycaster,
  mouse
} from "../core/constants.js";
import { paintHighlight } from "../scene/create.js";
import { adjustColorBrightness } from "../scene/functions.js";

function updateColorUI(color) {
  document.querySelectorAll(".petal").forEach((p) => {
    p.classList.remove("selected");
  });

  const petals = document.querySelectorAll(".petal");

  if (petals[state.paint.selectedColorIndex]) {
    petals[state.paint.selectedColorIndex].classList.add("selected");
  }

  const center = document.querySelector(".sunflower-center");

  if (center) {
    center.style.background = `radial-gradient(
        circle,
        ${color} 0%,
        ${adjustColorBrightness(color, -20)} 100%
      )`;
  }

  const preview = document.querySelector(".color-preview");

  if (preview) {
    preview.style.background = color;
  }
}
  
// ONLY USE 230 → 350°
function selectColorFromAngle(angle) {
  if (angle < 230 || angle > 350) {
    return;
  }
  const normalizedAngle = angle - 230;
  const sectorSize = 120 / COLOR_COUNT;
  let index = Math.floor(normalizedAngle / sectorSize);
  index = Math.min(index, COLOR_COUNT - 1);
  
  // Color lock timer logic
  if (index !== state.paint.selectedColorIndex) {
    // Color changed - reset timer
    state.paint.selectedColorIndex = index;
    state.paint.selectedColor = COLOR[index];
    state.paint.lastLockedColorIndex = index;
    state.paint.colorLockStartTime = performance.now();
    state.paint.colorLockActive = true;
    updateColorUI(state.paint.selectedColor);
  } else if (!state.paint.colorLockActive) {
    // First time entering this color - start timer
    state.paint.colorLockStartTime = performance.now();
    state.paint.colorLockActive = true;
    state.paint.lastLockedColorIndex = index;
  }
  // If same color and timer active, continue existing timer
}


// PAINT CLAY — HORIZONTAL RING
const paintTargetColor = new THREE.Color();
const paintCurrentColor = new THREE.Color();

export function paintHorizontalRing(centerY,geometry) {
  const colors = geometry.attributes.color;
  const positions = geometry.attributes.position;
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

export function updatePaintHighlight(y) {
  const clampedY = THREE.MathUtils.clamp(y, 0.1, CLAY_POT.MAX_HEIGHT - 0.1);
  paintHighlight.position.set(0, clampedY, 0);
}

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
  // SPIDER-MAN SIGN → TOGGLE COLOR PICKER
  // ==========================================================

  if (spiderSign && !state.paint.lastSpiderSign) {
    state.paint.colorPickerActive = !state.paint.colorPickerActive;

    console.log(
      "Color picker:",
      state.paint.colorPickerActive ? "ON" : "OFF",
    );
  }

  state.paint.lastSpiderSign = spiderSign;

  // ==========================================================
  // COLOR PICKER MODE (PAUSES EVERYTHING ELSE)
  // ==========================================================

  if (state.paint.colorPickerActive) {
    const angle = getHandRotationDegrees(hand);
    state.paint.colorPickerAngle = angle;

    // Check if hand is out of valid angle range - reset timer
    if (angle < 230 || angle > 350) {
      state.paint.colorLockActive = false;
      state.paint.colorLockStartTime = null;
      state.paint.lastLockedColorIndex = null;
    }

    selectColorFromAngle(angle);

    // Check if Spider-Man sign - immediate lock and exit
    if (spiderSign && !state.paint.lastSpiderSign) {
      state.paint.colorPickerActive = false;
      state.paint.colorLockActive = false;
      state.paint.colorLockStartTime = null;
      state.paint.lastLockedColorIndex = null;
      console.log("Color locked via Spider-Man sign");
    }

    // Check if 5 seconds elapsed - auto-lock and exit
    if (state.paint.colorLockActive && state.paint.colorLockStartTime) {
      const elapsed = performance.now() - state.paint.colorLockStartTime;
      if (elapsed >= state.paint.colorLockDuration) {
        state.paint.colorPickerActive = false;
        state.paint.colorLockActive = false;
        state.paint.colorLockStartTime = null;
        state.paint.lastLockedColorIndex = null;
        console.log("Color auto-locked after 5 seconds");
      }
    }

    updateGestureHUD(
      "Spider-Man",
      `Color Selection ${Math.round(angle)}°`,
      "Paint Room",
      "droplet",
    );

    // 1. Hide the painting indicators so they don't freeze on screen
    finger.visible = false;
    paintHighlight.visible = false;

    // 2. RETURN EARLY: This pauses camera rotation, raycasting, and painting!
    return; 
  }

  // ==========================================================
  // RESUME NORMAL PAINTING / CAMERA LOGIC
  // ==========================================================
  
  finger.visible = true; // Turn the finger back on

  // ==========================================================
  // OPEN PALM → CAMERA CONTROL
  // ==========================================================

 if (
    openPalm &&
    pinch <= 0.5
  ) {
    updateGestureHUD(
      "Open Palm",
      "Camera Rotation",
      "Paint Room",
      "edit-3",
    );

    const palmX =
    (
        hand[0].x +
        hand[5].x +
        hand[9].x +
        hand[13].x +
        hand[17].x
    ) / 5;

    const palmY =
    (
        hand[0].y +
        hand[5].y +
        hand[9].y +
        hand[13].y +
        hand[17].y
    ) / 5;

    state.camera.targetAngle =
    THREE.MathUtils.mapLinear(
        palmX,
        0.15,
        0.85,
        -Math.PI,
        Math.PI,
    );

    state.camera.targetVerticalAngle =
    THREE.MathUtils.mapLinear(
        palmY,
        0.15,
        0.85,
        0.8,
        -0.5,
    );

state.camera.targetVerticalAngle =
  THREE.MathUtils.clamp(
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
    return;
  }

  // ==========================================================
  // ACTUAL 3D PAINT HEIGHT
  // ==========================================================

  const point = hit[0].point;
  const paintY = THREE.MathUtils.clamp(point.y, 0, CLAY_POT.MAX_HEIGHT);

  // ==========================================================
  // SHOW PAINT AREA
  // ==========================================================

  updatePaintHighlight(paintY);
  paintHighlight.visible = true;

  // ==========================================================
  // PINCH → PAINT
  // ==========================================================

  if (pinch > 0.5 && !openPalm) {
    updateGestureHUD("Pinch", "Painting", "Paint Room", "pen-tool");
    paintHorizontalRing(paintY,geometry);
  }

  // ==========================================================
  // FINGER POINTER
  // ==========================================================

  updateFingerPointer(hit[0], pot, targetFinger, finger);
}