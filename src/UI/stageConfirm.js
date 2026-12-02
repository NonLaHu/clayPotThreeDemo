import { updateHandCursor, hideHandCursor } from "./handCursor.js";

let modalEl = null;
let yesBtn = null;
let noBtn = null;
let titleEl = null;
let hintEl = null;
let activeConfirm = null;

function buildModal() {
  if (modalEl) {
    return modalEl;
  }

  modalEl = document.createElement("div");
  modalEl.id = "stage-confirm-overlay";
  modalEl.className = "reset-confirm";

  modalEl.innerHTML = `
    <div class="reset-confirm-card stage-confirm-card">
      <h2 class="reset-confirm-title" id="stage-confirm-title">Move to next stage?</h2>
      <p class="reset-confirm-hint" id="stage-confirm-hint">
        Move your hand to highlight an option and pinch to select.
      </p>
      <div class="reset-confirm-actions stage-confirm-actions">
        <button id="stage-confirm-no" class="reset-confirm-btn cancel stage-confirm-btn" type="button">No</button>
        <button id="stage-confirm-yes" class="reset-confirm-btn ok stage-confirm-btn" type="button">Yes</button>
      </div>
    </div>
  `;

  titleEl = modalEl.querySelector("#stage-confirm-title");
  hintEl = modalEl.querySelector("#stage-confirm-hint");
  noBtn = modalEl.querySelector("#stage-confirm-no");
  yesBtn = modalEl.querySelector("#stage-confirm-yes");

  modalEl.addEventListener("click", (e) => {
    if (e.target === modalEl) {
      resolveConfirm(false);
    }
  });

  noBtn.addEventListener("click", () => resolveConfirm(false));
  yesBtn.addEventListener("click", () => resolveConfirm(true));

  document.body.appendChild(modalEl);
  return modalEl;
}

function resolveConfirm(accepted) {
  if (!activeConfirm) {
    return;
  }

  const { onConfirm, onCancel } = activeConfirm;
  activeConfirm = null;
  closeStageConfirm();

  if (accepted) {
    if (typeof onConfirm === "function") onConfirm();
  } else {
    if (typeof onCancel === "function") onCancel();
  }
}

export function openStageConfirm({
  title = "Move to next stage?",
  hint = "Move your hand cursor over Yes or No and pinch to select.",
  onConfirm,
  onCancel,
} = {}) {
  const el = buildModal();

  if (titleEl) titleEl.textContent = title;
  if (hintEl) hintEl.textContent = hint;

  activeConfirm = { onConfirm, onCancel };
  el.classList.add("open");
}

export function closeStageConfirm() {
  activeConfirm = null;
  hideHandCursor();
  if (modalEl) {
    modalEl.classList.remove("open");
  }
}

export function isStageConfirmOpen() {
  return Boolean(activeConfirm && modalEl && modalEl.classList.contains("open"));
}

export function updateStageConfirmHand(hand) {
  if (!isStageConfirmOpen()) {
    return;
  }

  updateHandCursor(hand, [yesBtn, noBtn], (selectedEl) => {
    if (selectedEl === yesBtn) {
      resolveConfirm(true);
    } else if (selectedEl === noBtn) {
      resolveConfirm(false);
    }
  });
}
