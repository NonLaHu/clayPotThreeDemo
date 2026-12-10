import "./ui.css";

import { formatUnits } from "../core/measure.js";

let currentIcon = "activity";
import { PATTERNS } from "../core/constants.js";
import { state } from "../core/state.js";
const SCULPT_ROOM = "sculpt_room";
const PAINT_ROOM = "paint_room";
const DRAW_ROOM = "draw";

const GESTURE_GUIDES = {
  [SCULPT_ROOM]: [
    {
      title: "Touch / Mouse: Sculpt",
      desc: "Drag on the pot to shape width (or choose Height mode below)",
      mode: "both",
    },
    {
      title: "Touch / Mouse: Camera",
      desc: "Drag background or pinch with 2 fingers to orbit & zoom",
      mode: "both",
    },
    {
      title: "Point Finger (Camera)",
      desc: "Aim the sculpting point on the pot",
      mode: "desktop",
    },
    {
      title: "Pinch (Thumb + Index)",
      desc: "Adjust pot radius / thickness",
      mode: "desktop",
    },
    {
      title: "Victory Sign (Index + Middle)",
      desc: "Stretch or compress height",
      mode: "desktop",
    },
    {
      title: "Open Palm",
      desc: "Tilt & rotate camera view",
      mode: "desktop",
    },
    {
      title: "Thumbs Up",
      desc: "Open confirmation, then pinch Yes / No",
      mode: "desktop",
    },
  ],
  [PAINT_ROOM]: [
    {
      title: "Touch / Mouse: Paint",
      desc: "Open Colors, pick a glaze, then drag on the pot to paint bands",
      mode: "both",
    },
    {
      title: "Touch / Mouse: Camera",
      desc: "Drag background or pinch with 2 fingers to orbit & zoom",
      mode: "both",
    },
    {
      title: "Point Finger (Camera)",
      desc: "Aim on the pot, or move outside the pot to use the hand cursor",
      mode: "desktop",
    },
    {
      title: "Pinch (Thumb + Index)",
      desc: "Paint a horizontal band of the selected color",
      mode: "desktop",
    },
    {
      title: "Spider-Man (Index + Pinky)",
      desc: "Open Color Picker, point & pinch a color (hover ▲/▼ to scroll)",
      mode: "desktop",
    },
    {
      title: "Open Palm",
      desc: "Tilt & rotate camera view",
      mode: "desktop",
    },
    {
      title: "Thumbs Up",
      desc: "Open confirmation, then pinch Yes / No",
      mode: "desktop",
    },
  ],
  [DRAW_ROOM]: [
    {
      title: "Touch / Mouse: Stamp",
      desc: "Open Patterns, pick a motif, then tap & release on the pot",
      mode: "both",
    },
    {
      title: "Touch / Mouse: Camera",
      desc: "Drag background or pinch with 2 fingers to orbit & zoom",
      mode: "both",
    },
    {
      title: "Point Finger (Camera)",
      desc: "Aim on the pot, or move outside the pot to use the hand cursor",
      mode: "desktop",
    },
    {
      title: "Pinch (Thumb + Index)",
      desc: "Stamp the selected pattern facing you (0.5s interval)",
      mode: "desktop",
    },
    {
      title: "Spider-Man (Index + Pinky)",
      desc: "Open Pattern Picker, point & pinch a pattern (hover ▲/▼ to scroll)",
      mode: "desktop",
    },
    {
      title: "Open Palm",
      desc: "Tilt & rotate camera view",
      mode: "desktop",
    },
    {
      title: "Thumbs Up",
      desc: "Open confirmation, then pinch Yes / No",
      mode: "desktop",
    },
  ],
};

function renderGestureGuide(room, appMode = state.input.appMode) {
  const allItems = GESTURE_GUIDES[room] || GESTURE_GUIDES[SCULPT_ROOM];
  const items =
    appMode === "mobile"
      ? allItems.filter((item) => item.mode === "both")
      : allItems;

  return `
    <div class="dropdown-header">${appMode === "mobile" ? "Touch Controls" : "Supported Controls"}</div>

    ${items
      .map(
        (item) => `
          <div class="gesture-item">
            <div>
              <strong>${item.title}</strong>
              <span>${item.desc}</span>
            </div>
          </div>
        `,
      )
      .join("")}
  `;
}

