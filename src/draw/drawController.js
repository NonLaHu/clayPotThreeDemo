import * as THREE from "three";

import { state } from "../core/state.js";
import {
  raycaster,
  mouse,
  PATTERNS
} from "../core/constants.js";
import { paintHighlight } from "../scene/create.js";

import {
  isOpenPalm,
  isSpiderManSign,
  getPinchStrength,
  getHandRotationDegrees,
} from "../interaction/gestures.js";

import {
  updateGestureHUD,
  updatePatternButtonUI,
} from "../UI/ui.js";
import {
  openPatternPicker,
  closePatternPicker,
  isPatternPickerOpen,
  updatePatternPickerHand,
  syncPatternPickerSelection,
} from "../UI/patternPicker.js";
import {
  hideHandCursor,
  updateUniversalHandCursor,
} from "../UI/handCursor.js";


const undoButton = document.getElementById("btn-undo");

if (undoButton) {
  undoButton.addEventListener("click", undoPaint);
}

let paintCanvas = null;
let paintContext = null;
let paintTexture = null;


let lastStampTime = 0;
let stampBlockedUntil = 0;
const STAMP_COOLDOWN = 500; // 0.5 second interval between stamps & after choosing pattern

const drawNormal = new THREE.Vector3();

function blockStampingFor(ms = STAMP_COOLDOWN) {
  stampBlockedUntil = Math.max(stampBlockedUntil, performance.now() + ms);
}

const PAINT_RESOLUTION = 2048;

let stampHighlight = null;

let selectedPattern = null;
let patternTexture = null;

let patternCanvas = null;
let patternContext = null;
let patternImage = null;

let paintHistory = [];

const MAX_UNDO_STEPS = 20;

let patternPickerActive = false;
let lastSpiderSign = false;
let spiderHoldFrames = 0;
const SPIDER_HOLD_FRAMES = 4;
let lastPinch = false;

// ==========================================================
// PATTERN ROTARY SELECTOR
// ==========================================================

let previousPickerAngle = null;
let pickerRotationAccumulator = 0;

const PICKER_STEP_ANGLE = 25;

// The pot is static in the draw room, so its world bounds only need to be
// recomputed when the geometry or its rotation actually changes.
const potBounds = new THREE.Box3();
const potCenter = new THREE.Vector3();
let potBoundsVersion = -1;
let potBoundsRotation = NaN;
let potHeightCache = 0;
let potRadiusCache = 0;

function updatePotBoundsCache(pot) {
  const position = pot.geometry?.attributes?.position;
  const version = position ? position.version : -1;

  if (
    version === potBoundsVersion &&
    pot.rotation.y === potBoundsRotation
  ) {
    return;
  }

  // The geometry's own bounding box is stale after vertex deformation.
  pot.geometry.computeBoundingBox();
  pot.updateWorldMatrix(true, false);

  potBounds
    .copy(pot.geometry.boundingBox)
    .applyMatrix4(pot.matrixWorld);

  potBounds.getCenter(potCenter);

  potHeightCache = potBounds.max.y - potBounds.min.y;
  potRadiusCache = Math.max(
    potBounds.max.x - potCenter.x,
    potBounds.max.z - potCenter.z,
  );

  potBoundsVersion = version;
  potBoundsRotation = pot.rotation.y;
}

function createStampHighlight(scene, pot) {
  if (stampHighlight) {
    return;
  }

  const geometry =
    new THREE.CylinderGeometry(
      1,
      1,
      1,
      96,
      1,
      true
    );

  const material =
    new THREE.MeshBasicMaterial({
      color: 0xffffff,
      transparent: true,
      opacity: 0.12,
      side: THREE.DoubleSide,
      depthWrite: false,
      depthTest: false,
    });

  stampHighlight =
    new THREE.Mesh(
      geometry,
      material
    );

  stampHighlight.visible = false;

  scene.add(
    stampHighlight
  );
}

