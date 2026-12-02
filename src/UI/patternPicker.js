import { PATTERNS } from "../core/constants.js";
import { state } from "../core/state.js";
import { updateHandCursor, hideHandCursor } from "./handCursor.js";

let overlayEl = null;
let cards = [];
let closeBtn = null;
let onSelectCallback = null;
let onCloseCallback = null;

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
          <p>Point &amp; pinch a pattern, or tap to select</p>
        </div>
        <button id="pattern-picker-close" class="pattern-picker-close" type="button">Close</button>
      </div>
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
  `;

  cards = Array.from(overlayEl.querySelectorAll(".hand-pattern-card"));
  closeBtn = overlayEl.querySelector("#pattern-picker-close");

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
  closePatternPicker();
  if (typeof cb === "function") {
    cb(index);
  }
}

function closeAndNotify() {
  const cb = onCloseCallback;
  closePatternPicker();
  if (typeof cb === "function") {
    cb();
  }
}

export function syncPatternPickerSelection(index = state.draw.selectedPatternIndex) {
  cards.forEach((card) => {
    card.classList.toggle("selected", Number(card.dataset.patternIndex) === index);
  });
}

export function openPatternPicker({ onSelect, onClose } = {}) {
  const el = buildPicker();
  onSelectCallback = onSelect || null;
  onCloseCallback = onClose || null;
  syncPatternPickerSelection(state.draw.selectedPatternIndex);
  el.classList.add("open");
}

export function closePatternPicker() {
  hideHandCursor();
  onSelectCallback = null;
  onCloseCallback = null;
  if (overlayEl) {
    overlayEl.classList.remove("open");
  }
}

export function isPatternPickerOpen() {
  return Boolean(overlayEl && overlayEl.classList.contains("open"));
}

export function updatePatternPickerHand(hand) {
  if (!isPatternPickerOpen()) {
    return null;
  }

  const targets = [...cards, closeBtn].filter(Boolean);
  const { hovered } = updateHandCursor(hand, targets, (el) => {
    if (el === closeBtn) {
      closeAndNotify();
      return;
    }
    const idx = Number(el.dataset.patternIndex);
    if (!Number.isNaN(idx)) {
      selectAndClose(idx);
    }
  });

  if (hovered && hovered.dataset.patternIndex !== undefined) {
    const idx = Number(hovered.dataset.patternIndex);
    return PATTERNS[idx] || null;
  }
  return null;
}