export function initUI({
  onReset,
  onExport,
  onSoundToggle,
  onCameraToggle,
  onVersionToggle,
  onBack,
  onDone,
  onLoad,
  onUndo,
  onGestureTest,
  onView3D,
  onOpenColorPicker,
  onOpenPatternPicker,
  onGlazeCycle,
  onShowcaseToggle,
}) {
  if (document.getElementById("ui-overlay")) return;

  const overlay = document.createElement("div");
  overlay.id = "ui-overlay";

  overlay.innerHTML = `
    <!-- =========================
         Top-Left Gesture Widget
         (active gesture + guide "?" + test, all in one pill)
    ========================== -->

    <div class="hud-left-group">

      <div class="hud-card gesture-widget">

        <span class="hud-dot"></span>

        <i
          id="hud-status-icon"
          data-feather="activity"
          class="hud-icon"
        ></i>

        <div class="gesture-info">
          <span id="gesture-name" class="gesture-name">
            No Gesture
          </span>
          <span id="gesture-mode" class="gesture-mode">
            Waiting...
          </span>
          <span id="gesture-room" class="gesture-room">
            Sculpt Room
          </span>
        </div>

        <div class="gesture-widget-icons">

          <button
            id="gesture-menu-btn"
            class="hud-icon-btn tool-btn"
            title="Gestures guide"
            aria-label="Gestures guide"
          >?</button>

          <button
            id="gesture-test-btn"
            class="hud-icon-btn tool-btn"
            title="Gesture test"
            aria-label="Gesture test"
          >
            <i data-feather="video"></i>
          </button>

        </div>

      </div>

      <div
        id="gesture-menu"
        class="hud-dropdown"
      ></div>

    </div>


    <!-- =========================
         Top-Right Controls
         (Done, Save, hamburger menu)
    ========================== -->

    <div class="hud-controls">

      <!-- Back -->

      <button
        id="btn-back"
        class="hud-btn"
        style="display: none;"
        title="Go back to previous stage"
      >
        <i data-feather="arrow-left"></i>
        <span>Back</span>
      </button>

      <!-- Done -->

      <button
        id="btn-done"
        class="hud-btn"
        title="Proceed to next stage"
      >
        <i data-feather="check"></i>
        <span>Done</span>
      </button>


      <!-- Colors (Paint Room) -->

      <button
        id="btn-colors"
        class="hud-btn"
        style="display: none;"
        title="Open color picker"
      >
        <span id="hud-color-swatch" class="hud-color-swatch"></span>
        <span>Colors</span>
      </button>

      <!-- Patterns (Draw Room) -->

      <button
        id="btn-patterns"
        class="hud-btn"
        style="display: none;"
        title="Open pattern picker"
      >
        <span class="hud-pattern-thumb">
          <img id="hud-pattern-img" src="" alt="" draggable="false" />
        </span>
        <span>Patterns</span>
      </button>

      <!-- Glaze Finish (Paint & Draw Rooms) -->

      <button
        id="btn-glaze"
        class="hud-btn"
        style="display: none;"
        title="Cycle glaze finish (G)"
      >
        <span id="hud-glaze-swatch" class="hud-glaze-swatch" data-finish="matte"></span>
        <span id="hud-glaze-label">Matte</span>
      </button>

      <!-- Undo -->

      <button
        id="btn-undo"
        class="hud-btn"
        style="display: none;"
        title="Undo last pattern"
      >
        <i data-feather="corner-up-left"></i>
        <span>Undo</span>
      </button>


      <!-- Save / Export -->

      <button
        id="btn-export"
        class="hud-btn primary"
      >
        <i data-feather="download"></i>
        <span>Save</span>
      </button>


      <!-- Hamburger menu -->

      <div class="hud-menu-wrapper">

        <button
          id="btn-menu"
          class="hud-btn icon-only hud-menu-toggle"
          title="More options"
          aria-label="More options"
        >
          <i data-feather="menu"></i>
        </button>

        <div
          id="hud-menu"
          class="hud-menu"
        >

          <!-- Version Mode (Mobile / Desktop) -->
          <button
            id="btn-version"
            class="hud-menu-item"
            title="Switch between Mobile and Desktop version"
          >
            <i
              id="version-icon"
              data-feather="monitor"
            ></i>
            <span id="version-label">Desktop Version</span>
          </button>

          <!-- Camera -->
          <button
            id="btn-camera"
            class="hud-menu-item"
            title="Toggle hand tracking camera"
          >
            <i
              id="camera-icon"
              data-feather="camera-off"
            ></i>
            <span id="camera-label">Camera Off</span>
          </button>

          <!-- Sound -->
          <button
            id="btn-sound"
            class="hud-menu-item"
            title="Enable sound"
          >
            <i
              id="sound-icon"
              data-feather="volume-x"
            ></i>
            <span>Sound</span>
          </button>

          <!-- Reset -->
          <button
            id="btn-reset"
            class="hud-menu-item"
            title="Reset pot to its starting shape"
          >
            <i data-feather="rotate-ccw"></i>
            <span>Reset Pot</span>
          </button>

          <!-- Load Progress -->
          <button
            id="btn-load"
            class="hud-menu-item"
            title="Load a saved pot by code"
          >
            <i data-feather="upload-cloud"></i>
            <span>Load Progress</span>
          </button>

          <!-- 3D Viewer -->
          <button
            id="btn-3dviewer"
            class="hud-menu-item"
            title="Open a saved pot in the 3D viewer"
          >
            <i data-feather="box"></i>
            <span>3D Viewer</span>
          </button>

          <!-- Showcase Mode -->
          <button
            id="btn-showcase"
            class="hud-menu-item"
            title="Toggle Showcase Mode (S)"
          >
            <i data-feather="maximize"></i>
            <span>Showcase Mode (S)</span>
          </button>

        </div>

      </div>

    </div>

    <!-- =========================
         Bottom Touch Sculpt Toolbar (Sculpt Room)
    ========================== -->
    <div id="touch-toolbar" class="touch-toolbar" role="toolbar" aria-label="Sculpt mode">
      <button type="button" class="touch-tool-btn active" data-sculpt-mode="width">
        <i data-feather="minimize-2"></i>
        <span>Width</span>
      </button>
      <button type="button" class="touch-tool-btn" data-sculpt-mode="height">
        <i data-feather="maximize-2"></i>
        <span>Height</span>
      </button>
      <button type="button" class="touch-tool-btn" data-sculpt-mode="orbit">
        <i data-feather="move"></i>
        <span>Orbit</span>
      </button>
    </div>
  `;

  document.body.appendChild(overlay);


  // =========================
  // Feather Icons
  // =========================

  if (window.feather) {
    window.feather.replace();
  }


  // =========================
  // Buttons
  // =========================

  document
    .getElementById("btn-reset")
    .addEventListener(
      "click",
      onReset,
    );


  document
    .getElementById("btn-export")
    .addEventListener(
      "click",
      onExport,
    );


  document
    .getElementById("btn-load")
    .addEventListener(
      "click",
      onLoad,
    );


  // =========================
  // 3D Viewer
  // =========================

  const viewerBtn =
    document.getElementById(
      "btn-3dviewer",
    );

  if (viewerBtn && onView3D) {
    viewerBtn.addEventListener(
      "click",
      onView3D,
    );
  }


  document
    .getElementById("btn-done")
    .addEventListener(
      "click",
      onDone,
    );

  const backButton = document.getElementById("btn-back");
  if (backButton && onBack) {
    backButton.addEventListener("click", onBack);
  }

  const undoButton =
    document.getElementById(
      "btn-undo"
    );

  if (undoButton && onUndo) {
    undoButton.addEventListener(
      "click",
      onUndo,
    );
  }

  const colorsButton = document.getElementById("btn-colors");
  if (colorsButton && onOpenColorPicker) {
    colorsButton.addEventListener("click", onOpenColorPicker);
  }

  const patternsButton = document.getElementById("btn-patterns");
  if (patternsButton && onOpenPatternPicker) {
    patternsButton.addEventListener("click", onOpenPatternPicker);
  }

  const glazeButton = document.getElementById("btn-glaze");
  if (glazeButton && onGlazeCycle) {
    glazeButton.addEventListener("click", onGlazeCycle);
  }

  const showcaseButton = document.getElementById("btn-showcase");
  if (showcaseButton && onShowcaseToggle) {
    showcaseButton.addEventListener("click", onShowcaseToggle);
  }

  // =========================
  // Showcase Floating Bar
  // =========================

  if (!document.getElementById("showcase-bar")) {
    const showcaseBar = document.createElement("div");
    showcaseBar.id = "showcase-bar";
    showcaseBar.className = "showcase-bar";
    showcaseBar.innerHTML = `
      <button id="showcase-glaze-btn" class="showcase-pill-btn" type="button" title="Cycle glaze finish (G)">
        <span id="showcase-glaze-swatch" class="hud-glaze-swatch" data-finish="matte"></span>
        <span id="showcase-glaze-label">Raw Clay</span>
        <span class="showcase-key-hint">G</span>
      </button>
      <span class="showcase-divider"></span>
      <button id="showcase-exit-btn" class="showcase-pill-btn" type="button" title="Exit Showcase Mode (S or Esc)">
        <i data-feather="minimize"></i>
        <span>Exit</span>
        <span class="showcase-key-hint">S / Esc</span>
      </button>
    `;
    document.body.appendChild(showcaseBar);

    const showcaseGlazeBtn = document.getElementById("showcase-glaze-btn");
    if (showcaseGlazeBtn && onGlazeCycle) {
      showcaseGlazeBtn.addEventListener("click", onGlazeCycle);
    }

    const showcaseExitBtn = document.getElementById("showcase-exit-btn");
    if (showcaseExitBtn && onShowcaseToggle) {
      showcaseExitBtn.addEventListener("click", onShowcaseToggle);
    }

    if (window.feather) {
      window.feather.replace();
    }
  }


  // =========================
  // Gesture Test Button
  // =========================

  const gestureTestBtn =
    document.getElementById(
      "gesture-test-btn",
    );

  if (gestureTestBtn && onGestureTest) {
    gestureTestBtn.addEventListener(
      "click",
      onGestureTest,
    );
  }


  // =========================
  // Gesture Dropdown
  // =========================

  const menuBtn =
    document.getElementById(
      "gesture-menu-btn",
    );

  const menu =
    document.getElementById(
      "gesture-menu",
    );

  menu.innerHTML =
    renderGestureGuide(
      SCULPT_ROOM,
    );

  if (window.feather) {
    window.feather.replace();
  }


  menuBtn.addEventListener(
    "click",
    (e) => {
      e.stopPropagation();

      menu.classList.toggle(
        "open",
      );

      menuBtn.classList.toggle(
        "active",
      );
    },
  );


  // =========================
  // Hamburger menu (top-right)
  // =========================

  const menuToggle =
    document.getElementById(
      "btn-menu",
    );

  const hudMenu =
    document.getElementById(
      "hud-menu",
    );

  if (menuToggle && hudMenu) {
    menuToggle.addEventListener(
      "click",
      (e) => {
        e.stopPropagation();

        hudMenu.classList.toggle(
          "open",
        );

        menuToggle.classList.toggle(
          "active",
        );
      },
    );

    // Clicking an item closes the menu.
    hudMenu.addEventListener(
      "click",
      (e) => {
        if (e.target.closest(".hud-menu-item")) {
          hudMenu.classList.remove("open");
          menuToggle.classList.remove("active");
          return;
        }
        e.stopPropagation();
      },
    );
  }


  // =========================
  // Touch Sculpt Toolbar
  // =========================

  const touchToolbar = document.getElementById("touch-toolbar");
  if (touchToolbar) {
    touchToolbar.querySelectorAll(".touch-tool-btn").forEach((btn) => {
      btn.addEventListener("click", () => {
        const mode = btn.dataset.sculptMode;
        if (!mode) return;
        state.input.sculptMode = mode;
        touchToolbar.querySelectorAll(".touch-tool-btn").forEach((b) => {
          b.classList.toggle("active", b === btn);
        });
      });
    });
  }


  // =========================
  // Camera Toggle
  // =========================

  const cameraButton = document.getElementById("btn-camera");
  if (cameraButton && onCameraToggle) {
    cameraButton.addEventListener("click", () => {
      onCameraToggle();
    });
  }

  // =========================
  // Version Mode Toggle
  // =========================

  const versionButton = document.getElementById("btn-version");
  if (versionButton && onVersionToggle) {
    versionButton.addEventListener("click", () => {
      onVersionToggle();
    });
  }


  document.addEventListener(
    "click",
    () => {
      menu.classList.remove(
        "open",
      );

      menuBtn.classList.remove(
        "active",
      );

      if (hudMenu) {
        hudMenu.classList.remove(
          "open",
        );

        menuToggle.classList.remove(
          "active",
        );
      }
    },
  );


  // =========================
  // Sound
  // =========================

  const soundButton =
    document.getElementById(
      "btn-sound",
    );

  let soundEnabled = false;


  function updateSoundIcon() {
    const iconName =
      soundEnabled
        ? "volume-2"
        : "volume-x";


    soundButton.innerHTML = `
      <i
        id="sound-icon"
        data-feather="${iconName}"
      ></i>
      <span>${soundEnabled ? "Sound On" : "Sound"}</span>
    `;


    soundButton.title =
      soundEnabled
        ? "Disable sound"
        : "Enable sound";


    if (window.feather) {
      window.feather.replace();
    }
  }


  soundButton.addEventListener(
    "click",
    async () => {

      const nextState =
        !soundEnabled;


      console.log(
        "Sound toggle:",
        nextState
          ? "ON"
          : "OFF",
      );


      try {

        await onSoundToggle(
          nextState,
        );


        // Only update UI
        // after successful callback

        soundEnabled =
          nextState;


        updateSoundIcon();


        console.log(
          "Sound state:",
          soundEnabled
            ? "ON"
            : "OFF",
        );

      } catch (error) {

        console.error(
          "Sound toggle failed:",
          error,
        );


        soundEnabled =
          false;


        updateSoundIcon();
      }
    },
  );
}