export function updateStampHighlight(
  hit,
  pot
) {
  if (!stampHighlight) {
    return;
  }

  updatePotBoundsCache(pot);

  const stampHeight =
    selectedPattern?.height ?? 0.10;

  // ----------------------------------------------------------
  // Vertical center from finger
  // ----------------------------------------------------------

  const centerY =
    hit.point.y;

  // ----------------------------------------------------------
  // Position
  // ----------------------------------------------------------

  stampHighlight.position.set(
    potCenter.x,
    centerY,
    potCenter.z
  );

  // ----------------------------------------------------------
  // Scale cylinder
  //
  // Geometry radius = 1
  // Geometry height = 1
  // ----------------------------------------------------------

  stampHighlight.scale.set(
    potRadiusCache * 1.01,
    stampHeight,
    potRadiusCache * 1.01
  );

  stampHighlight.visible = true;
}

export function hideStampHighlight() {
  if (stampHighlight) {
    stampHighlight.visible = false;
  }
}

function savePaintState() {
  if (!paintCanvas || !paintContext) {
    return;
  }

  const imageData =
    paintContext.getImageData(
      0,
      0,
      paintCanvas.width,
      paintCanvas.height
    );

  paintHistory.push(imageData);

  // Prevent unlimited memory usage
  if (
    paintHistory.length >
    MAX_UNDO_STEPS
  ) {
    paintHistory.shift();
  }
}

export function undoPaint() {
  if (
    paintHistory.length === 0
  ) {
    console.log(
      "Nothing to undo."
    );

    return;
  }

  const previousState =
    paintHistory.pop();

  paintContext.putImageData(
    previousState,
    0,
    0
  );

  paintTexture.needsUpdate = true;

  console.log(
    "Paint undone."
  );
}

function updatePatternFromRotation(angle) {

  // ----------------------------------------------------------
  // First frame after picker activation
  // ----------------------------------------------------------

  if (previousPickerAngle === null) {
    previousPickerAngle = angle;
    return;
  }


  // ----------------------------------------------------------
  // Calculate rotation difference
  // ----------------------------------------------------------

  let delta =
    angle -
    previousPickerAngle;


  // ----------------------------------------------------------
  // Handle 0° / 360° wraparound
  // ----------------------------------------------------------

  if (delta > 180) {
    delta -= 360;
  }

  if (delta < -180) {
    delta += 360;
  }


  previousPickerAngle =
    angle;


  // ----------------------------------------------------------
  // Accumulate rotation
  // ----------------------------------------------------------

  pickerRotationAccumulator +=
    delta;


  // ----------------------------------------------------------
  // Clockwise → next pattern
  // ----------------------------------------------------------

  while (
    pickerRotationAccumulator >=
    PICKER_STEP_ANGLE
  ) {

    const currentIndex =
      state.draw.selectedPatternIndex;

    const nextIndex =
      Math.min(
        currentIndex + 1,
        PATTERNS.length - 1
      );

    if (
      nextIndex !== currentIndex
    ) {
      setSelectedPattern(
        nextIndex
      );
    }

    pickerRotationAccumulator -=
      PICKER_STEP_ANGLE;
  }


  // ----------------------------------------------------------
  // Counter-clockwise → previous pattern
  // ----------------------------------------------------------

  while (
    pickerRotationAccumulator <=
    -PICKER_STEP_ANGLE
  ) {

    const currentIndex =
      state.draw.selectedPatternIndex;

    const previousIndex =
      Math.max(
        currentIndex - 1,
        0
      );

    if (
      previousIndex !== currentIndex
    ) {
      setSelectedPattern(
        previousIndex
      );
    }

    pickerRotationAccumulator +=
      PICKER_STEP_ANGLE;
  }
}

