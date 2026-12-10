import { ROOM_STATE } from "../core/constants.js";
import { state } from "../core/state.js";
import {
  updateWheelSound,
  stopSculptSound,
} from "../sound.js";
import {
  updateStageUI,
  updateGestureGuide,
  updateToolbarForRoom,
} from "../UI/ui.js";
import { hideHandCursor } from "../UI/handCursor.js";
import { paintHighlight } from "../scene/create.js";
import { closePaintColorPicker } from "../paint/paintController.js";
import {
  hideStampHighlight,
  closeDrawPatternPicker,
} from "../draw/drawController.js";

let isTransitioning = false;

function runTransition(applyRoomChanges) {
  if (isTransitioning) {
    return false;
  }

  isTransitioning = true;
  const transitionOverlay = document.getElementById("transition-overlay");

  if (transitionOverlay) {
    transitionOverlay.classList.add("active");
  }

  setTimeout(() => {
    try {
      applyRoomChanges();
    } finally {
      setTimeout(() => {
        if (transitionOverlay) {
          transitionOverlay.classList.remove("active");
        }
        isTransitioning = false;
      }, 100);
    }
  }, 500);

  return true;
}

// TRANSITION: SCULPT -> PAINT
export function transitionToPaintRoom() {
  if (state.room !== ROOM_STATE.SCULPT_ROOM) {
    return false;
  }

  return runTransition(() => {
    const paintingControls = document.getElementById("painting-controls");
    const paintingDoneButton = document.getElementById("painting-done-button");

    hideHandCursor();
    state.rooms.sculptingEnvironmentGroup.visible = false;
    state.rooms.paintingEnvironmentGroup.visible = true;

    updateWheelSound(0);
    stopSculptSound();

    if (paintingControls) paintingControls.classList.add("visible");
    if (paintingDoneButton) paintingDoneButton.classList.add("visible");

    state.room = ROOM_STATE.PAINT_ROOM;
    updateStageUI(ROOM_STATE.PAINT_ROOM);
    updateGestureGuide(ROOM_STATE.PAINT_ROOM, state.input.appMode);
    updateToolbarForRoom(ROOM_STATE.PAINT_ROOM);
  });
}

// TRANSITION: PAINT -> DRAW
export function transitionToDrawRoom() {
  if (state.room !== ROOM_STATE.PAINT_ROOM) {
    return false;
  }

  return runTransition(() => {
    const paintingControls = document.getElementById("painting-controls");
    const paintingDoneButton = document.getElementById("painting-done-button");
    const drawControls = document.getElementById("draw-controls");

    paintHighlight.visible = false;
    closePaintColorPicker({ force: true });
    hideHandCursor();

    if (paintingControls) paintingControls.classList.remove("visible");
    if (paintingDoneButton) paintingDoneButton.classList.remove("visible");

    if (drawControls) drawControls.classList.add("visible");

    state.room = ROOM_STATE.DRAW_ROOM;
    updateStageUI(ROOM_STATE.DRAW_ROOM);
    updateGestureGuide(ROOM_STATE.DRAW_ROOM, state.input.appMode);
    updateToolbarForRoom(ROOM_STATE.DRAW_ROOM);
  });
}

// TRANSITION: DRAW -> PAINT (experimental back)
export function transitionToPaintFromDraw() {
  if (state.room !== ROOM_STATE.DRAW_ROOM) {
    return false;
  }

  return runTransition(() => {
    const paintingControls = document.getElementById("painting-controls");
    const paintingDoneButton = document.getElementById("painting-done-button");
    const drawControls = document.getElementById("draw-controls");

    hideStampHighlight();
    closeDrawPatternPicker({ force: true });
    hideHandCursor();
    paintHighlight.visible = false;

    if (drawControls) drawControls.classList.remove("visible");

    state.rooms.sculptingEnvironmentGroup.visible = false;
    state.rooms.paintingEnvironmentGroup.visible = true;

    if (paintingControls) paintingControls.classList.add("visible");
    if (paintingDoneButton) paintingDoneButton.classList.add("visible");

    state.room = ROOM_STATE.PAINT_ROOM;
    updateStageUI(ROOM_STATE.PAINT_ROOM);
    updateGestureGuide(ROOM_STATE.PAINT_ROOM, state.input.appMode);
    updateToolbarForRoom(ROOM_STATE.PAINT_ROOM);
  });
}

// TRANSITION: PAINT -> SCULPT (experimental back)
export function transitionToSculptFromPaint() {
  if (state.room !== ROOM_STATE.PAINT_ROOM) {
    return false;
  }

  return runTransition(() => {
    const paintingControls = document.getElementById("painting-controls");
    const paintingDoneButton = document.getElementById("painting-done-button");

    paintHighlight.visible = false;
    closePaintColorPicker({ force: true });
    hideHandCursor();

    if (paintingControls) paintingControls.classList.remove("visible");
    if (paintingDoneButton) paintingDoneButton.classList.remove("visible");

    state.rooms.paintingEnvironmentGroup.visible = false;
    state.rooms.sculptingEnvironmentGroup.visible = true;

    state.room = ROOM_STATE.SCULPT_ROOM;
    updateStageUI(ROOM_STATE.SCULPT_ROOM);
    updateGestureGuide(ROOM_STATE.SCULPT_ROOM, state.input.appMode);
    updateToolbarForRoom(ROOM_STATE.SCULPT_ROOM);
  });
}