// =========================
// Gesture HUD
// =========================

// Cached on first use: updateGestureHUD runs on every animation frame while a
// hand is detected, and re-querying the DOM each time is unnecessary.
let hudElements = null;

function getHudElements() {
  if (!hudElements) {
    const gestureNameEl = document.getElementById("gesture-name");

    if (!gestureNameEl) {
      return null;
    }

    hudElements = {
      gestureNameEl,
      gestureModeEl: document.getElementById("gesture-mode"),
      gestureRoomEl: document.getElementById("gesture-room"),
      iconEl: document.getElementById("hud-status-icon"),
    };
  }

  return hudElements;
}

export function updateGestureHUD(
  gestureName = "No Gesture",
  mode = "Waiting...",
  room = "Sculpt Room",
  iconName = "activity",
) {
  const hud = getHudElements();

  if (!hud) {
    return;
  }

  const { gestureNameEl, gestureModeEl, gestureRoomEl } = hud;

  // Other UI code calls feather.replace() too, which can swap the icon node.
  let { iconEl } = hud;

  if (iconEl && !iconEl.isConnected) {
    iconEl = document.getElementById("hud-status-icon");
    hud.iconEl = iconEl;
  }

  if (gestureNameEl && gestureNameEl.textContent !== gestureName) {
    gestureNameEl.textContent = gestureName;
  }

  if (gestureModeEl && gestureModeEl.textContent !== mode) {
    gestureModeEl.textContent = mode;
  }

  if (gestureRoomEl && gestureRoomEl.textContent !== room) {
    gestureRoomEl.textContent = room;
  }

  if (iconEl && currentIcon !== iconName) {
    currentIcon = iconName;
    iconEl.setAttribute("data-feather", iconName);
    if (window.feather) {
      window.feather.replace();
      // feather.replace() swaps the <i> for an <svg>; keep the cache valid.
      hud.iconEl = document.getElementById("hud-status-icon");
    }
  }
}

