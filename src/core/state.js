// core/state.js

import { ROOM_STATE, COLOR } from "./constants.js";
import * as THREE from "three";


export const state = {
  room: ROOM_STATE.SCULPT_ROOM,
  video: null,

  draw : {
    selectedPatternIndex: 0,
    patternPickerActive: false,
    patternPickerAngle: 0,
  },

camera: {
  angle: 0.45,
  targetAngle: 0.45,

  verticalAngle: 0.15,
  targetVerticalAngle: 0.15,

  radius: 5,

  minVerticalAngle: -0.1,
  maxVerticalAngle: 0.8,
},

  sculpt: {
    lastHeightY: null,
    pinchActive: false,
    pinchStartX: 0,
    targetRadiusChange: 0,
    targetHeightChange: 0,
    point: null,
  },

  paint: {
    colorPickerActive: false,
    lastSpiderSign: false,
    selectedColor: COLOR[0],
    selectedColorIndex: 0,
  },

  rooms : {
    sculptingEnvironmentGroup: null,
    paintingEnvironmentGroup: null,
  },

  thumbsUp: {
    thumbsUpStartTime: null,
    thumbsUpActive: false,
    thumbsUpDuration: 2000,
  },

  input: {
    appMode: "desktop", // "mobile" | "desktop"
    cameraActive: false,
    cameraAvailable: false,
    sculptMode: "width", // "width" | "height" | "orbit"
    pointerActive: false,
  },

  glaze: {
    finishId: "matte",
  },

  showcase: {
    active: false,
    targetRadius: null,
    savedRadius: 5,
    savedVerticalAngle: 0.15,
    savedAngle: 0.45,
  },

  wheel: {
    paused: false,
  },
};