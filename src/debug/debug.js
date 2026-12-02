import {
  DEBUG,
  HAND_CONNECTIONS,
} from "../core/constants.js";

let container = null;
let video = null;
let canvas = null;
let ctx = null;

export function initDebug() {
  if (!DEBUG) {
    return;
  }

  container = document.createElement("div");
  container.id = "debug-cam-box";
  container.className = "debug-cam-box hidden";
  container.title = "Tap to minimize/expand camera preview";

  // -----------------------------
  // Camera debug video
  // -----------------------------

  video = document.createElement("video");
  video.className = "debug-cam-video";
  video.autoplay = true;
  video.playsInline = true;
  video.muted = true;
  video.setAttribute("playsinline", "");
  video.setAttribute("muted", "");

  // -----------------------------
  // Hand debug canvas
  // -----------------------------

  canvas = document.createElement("canvas");
  canvas.className = "debug-cam-canvas";
  canvas.width = 320;
  canvas.height = 240;

  video.addEventListener("loadedmetadata", () => {
    if (video.videoWidth && video.videoHeight) {
      canvas.width = video.videoWidth;
      canvas.height = video.videoHeight;
      container.style.aspectRatio = `${video.videoWidth} / ${video.videoHeight}`;
    }
  });

  container.addEventListener("click", () => {
    container.classList.toggle("minimized");
  });

  container.appendChild(video);
  container.appendChild(canvas);
  document.body.appendChild(container);

  ctx = canvas.getContext("2d");
}

export function setDebugCameraVisible(visible) {
  if (!container) {
    return;
  }
  container.classList.toggle("hidden", !visible);
  document.body.classList.toggle("has-debug-cam", Boolean(visible));
}

export function getDebugVideo() {
  return video;
}

export function clearDebugHand() {
  if (!ctx || !canvas) {
    return;
  }
  ctx.clearRect(0, 0, canvas.width, canvas.height);
}

export function drawHand(hand) {
  if (!DEBUG || !ctx || !canvas) {
    return;
  }

  ctx.clearRect(
    0,
    0,
    canvas.width,
    canvas.height,
  );

  // -----------------------------
  // Landmarks
  // -----------------------------

  ctx.fillStyle = "red";

  for (const point of hand) {
    const x =
      (1 - point.x) *
      canvas.width;

    const y =
      point.y *
      canvas.height;

    ctx.beginPath();

    ctx.arc(
      x,
      y,
      4,
      0,
      Math.PI * 2,
    );

    ctx.fill();
  }

  // -----------------------------
  // Connections
  // -----------------------------

  ctx.strokeStyle = "cyan";
  ctx.lineWidth = 2;

  for (const [a, b] of HAND_CONNECTIONS) {
    ctx.beginPath();

    ctx.moveTo(
      (1 - hand[a].x) *
        canvas.width,
      hand[a].y *
        canvas.height,
    );

    ctx.lineTo(
      (1 - hand[b].x) *
        canvas.width,
      hand[b].y *
        canvas.height,
    );

    ctx.stroke();
  }
}