// =========================
// Gesture Guide (per room)
// =========================

export function updateGestureGuide(
  room,
  appMode = state.input.appMode,
) {
  const menu =
    document.getElementById(
      "gesture-menu",
    );

  if (!menu) {
    return;
  }

  menu.innerHTML =
    renderGestureGuide(room, appMode);

  if (window.feather) {
    window.feather.replace();
  }
}

// =========================
// Active Color & Pattern HUD Buttons
// =========================

export function updateColorButtonUI(colorObj) {
  const swatch = document.getElementById("hud-color-swatch");
  const btn = document.getElementById("btn-colors");
  const hex = typeof colorObj === "string" ? colorObj : colorObj?.hex;
  const name = typeof colorObj === "object" ? colorObj?.name : null;

  if (swatch && hex) {
    swatch.style.background = hex;
  }
  if (btn && name) {
    btn.title = `Color: ${name} (click to change)`;
  }
}

export function updatePatternButtonUI(patternObj) {
  const img = document.getElementById("hud-pattern-img");
  const btn = document.getElementById("btn-patterns");
  if (img && patternObj?.src) {
    img.src = patternObj.src;
    img.alt = patternObj.name || patternObj.id || "";
  }
  if (btn && patternObj) {
    btn.title = `Pattern: ${patternObj.name || patternObj.id} (click to change)`;
  }
}

