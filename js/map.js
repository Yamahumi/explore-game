/**
 * マップの読み込み・歩行判定・地面の描画。
 * 建物やランドマークは data/map.json の objects / landmarks に足していく。
 */
import { ASSET_Q } from "./config.js?v=1";

const DEFAULT_MAP = {
  name: "ひろっぱ",
  width: 200,
  height: 200,
  tileSize: 48,
  spawn: { x: 100, y: 100 },
  ground: "grass",
  objects: [],
  landmarks: []
};

const GRASS_A = "#7ec64f";
const GRASS_B = "#71b845";
const GRASS_LINE = "rgba(40, 90, 20, 0.11)";
const OUTSIDE = "#d8c28a";
const HEDGE = "#2f6d22";
const HEDGE_DARK = "#24541a";
const FENCE = "#8a5728";
const FENCE_DARK = "#6a3f1a";

function hash01(x, y) {
  let n = Math.imul(x | 0, 374761393) + Math.imul(y | 0, 668265263);
  n = Math.imul(n ^ (n >>> 13), 1274126177);
  return ((n ^ (n >>> 16)) >>> 0) / 4294967296;
}

export async function loadMap() {
  try {
    const res = await fetch(`data/map.json${ASSET_Q}`, { cache: "no-cache" });
    if (!res.ok) throw new Error("map " + res.status);
    const data = await res.json();
    return normalize(data);
  } catch (err) {
    console.warn("map.json を読めなかったので初期マップを使います", err);
    return normalize(DEFAULT_MAP);
  }
}

function normalize(data) {
  const width = Math.max(1, Number(data.width) || DEFAULT_MAP.width);
  const height = Math.max(1, Number(data.height) || DEFAULT_MAP.height);
  const spawn = data.spawn || {};
  const sx = clamp(Number(spawn.x), 0.5, width - 0.5, width / 2);
  const sy = clamp(Number(spawn.y), 0.5, height - 0.5, height / 2);
  return {
    name: String(data.name || DEFAULT_MAP.name),
    width,
    height,
    tileSize: Number(data.tileSize) || DEFAULT_MAP.tileSize,
    spawn: { x: sx, y: sy },
    ground: data.ground || "grass",
    objects: Array.isArray(data.objects) ? data.objects : [],
    landmarks: Array.isArray(data.landmarks) ? data.landmarks : []
  };
}

function clamp(v, min, max, fallback) {
  if (!Number.isFinite(v)) return fallback;
  return Math.max(min, Math.min(max, v));
}

/** 今後オブジェクトの solid 判定を足す入口。今は世界の外だけ壁。 */
export function isWalkable(map, x, y) {
  if (x < 0 || y < 0 || x >= map.width || y >= map.height) return false;
  for (const obj of map.objects) {
    if (!obj || !obj.solid) continue;
    const w = obj.w || 1;
    const h = obj.h || 1;
    if (x >= obj.x && x < obj.x + w && y >= obj.y && y < obj.y + h) return false;
  }
  return true;
}

export function clampPosition(map, x, y, radius) {
  const r = radius || 0;
  let nx = Math.max(r, Math.min(map.width - r, x));
  let ny = Math.max(r, Math.min(map.height - r, y));
  if (!isWalkable(map, nx, ny)) {
    if (isWalkable(map, x, ny)) nx = x;
    else if (isWalkable(map, nx, y)) ny = y;
    else {
      nx = Math.max(r, Math.min(map.width - r, x));
      ny = Math.max(r, Math.min(map.height - r, y));
    }
  }
  return { x: nx, y: ny };
}