function createPaintTexture(pot) {
  if (paintCanvas) {
    return;
  }

  paintCanvas =
    document.createElement("canvas");

  paintCanvas.width =
    PAINT_RESOLUTION;

  paintCanvas.height =
    PAINT_RESOLUTION;

  paintContext =
    paintCanvas.getContext("2d");

  // ----------------------------------------------------------
  // Start with the pot's existing color
  // ----------------------------------------------------------

  const potColor =
    pot.material.color;

  const color =
    `#${potColor.getHexString()}`;

  paintContext.fillStyle = color;

  paintContext.fillRect(
    0,
    0,
    PAINT_RESOLUTION,
    PAINT_RESOLUTION
  );

  // ----------------------------------------------------------
  // Create texture
  // ----------------------------------------------------------

  paintTexture =
    new THREE.CanvasTexture(
      paintCanvas
    );

  paintTexture.colorSpace =
    THREE.SRGBColorSpace;

  paintTexture.wrapS =
    THREE.RepeatWrapping;

  paintTexture.wrapT =
    THREE.ClampToEdgeWrapping;

  paintTexture.minFilter =
    THREE.LinearMipmapLinearFilter;

  paintTexture.magFilter =
    THREE.LinearFilter;

  // ----------------------------------------------------------
  // Apply texture
  // ----------------------------------------------------------

  if (pot.material) {
    pot.material.map =
      paintTexture;

    pot.material.needsUpdate =
      true;
  }

  paintTexture.needsUpdate = true;
}

// ==========================================================
// PATTERN LOADING
// ==========================================================
function loadPattern(pattern) {
  if (!pattern) {
    return;
  }

  const loader = new THREE.TextureLoader();

  loader.load(
    pattern.src,
    (texture) => {
      patternTexture = texture;

      texture.colorSpace = THREE.SRGBColorSpace;

      // Load PNG pixels for stamping
      const image = texture.image;

      patternCanvas = document.createElement("canvas");
      patternCanvas.width = image.width;
      patternCanvas.height = image.height;

      patternContext =
        patternCanvas.getContext("2d");

      patternContext.clearRect(
        0,
        0,
        image.width,
        image.height,
      );

      patternContext.drawImage(
        image,
        0,
        0,
      );

      patternImage = patternContext.getImageData(
        0,
        0,
        image.width,
        image.height,
      );

      console.log(
        `Pattern loaded: ${pattern.id}`,
      );
    },
    undefined,
    (error) => {
      console.error(
        `Failed to load pattern: ${pattern.src}`,
        error,
      );
    },
  );
}

function setSelectedPattern(index) {

  if (
    index < 0 ||
    index >= PATTERNS.length
  ) {
    return;
  }

  // Update global state
  state.draw.selectedPatternIndex =
    index;

  // Update actual pattern
  selectedPattern =
    PATTERNS[index];

  // Load texture
  loadPattern(
    selectedPattern
  );

  // Update HUD pattern button & picker modal
  updatePatternButtonUI(selectedPattern);
  syncPatternPickerSelection(index);
  blockStampingFor(STAMP_COOLDOWN);

  console.log(
    "Selected pattern:",
    selectedPattern.name || selectedPattern.id,
  );
}



// ==========================================================
// STAMP
// ==========================================================
export function stampPattern(hit, pot) {
  const now = performance.now();
  if (now < stampBlockedUntil) {
    return false;
  }

  if (
    !selectedPattern ||
    !patternTexture ||
    !paintContext ||
    !paintTexture
  ) {
    return false;
  }

  if (!hit.uv) {
    return false;
  }

  const canvasWidth = paintCanvas.width;
  const canvasHeight = paintCanvas.height;

  updatePotBoundsCache(pot);

  const potHeight = potHeightCache;

  const stampHeight =
    selectedPattern.height ?? 0.10;

  const patternHeight = Math.floor(
    canvasHeight * (stampHeight / potHeight)
  );

  // ----------------------------------------------------------
  // UV position
  // ----------------------------------------------------------

  const centerY =
    (1 - hit.uv.y) * canvasHeight;

  const patternY =
    centerY - patternHeight / 2;

  // Center the pattern horizontally on the raycast hit UV so the artwork
  // faces straight toward the user instead of landing on the opposite side.
  const centeredU = (((hit.uv.x - 0.5) % 1) + 1) % 1;
  const startX = centeredU * canvasWidth;

  const image = patternTexture.image;

  if (!image) {
    return false;
  }

  savePaintState();

  // ----------------------------------------------------------
  // Draw from centered start to right edge
  // ----------------------------------------------------------

  const firstWidth =
    canvasWidth - startX;

  if (firstWidth > 0) {
    paintContext.drawImage(
      image,
      0,
      0,
      image.width * (firstWidth / canvasWidth),
      image.height,

      startX,
      patternY,
      firstWidth,
      patternHeight
    );
  }

  // ----------------------------------------------------------
  // Wrap remaining part to left side
  // ----------------------------------------------------------

  const remainingWidth =
    canvasWidth - firstWidth;

  if (remainingWidth > 0) {
    paintContext.drawImage(
      image,
      image.width * (firstWidth / canvasWidth),
      0,
      image.width * (remainingWidth / canvasWidth),
      image.height,

      0,
      patternY,
      remainingWidth,
      patternHeight
    );
  }

  paintTexture.needsUpdate = true;
  lastStampTime = now;
  blockStampingFor(STAMP_COOLDOWN);

  console.log(
    `Pattern started at UV X: ${hit.uv.x.toFixed(3)}`
  );

  return true;
}