export function updateGlazeButtonUI(preset) {
  if (!preset) return;

  const hudSwatch = document.getElementById("hud-glaze-swatch");
  const hudLabel = document.getElementById("hud-glaze-label");
  const hudBtn = document.getElementById("btn-glaze");

  if (hudSwatch) {
    hudSwatch.dataset.finish = preset.id;
  }
  if (hudLabel) {
    hudLabel.textContent = preset.shortLabel || preset.name;
  }
  if (hudBtn) {
    hudBtn.title = `Glaze: ${preset.name} (click or press G to cycle)`;
  }

  const showcaseSwatch = document.getElementById("showcase-glaze-swatch");
  const showcaseLabel = document.getElementById("showcase-glaze-label");

  if (showcaseSwatch) {
    showcaseSwatch.dataset.finish = preset.id;
  }
  if (showcaseLabel) {
    showcaseLabel.textContent = preset.name || preset.shortLabel;
  }
}

export function setCameraButtonState(active, available = true) {
  const btn = document.getElementById("btn-camera");
  if (!btn) return;

  const iconName = active ? "camera" : "camera-off";
  const labelText = !available
    ? "Camera N/A"
    : active
      ? "Camera On"
      : "Camera Off";

  btn.innerHTML = `
    <i id="camera-icon" data-feather="${iconName}"></i>
    <span id="camera-label">${labelText}</span>
  `;
  btn.title = !available
    ? "Camera requires HTTPS or permission"
    : active
      ? "Turn off hand tracking camera"
      : "Turn on hand tracking camera";

  if (window.feather) {
    window.feather.replace();
  }
}