export function drawMap(ctx, map, cam) {
  const t = cam.tilePx;
  const cssW = cam.viewW * t;
  const cssH = cam.viewH * t;

  ctx.fillStyle = OUTSIDE;
  ctx.fillRect(0, 0, cssW, cssH);

  const x0 = Math.max(0, Math.floor(cam.x) - 1);
  const y0 = Math.max(0, Math.floor(cam.y) - 1);
  const x1 = Math.min(map.width, Math.ceil(cam.x + cam.viewW) + 1);
  const y1 = Math.min(map.height, Math.ceil(cam.y + cam.viewH) + 1);

  for (let y = y0; y < y1; y++) {
    for (let x = x0; x < x1; x++) {
      const sx = (x - cam.x) * t;
      const sy = (y - cam.y) * t;
      ctx.fillStyle = ((x + y) & 1) === 0 ? GRASS_A : GRASS_B;
      ctx.fillRect(sx, sy, t + 0.6, t + 0.6);

      const h = hash01(x, y);
      if (h > 0.78) {
        ctx.fillStyle = h > 0.93 ? "rgba(40, 110, 30, 0.28)" : "rgba(255, 255, 200, 0.16)";
        const ox = sx + (hash01(x, y + 17) * 0.7 + 0.15) * t;
        const oy = sy + (hash01(x + 9, y) * 0.7 + 0.15) * t;
        ctx.beginPath();
        ctx.ellipse(ox, oy, t * 0.06, t * 0.04, 0, 0, Math.PI * 2);
        ctx.fill();
      }
      if (h < 0.08) {
        ctx.strokeStyle = "rgba(35, 100, 25, 0.28)";
        ctx.lineWidth = Math.max(1, t * 0.04);
        ctx.lineCap = "round";
        const ox = sx + 0.35 * t;
        const oy = sy + 0.55 * t;
        ctx.beginPath();
        ctx.moveTo(ox, oy);
        ctx.lineTo(ox - t * 0.05, oy - t * 0.16);
        ctx.moveTo(ox + t * 0.07, oy);
        ctx.lineTo(ox + t * 0.1, oy - t * 0.14);
        ctx.stroke();
      }
    }
  }

  ctx.strokeStyle = GRASS_LINE;
  ctx.lineWidth = 1;
  ctx.beginPath();
  for (let x = x0; x <= x1; x++) {
    const sx = Math.round((x - cam.x) * t) + 0.5;
    ctx.moveTo(sx, (y0 - cam.y) * t);
    ctx.lineTo(sx, (y1 - cam.y) * t);
  }
  for (let y = y0; y <= y1; y++) {
    const sy = Math.round((y - cam.y) * t) + 0.5;
    ctx.moveTo((x0 - cam.x) * t, sy);
    ctx.lineTo((x1 - cam.x) * t, sy);
  }
  ctx.stroke();

  drawBorder(ctx, map, cam);

  // 今後: objects / landmarks の描画をここに足す
  for (const obj of map.objects) {
    if (obj && typeof obj.draw === "function") obj.draw(ctx, cam);
  }
}

function drawBorder(ctx, map, cam) {
  const t = cam.tilePx;
  const x0 = -cam.x * t;
  const y0 = -cam.y * t;
  const x1 = (map.width - cam.x) * t;
  const y1 = (map.height - cam.y) * t;
  const thick = Math.max(8, t * 0.42);

  ctx.strokeStyle = HEDGE_DARK;
  ctx.lineWidth = thick + 4;
  ctx.lineJoin = "round";
  ctx.strokeRect(x0, y0, x1 - x0, y1 - y0);
  ctx.strokeStyle = HEDGE;
  ctx.lineWidth = thick;
  ctx.strokeRect(x0, y0, x1 - x0, y1 - y0);

  const step = 2;
  ctx.fillStyle = FENCE;
  for (let x = 0; x <= map.width; x += step) {
    post(ctx, (x - cam.x) * t, y0, t);
    post(ctx, (x - cam.x) * t, y1, t);
  }
  for (let y = 0; y <= map.height; y += step) {
    post(ctx, x0, (y - cam.y) * t, t);
    post(ctx, x1, (y - cam.y) * t, t);
  }
}

function post(ctx, x, y, t) {
  const w = Math.max(4, t * 0.14);
  const h = Math.max(8, t * 0.28);
  ctx.fillStyle = FENCE_DARK;
  ctx.fillRect(x - w / 2, y - h / 2 + 1, w, h);
  ctx.fillStyle = FENCE;
  ctx.fillRect(x - w / 2, y - h / 2 - 1, w, h);
}
