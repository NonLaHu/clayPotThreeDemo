import { COLOR_PALETTE } from "../core/constants.js";
import { state } from "../core/state.js";
import { updateHandCursor, hideHandCursor } from "./handCursor.js";
import { createPickerScrollController } from "./pickerScroll.js";

const PICKER_TOGGLE_COOLDOWN_MS = 1000;

let overlayEl = null;
let scrollEl = null;
let upZone = null;
let downZone = null;
let scrollController = null;
let cards = [];
let closeBtn = null;
let onSelectCallback = null;
let onCloseCallback = null;
let lastToggleTime = -Infinity;

function canToggle() {
  return performance.now() - lastToggleTime >= PICKER_TOGGLE_COOLDOWN_MS;
}

function buildPicker() {
  if (overlayEl) {
    return overlayEl;
  }

  overlayEl = document.createElement("div");
  overlayEl.id = "hand-color-picker";
  overlayEl.className = "hand-pattern-picker hand-color-picker";

  overlayEl.innerHTML = `
    <div class="hand-pattern-picker-card hand-color-picker-card">
      <div class="hand-pattern-picker-header">
        <div>
          <h2>Choose a Color</h2>
          <p>Point &amp; pinch a glaze color, or hover the top/bottom zones to scroll</p>
        </div>
        <button id="color-picker-close" class="pattern-picker-close" type="button">Close</button>
      </div>
      <button type="button" class="picker-scroll-zone scroll-up" aria-label="Scroll colors up">
        <span class="picker-scroll-arrow">▲</span>
        <span>Place cursor here to scroll up</span>
      </button>
      <div class="hand-pattern-picker-scroll hand-color-picker-scroll">
        <div class="hand-color-picker-grid">
          ${COLOR_PALETTE.map(
            (color, index) => `
            <button
              type="button"
              class="hand-color-card"
              data-color-index="${index}"
            >
              <div class="hand-color-swatch" style="background: ${color.hex};"></div>
              <span class="hand-pattern-label">${color.name}</span>
            </button>
          `,
          ).join("")}
        </div>
      </div>
      <button type="button" class="picker-scroll-zone scroll-down" aria-label="Scroll colors down">
        <span class="picker-scroll-arrow">▼</span>
        <span>Place cursor here to scroll down</span>
      </button>
    </div>
  `;

  cards = Array.from(overlayEl.querySelectorAll(".hand-color-card"));
  closeBtn = overlayEl.querySelector("#color-picker-close");
  scrollEl = overlayEl.querySelector(".hand-color-picker-scroll");
  upZone = overlayEl.querySelector(".picker-scroll-zone.scroll-up");
  downZone = overlayEl.querySelector(".picker-scroll-zone.scroll-down");

  scrollController = createPickerScrollController({
    scrollEl,
    upZone,
    downZone,
    speed: 400,
  });

  overlayEl.addEventListener("click", (e) => {
    if (e.target === overlayEl) {
      closeAndNotify();
    }
  });

  closeBtn.addEventListener("click", () => {
    closeAndNotify();
  });

  cards.forEach((card) => {
    card.addEventListener("click", () => {
      const idx = Number(card.dataset.colorIndex);
      selectAndClose(idx);
    });
  });

  document.body.appendChild(overlayEl);
  return overlayEl;
}

function selectAndClose(index) {
  const cb = onSelectCallback;
  closeColorPicker({ force: true });
  if (typeof cb === "function") {
    cb(index);
  }
}

function closeAndNotify() {
  const cb = onCloseCallback;
  if (!closeColorPicker()) {
    return;
  }
  if (typeof cb === "function") {
    cb();
  }
}

export function syncColorPickerSelection(index = state.paint.selectedColorIndex) {
  cards.forEach((card) => {
    card.classList.toggle("selected", Number(card.dataset.colorIndex) === index);
  });
}

export function openColorPicker({ onSelect, onClose, force = false } = {}) {
  if (isColorPickerOpen()) {
    return false;
  }
  if (!force && !canToggle()) {
    return false;
  }

  const el = buildPicker();
  onSelectCallback = onSelect || null;
  onCloseCallback = onClose || null;
  syncColorPickerSelection(state.paint.selectedColorIndex);
  el.classList.add("open");
  lastToggleTime = performance.now();
  if (scrollController) {
    requestAnimationFrame(() => scrollController.syncEdgeState());
  }
  return true;
}

export function closeColorPicker({ force = false } = {}) {
  if (!isColorPickerOpen()) {
    hideHandCursor();
    return true;
  }
  if (!force && !canToggle()) {
    return false;
  }

  hideHandCursor();
  if (scrollController) {
    scrollController.reset();
  }
  onSelectCallback = null;
  onCloseCallback = null;
  if (overlayEl) {
    overlayEl.classList.remove("open");
  }
  lastToggleTime = performance.now();
  return true;
}

export function isColorPickerOpen() {
  return Boolean(overlayEl && overlayEl.classList.contains("open"));
}

export function updateColorPickerHand(hand) {
  if (!isColorPickerOpen()) {
    return null;
  }

  const visibleCards = scrollController
    ? scrollController.filterVisibleCards(cards)
    : cards;

  const targets = [upZone, downZone, closeBtn, ...visibleCards].filter(Boolean);

  const { hovered, x, y } = updateHandCursor(hand, targets, (el) => {
    if (el === upZone || el === downZone) {
      return;
    }
    if (el === closeBtn) {
      closeAndNotify();
      return;
    }
    const idx = Number(el.dataset.colorIndex);
    if (!Number.isNaN(idx)) {
      selectAndClose(idx);
    }
  });

  const scrollDir = scrollController
    ? scrollController.updateHandScroll(x, y)
    : null;

  if (scrollDir) {
    return { scrolling: scrollDir };
  }

  if (hovered && hovered.dataset.colorIndex !== undefined) {
    const idx = Number(hovered.dataset.colorIndex);
    return COLOR_PALETTE[idx] || null;
  }
  return null;
}