export function setVersionButtonState(appMode) {
  const btn = document.getElementById("btn-version");
  if (!btn) return;

  const isMobile = appMode === "mobile";
  const iconName = isMobile ? "monitor" : "smartphone";
  const labelText = isMobile ? "Desktop Version" : "Mobile Version";

  btn.innerHTML = `
    <i id="version-icon" data-feather="${iconName}"></i>
    <span id="version-label">${labelText}</span>
  `;
  btn.title = isMobile
    ? "Switch to Desktop version (enables camera hand tracking)"
    : "Switch to Mobile version (touch-only, hides camera)";

  if (window.feather) {
    window.feather.replace();
  }
}

export function updateToolbarForRoom(room) {
  const touchToolbar = document.getElementById("touch-toolbar");
  if (!touchToolbar) return;

  touchToolbar.style.display = room === SCULPT_ROOM ? "flex" : "none";
}

export function updateStageUI(room = state.room) {
  const undoButton = document.getElementById("btn-undo");
  const backButton = document.getElementById("btn-back");
  const doneButton = document.getElementById("btn-done");
  const colorsButton = document.getElementById("btn-colors");
  const patternsButton = document.getElementById("btn-patterns");
  const glazeButton = document.getElementById("btn-glaze");

  if (colorsButton) {
    colorsButton.style.display = room === PAINT_ROOM ? "inline-flex" : "none";
  }

  if (patternsButton) {
    patternsButton.style.display = room === DRAW_ROOM ? "inline-flex" : "none";
  }

  if (glazeButton) {
    glazeButton.style.display =
      room === PAINT_ROOM || room === DRAW_ROOM ? "inline-flex" : "none";
  }

  if (undoButton) {
    undoButton.style.display =
      room === SCULPT_ROOM || room === PAINT_ROOM || room === DRAW_ROOM
        ? "inline-flex"
        : "none";
    if (room === SCULPT_ROOM) {
      undoButton.title = "Undo last sculpt (Z)";
    } else if (room === PAINT_ROOM) {
      undoButton.title = "Undo last paint (Z)";
    } else {
      undoButton.title = "Undo last pattern (Z)";
    }
  }

  if (backButton) {
    backButton.style.display =
      room === PAINT_ROOM || room === DRAW_ROOM ? "inline-flex" : "none";
  }

  if (doneButton) {
    doneButton.title =
      room === DRAW_ROOM ? "Finish and restart" : "Proceed to next stage";
  }
}

