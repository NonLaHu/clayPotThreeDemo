import "./saveOverlay.css";

import { listSaves } from "./saveApi.js";
import { formatSaveCode } from "./code.js";

let modalEl = null;
let countEl = null;
let bodyEl = null;
let codeSwitchBtn = null;
let activeOptions = null;
let busy = false;

function escapeHtml(text) {
  return String(text || "")
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#39;");
}

function formatTimestamp(ms) {
  if (!ms || !Number.isFinite(ms)) return "";
  try {
    return new Date(ms).toLocaleString(undefined, {
      month: "short",
      day: "numeric",
      year: "numeric",
      hour: "numeric",
      minute: "2-digit",
    });
  } catch {
    return "";
  }
}

function potPlaceholderSvg() {
  return `
    <div class="save-overview-placeholder">
      <svg viewBox="0 0 80 96" fill="none" xmlns="http://www.w3.org/2000/svg" aria-hidden="true">
        <ellipse cx="40" cy="18" rx="18" ry="5" fill="#d87c46" fill-opacity="0.35" stroke="#d87c46" stroke-width="2"/>
        <path d="M22 18 C22 28, 12 40, 14 58 C16 74, 24 84, 40 84 C56 84, 64 74, 66 58 C68 40, 58 28, 58 18" fill="rgba(181,101,53,0.22)" stroke="#d87c46" stroke-width="2.5" stroke-linejoin="round"/>
        <path d="M16 48 Q40 54 64 48" stroke="#fff8dc" stroke-opacity="0.35" stroke-width="1.5" stroke-dasharray="4 4"/>
      </svg>
      <span>3D Save</span>
    </div>
  `;
}

function build() {
  if (modalEl) {
    return modalEl;
  }

  modalEl = document.createElement("div");
  modalEl.id = "save-overview-overlay";
  modalEl.className = "save-export";

  modalEl.innerHTML = `
    <div class="save-export-card save-overview-card">
      <div class="save-overview-header">
        <div class="save-overview-heading">
          <h2 class="save-export-title">Saved Pots</h2>
          <span class="save-overview-count"></span>
        </div>
        <div class="save-overview-header-actions">
          <button class="save-overview-code-btn" type="button">Load by Code</button>
          <button class="save-export-close" type="button" aria-label="Close">&times;</button>
        </div>
      </div>
      <p class="save-overview-subtitle">
        Select any saved pot below to load it back onto the studio wheel.
      </p>
      <div class="save-overview-body"></div>
    </div>
  `;

  countEl = modalEl.querySelector(".save-overview-count");
  bodyEl = modalEl.querySelector(".save-overview-body");
  codeSwitchBtn = modalEl.querySelector(".save-overview-code-btn");

  modalEl.addEventListener("click", (e) => {
    if (e.target === modalEl) {
      closeOverview();
    }
  });

  modalEl.querySelector(".save-export-close").addEventListener("click", () => {
    closeOverview();
  });

  codeSwitchBtn.addEventListener("click", () => {
    const onSwitch = activeOptions?.onSwitchToCode;
    closeOverview();
    if (typeof onSwitch === "function") {
      onSwitch();
    }
  });

  document.body.appendChild(modalEl);
  return modalEl;
}

export function closeOverview() {
  busy = false;
  activeOptions = null;
  if (modalEl) {
    modalEl.classList.remove("open");
  }
}

async function renderSaves() {
  if (!bodyEl) return;

  countEl.textContent = "";
  bodyEl.innerHTML = `<div class="save-overview-state">Loading saved pots…</div>`;

  let saves;
  try {
    saves = await listSaves();
  } catch (error) {
    bodyEl.innerHTML = `
      <div class="save-overview-state error">
        <p>Could not load saved pots.</p>
        <button class="save-confirm-btn ok save-overview-retry" type="button">Try again</button>
      </div>
    `;
    const retryBtn = bodyEl.querySelector(".save-overview-retry");
    if (retryBtn) {
      retryBtn.addEventListener("click", () => renderSaves());
    }
    return;
  }

  countEl.textContent = `${saves.length} ${saves.length === 1 ? "pot" : "pots"}`;

  if (!saves.length) {
    bodyEl.innerHTML = `
      <div class="save-overview-state">
        No saved pots yet. Use <strong>Save</strong> to store a pot, then come back here anytime.
      </div>
    `;
    return;
  }

  bodyEl.innerHTML = `
    <div class="save-overview-grid">
      ${saves
        .map((save) => {
          const code = formatSaveCode(save.id);
          const dateLabel = formatTimestamp(save.createdAt);
          const creator = save.creatorName ? escapeHtml(save.creatorName) : null;
          const thumb =
            save.hasPhoto && save.photoUrl
              ? `<img src="${escapeHtml(save.photoUrl)}" alt="Saved pot ${escapeHtml(code)}" loading="lazy" draggable="false" />`
              : potPlaceholderSvg();

          return `
            <button
              type="button"
              class="save-overview-item"
              data-save-id="${escapeHtml(save.id)}"
            >
              <div class="save-overview-thumb">
                ${thumb}
                ${save.hasPatterns ? `<span class="save-overview-badge">Patterned</span>` : ""}
              </div>
              <div class="save-overview-meta">
                <span class="save-overview-code">${escapeHtml(code)}</span>
                ${creator ? `<span class="save-overview-creator">${creator}</span>` : ""}
                ${dateLabel ? `<span class="save-overview-date">${escapeHtml(dateLabel)}</span>` : ""}
              </div>
            </button>
          `;
        })
        .join("")}
    </div>
  `;

  bodyEl.querySelectorAll(".save-overview-item").forEach((itemBtn) => {
    itemBtn.addEventListener("click", async () => {
      if (busy || !activeOptions) return;

      const id = itemBtn.dataset.saveId;
      if (!id) return;

      busy = true;
      itemBtn.classList.add("loading");

      try {
        const loaded =
          typeof activeOptions.onSelect === "function"
            ? await activeOptions.onSelect(id)
            : false;

        if (loaded) {
          closeOverview();
          return;
        }
      } catch (error) {
        console.error("Failed to load saved pot from overview:", error);
        window.alert(
          error && error.message
            ? error.message
            : "Could not load that saved pot. Please try again.",
        );
      } finally {
        busy = false;
        itemBtn.classList.remove("loading");
      }
    });
  });
}

export function showSaveOverview({ onSelect, onSwitchToCode } = {}) {
  const el = build();
  activeOptions = { onSelect, onSwitchToCode };
  busy = false;

  if (codeSwitchBtn) {
    codeSwitchBtn.style.display =
      typeof onSwitchToCode === "function" ? "inline-flex" : "none";
  }

  el.classList.add("open");
  renderSaves();

  return () => closeOverview();
}
