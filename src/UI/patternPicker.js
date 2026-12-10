import { PATTERNS } from "../core/constants.js";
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
  overlayEl.id = "hand-pattern-picker";
  overlayEl.className = "hand-pattern-picker";

  overlayEl.innerHTML = `
    <div class="hand-pattern-picker-card">
      <div class="hand-pattern-picker-header">
        <div>
          <h2>Choose a Pattern</h2>
          <p>Point &amp; pinch a pattern, or hover the top/bottom zones to scroll</p>
        </div>
        <button id="pattern-picker-close" class="pattern-picker-close" type="button">Close</button>
      </div>
      <button type="button" class="picker-scroll-zone scroll-up" aria-label="Scroll patterns up">
        <span class="picker-scroll-arrow">▲</span>
        <span>Place cursor here to scroll up</span>
      </button>
      <div class="hand-pattern-picker-scroll">
        <div class="hand-pattern-picker-grid">
          ${PATTERNS.map(
            (pattern, index) => `
            <button
              type="button"
              class="hand-pattern-card"
              data-pattern-index="${index}"
            >
              <div class="hand-pattern-thumb">
                <img src="${pattern.src}" alt="${pattern.name || pattern.id}" draggable="false" />
              </div>
              <span class="hand-pattern-label">${pattern.name || pattern.id}</span>
            </button>
          `,
          ).join("")}
        </div>
      </div>
      <button type="button" class="picker-scroll-zone scroll-down" aria-label="Scroll patterns down">
        <span class="picker-scroll-arrow">▼</span>
        <span>Place cursor here to scroll down</span>
      </button>
    </div>
  `;

  cards = Array.from(overlayEl.querySelectorAll(".hand-pattern-card"));
  closeBtn = overlayEl.querySelector("#pattern-picker-close");
  scrollEl = overlayEl.querySelector(".hand-pattern-picker-scroll");
  upZone = overlayEl.querySelector(".picker-scroll-zone.scroll-up");
  downZone = overlayEl.querySelector(".picker-scroll-zone.scroll-down");

  scrollController = createPickerScrollController({
    scrollEl,
    upZone,
    downZone,
    speed: 440,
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
      const idx = Number(card.dataset.patternIndex);
      selectAndClose(idx);
    });
  });

  document.body.appendChild(overlayEl);
  return overlayEl;
}

function selectAndClose(index) {
  const cb = onSelectCallback;
  closePatternPicker({ force: true });
  if (typeof cb === "function") {
    cb(index);
  }
}

function closeAndNotify() {
  const cb = onCloseCallback;
  if (!closePatternPicker()) {
    return;
  }
  if (typeof cb === "function") {
    cb();
  }
}

export function syncPatternPickerSelection(index = state.draw.selectedPatternIndex) {
  cards.forEach((card) => {
    card.classList.toggle("selected", Number(card.dataset.patternIndex) === index);
  });
}

export function openPatternPicker({ onSelect, onClose, force = false } = {}) {
  if (isPatternPickerOpen()) {
    return false;
  }
  if (!force && !canToggle()) {
    return false;
  }

  const el = buildPicker();
  onSelectCallback = onSelect || null;
  onCloseCallback = onClose || null;
  syncPatternPickerSelection(state.draw.selectedPatternIndex);
  el.classList.add("open");
  lastToggleTime = performance.now();
  if (scrollController) {
    requestAnimationFrame(() => scrollController.syncEdgeState());
  }
  return true;
}

export function closePatternPicker({ force = false } = {}) {
  if (!isPatternPickerOpen()) {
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

export function isPatternPickerOpen() {
  return Boolean(overlayEl && overlayEl.classList.contains("open"));
}

export function updatePatternPickerHand(hand) {
  if (!isPatternPickerOpen()) {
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
    const idx = Number(el.dataset.patternIndex);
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

  if (hovered && hovered.dataset.patternIndex !== undefined) {
    const idx = Number(hovered.dataset.patternIndex);
    return PATTERNS[idx] || null;
  }
  return null;
}