// =========================
// Thumbs Up Timer UI
// =========================

const TIMER_CIRCUMFERENCE = 2 * Math.PI * 45;

let thumbsUpTimerElements = null;

function getThumbsUpTimerElements() {
  if (!thumbsUpTimerElements) {
    const root = document.getElementById("thumbs-up-timer");
    if (!root) return null;

    thumbsUpTimerElements = {
      root,
      progressCircle: root.querySelector(".thumbs-up-timer-progress"),
      timerText: root.querySelector(".thumbs-up-timer-text"),
    };
  }

  return thumbsUpTimerElements;
}

export function createThumbsUpTimer() {
  if (document.getElementById("thumbs-up-timer")) return;

  const timerContainer = document.createElement("div");
  timerContainer.id = "thumbs-up-timer";
  timerContainer.className = "thumbs-up-timer";
  
  timerContainer.innerHTML = `
    <svg class="thumbs-up-timer-circle" viewBox="0 0 100 100">
      <circle class="thumbs-up-timer-bg" cx="50" cy="50" r="45"></circle>
      <circle class="thumbs-up-timer-progress" cx="50" cy="50" r="45"></circle>
    </svg>
    <div class="thumbs-up-timer-text">2</div>
  `;
  
  document.body.appendChild(timerContainer);
  thumbsUpTimerElements = null;
}

export function showThumbsUpTimer() {
  const timer = getThumbsUpTimerElements();
  if (timer && timer.root.style.display !== "flex") {
    timer.root.style.display = "flex";
  }
}

export function hideThumbsUpTimer() {
  const timer = getThumbsUpTimerElements();
  if (timer && timer.root.style.display !== "none") {
    timer.root.style.display = "none";
  }
}

export function updateThumbsUpTimer(progress) {
  const timer = getThumbsUpTimerElements();
  if (!timer) return;

  const { progressCircle, timerText } = timer;

  // Update circular progress
  if (progressCircle) {
    const offset = TIMER_CIRCUMFERENCE * (1 - progress);
    progressCircle.style.strokeDashoffset = offset;
  }

  // Update countdown text
  if (timerText) {
    const durationSeconds = state.thumbsUp.thumbsUpDuration / 1000;
    const remainingSeconds = Math.ceil(durationSeconds * (1 - progress));

    if (timerText.textContent !== String(remainingSeconds)) {
      timerText.textContent = remainingSeconds;
    }
  }
}

// =========================
// Measurements readout
// (bottom-right, above the webcam preview)
// =========================
//
// The chip shows one metric by default (height). Clicking it opens a drop-up
// panel that reveals the other measurements (width / radius). Selecting a row
// makes that metric the one displayed in the chip.

const MEASURE_MODES = [
  { id: "height", label: "Height", get: (m) => m.height },
  { id: "width", label: "Max Ø", get: (m) => m.maxDiameter },
  { id: "radius", label: "Radius", get: (m) => m.maxRadius },
];

let measureMode = "height";
let measureReadoutEl = null;
let measureChipValue = null;
let measureRows = null;
let measurePulseTimer = null;

