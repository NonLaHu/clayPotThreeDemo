import * as THREE from "three";
import { SCULPT, CLAY_POT } from "../core/constants.js";
import { state } from "../core/state.js";

const MAX_SCULPT_UNDO = 20;
const STROKE_GAP_MS = 450;
const sculptHistory = [];
let lastSculptTime = 0;

export function pushSculptUndoSnapshot(clayPositions) {
  if (!clayPositions) {
    return;
  }
  sculptHistory.push(new Float32Array(clayPositions));
  if (sculptHistory.length > MAX_SCULPT_UNDO) {
    sculptHistory.shift();
  }
}

export function undoSculpt(geometry, clayPositions) {
  if (sculptHistory.length === 0 || !geometry?.attributes?.position) {
    return false;
  }

  const previous = sculptHistory.pop();
  const pos = geometry.attributes.position;
  const count = Math.min(previous.length, pos.array.length);

  for (let i = 0; i < count; i++) {
    pos.array[i] = previous[i];
    if (clayPositions) {
      clayPositions[i] = previous[i];
    }
  }

  pos.needsUpdate = true;
  geometry.computeVertexNormals();
  lastSculptTime = 0;
  return true;
}

export function deformClay(
  geometry,
  clayPositions,
  radiusChange,
  heightChange,
  maxDeform = 0.003,
) {
  if (!state.sculpt.point) {
    return;
  }

  const now = performance.now();
  if (now - lastSculptTime > STROKE_GAP_MS) {
    pushSculptUndoSnapshot(clayPositions);
  }
  lastSculptTime = now;

  const pos = geometry.attributes.position;

  for (let i = 0; i < pos.count; i++) {
    const ox = clayPositions[i * 3];

    const oy = clayPositions[i * 3 + 1];

    const oz = clayPositions[i * 3 + 2];

    const heightDistance = Math.abs(oy - state.sculpt.point.y);

    if (heightDistance > SCULPT.BRUSH_HEIGHT) {
      continue;
    }

    const brushStrength = 1 - heightDistance / SCULPT.BRUSH_HEIGHT;

    const radius = Math.sqrt(ox * ox + oz * oz);

    const angle = Math.atan2(oz, ox);

    const deformation = THREE.MathUtils.clamp(
      radiusChange * brushStrength * 3,
      -maxDeform,
      maxDeform,
    );

    const newRadius = Math.max(
      0.05,
      radius * (1 + deformation),
    );

    const heightScale = 1 + heightChange * brushStrength * 8;

    const newY = oy * heightScale;

    pos.setX(i, Math.cos(angle) * newRadius);

    pos.setZ(i, Math.sin(angle) * newRadius);

    pos.setY(i, THREE.MathUtils.clamp(newY, 0, CLAY_POT.MAX_HEIGHT));
  }

  pos.needsUpdate = true;

  for (let i = 0; i < pos.count * 3; i++) {
    clayPositions[i] = pos.array[i];
  }

  geometry.computeVertexNormals();
}