export function initDraw(
  scene,
  pot
) {
  createStampHighlight(
    scene,
    pot
  );

  createPaintTexture(
    pot
  );

  setSelectedPattern(state.draw.selectedPatternIndex || 0);

}

export function openDrawPatternPicker({ force = false } = {}) {
  const opened = openPatternPicker({
    force,
    onSelect: (idx) => {
      setSelectedPattern(idx);
      patternPickerActive = false;
      state.draw.patternPickerActive = false;
      lastPinch = true;
      blockStampingFor(STAMP_COOLDOWN);
    },
    onClose: () => {
      patternPickerActive = false;
      state.draw.patternPickerActive = false;
      lastPinch = true;
      blockStampingFor(STAMP_COOLDOWN);
    },
  });
  if (!opened) {
    return false;
  }
  patternPickerActive = true;
  state.draw.patternPickerActive = true;
  return true;
}

export function closeDrawPatternPicker({ force = false } = {}) {
  if (!closePatternPicker({ force })) {
    return false;
  }
  patternPickerActive = false;
  state.draw.patternPickerActive = false;
  lastPinch = true;
  blockStampingFor(STAMP_COOLDOWN);
  return true;
}


// ==========================================================
// PATTERN SELECTION
// ==========================================================

export function selectPattern(index, scene) {
  if (
    index < 0 ||
    index >= PATTERNS.length
  ) {
    return;
  }

  setSelectedPattern(index);

}


