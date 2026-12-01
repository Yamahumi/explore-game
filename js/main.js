/**
 * エントリ。レイアウト・ゲームループ・サービスワーカー登録。
 */
import { VERSION, ASSET_Q, PLAYER_RADIUS } from "./config.js?v=2";
import { loadMap, drawMap, clampPosition, toDisplayY, toWorldY, toDisplayPos, getDrawnLabels } from "./map.js?v=2";
import { createPlayer, updatePlayer, drawPlayer } from "./player.js?v=2";
import { createInput } from "./input.js?v=2";
import { createCamera, resizeCamera, updateCamera, worldToScreen } from "./camera.js?v=2";
import { createHud } from "./hud.js?v=2";

const canvas = document.getElementById("game");
const ctx = canvas.getContext("2d", { alpha: false });
const stage = document.getElementById("stage");
const app = document.getElementById("app");

let map, player, camera, input, hud;
let running = false;

function refreshView() {
  if (player && camera && map) {
    updateCamera(camera, player, map);
    draw();
    if (hud) hud.update(player, camera, map);
  }
}

function applyLandscapeClass() {
  const landscape = window.innerWidth > window.innerHeight;
  document.documentElement.classList.toggle("landscape", landscape);
  if (app) app.classList.toggle("landscape", landscape);
  return landscape;
}

function layout() {
  applyLandscapeClass();
  if (!stage || !canvas || !camera || !map) return;
  const rect = stage.getBoundingClientRect();
  const cssW = Math.max(1, Math.floor(rect.width));
  const cssH = Math.max(1, Math.floor(rect.height));
  const dpr = Math.min(window.devicePixelRatio || 1, 3);
  canvas.width = Math.round(cssW * dpr);
  canvas.height = Math.round(cssH * dpr);
  canvas.style.width = cssW + "px";
  canvas.style.height = cssH + "px";
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  resizeCamera(camera, cssW, cssH, map);
}

function draw() {
  if (!ctx || !map || !player || !camera) return;
  drawMap(ctx, map, camera);
  const p = worldToScreen(camera, player.x, player.y);
  drawPlayer(ctx, p.x, p.y, camera.tilePx, player);
}

function frame(now) {
  if (!running) return;
  const last = frame.last || now;
  frame.last = now;
  let dt = (now - last) / 1000;
  if (dt > 0.05) dt = 0.05;
  if (dt < 0) dt = 0;

  updatePlayer(player, input.dir(), dt, map);
  updateCamera(camera, player, map);
  draw();
  hud.update(player, camera, map);
  requestAnimationFrame(frame);
}

function onViewport() {
  layout();
  if (player && camera && map) {
    updateCamera(camera, player, map);
    draw();
    hud.update(player, camera, map);
  }
}

function registerSW() {
  if (!("serviceWorker" in navigator)) return;
  let swReloading = false;
  if (navigator.serviceWorker.controller) {
    navigator.serviceWorker.addEventListener("controllerchange", () => {
      if (swReloading) return;
      swReloading = true;
      location.reload();
    });
  }
  navigator.serviceWorker.register("sw.js" + ASSET_Q, { updateViaCache: "none" }).then((reg) => {
    const upd = () => { try { reg.update(); } catch (err) {} };
    upd();
    document.addEventListener("visibilitychange", () => {
      if (document.visibilityState === "visible") upd();
    });
  }).catch(() => {});
}

function installDebug() {
  window.__explore = {
    version: VERSION,
    getState() {
      const hud = player && map ? toDisplayPos(map, player.x, player.y) : null;
      return {
        version: VERSION,
        player: player ? { x: player.x, y: player.y, facing: player.facing, moving: player.moving, hudX: hud.x, hudY: hud.y } : null,
        camera: camera ? { x: camera.x, y: camera.y, viewW: camera.viewW, viewH: camera.viewH, tilePx: camera.tilePx } : null,
        map: map ? { width: map.width, height: map.height, name: map.name, spawn: map.spawn, spawnHud: map.spawnHud, objectCount: map.objects.length } : null,
        objects: map ? map.objects.map((o) => ({
          id: o.id,
          name: o.name,
          type: o.type,
          hudX: o.x,
          hudY: o.y,
          anchor: o.anchor,
          w: o.w,
          h: o.h,
          worldX: o.worldX,
          worldY: o.worldY,
          cx: o.cx,
          cy: o.cy,
          solid: o.solid,
          roof: o.roof
        })) : [],
        bounds: map ? {
          minX: PLAYER_RADIUS,
          maxX: map.width - PLAYER_RADIUS,
          minY: PLAYER_RADIUS,
          maxY: map.height - PLAYER_RADIUS,
          hudMinY: toDisplayY(map, map.height - PLAYER_RADIUS),
          hudMaxY: toDisplayY(map, PLAYER_RADIUS)
        } : null,
        dir: input ? input.dir() : null
      };
    },
    setPos(x, y, clip = true) {
      if (!player || !map) return null;
      let nx = Number(x);
      let ny = Number(y);
      if (clip) {
        const c = clampPosition(map, nx, ny, PLAYER_RADIUS);
        nx = c.x;
        ny = c.y;
      }
      player.x = nx;
      player.y = ny;
      refreshView();
      return { x: player.x, y: player.y, hudX: player.x, hudY: toDisplayY(map, player.y) };
    },
    setPosHud(hudX, hudY, clip = true) {
      if (!player || !map) return null;
      return window.__explore.setPos(Number(hudX), toWorldY(map, Number(hudY)), clip);
    },
    getLabels() {
      return getDrawnLabels();
    },
    screenOf(worldX, worldY) {
      if (!camera) return null;
      return { x: (worldX - camera.x) * camera.tilePx, y: (worldY - camera.y) * camera.tilePx };
    },
    setDir(dir) {
      if (!input) return;
      if (dir) input.setDir(dir);
      else input.clearForced();
    }
  };
}

async function start() {
  registerSW();
  map = await loadMap();
  player = createPlayer(map.spawn);
  camera = createCamera();
  input = createInput(document.getElementById("dpad"));
  hud = createHud();
  installDebug();
  layout();
  updateCamera(camera, player, map);
  draw();
  hud.update(player, camera, map);

  window.addEventListener("resize", onViewport);
  window.addEventListener("orientationchange", () => {
    setTimeout(onViewport, 50);
    setTimeout(onViewport, 250);
  });
  if (window.visualViewport) {
    window.visualViewport.addEventListener("resize", onViewport);
  }

  running = true;
  requestAnimationFrame(frame);
}

start().catch((err) => {
  console.error(err);
});
