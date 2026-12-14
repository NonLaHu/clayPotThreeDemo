import * as THREE from "three";
import {
  ROOM_STATE,
  CLAY_POT,
  raycaster,
  mouse,
} from "../core/constants.js";
import { state } from "../core/state.js";
import { paintHighlight } from "../scene/create.js";
import {
  paintHorizontalRing,
  updatePaintHighlight,
  updateFingerPointer,
} from "../paint/paintController.js";
import {
  updateStampHighlight,
  hideStampHighlight,
  stampPattern,
} from "../draw/drawController.js";
import { updateGestureHUD } from "../UI/ui.js";
import { stopSculptSound } from "../sound.js";

const hitPoint = new THREE.Vector3();
const hitNormal = new THREE.Vector3();
const potAxisPoint = new THREE.Vector3();

function getRoomLabel(room) {
  switch (room) {
    case ROOM_STATE.SCULPT_ROOM:
      return "Sculpt Room";
    case ROOM_STATE.PAINT_ROOM:
      return "Paint Room";
    case ROOM_STATE.DRAW_ROOM:
      return "Draw Room";
    default:
      return "Pottery Studio";
  }
}

export function initPointerInput({
  canvas,
  camera,
  pot,
  geometry,
  targetFinger,
  finger,
  onSculptDelta,
}) {
  const activePointers = new Map();

  let gestureMode = null; // "orbit" | "sculpt" | "paint" | "draw" | "pinch" | "cooldown"
  let grabSide = 1;
  let lastX = 0;
  let lastY = 0;
  let prevPinchDist = 0;
  let prevMidX = 0;
  let prevMidY = 0;

  function setNdcFromClient(clientX, clientY) {
    const rect = canvas.getBoundingClientRect();
    const width = rect.width || window.innerWidth;
    const height = rect.height || window.innerHeight;
    mouse.x = ((clientX - rect.left) / width) * 2 - 1;
    mouse.y = -((clientY - rect.top) / height) * 2 + 1;
  }

  function raycastPot(clientX, clientY) {
    setNdcFromClient(clientX, clientY);
    raycaster.setFromCamera(mouse, camera);
    const hits = raycaster.intersectObject(pot);
    return hits.length > 0 ? hits[0] : null;
  }

  function getTwoPointerMetrics() {
    const pts = Array.from(activePointers.values());
    const dx = pts[1].x - pts[0].x;
    const dy = pts[1].y - pts[0].y;
    return {
      dist: Math.hypot(dx, dy),
      midX: (pts[0].x + pts[1].x) * 0.5,
      midY: (pts[0].y + pts[1].y) * 0.5,
    };
  }

  function clearVisualGuides() {
    paintHighlight.visible = false;
    hideStampHighlight();
    if (!state.input.cameraActive) {
      finger.visible = false;
      state.sculpt.point = null;
    }
  }

  function updateSculptPointFromHit(hit) {
    state.sculpt.point = hitPoint.copy(hit.point);
    hitNormal.copy(hit.face.normal).transformDirection(pot.matrixWorld);
    targetFinger.copy(hit.point).addScaledVector(hitNormal, 0.03);
    finger.position.copy(targetFinger);
    finger.visible = true;
  }

  canvas.addEventListener("pointerdown", (e) => {
    if (e.pointerType === "mouse" && e.button !== 0) {
      return;
    }

    try {
      canvas.setPointerCapture(e.pointerId);
    } catch {
      // Ignore if pointer capture is unsupported
    }

    activePointers.set(e.pointerId, { x: e.clientX, y: e.clientY });
    state.input.pointerActive = true;

    if (activePointers.size === 2) {
      gestureMode = "pinch";
      const metrics = getTwoPointerMetrics();
      prevPinchDist = metrics.dist;
      prevMidX = metrics.midX;
      prevMidY = metrics.midY;
      stopSculptSound();
      paintHighlight.visible = false;
      hideStampHighlight();
      return;
    }

    if (activePointers.size > 2) {
      return;
    }

    lastX = e.clientX;
    lastY = e.clientY;

    if (state.showcase.active) {
      gestureMode = "orbit";
      return;
    }

    const effectiveSculptMode = e.shiftKey ? "height" : state.input.sculptMode;

    if (state.room === ROOM_STATE.SCULPT_ROOM && effectiveSculptMode === "orbit") {
      gestureMode = "orbit";
      return;
    }

    const hit = raycastPot(e.clientX, e.clientY);

    if (!hit) {
      gestureMode = "orbit";
      return;
    }

    if (state.room === ROOM_STATE.SCULPT_ROOM) {
      gestureMode = "sculpt";
      updateSculptPointFromHit(hit);

      // Determine whether the user grabbed left or right of the pot's axis
      // so dragging outward widens and dragging inward narrows.
      potAxisPoint.set(0, hit.point.y, 0).project(camera);
      setNdcFromClient(e.clientX, e.clientY);
      const offsetFromAxis = mouse.x - potAxisPoint.x;
      grabSide = Math.abs(offsetFromAxis) < 0.04 ? 1 : Math.sign(offsetFromAxis);

      updateGestureHUD(
        "Touch Sculpt",
        effectiveSculptMode === "height" ? "Drag up/down" : "Drag in/out",
        "Sculpt Room",
        effectiveSculptMode === "height" ? "maximize-2" : "minimize-2",
      );
      return;
    }

    if (state.room === ROOM_STATE.PAINT_ROOM) {
      gestureMode = "paint";
      const paintY = THREE.MathUtils.clamp(hit.point.y, 0, CLAY_POT.MAX_HEIGHT);
      updatePaintHighlight(paintY, geometry);
      paintHighlight.visible = true;
      paintHorizontalRing(paintY, geometry);
      updateFingerPointer(hit, pot, targetFinger, finger);
      finger.position.copy(targetFinger);
      updateGestureHUD("Touch Paint", "Painting Band", "Paint Room", "pen-tool");
      return;
    }

    if (state.room === ROOM_STATE.DRAW_ROOM) {
      gestureMode = "draw";
      updateStampHighlight(hit, pot);
      updateSculptPointFromHit(hit);
      updateGestureHUD("Touch Stamp", "Release to Stamp", "Draw Room", "target");
    }
  });

  window.addEventListener("pointermove", (e) => {
    if (!activePointers.has(e.pointerId)) {
      return;
    }

    activePointers.set(e.pointerId, { x: e.clientX, y: e.clientY });

    if (activePointers.size === 2 && gestureMode === "pinch") {
      const metrics = getTwoPointerMetrics();
      const dx = metrics.midX - prevMidX;
      const dy = metrics.midY - prevMidY;

      state.camera.targetAngle -= dx * 0.008;
      state.camera.targetVerticalAngle = THREE.MathUtils.clamp(
        state.camera.targetVerticalAngle + dy * 0.006,
        state.camera.minVerticalAngle,
        state.camera.maxVerticalAngle,
      );

      if (metrics.dist > 5 && prevPinchDist > 5) {
        const ratio = prevPinchDist / metrics.dist;
        state.showcase.targetRadius = null;
        state.camera.radius = THREE.MathUtils.clamp(
          state.camera.radius * ratio,
          3,
          8.5,
        );
      }

      prevPinchDist = metrics.dist;
      prevMidX = metrics.midX;
      prevMidY = metrics.midY;
      updateGestureHUD("Pinch / Orbit", "Camera View", getRoomLabel(state.room), "move");
      return;
    }

    if (activePointers.size !== 1) {
      return;
    }

    const dx = e.clientX - lastX;
    const dy = e.clientY - lastY;
    lastX = e.clientX;
    lastY = e.clientY;

    if (gestureMode === "orbit") {
      state.camera.targetAngle -= dx * 0.008;
      state.camera.targetVerticalAngle = THREE.MathUtils.clamp(
        state.camera.targetVerticalAngle + dy * 0.006,
        state.camera.minVerticalAngle,
        state.camera.maxVerticalAngle,
      );
      updateGestureHUD("Orbit", "Rotating Camera", getRoomLabel(state.room), "move");
      return;
    }

    if (gestureMode === "sculpt") {
      const effectiveSculptMode = e.shiftKey ? "height" : state.input.sculptMode;
      const hit = raycastPot(e.clientX, e.clientY);
      if (hit) {
        updateSculptPointFromHit(hit);
      }

      if (effectiveSculptMode === "height") {
        const heightDelta = (-dy / Math.max(window.innerHeight, 480)) * 0.14;
        onSculptDelta(0, heightDelta);
        updateGestureHUD("Touch Sculpt", "Adjusting Height", "Sculpt Room", "maximize-2");
      } else {
        const radiusDelta = (dx / Math.max(window.innerWidth, 320)) * grabSide * 0.25;
        onSculptDelta(radiusDelta, 0);
        updateGestureHUD("Touch Sculpt", "Adjusting Width", "Sculpt Room", "minimize-2");
      }
      return;
    }

    if (gestureMode === "paint") {
      const hit = raycastPot(e.clientX, e.clientY);
      if (hit) {
        const paintY = THREE.MathUtils.clamp(hit.point.y, 0, CLAY_POT.MAX_HEIGHT);
        updatePaintHighlight(paintY, geometry);
        paintHighlight.visible = true;
        paintHorizontalRing(paintY, geometry);
        updateFingerPointer(hit, pot, targetFinger, finger);
        finger.position.copy(targetFinger);
        updateGestureHUD("Touch Paint", "Painting Band", "Paint Room", "pen-tool");
      } else {
        paintHighlight.visible = false;
        finger.visible = false;
      }
      return;
    }

    if (gestureMode === "draw") {
      const hit = raycastPot(e.clientX, e.clientY);
      if (hit) {
        updateStampHighlight(hit, pot);
        updateSculptPointFromHit(hit);
        updateGestureHUD("Touch Stamp", "Release to Stamp", "Draw Room", "target");
      } else {
        hideStampHighlight();
        finger.visible = false;
      }
    }
  });

  function handlePointerEnd(e, isCancel = false) {
    if (!activePointers.has(e.pointerId)) {
      return;
    }

    if (!isCancel && gestureMode === "draw" && activePointers.size === 1) {
      const hit = raycastPot(e.clientX, e.clientY);
      if (hit && stampPattern(hit, pot)) {
        updateGestureHUD("Touch Stamp", "Pattern Stamped", "Draw Room", "check");
      }
    }

    activePointers.delete(e.pointerId);

    if (activePointers.size === 1) {
      // One finger remains after a two-finger pinch: prevent sudden jumps
      const remaining = Array.from(activePointers.values())[0];
      lastX = remaining.x;
      lastY = remaining.y;
      gestureMode = "cooldown";
      return;
    }

    if (activePointers.size === 0) {
      gestureMode = null;
      state.input.pointerActive = false;
      stopSculptSound();
      clearVisualGuides();
    }
  }

  window.addEventListener("pointerup", (e) => handlePointerEnd(e, false));
  window.addEventListener("pointercancel", (e) => handlePointerEnd(e, true));

  canvas.addEventListener(
    "wheel",
    (e) => {
      e.preventDefault();
      state.showcase.targetRadius = null;
      state.camera.radius = THREE.MathUtils.clamp(
        state.camera.radius + e.deltaY * 0.002,
        3,
        8.5,
      );
    },
    { passive: false },
  );
}