// ==========================================================
// DRAW ROOM HAND INPUT
// ==========================================================
export function updateDrawHandInput({
  hand,
  camera,
  pot,
  targetFinger,
  finger,
}) {
  const index = hand[8];

  const pinch =
    getPinchStrength(hand);

  const openPalm =
    isOpenPalm(hand);

  const spiderSign =
    isSpiderManSign(hand);


  // ==========================================================
  // SPIDER-MAN SIGN → TOGGLE PATTERN PICKER (4-frame debounce)
  // ==========================================================
  if (spiderSign) {
    spiderHoldFrames++;
  } else {
    spiderHoldFrames = 0;
  }

  if (spiderHoldFrames === SPIDER_HOLD_FRAMES) {
    if (patternPickerActive || isPatternPickerOpen()) {
      closeDrawPatternPicker();
    } else {
      openDrawPatternPicker();
    }

    previousPickerAngle = null;
    pickerRotationAccumulator = 0;

    console.log(
      "Pattern picker:",
      patternPickerActive ? "ON" : "OFF",
    );
  }

  lastSpiderSign =
    spiderSign;


  // ==========================================================
  // PATTERN PICKER MODE (HAND CURSOR + PINCH TO SELECT)
  // ==========================================================
  if (patternPickerActive && isPatternPickerOpen()) {
    lastPinch = true;

    const hoveredPattern = updatePatternPickerHand(hand);
    const selectedIndex = state.draw.selectedPatternIndex;
    const selected = PATTERNS[selectedIndex];
    let label = `Current: ${selected?.name || selected?.id || "Pattern"}`;
    if (hoveredPattern && hoveredPattern.scrolling) {
      label = hoveredPattern.scrolling === "up" ? "Scrolling Up..." : "Scrolling Down...";
    } else if (hoveredPattern) {
      label = `Pinch: ${hoveredPattern.name || hoveredPattern.id}`;
    }

    updateGestureHUD(
      "Pattern Picker",
      label,
      "Draw Room",
      "grid",
    );

    if (stampHighlight) {
      stampHighlight.visible = false;
    }

    finger.visible = false;
    return;
  }


  // ==========================================================
  // NORMAL DRAW MODE
  // ==========================================================

  // OPEN PALM → CAMERA
  if (
    openPalm &&
    pinch <= 0.5
  ) {
    hideHandCursor();
    hideStampHighlight();
    finger.visible = false;

    updateGestureHUD(
      "Open Palm",
      "Camera Rotation",
      "Draw Room",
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
  // INDEX → POT
  // ==========================================================

  mouse.x =
    1 - index.x * 2;

  mouse.y =
    1 - index.y * 2;

  raycaster.setFromCamera(
    mouse,
    camera,
  );

  const hits =
    raycaster.intersectObject(
      pot
    );

  if (!hits.length) {
    if (stampHighlight) {
      stampHighlight.visible = false;
    }

    finger.visible = false;
    lastPinch = false;

    // Red dot exceeded outside pot -> show universal 2D hand cursor
    updateUniversalHandCursor(hand);
    return;
  }


  // ==========================================================
  // HIT
  // ==========================================================

  hideHandCursor();

  const hit = hits[0];

  if (hit.face) {
    drawNormal.copy(hit.face.normal).transformDirection(pot.matrixWorld);
    targetFinger.copy(hit.point).addScaledVector(drawNormal, 0.03);
    finger.visible = true;
  }

  updateStampHighlight(
    hit,
    pot
  );


  // ==========================================================
  // PINCH → STAMP (0.5s interval)
  // ==========================================================
  const pinchActive = pinch > 0.5;

  if (pinchActive && !lastPinch) {
    if (stampPattern(hit, pot)) {
      updateGestureHUD(
        "Pinch",
        "Pattern Stamped",
        "Draw Room",
        "check",
      );
    }
  }

  lastPinch = pinchActive;
}

// ==========================================================
// PATTERN STATE — SAVE / RESTORE
// ==========================================================

/**
 * Snapshot of the stamped pattern layer (the paint/stamp texture applied to
 * the pot) plus the currently selected pattern, for inclusion in a save file.
 * Returns null when the paint canvas has not been created yet.
 */
export function getPatternState() {
  if (!paintCanvas || !paintContext) {
    return null;
  }

  return {
    canvasData: paintCanvas.toDataURL("image/png"),
    selectedIndex: state.draw.selectedPatternIndex,
  };
}

/**
 * Restore a previously saved pattern layer onto the pot. Recreates the paint
 * canvas/texture if missing, re-attaches it to the material, reselects the
 * saved pattern, and clears the undo history for a fresh start on load.
 */
export function restorePatternState(saved, pot) {
  if (!saved || typeof saved.canvasData !== "string") {
    return;
  }

  // Recreate texture state if this pot hasn't been initialized for drawing.
  if (!paintCanvas || !paintTexture) {
    createPaintTexture(pot);
  }

  if (!paintCanvas || !paintContext) {
    return;
  }

  return new Promise((resolve) => {
    const img = new Image();
    img.onload = () => {
      paintContext.clearRect(0, 0, paintCanvas.width, paintCanvas.height);
      paintContext.drawImage(img, 0, 0, paintCanvas.width, paintCanvas.height);

      // Re-attach the texture to the pot material.
      if (pot.material && paintTexture) {
        pot.material.map = paintTexture;
        pot.material.needsUpdate = true;
        paintTexture.needsUpdate = true;
      }

      // Reselect the saved pattern if an index was provided.
      if (typeof saved.selectedIndex === "number") {
        setSelectedPattern(saved.selectedIndex);
      }

      // Fresh undo history on load.
      paintHistory.length = 0;

      resolve();
    };
    img.onerror = () => resolve();
    img.src = saved.canvasData;
  });
}