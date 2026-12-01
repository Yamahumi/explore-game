/**
 * 画面の十字キーと、キーボード（矢印 / WASD）の入力。
 * 4方向のみ。同時押しは、あとに押したほうを優先する。
 */
const KEY_DIR = {
  ArrowUp: "up",
  ArrowDown: "down",
  ArrowLeft: "left",
  ArrowRight: "right",
  w: "up",
  a: "left",
  s: "down",
  d: "right",
  W: "up",
  A: "left",
  S: "down",
  D: "right"
};

export function createInput(dpadEl) {
  let padDir = null;
  let padBtn = null;
  const keyOrder = [];
  let forced = null;

  function current() {
    if (forced) return forced;
    if (padDir) return padDir;
    return keyOrder.length ? keyOrder[keyOrder.length - 1] : null;
  }

  function highlight() {
    if (!dpadEl) return;
    const dir = current();
    dpadEl.querySelectorAll("[data-dir]").forEach((btn) => {
      btn.classList.toggle("held", btn.dataset.dir === dir && dir !== null);
    });
  }

  function setPad(dir, btn) {
    padDir = dir;
    padBtn = btn || null;
    highlight();
  }

  function clearPad(btn) {
    if (btn && padBtn && btn !== padBtn) return;
    padDir = null;
    padBtn = null;
    highlight();
  }

  if (dpadEl) {
    dpadEl.addEventListener("pointerdown", (e) => {
      const btn = e.target.closest("[data-dir]");
      if (!btn) return;
      e.preventDefault();
      try { btn.setPointerCapture(e.pointerId); } catch (err) {}
      setPad(btn.dataset.dir, btn);
    });
    dpadEl.addEventListener("pointerup", (e) => {
      const btn = e.target.closest("[data-dir]");
      clearPad(btn || padBtn);
    });
    dpadEl.addEventListener("pointercancel", (e) => {
      const btn = e.target.closest("[data-dir]");
      clearPad(btn || padBtn);
    });
    dpadEl.addEventListener("lostpointercapture", () => {
      if (padDir) clearPad(padBtn);
    });
    dpadEl.addEventListener("contextmenu", (e) => e.preventDefault());
  }

  function onKeyDown(e) {
    const dir = KEY_DIR[e.key];
    if (!dir) return;
    e.preventDefault();
    if (!keyOrder.includes(dir)) keyOrder.push(dir);
    highlight();
  }

  function onKeyUp(e) {
    const dir = KEY_DIR[e.key];
    if (!dir) return;
    e.preventDefault();
    const i = keyOrder.indexOf(dir);
    if (i >= 0) keyOrder.splice(i, 1);
    highlight();
  }

  window.addEventListener("keydown", onKeyDown);
  window.addEventListener("keyup", onKeyUp);
  window.addEventListener("blur", () => {
    keyOrder.length = 0;
    padDir = null;
    padBtn = null;
    highlight();
  });

  // iOS のスクロール・ダブルタップ拡大・ピンチを止める
  document.addEventListener("touchmove", (e) => e.preventDefault(), { passive: false });
  document.addEventListener("gesturestart", (e) => e.preventDefault());
  let lastTouchEnd = 0;
  document.addEventListener("touchend", (e) => {
    const now = Date.now();
    if (now - lastTouchEnd < 350) e.preventDefault();
    lastTouchEnd = now;
  }, { passive: false });
  document.addEventListener("dblclick", (e) => e.preventDefault());

  return {
    dir() { return current(); },
    setDir(dir) {
      forced = dir || null;
      highlight();
    },
    clearForced() {
      forced = null;
      highlight();
    }
  };
}
