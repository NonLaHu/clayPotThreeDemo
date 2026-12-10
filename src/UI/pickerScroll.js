export function createPickerScrollController({
  scrollEl,
  upZone,
  downZone,
  speed = 420,
}) {
  let lastHandTick = null;
  let mouseScrollDir = 0;
  let mouseRafId = null;
  let lastMouseTick = null;

  function syncEdgeState() {
    if (!scrollEl) return;
    const maxScroll = Math.max(0, scrollEl.scrollHeight - scrollEl.clientHeight);
    const atTop = scrollEl.scrollTop <= 1;
    const atBottom = maxScroll <= 1 || scrollEl.scrollTop >= maxScroll - 1;

    if (upZone) {
      upZone.classList.toggle("at-edge", atTop);
      if (atTop) upZone.classList.remove("scrolling");
    }
    if (downZone) {
      downZone.classList.toggle("at-edge", atBottom);
      if (atBottom) downZone.classList.remove("scrolling");
    }
  }

  function isInsideZone(x, y, zone, pad = 8) {
    if (!zone || !zone.isConnected || x === null || y === null) return false;
    const rect = zone.getBoundingClientRect();
    if (rect.width === 0 || rect.height === 0) return false;
    return (
      x >= rect.left - pad &&
      x <= rect.right + pad &&
      y >= rect.top - pad &&
      y <= rect.bottom + pad
    );
  }

  function stopMouseScroll() {
    mouseScrollDir = 0;
    lastMouseTick = null;
    if (mouseRafId !== null) {
      cancelAnimationFrame(mouseRafId);
      mouseRafId = null;
    }
    if (upZone) upZone.classList.remove("scrolling");
    if (downZone) downZone.classList.remove("scrolling");
  }

  function stepMouseScroll(now) {
    if (!mouseScrollDir || !scrollEl) {
      stopMouseScroll();
      return;
    }
    const dt =
      lastMouseTick === null ? 0.016 : Math.min(0.05, (now - lastMouseTick) / 1000);
    lastMouseTick = now;

    scrollEl.scrollTop += mouseScrollDir * speed * dt;
    syncEdgeState();

    const activeZone = mouseScrollDir < 0 ? upZone : downZone;
    if (activeZone && activeZone.classList.contains("at-edge")) {
      stopMouseScroll();
      return;
    }

    mouseRafId = requestAnimationFrame(stepMouseScroll);
  }

  function startMouseScroll(dir) {
    stopMouseScroll();
    mouseScrollDir = dir;
    lastMouseTick = null;
    const activeZone = dir < 0 ? upZone : downZone;
    if (activeZone && !activeZone.classList.contains("at-edge")) {
      activeZone.classList.add("scrolling");
    }
    mouseRafId = requestAnimationFrame(stepMouseScroll);
  }

  function bindZoneEvents(zone, dir) {
    if (!zone) return;

    zone.addEventListener("pointerenter", (e) => {
      if (e.pointerType === "touch") return;
      startMouseScroll(dir);
    });

    zone.addEventListener("pointerleave", () => {
      stopMouseScroll();
    });

    zone.addEventListener("click", () => {
      if (!scrollEl) return;
      scrollEl.scrollBy({
        top: dir * 220,
        behavior: "smooth",
      });
    });
  }

  bindZoneEvents(upZone, -1);
  bindZoneEvents(downZone, 1);

  if (scrollEl) {
    scrollEl.addEventListener("scroll", syncEdgeState, { passive: true });
  }

  function updateHandScroll(x, y) {
    if (!scrollEl) return null;

    const now = performance.now();
    const dt =
      lastHandTick === null ? 0.016 : Math.min(0.05, (now - lastHandTick) / 1000);
    lastHandTick = now;

    const overUp = isInsideZone(x, y, upZone);
    const overDown = !overUp && isInsideZone(x, y, downZone);

    if (upZone) upZone.classList.toggle("scrolling", overUp);
    if (downZone) downZone.classList.toggle("scrolling", overDown);

    if (overUp) {
      scrollEl.scrollTop -= speed * dt;
      syncEdgeState();
      return "up";
    }

    if (overDown) {
      scrollEl.scrollTop += speed * dt;
      syncEdgeState();
      return "down";
    }

    syncEdgeState();
    return null;
  }

  function filterVisibleCards(cards) {
    if (!scrollEl) return cards;
    const containerRect = scrollEl.getBoundingClientRect();
    return cards.filter((card) => {
      if (!card || !card.isConnected) return false;
      const r = card.getBoundingClientRect();
      if (r.width === 0 || r.height === 0) return false;
      const midY = (r.top + r.bottom) * 0.5;
      return midY >= containerRect.top && midY <= containerRect.bottom;
    });
  }

  function reset() {
    lastHandTick = null;
    stopMouseScroll();
    syncEdgeState();
  }

  return {
    updateHandScroll,
    filterVisibleCards,
    syncEdgeState,
    reset,
  };
}
