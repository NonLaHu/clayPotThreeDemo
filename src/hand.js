import {
  FilesetResolver,
  HandLandmarker
} from "@mediapipe/tasks-vision";

let handLandmarker;

function setLoadingStatus(message) {
  const status = document.getElementById("loading-status");

  if (status) {
    status.textContent = message;
  }

  console.log(message);
}

export async function initHand() {
  try {
    setLoadingStatus("Loading MediaPipe WASM...");

    const vision = await FilesetResolver.forVisionTasks(
      "/mediapipe/wasm"
    );

    setLoadingStatus("MediaPipe WASM loaded ✓");

    setLoadingStatus("Loading hand tracking model... \n (This make take a while)");

    handLandmarker =
      await HandLandmarker.createFromOptions(
        vision,
        {
          baseOptions: {
            modelAssetPath: "/models/hand_landmarker.task"
          },

          runningMode: "VIDEO",

          numHands: 1
        }
      );

    setLoadingStatus("Hand tracking ready ✓");

    console.log("MediaPipe ready");

  } catch (error) {
    setLoadingStatus("MediaPipe failed ✕");
    console.error("MediaPipe initialization failed:", error);

    throw error;
  }
}

let lastVideoTime = -1;
let lastHand = null;

export function detectHand(video, time) {
  if (!handLandmarker || !video)
    return null;

  // MediaPipe only needs to run when the camera produced a new frame. At
  // 60 Hz rendering with a 30 fps camera this avoids running inference twice
  // on the same frame; the last landmarks are reused in between.
  if (video.currentTime === lastVideoTime) {
    return lastHand;
  }

  lastVideoTime = video.currentTime;

  const result =
    handLandmarker.detectForVideo(
      video,
      time
    );

  lastHand =
    result.landmarks.length > 0
      ? result.landmarks[0]
      : null;

  return lastHand;
}