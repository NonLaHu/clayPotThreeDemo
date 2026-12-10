import { state } from "../core/state.js";
import { isOpenPalm, isHeightGesture, isPointingGesture, isSpiderManSign, getPinchStrength, getHandRotationDegrees } from "../interaction/gestures.js";
import { updateGestureHUD } from "../UI/ui.js";
import { hideHandCursor, updateUniversalHandCursor } from "../UI/handCursor.js";
import * as THREE from "three";
import {
  SCULPT,
  raycaster,
  mouse
} from "../core/constants.js";

// Reused across frames: raycasting happens every frame, so cloning vectors
// here would create avoidable garbage.
const sculptPoint = new THREE.Vector3();
const sculptNormal = new THREE.Vector3();

export function updateSculptHandInput({  
    hand,
    camera,
    pot,
    geometry,
    targetFinger,
    finger,
}) {

  const index = hand[8];
  const pinch = getPinchStrength(hand);
  const heightGesture = isHeightGesture(hand);
  const openPalm = isOpenPalm(hand);
  const pointing = isPointingGesture(hand);

  // OPEN PALM
  if (
    openPalm &&
    pinch <= 0.5
  ) {
    hideHandCursor();
    finger.visible = false;
    state.sculpt.pinchActive = false;
    state.sculpt.lastHeightY = null;

    updateGestureHUD(
      "Open Palm",
      "Camera Rotation",
      "Sculpt Room",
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
        0.5,
        -0.8,
      );

    state.camera.targetVerticalAngle =
      THREE.MathUtils.clamp(
        state.camera.targetVerticalAngle,
        state.camera.minVerticalAngle,
        state.camera.maxVerticalAngle,
      );

    return;
  }

  // FINGER RAYCAST
  mouse.x = 1 - index.x * 2;
  mouse.y = 1 - index.y * 2;
  raycaster.setFromCamera(mouse, camera);

  const hit = raycaster.intersectObject(pot);
  const isOverPot = hit.length > 0;

  if (isOverPot) {
    state.sculpt.point = sculptPoint.copy(hit[0].point);

    sculptNormal
      .copy(hit[0].face.normal)
      .transformDirection(pot.matrixWorld);

    targetFinger.copy(hit[0].point);
    targetFinger.addScaledVector(sculptNormal, 0.03);
    finger.visible = true;
    hideHandCursor();
  } else {
    state.sculpt.point = null;
    finger.visible = false;
  }

  // PINCH (only start radius sculpt when over the pot; continue while held)
  if (pinch > 0.5 && (state.sculpt.pinchActive || isOverPot)) {
    updateGestureHUD("Pinch", "Radius Control", "Sculpt Room", "minimize-2");

    state.sculpt.lastHeightY = null;

    if (!state.sculpt.pinchActive) {
      state.sculpt.pinchActive = true;
      state.sculpt.pinchStartX = index.x;
    }

    const movement = index.x - state.sculpt.pinchStartX;

    state.sculpt.targetRadiusChange = movement * pinch * SCULPT.CLAY_RESISTANCE;

    state.sculpt.targetRadiusChange = THREE.MathUtils.clamp(
      state.sculpt.targetRadiusChange,
      -SCULPT.MAX_FORCE,
      SCULPT.MAX_FORCE,
    );
  } else {
    state.sculpt.pinchActive = false;
  }

  // HEIGHT
  if (heightGesture && pinch <= 0.5 && (state.sculpt.lastHeightY !== null || isOverPot)) {
    updateGestureHUD("Two-Finger", "Height Control", "Sculpt Room", "maximize-2");

    const middle = hand[12];

    if (state.sculpt.lastHeightY !== null) {
      const movement = state.sculpt.lastHeightY - middle.y;

      state.sculpt.targetHeightChange += movement * SCULPT.CLAY_RESISTANCE;

      state.sculpt.targetHeightChange = THREE.MathUtils.clamp(
        state.sculpt.targetHeightChange,
        -SCULPT.MAX_FORCE,
        SCULPT.MAX_FORCE,
      );
    }

    state.sculpt.lastHeightY = middle.y;
  } else {
    state.sculpt.lastHeightY = null;
  }

  // UNIVERSAL HAND CURSOR when red dot exceeds outside the pot (and not actively sculpting)
  if (!isOverPot) {
    if (!state.sculpt.pinchActive && state.sculpt.lastHeightY === null) {
      updateUniversalHandCursor(hand);
    } else {
      hideHandCursor();
    }
    return;
  }

  // POINTING
  if (pointing && pinch <= 0.5 && !heightGesture && !openPalm) {
    updateGestureHUD("Pointing", "Sculpting Position", "Sculpt Room", "target");
  }
}