export function createMeasurementsReadout() {
  if (document.getElementById("measure-readout")) return;

  measureReadoutEl = document.createElement("div");
  measureReadoutEl.id = "measure-readout";
  measureReadoutEl.className = "measure-readout";

  measureReadoutEl.innerHTML = `
    <button id="measure-chip" class="measure-chip" type="button" aria-haspopup="true" aria-expanded="false">
      <span class="measure-chip-label"></span>
      <span class="measure-chip-value"></span>
      <i data-feather="chevron-up" class="measure-caret"></i>
    </button>

    <div id="measure-dropup" class="measure-dropup" role="menu">
      <div class="measure-dropup-title">Dimensions (cm · in)</div>
      <div class="measure-dropup-rows"></div>
    </div>
  `;

  document.body.appendChild(measureReadoutEl);

  const chip = measureReadoutEl.querySelector("#measure-chip");
  const dropup = measureReadoutEl.querySelector("#measure-dropup");
  const rowsWrap = measureReadoutEl.querySelector(".measure-dropup-rows");

  measureRows = MEASURE_MODES.map((mode) => {
    const row = document.createElement("button");
    row.type = "button";
    row.className = "measure-row";
    row.dataset.mode = mode.id;

    row.innerHTML = `
      <span class="measure-row-label">${mode.label}</span>
      <span class="measure-row-value"></span>
    `;

    row.addEventListener("click", (e) => {
      e.stopPropagation();
      setMeasureMode(mode.id);
      closeMeasureDropup();
    });

    rowsWrap.appendChild(row);
    return row;
  });

  chip.addEventListener("click", (e) => {
    e.stopPropagation();
    const isOpen = dropup.classList.contains("open");
    if (isOpen) {
      closeMeasureDropup();
    } else {
      dropup.classList.add("open");
      chip.setAttribute("aria-expanded", "true");
    }
  });

  document.addEventListener("click", () => closeMeasureDropup());

  renderMeasureRows();
  updateMeasureChip(null);
}

function closeMeasureDropup() {
  if (!measureReadoutEl) return;
  const dropup = measureReadoutEl.querySelector("#measure-dropup");
  const chip = measureReadoutEl.querySelector("#measure-chip");
  if (dropup) dropup.classList.remove("open");
  if (chip) chip.setAttribute("aria-expanded", "false");
}

function setMeasureMode(id) {
  measureMode = MEASURE_MODES.some((m) => m.id === id) ? id : "height";
  renderMeasureRows();
  updateMeasureChip(null);
}

function renderMeasureRows() {
  if (!measureRows) return;
  measureRows.forEach((row) => {
    row.classList.toggle(
      "active",
      row.dataset.mode === measureMode,
    );
  });
}

function updateMeasureChip(measurements) {
  if (!measureReadoutEl) return;

  const mode = MEASURE_MODES.find((m) => m.id === measureMode);

  const chipLabel = measureReadoutEl.querySelector(".measure-chip-label");
  const chipValue = measureReadoutEl.querySelector(".measure-chip-value");

  if (chipLabel && chipLabel.textContent !== mode.label) {
    chipLabel.textContent = mode.label;
  }

  // Update chip value (guarded against churn: only when the text changes).
  let changed = false;
  if (measurements && mode) {
    const text = formatUnits(mode.get(measurements));
    if (chipValue && chipValue.textContent !== text) {
      chipValue.textContent = text;
      changed = true;
    }
  }

  // Update every row in the drop-up.
  if (measureRows && measurements) {
    MEASURE_MODES.forEach((m) => {
      const row = measureRows.find((r) => r.dataset.mode === m.id);
      const valueEl = row && row.querySelector(".measure-row-value");
      if (valueEl) {
        const text = formatUnits(m.get(measurements));
        if (valueEl.textContent !== text) {
          valueEl.textContent = text;
          changed = true;
        }
      }
    });
  }

  if (changed) {
    const chip = measureReadoutEl.querySelector("#measure-chip");
    if (chip) {
      chip.classList.add("live-updating");
      clearTimeout(measurePulseTimer);
      measurePulseTimer = setTimeout(() => {
        chip.classList.remove("live-updating");
      }, 450);
    }
  }
}

/**
 * Refreshes the measurements readout with freshly computed scene-unit
 * measurements. Called on a throttled cadence (~5s) from the animation loop.
 */
export function updateMeasurementsUI(measurements) {
  if (!measureReadoutEl) {
    createMeasurementsReadout();
  }
  updateMeasureChip(measurements);
}
