import { getPinchStrength } from "../interaction/gestures.js";

const RING_CIRCUMFERENCE = 2 * Math.PI * 18;
const PINCH_THRESHOLD = 0.55;
const SELECT_COOLDOWN_MS = 500;

let cursorEl = null;
let progressCircle = null;
let cursorX = null;
let cursorY = null;
let wasPinching = false;
let lastSelectTime = 0;
let lastHoveredEl = null;

function ensureCursorElement() {
  if (cursorEl) {
    return cursorEl;
  }

  cursorEl = document.createElement("div");
  cursorEl.id = "hand-cursor";
  cursorEl.className = "hand-cursor";
  cursorEl.innerHTML = `
    <svg class="hand-cursor-ring" viewBox="0 0 44 44">
      <circle class="hand-cursor-ring-bg" cx="22" cy="22" r="18"></circle>
      <circle class="hand-cursor-ring-progress" cx="22" cy="22" r="18"></circle>
    </svg>
    <div class="hand-cursor-dot"></div>
  `;

  progressCircle = cursorEl.querySelector(".hand-cursor-ring-progress");
  document.body.appendChild(cursorEl);
  return cursorEl;
}

function clearHover() {
  if (lastHoveredEl) {
    lastHoveredEl.classList.remove("hand-hover");
    lastHoveredEl = null;
  }
}

function findHoveredTarget(x, y, targets) {
  const pad = 10;
  for (const el of targets) {
    if (!el || !el.isConnected) continue;
    const rect = el.getBoundingClientRect();
    if (rect.width === 0 || rect.height === 0) continue;
    if (
      x >= rect.left - pad &&
      x <= rect.right + pad &&
      y >= rect.top - pad &&
      y <= rect.bottom + pad
    ) {
      return el;
    }
  }
  return null;
}

function isElementInteractable(el) {
  if (!el || !el.isConnected) return false;
  if (el.disabled) return false;
  const style = window.getComputedStyle(el);
  if (
    style.display === "none" ||
    style.visibility === "hidden" ||
    style.pointerEvents === "none" ||
    Number(style.opacity) === 0
  ) {
    return false;
  }
  const rect = el.getBoundingClientRect();
  return rect.width > 0 && rect.height > 0;
}

function getVisibleUniversalTargets() {
  const selectors = [
    "#hud-menu.open .hud-menu-item",
    "#measure-dropup.open .measure-row",
    "#ui-overlay .hud-controls > button",
    "#ui-overlay .hud-menu-toggle",
    "#ui-overlay .gesture-widget-icons button",
    "#touch-toolbar .touch-tool-btn",
    "#measure-chip",
  ];

  const targets = [];
  const seen = new Set();

  for (const selector of selectors) {
    const nodes = document.querySelectorAll(selector);
    for (const node of nodes) {
      if (seen.has(node)) continue;
      if (isElementInteractable(node)) {
        seen.add(node);
        targets.push(node);
      }
    }
  }

  return targets;
}

export function updateHandCursor(hand, targets = [], onPinchSelect, options = {}) {
  if (!Array.isArray(hand) || hand.length < 21 || !hand[8]) {
    hideHandCursor();
    return { hovered: null, pinch: 0, x: null, y: null };
  }

  const el = ensureCursorElement();
  const targetX = Math.max(8, Math.min(window.innerWidth - 8, (1 - hand[8].x) * window.innerWidth));
  const targetY = Math.max(8, Math.min(window.innerHeight - 8, hand[8].y * window.innerHeight));

  if (cursorX === null || cursorY === null) {
    cursorX = targetX;
    cursorY = targetY;
  } else {
    cursorX += (targetX - cursorX) * 0.35;
    cursorY += (targetY - cursorY) * 0.35;
  }

  el.style.display = "block";
  el.style.transform = `translate3d(${cursorX}px, ${cursorY}px, 0)`;

  const pinch = getPinchStrength(hand);
  const progress = Math.min(1, pinch / PINCH_THRESHOLD);

  if (progressCircle) {
    progressCircle.style.strokeDashoffset = String(RING_CIRCUMFERENCE * (1 - progress));
  }

  const hovered = findHoveredTarget(cursorX, cursorY, targets);

  if (lastHoveredEl && lastHoveredEl !== hovered) {
    lastHoveredEl.classList.remove("hand-hover");
  }
  if (hovered) {
    hovered.classList.add("hand-hover");
  }
  lastHoveredEl = hovered;

  el.classList.toggle("universal", Boolean(options.universal));
  el.classList.toggle("hovering", Boolean(hovered));
  el.classList.toggle("pinching", pinch > PINCH_THRESHOLD);

  const isPinching = pinch > PINCH_THRESHOLD;
  const now = performance.now();

  if (
    isPinching &&
    !wasPinching &&
    hovered &&
    now - lastSelectTime > SELECT_COOLDOWN_MS &&
    typeof onPinchSelect === "function"
  ) {
    lastSelectTime = now;
    onPinchSelect(hovered);
  }

  wasPinching = isPinching;

  return { hovered, pinch, x: cursorX, y: cursorY };
}

export function updateUniversalHandCursor(hand) {
  const targets = getVisibleUniversalTargets();
  return updateHandCursor(
    hand,
    targets,
    (el) => {
      if (el && typeof el.click === "function") {
        el.click();
      }
    },
    { universal: true },
  );
}

export function hideHandCursor() {
  clearHover();
  if (cursorEl) {
    cursorEl.style.display = "none";
    cursorEl.classList.remove("hovering", "pinching", "universal");
  }
  cursorX = null;
  cursorY = null;
  wasPinching = false;
}
