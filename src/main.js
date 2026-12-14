import * as THREE from "three";
import { RoomEnvironment } from "three/examples/jsm/environments/RoomEnvironment.js";
import "./style.css";

import { setupEnvironment } from "./environment.js";
import { setupPaintingEnvironment } from "./paintingEnvironment.js";
import { initHand, detectHand } from "./hand.js";


import {
  selectPattern,
  initDraw,
  getPatternState,
  restorePatternState,
  undoPaint,
  openDrawPatternPicker,
  closeDrawPatternPicker,
} from "./draw/drawController.js";
import {
  openPaintColorPicker,
  closePaintColorPicker,
  undoPaintColor,
} from "./paint/paintController.js";
import { hideHandCursor } from "./UI/handCursor.js";

import {
  initDebug,
  getDebugVideo,
  drawHand,
  setDebugCameraVisible,
  clearDebugHand,
} from "./debug/debug.js";
import { state } from "./core/state.js";
import { measurePot } from "./core/measure.js";
import {
  ROOM_STATE,
  PAINT,
  COLOR,
  COLOR_PALETTE,
  CLAY_POT,
  SCULPT,
  COLOR_COUNT,
  GLAZE_FINISHES,
  raycaster,
  mouse,
  RETRY_DELAY,
  PATTERNS
} from "./core/constants.js";

import {
  transitionToPaintRoom,
  transitionToDrawRoom,
  transitionToPaintFromDraw,
  transitionToSculptFromPaint,
  jumpToRoom,
} from "./rooms/roomcontroller.js";
import { create, ground, paintHighlight, targetFinger, finger, light } from "./scene/create.js";
import { adjustColorBrightness } from "./scene/functions.js";
import { deformClay, undoSculpt } from "./sculpt/clayDeformer.js";

import { updateHandInput } from "./interaction/handInput.js";
import { initPointerInput } from "./interaction/pointerInput.js";
import {
  initUI,
  updateGestureHUD,
  updateGestureGuide,
  updateColorButtonUI,
  updatePatternButtonUI,
  updateGlazeButtonUI,
  setCameraButtonState,
  setVersionButtonState,
  updateStageUI,
  createThumbsUpTimer,
  showThumbsUpTimer,
  hideThumbsUpTimer,
  updateThumbsUpTimer,
  createMeasurementsReadout,
  updateMeasurementsUI,
} from "./UI/ui.js";
import { openGestureTest, closeGestureTest } from "./UI/gestureTest.js";
import { confirmReset } from "./UI/resetConfirm.js";
import { openStageConfirm, closeStageConfirm, isStageConfirmOpen } from "./UI/stageConfirm.js";

import { createSaveFlow } from "./save/saveFlow.js";
import { restorePotFromSave } from "./save/restorePot.js";

import {
  initSound,
  resumeSound,
  setSoundEnabled,
  updateWheelSound,
  updateSculptSound,
  stopSculptSound,
} from "./sound.js";

const DEBUG = true;

// inital status-----------------
paintHighlight.userData.hideInPoster = true;
paintHighlight.visible = false;

finger.userData.hideInPoster = true;

light.position.set(3, 5, 3);
light.castShadow = true;
light.shadow.mapSize.width = 1024;
light.shadow.mapSize.height = 1024;
light.shadow.camera.near = 0.5;
light.shadow.camera.far = 50;

//LOADING
const loadingScreen = document.getElementById("loading-screen");
const loadingStatus = document.getElementById("loading-status");


function setLoadingStatus(message) {
  if (loadingStatus) {
    loadingStatus.textContent = message;
  }
}

function hideLoadingScreen() {
  loadingScreen?.classList.add("hidden");
}

function sleep(ms) {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

// CAMERA / WEBCAM
let cameraStream = null;
let handInitialized = false;

function stopCamera() {
  if (cameraStream) {
    cameraStream.getTracks().forEach((track) => {
      track.stop();
    });
    cameraStream = null;
  }

  const video = getDebugVideo();
  if (video) {
    video.srcObject = null;
  }

  state.input.cameraActive = false;
  setDebugCameraVisible(false);
  clearDebugHand();
  setCameraButtonState(false, state.input.cameraAvailable);
}

async function startCamera() {
  if (!navigator.mediaDevices || typeof navigator.mediaDevices.getUserMedia !== "function") {
    throw new Error("Camera API requires HTTPS or localhost.");
  }

  const video = getDebugVideo();

  // Stop previous stream if retrying
  if (cameraStream) {
    cameraStream.getTracks().forEach((track) => {
      track.stop();
    });
  }

  cameraStream =
    await navigator.mediaDevices.getUserMedia({
      video: {
        facingMode: "user",
        width: { ideal: 640 },
        height: { ideal: 480 },
      },
      audio: false,
    });

  if (video) {
    video.srcObject = cameraStream;
    await video.play();
  }

  state.input.cameraActive = true;
  state.input.cameraAvailable = true;
  setDebugCameraVisible(true);
  setCameraButtonState(true, true);

  console.log("camera ready");
}

async function toggleCamera() {
  if (state.input.cameraActive) {
    stopCamera();
    return;
  }

  try {
    await startCamera();
    if (!handInitialized) {
      await initHand();
      handInitialized = true;
    }
  } catch (error) {
    console.warn("Could not enable camera:", error);
    stopCamera();
    window.alert(
      "Could not start camera. Make sure camera permission is allowed and the page is opened over HTTPS (or use Touch / Mouse controls).",
    );
  }
}
// SCENE
let patternScene = null;
const scene = new THREE.Scene();
scene.background = new THREE.Color(0x111111);
patternScene = scene;

// SCULPTING ENVIRONMENT
state.rooms.sculptingEnvironmentGroup = new THREE.Group();
setupEnvironment(state.rooms.sculptingEnvironmentGroup);
scene.add(state.rooms.sculptingEnvironmentGroup);

// PAINTING ENVIRONMENT
state.rooms.paintingEnvironmentGroup = new THREE.Group();
setupPaintingEnvironment(state.rooms.paintingEnvironmentGroup);
state.rooms.paintingEnvironmentGroup.visible = false;
scene.add(state.rooms.paintingEnvironmentGroup);
state.rooms.sculptingEnvironmentGroup.userData.hideInPoster = true;
state.rooms.paintingEnvironmentGroup.userData.hideInPoster = true;

// CAMERA
const camera = new THREE.PerspectiveCamera(
  45,
  window.innerWidth / window.innerHeight,
  0.1,
  100,
);

camera.position.set(3, 2.5, 5);
camera.lookAt(0, 1, 0);



// RENDERER
// preserveDrawingBuffer is intentionally off: every capture path renders to
// an offscreen render target (see save/poster.js), never reads the live
// canvas, so keeping the drawing buffer would only cost GPU time.
const renderer = new THREE.WebGLRenderer({
  antialias: true,
  alpha: true,
  stencil: false,
  powerPreference: "high-performance",
});

renderer.domElement.className = "webgl-canvas";
document.body.appendChild(renderer.domElement);

function updateCameraProjection() {
  const width = window.innerWidth || 1;
  const height = window.innerHeight || 1;
  const aspect = width / height;

  camera.aspect = aspect;
  camera.fov =
    aspect < 1
      ? THREE.MathUtils.clamp(45 / Math.pow(aspect, 0.45), 45, 72)
      : 45;
  camera.updateProjectionMatrix();

  renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
  renderer.setSize(width, height);
}

updateCameraProjection();

function updateCamera() {
  const radius = state.camera.radius;

  const horizontal =
    state.camera.angle;

  const vertical =
    state.camera.verticalAngle;

  camera.position.x =
    Math.sin(horizontal) *
    Math.cos(vertical) *
    radius;

  camera.position.y =
    1 +
    Math.sin(vertical) *
    radius;

  camera.position.z =
    Math.cos(horizontal) *
    Math.cos(vertical) *
    radius;

  camera.lookAt(0, 1, 0);
}

// clay pot creation
const { pot, geometry } = create();
scene.add(pot);
scene.add(ground);
ground.userData.hideInPoster = true;
scene.add(paintHighlight);
scene.add(finger);
scene.add(new THREE.HemisphereLight(0xffffff, 0x444444, 2));
scene.add(light);

// Studio reflection map scoped strictly to the pot for glossy/metallic glazes
try {
  const pmremGenerator = new THREE.PMREMGenerator(renderer);
  const roomEnv = new RoomEnvironment();
  const envTarget = pmremGenerator.fromScene(roomEnv, 0.04);
  pot.material.envMap = envTarget.texture;
  pot.material.needsUpdate = true;
  roomEnv.dispose();
  pmremGenerator.dispose();
} catch (error) {
  console.warn("Could not initialize glaze studio reflections:", error);
}

// Subtle rim light activated only during Showcase Mode
const showcaseRimLight = new THREE.PointLight(0xffe6cc, 0, 14);
showcaseRimLight.position.set(-3, 3.5, -3);
scene.add(showcaseRimLight);

function applyGlazeFinish(finishId) {
  const preset =
    GLAZE_FINISHES.find((item) => item.id === finishId) || GLAZE_FINISHES[0];

  state.glaze.finishId = preset.id;

  if (pot.material) {
    pot.material.roughness = preset.roughness;
    pot.material.metalness = preset.metalness;
    pot.material.clearcoat = preset.clearcoat;
    pot.material.clearcoatRoughness = preset.clearcoatRoughness;
    pot.material.envMapIntensity = preset.envMapIntensity;
    pot.material.needsUpdate = true;
  }

  updateGlazeButtonUI(preset);
}

function cycleGlazeFinish() {
  const currentIndex = GLAZE_FINISHES.findIndex(
    (item) => item.id === state.glaze.finishId,
  );
  const nextIndex = (currentIndex + 1) % GLAZE_FINISHES.length;
  applyGlazeFinish(GLAZE_FINISHES[nextIndex].id);
}

function setShowcaseMode(active) {
  const nextActive = Boolean(active);
  if (state.showcase.active === nextActive) {
    return;
  }

  state.showcase.active = nextActive;
  document.body.classList.toggle("showcase-mode", nextActive);

  if (nextActive) {
    state.showcase.savedRadius = state.camera.radius;
    state.showcase.savedVerticalAngle = state.camera.targetVerticalAngle;
    state.showcase.savedAngle = state.camera.targetAngle;

    state.showcase.targetRadius = 4.6;
    state.camera.targetVerticalAngle = 0.22;

    closePaintColorPicker();
    closeDrawPatternPicker();
    closeStageConfirm();
    hideHandCursor();
    hideStampHighlight();
    paintHighlight.visible = false;
    finger.visible = false;
    stopSculptSound();
    updateWheelSound(0);

    state.thumbsUp.thumbsUpActive = false;
    state.thumbsUp.thumbsUpStartTime = null;
    hideThumbsUpTimer();
  } else {
    state.showcase.targetRadius = state.showcase.savedRadius;
    state.camera.targetVerticalAngle = state.showcase.savedVerticalAngle;
  }
}

// CLAY
const initialClayPositions = geometry.attributes.position.array.slice();
const clayPositions = geometry.attributes.position.array.slice();

// UI
const saveFlow = createSaveFlow({
  renderer,
  scene,
  camera,
  geometry,
  getCameraAngle: () => state.camera.angle,
  getPatternState,
  onRestore: (save) => {
    restorePotFromSave(save, geometry);

    const pos = geometry.attributes.position;

    for (let i = 0; i < pos.count * 3; i++) {
      clayPositions[i] = pos.array[i];
    }

    // The pot shape changed; refresh shadows even in rooms where the
    // shadow maps are otherwise frozen.
    renderer.shadowMap.needsUpdate = true;

    // Restore the stamped pattern layer (if the save included one).
    if (save.patterns) {
      restorePatternState(save.patterns, pot).then(() => {});
    }

    updateGestureHUD("Save loaded", "check");
  },
});

// Store done callback for thumbs up timer
let onDoneCallback = null;

const doneAction = () => {
  switch (state.room) {
    case ROOM_STATE.SCULPT_ROOM:
      transitionToPaintRoom();
      break;

    case ROOM_STATE.PAINT_ROOM:
      initDraw(scene,pot);
      transitionToDrawRoom();
      break;

    case ROOM_STATE.DRAW_ROOM:
      console.log("Drawing complete");
      location.reload();
      break;

    default:
      console.warn(
        "Unknown room state:",
        state.room
      );
  }
};

const goBackAction = () => {
  closeStageConfirm();
  switch (state.room) {
    case ROOM_STATE.DRAW_ROOM:
      transitionToPaintFromDraw();
      break;

    case ROOM_STATE.PAINT_ROOM:
      transitionToSculptFromPaint();
      break;

    default:
      break;
  }
};

function getStageConfirmCopy(room) {
  switch (room) {
    case ROOM_STATE.SCULPT_ROOM:
      return {
        title: "Move to Paint Room?",
        hint: "Point your hand cursor at Yes or No and pinch to select.",
      };
    case ROOM_STATE.PAINT_ROOM:
      return {
        title: "Move to Draw Room?",
        hint: "Point your hand cursor at Yes or No and pinch to select.",
      };
    case ROOM_STATE.DRAW_ROOM:
      return {
        title: "Finish & start over?",
        hint: "Point your hand cursor at Yes or No and pinch to select.",
      };
    default:
      return {
        title: "Move to next stage?",
        hint: "Point your hand cursor at Yes or No and pinch to select.",
      };
  }
}

function detectInitialAppMode() {
  const isCoarsePointer =
    typeof window.matchMedia === "function" &&
    window.matchMedia("(pointer: coarse)").matches;
  const isMobileUA = /Android|iPhone|iPad|iPod|Mobile/i.test(navigator.userAgent || "");
  return isCoarsePointer || isMobileUA || window.innerWidth <= 768
    ? "mobile"
    : "desktop";
}

async function enableCameraAndHand() {
  if (!state.input.cameraAvailable) {
    return false;
  }
  try {
    await startCamera();
    if (!handInitialized) {
      await initHand();
      handInitialized = true;
    }
    return true;
  } catch (error) {
    console.warn("Could not start camera:", error);
    stopCamera();
    return false;
  }
}

async function applyAppMode(mode, { startCam = true } = {}) {
  const normalized = mode === "mobile" ? "mobile" : "desktop";
  state.input.appMode = normalized;

  document.body.classList.toggle("mode-mobile", normalized === "mobile");
  document.body.classList.toggle("mode-desktop", normalized === "desktop");

  setVersionButtonState(normalized);
  updateGestureGuide(state.room, normalized);

  if (normalized === "mobile") {
    stopCamera();
    closeGestureTest();
    closeStageConfirm();
    closePaintColorPicker({ force: true });
    closeDrawPatternPicker({ force: true });
    hideHandCursor();
  } else if (startCam && state.input.cameraAvailable && !state.input.cameraActive) {
    await enableCameraAndHand();
  }
}

initUI({
  // GESTURE TEST
  onGestureTest: () => {
    openGestureTest();
  },

  // RESET
  onReset: async () => {
    const confirmed = await confirmReset();

    if (!confirmed) {
      return;
    }

    // Hard reset: reload the page so every shape / color / pattern,
    // UI overlay and gesture state returns to the initial step.
    location.reload();
  },

  // EXPORT
  onExport: async () => {
    saveFlow.exportCurrentWork().catch((error) => {
      console.error("Save export failed:", error);

      const detail = error && error.message ? ` (${error.message})` : "";
      window.alert(
        `Could not save / export your pot. Please try again.${detail}`,
      );
    });
  },

  // LOAD PROGRESS
  onLoad: () => {
    saveFlow.loadProgress();
  },

  // SOUND
  onSoundToggle: async (enabled) => {
    if (!enabled) {
      setSoundEnabled(false);
      return;
    }

    const state = await resumeSound();

    if (state !== "running") {
      throw new Error("Audio could not be started.");
    }

    setSoundEnabled(true);
  },

  // CAMERA
  onCameraToggle: () => {
    toggleCamera();
  },

  // VERSION MODE (Mobile / Desktop)
  onVersionToggle: () => {
    const nextMode = state.input.appMode === "mobile" ? "desktop" : "mobile";
    applyAppMode(nextMode, { startCam: true });
  },

  // BACK
  onBack: goBackAction,

  // DONE
  onDone: doneAction,

  // UNDO
  onUndo: () => {
    performUndo();
  },

  // 3D VIEWER
  onView3D: () => {
    saveFlow.view3D().catch((error) => {
      console.error("Open 3D viewer failed:", error);
    });
  },

  // COLOR PICKER (Paint Room)
  onOpenColorPicker: () => {
    openPaintColorPicker();
  },

  // PATTERN PICKER (Draw Room)
  onOpenPatternPicker: () => {
    openDrawPatternPicker();
  },

  // GLAZE FINISH
  onGlazeCycle: () => {
    cycleGlazeFinish();
  },

  // SHOWCASE MODE
  onShowcaseToggle: () => {
    setShowcaseMode(!state.showcase.active);
  },
});

// Sync initial color / pattern / glaze button previews
updateColorButtonUI(COLOR_PALETTE[state.paint.selectedColorIndex] || COLOR_PALETTE[0]);
updatePatternButtonUI(PATTERNS[state.draw.selectedPatternIndex] || PATTERNS[0]);
applyGlazeFinish(state.glaze.finishId);

function performUndo() {
  switch (state.room) {
    case ROOM_STATE.SCULPT_ROOM:
      if (undoSculpt(geometry, clayPositions)) {
        renderer.shadowMap.needsUpdate = true;
        updateMeasurementsUI(measurePot(geometry));
      }
      break;

    case ROOM_STATE.PAINT_ROOM:
      undoPaintColor(geometry);
      break;

    case ROOM_STATE.DRAW_ROOM:
      undoPaint();
      break;

    default:
      break;
  }
}

// Presenter hotkeys:
// S = Showcase Mode, G = Cycle Glaze, Esc = Exit Showcase
// Z / Ctrl+Z = Undo, Space = Pause/Resume Wheel, 1/2/3 = Jump Rooms
window.addEventListener("keydown", (e) => {
  const target = e.target;
  if (
    target &&
    (target.tagName === "INPUT" ||
      target.tagName === "TEXTAREA" ||
      target.tagName === "SELECT" ||
      target.isContentEditable)
  ) {
    return;
  }

  // Allow Ctrl+Z / Cmd+Z as well as bare Z
  if ((e.ctrlKey || e.metaKey) && !e.shiftKey && !e.altKey) {
    if (e.key === "z" || e.key === "Z") {
      e.preventDefault();
      performUndo();
    }
    return;
  }

  if (e.ctrlKey || e.metaKey || e.altKey) {
    return;
  }

  if (e.key === "s" || e.key === "S") {
    e.preventDefault();
    setShowcaseMode(!state.showcase.active);
  } else if (e.key === "Escape" && state.showcase.active) {
    e.preventDefault();
    setShowcaseMode(false);
  } else if (e.key === "g" || e.key === "G") {
    e.preventDefault();
    cycleGlazeFinish();
  } else if (e.key === "z" || e.key === "Z") {
    e.preventDefault();
    performUndo();
  } else if (e.code === "Space" || e.key === " ") {
    e.preventDefault();
    state.wheel.paused = !state.wheel.paused;
    if (state.wheel.paused) {
      updateWheelSound(0);
    }
  } else if (e.key === "1") {
    e.preventDefault();
    closeStageConfirm();
    jumpToRoom(ROOM_STATE.SCULPT_ROOM);
  } else if (e.key === "2") {
    e.preventDefault();
    closeStageConfirm();
    jumpToRoom(ROOM_STATE.PAINT_ROOM);
  } else if (e.key === "3") {
    e.preventDefault();
    closeStageConfirm();
    jumpToRoom(ROOM_STATE.DRAW_ROOM, {
      onBeforeEnterDraw: () => initDraw(scene, pot),
    });
  }
});

// Initialize thumbs up timer UI
createThumbsUpTimer();

// Initialize measurements readout
createMeasurementsReadout();

// POINTER / TOUCH SCULPTING, PAINTING, STAMPING, ORBIT
let pointerSculptUntil = 0;

initPointerInput({
  canvas: renderer.domElement,
  camera,
  pot,
  geometry,
  targetFinger,
  finger,
  onSculptDelta: (radiusDelta, heightDelta) => {
    if (state.room !== ROOM_STATE.SCULPT_ROOM) return;
    deformClay(geometry, clayPositions, radiusDelta, heightDelta, 0.035);
    const strength = THREE.MathUtils.clamp(
      (Math.abs(radiusDelta) + Math.abs(heightDelta)) * 18,
      0.15,
      1,
    );
    updateSculptSound(strength);
    pointerSculptUntil = performance.now() + 120;
  },
});

// HAND SETUP (auto-detect mobile vs desktop; fallback to touch if camera unavailable)
async function setup() {
  const hasMediaDevices = Boolean(
    navigator.mediaDevices && typeof navigator.mediaDevices.getUserMedia === "function",
  );
  state.input.cameraAvailable = hasMediaDevices;

  const initialMode = detectInitialAppMode();
  await applyAppMode(initialMode, { startCam: false });
  updateStageUI(state.room);

  if (initialMode === "mobile") {
    state.input.cameraActive = false;
    setDebugCameraVisible(false);
    setCameraButtonState(false, hasMediaDevices);
    setLoadingStatus("Starting Mobile Touch Studio...");
  } else if (hasMediaDevices) {
    try {
      setLoadingStatus("Starting camera...");
      await startCamera();

      setLoadingStatus("Loading hand tracking...");
      await initHand();
      handInitialized = true;
    } catch (error) {
      console.warn("Hand tracking unavailable, using touch/pointer mode:", error);
      stopCamera();
      setLoadingStatus("Camera unavailable — using Touch / Mouse mode");
    }
  } else {
    state.input.cameraActive = false;
    setDebugCameraVisible(false);
    setCameraButtonState(false, false);
    setLoadingStatus("Starting in Touch / Mouse mode...");
  }

  setLoadingStatus("Initializing audio...");
  initSound();

  setLoadingStatus("Preparing scene...");
  await new Promise(requestAnimationFrame);

  setLoadingStatus("Ready!");
  await sleep(350);

  hideLoadingScreen();
  animate();
  console.log("Application ready");
}

initDebug();
setup();

// CLAY UPDATE
function updateClay() {
  const radiusInput = Math.abs(state.sculpt.targetRadiusChange);
  const heightInput = Math.abs(state.sculpt.targetHeightChange);
  const inputStrength = THREE.MathUtils.clamp(
    (radiusInput + heightInput) / (SCULPT.MAX_FORCE * 2),
    0,
    1,
  );
  if (radiusInput > 0 || heightInput > 0) {
    deformClay(
      geometry,
      clayPositions,
      state.sculpt.targetRadiusChange,
      state.sculpt.targetHeightChange,
    );
    updateSculptSound(inputStrength);
  } else if (performance.now() > pointerSculptUntil) {
    stopSculptSound();
  }
  state.sculpt.targetRadiusChange = 0;
  state.sculpt.targetHeightChange = 0;
}



// ANIMATION
let lastMeasureUpdate = 0;
let lastMeasuredPosVersion = -1;
let lastFrameTime = performance.now();
const MEASURE_UPDATE_INTERVAL = 150; // live dimensions throttled to ~150ms when geometry changes

// Shadow maps only need to refresh while the pottery wheel spins. The paint
// and draw rooms have a static pot, so freeze the maps after one final update.
let shadowRoom = null;
let shadowShowcase = false;

function getRoomHudLabel(room) {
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

function animate() {
  requestAnimationFrame(animate);

  const nowMs = performance.now();
  const dt = Math.min((nowMs - lastFrameTime) / 1000, 0.05);
  lastFrameTime = nowMs;

  if (state.room !== shadowRoom || state.showcase.active !== shadowShowcase) {
    shadowRoom = state.room;
    shadowShowcase = state.showcase.active;
    renderer.shadowMap.autoUpdate =
      state.room === ROOM_STATE.SCULPT_ROOM || state.showcase.active;
    renderer.shadowMap.needsUpdate = true;
  }

  const video = getDebugVideo();
  const canDetectHand =
    !state.showcase.active &&
    state.input.appMode === "desktop" &&
    state.input.cameraActive &&
    handInitialized &&
    !state.input.pointerActive &&
    video &&
    video.readyState >= 2;
  const hand = canDetectHand ? detectHand(video, nowMs) : null;

  if (hand && hand.length >= 21) {
    // DEBUG HAND
    drawHand(hand);

    // PROCESS HAND ONCE
    updateHandInput({
      hand,
      camera,
      pot,
      geometry,
      targetFinger,
      finger
    });

    finger.position.lerp(targetFinger, 0.2);
  } else {
    hideHandCursor();
    if (!state.input.pointerActive) {
      state.sculpt.lastHeightY = null;
      state.sculpt.pinchActive = false;
      if (!state.input.cameraActive || state.input.appMode === "mobile") {
        finger.visible = false;
      } else {
        clearDebugHand();
      }
      if (isStageConfirmOpen()) {
        updateGestureHUD("Confirm Stage", "Select Yes or No", getRoomHudLabel(state.room), "help-circle");
      } else {
        const useCamLabel = state.input.appMode === "desktop" && state.input.cameraActive;
        updateGestureHUD(
          useCamLabel ? "No Gesture" : "Touch Mode",
          useCamLabel ? "Waiting..." : "Drag pot or orbit",
          getRoomHudLabel(state.room),
          useCamLabel ? "activity" : "smartphone",
        );
      }
      if (performance.now() > pointerSculptUntil) {
        stopSculptSound();
      }
    }
  }

  // THUMBS UP TIMER UPDATE -> open confirmation modal with hand cursor Yes/No
  if (state.thumbsUp.thumbsUpActive && state.thumbsUp.thumbsUpStartTime) {
    const elapsed = performance.now() - state.thumbsUp.thumbsUpStartTime;
    const progress = Math.min(elapsed / state.thumbsUp.thumbsUpDuration, 1);
    showThumbsUpTimer();
    updateThumbsUpTimer(progress);
    
    if (progress >= 1) {
      state.thumbsUp.thumbsUpActive = false;
      state.thumbsUp.thumbsUpStartTime = null;
      hideThumbsUpTimer();

      const copy = getStageConfirmCopy(state.room);
      openStageConfirm({
        title: copy.title,
        hint: copy.hint,
        onConfirm: () => doneAction(),
      });
    }
  } else {
    hideThumbsUpTimer();
  }

  // CAMERA & SHOWCASE TRANSITIONS
  state.camera.angle +=
    THREE.MathUtils.lerp(
      0,
      state.camera.targetAngle -
        state.camera.angle,
      0.1,
    );

  state.camera.verticalAngle +=
    THREE.MathUtils.lerp(
      0,
      state.camera.targetVerticalAngle -
        state.camera.verticalAngle,
      0.1,
    );

  if (state.showcase.targetRadius !== null) {
    state.camera.radius = THREE.MathUtils.lerp(
      state.camera.radius,
      state.showcase.targetRadius,
      0.08,
    );
    if (Math.abs(state.camera.radius - state.showcase.targetRadius) < 0.01) {
      state.camera.radius = state.showcase.targetRadius;
      state.showcase.targetRadius = null;
    }
  }

  showcaseRimLight.intensity = THREE.MathUtils.lerp(
    showcaseRimLight.intensity,
    state.showcase.active ? 2.2 : 0,
    0.08,
  );

  updateCamera();

  // CLAY
  if (state.room === ROOM_STATE.SCULPT_ROOM && !state.showcase.active) {
    updateClay();
  }

  // POTTERY WHEEL / SHOWCASE TURNTABLE
  if (state.showcase.active) {
    pot.rotation.y += 0.45 * dt;
    updateWheelSound(0);
  } else if (state.room === ROOM_STATE.SCULPT_ROOM) {
    if (!state.wheel.paused) {
      const time = nowMs * 0.001;
      const WHEEL_BASE_SPEED = 0.5;
      const WHEEL_WAVE = Math.sin(time * 0.7) * 0.08;
      const WHEEL_SPEED = WHEEL_BASE_SPEED + WHEEL_WAVE;
      pot.rotation.y += WHEEL_SPEED;
      updateWheelSound(WHEEL_SPEED / WHEEL_BASE_SPEED);
    } else {
      updateWheelSound(0);
    }
  } else {
    updateWheelSound(0);
  }

  // LIVE DIMENSIONS (react to geometry changes, throttled to ~150ms)
  const posAttr = geometry.attributes.position;
  if (
    posAttr.version !== lastMeasuredPosVersion &&
    nowMs - lastMeasureUpdate >= MEASURE_UPDATE_INTERVAL
  ) {
    lastMeasuredPosVersion = posAttr.version;
    lastMeasureUpdate = nowMs;
    updateMeasurementsUI(measurePot(geometry));
  }

  // RENDER
  renderer.render(scene, camera);
}


// RESIZE
window.addEventListener("resize", updateCameraProjection);
window.addEventListener("orientationchange", () => {
  setTimeout(updateCameraProjection, 100);
});
