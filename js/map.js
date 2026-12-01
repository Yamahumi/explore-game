/**
 * マップの読み込み・歩行判定・地面と建物の描画。
 *
 * data/map.json の座標は、画面の「ばしょ」と同じ（X は右、Y は上向き、下端が 0）。
 * オブジェクトの x,y は標準で中心（anchor: "center"）。
 * 内部の歩行・カメラはワールド座標（Y は下向き）を使う。
 */
import { ASSET_Q } from "./config.js?v=2";

const DEFAULT_MAP = {
  name: "ひろっぱ",
  width: 200,
  height: 200,
  tileSize: 48,
  spawn: { x: 100, y: 97.5 },
  ground: "grass",
  objects: [
    { id: "okuda-house", type: "house", name: "奥田家", x: 100, y: 100, anchor: "center", w: 4, h: 3, solid: true, roof: "red" },
    { id: "naito-house", type: "house", name: "内藤家", x: 105, y: 95, anchor: "center", w: 4, h: 3, solid: true, roof: "blue" }
  ],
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

const ROOF_STYLES = {
  red: {
    main: "#e24a3c",
    dark: "#b83228",
    light: "#f48a78",
    ridge: "#8f241c",
    wall: "#f6e6c8",
    wallDark: "#e2d0aa",
    trim: "#d9c4a0",
    door: "#8b4a24",
    doorDark: "#6a3518",
    minimap: "#d64538"
  },
  blue: {
    main: "#3b7fd4",
    dark: "#2a5fa8",
    light: "#7aade8",
    ridge: "#1e447a",
    wall: "#eef3f8",
    wallDark: "#d3dde8",
    trim: "#b7c4d4",
    door: "#5a4634",
    doorDark: "#3f2f22",
    minimap: "#3b7fd4"
  }
};

function hash01(x, y) {
  let n = Math.imul(x | 0, 374761393) + Math.imul(y | 0, 668265263);
  n = Math.imul(n ^ (n >>> 13), 1274126177);
  return ((n ^ (n >>> 16)) >>> 0) / 4294967296;
}

function clamp(v, min, max, fallback) {
  if (!Number.isFinite(v)) return fallback;
  return Math.max(min, Math.min(max, v));
}

/** ワールド Y（下が大きい）→ 画面の Y（上が大きい、下端が 0、上端が height） */
export function toDisplayY(map, worldY) {
  return map.height - worldY;
}

/** 画面の Y → ワールド Y */
export function toWorldY(map, displayY) {
  return map.height - displayY;
}

export function toDisplayPos(map, worldX, worldY) {
  return { x: worldX, y: toDisplayY(map, worldY) };
}

/**
 * オブジェクトのワールド矩形（左上。Y は下向き）。
 * JSON の x,y は HUD 座標で、標準の基準点は中心。
 */
export function objectRect(obj) {
  if (!obj) return { x: 0, y: 0, w: 1, h: 1 };
  return { x: obj.worldX, y: obj.worldY, w: obj.w, h: obj.h };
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
  const mapLike = { width, height };
  const spawn = data.spawn || {};
  const spawnHudX = Number(spawn.x);
  const spawnHudY = Number(spawn.y);
  const worldSpawn = {
    x: clamp(spawnHudX, 0.5, width - 0.5, width / 2),
    y: clamp(toWorldY(mapLike, spawnHudY), 0.5, height - 0.5, height / 2)
  };
  const objects = (Array.isArray(data.objects) ? data.objects : []).map((obj) => normalizeObject(obj, mapLike));
  return {
    name: String(data.name || DEFAULT_MAP.name),
    width,
    height,
    tileSize: Number(data.tileSize) || DEFAULT_MAP.tileSize,
    spawn: worldSpawn,
    spawnHud: { x: worldSpawn.x, y: toDisplayY(mapLike, worldSpawn.y) },
    ground: data.ground || "grass",
    objects,
    landmarks: Array.isArray(data.landmarks) ? data.landmarks : []
  };
}

function normalizeObject(obj, map) {
  const w = Math.max(0.1, Number(obj.w) || 1);
  const h = Math.max(0.1, Number(obj.h) || 1);
  const hudX = Number(obj.x);
  const hudY = Number(obj.y);
  const anchor = obj.anchor || "center";
  const worldCenterX = hudX;
  const worldCenterY = toWorldY(map, hudY);
  let worldX;
  let worldY;
  if (anchor === "topleft") {
    worldX = hudX;
    worldY = toWorldY(map, hudY) - h;
  } else {
    worldX = worldCenterX - w / 2;
    worldY = worldCenterY - h / 2;
  }
  return {
    id: obj.id || "",
    type: obj.type || "house",
    name: obj.name || "",
    // JSON / HUD 上の基準点（画面のばしょと同じ）
    x: hudX,
    y: hudY,
    anchor,
    w,
    h,
    solid: !!obj.solid,
    roof: obj.roof || "red",
    worldX,
    worldY,
    cx: worldX + w / 2,
    cy: worldY + h / 2
  };
}

export function isWalkable(map, x, y) {
  if (x < 0 || y < 0 || x >= map.width || y >= map.height) return false;
  for (const obj of map.objects) {
    if (!obj || !obj.solid) continue;
    const r = objectRect(obj);
    if (x >= r.x && x < r.x + r.w && y >= r.y && y < r.y + r.h) return false;
  }
  return true;
}

export function clampPosition(map, x, y, radius, fromX, fromY) {
  const r = radius || 0;
  const ox = fromX != null ? fromX : x;
  const oy = fromY != null ? fromY : y;
  let nx = Math.max(r, Math.min(map.width - r, x));
  let ny = Math.max(r, Math.min(map.height - r, y));

  if (isWalkable(map, nx, ny)) return { x: nx, y: ny };

  const canX = isWalkable(map, nx, oy);
  const canY = isWalkable(map, ox, ny);
  if (canX && !canY) return { x: nx, y: oy };
  if (canY && !canX) return { x: ox, y: ny };
  if (canX && canY) return { x: nx, y: oy };

  if (ny !== oy) ny = snapAxis(map, ox, oy, ny, "y");
  if (nx !== ox) nx = snapAxis(map, oy, ox, nx, "x");
  nx = Math.max(r, Math.min(map.width - r, nx));
  ny = Math.max(r, Math.min(map.height - r, ny));
  if (isWalkable(map, nx, ny)) return { x: nx, y: ny };
  return {
    x: Math.max(r, Math.min(map.width - r, ox)),
    y: Math.max(r, Math.min(map.height - r, oy))
  };
}

/** 障害物のふちにぴったり止める。 */
function snapAxis(map, keep, from, to, axis) {
  for (const obj of map.objects) {
    if (!obj || !obj.solid) continue;
    const box = objectRect(obj);
    if (axis === "y") {
      if (keep < box.x || keep >= box.x + box.w) continue;
      if (to < from && to < box.y + box.h && from >= box.y + box.h) return box.y + box.h;
      if (to > from && to >= box.y && from < box.y) return box.y - 1e-6;
    } else {
      if (keep < box.y || keep >= box.y + box.h) continue;
      if (to < from && to < box.x + box.w && from >= box.x + box.w) return box.x + box.w;
      if (to > from && to >= box.x && from < box.x) return box.x - 1e-6;
    }
  }
  return from;
}

const lastDrawnLabels = [];

export function getDrawnLabels() {
  return lastDrawnLabels.slice();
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

      const hv = hash01(x, y);
      if (hv > 0.78) {
        ctx.fillStyle = hv > 0.93 ? "rgba(40, 110, 30, 0.28)" : "rgba(255, 255, 200, 0.16)";
        const ox = sx + (hash01(x, y + 17) * 0.7 + 0.15) * t;
        const oy = sy + (hash01(x + 9, y) * 0.7 + 0.15) * t;
        ctx.beginPath();
        ctx.ellipse(ox, oy, t * 0.06, t * 0.04, 0, 0, Math.PI * 2);
        ctx.fill();
      }
      if (hv < 0.08) {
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
  drawObjects(ctx, map, cam);
}

function drawObjects(ctx, map, cam) {
  lastDrawnLabels.length = 0;
  const list = map.objects.slice().sort((a, b) => a.worldY + a.h - (b.worldY + b.h));
  for (const obj of list) {
    if (!obj) continue;
    if (obj.type === "house" || obj.type === "building") drawHouse(ctx, obj, cam);
  }
}

export function roofStyle(obj) {
  return ROOF_STYLES[obj && obj.roof] || ROOF_STYLES.red;
}

function drawHouse(ctx, obj, cam) {
  const t = cam.tilePx;
  const r = objectRect(obj);
  const sx = (r.x - cam.x) * t;
  const sy = (r.y - cam.y) * t;
  const w = r.w * t;
  const h = r.h * t;
  if (sx + w < -t * 2 || sy + h < -t * 2 || sx > cam.cssW + t * 2 || sy > cam.cssH + t * 2) return;

  const pal = roofStyle(obj);

  // 影
  ctx.fillStyle = "rgba(0, 0, 0, 0.18)";
  ctx.beginPath();
  ctx.ellipse(sx + w / 2, sy + h - t * 0.02, w * 0.48, t * 0.16, 0, 0, Math.PI * 2);
  ctx.fill();

  // 壁（下側 62%）
  const wallH = h * 0.62;
  const wallY = sy + h - wallH;
  roundedFill(ctx, sx + t * 0.08, wallY, w - t * 0.16, wallH, t * 0.06, pal.wall);
  ctx.fillStyle = pal.wallDark;
  ctx.fillRect(sx + t * 0.08, wallY + wallH * 0.72, w - t * 0.16, wallH * 0.08);

  // 窓 2 つ
  const winW = t * 0.55;
  const winH = t * 0.5;
  const winY = wallY + t * 0.22;
  drawWindow(ctx, sx + w * 0.28 - winW / 2, winY, winW, winH, t);
  drawWindow(ctx, sx + w * 0.72 - winW / 2, winY, winW, winH, t);

  // ドア（正面中央）
  const doorW = t * 0.7;
  const doorH = t * 0.95;
  const doorX = sx + w / 2 - doorW / 2;
  const doorY = sy + h - doorH - t * 0.02;
  roundedFill(ctx, doorX, doorY, doorW, doorH, t * 0.06, pal.door);
  ctx.fillStyle = pal.doorDark;
  ctx.fillRect(doorX + t * 0.08, doorY + t * 0.1, doorW - t * 0.16, doorH - t * 0.18);
  ctx.fillStyle = "#e7c85a";
  ctx.beginPath();
  ctx.arc(doorX + doorW - t * 0.16, doorY + doorH * 0.55, t * 0.06, 0, Math.PI * 2);
  ctx.fill();

  // 屋根
  const eaveY = sy + h * 0.46;
  const peakX = sx + w / 2;
  const peakY = sy + t * 0.02;
  const left = sx - t * 0.08;
  const right = sx + w + t * 0.08;

  // 煙突
  const chimX = obj.roof === "blue" ? sx + t * 0.35 : sx + w - t * 0.7;
  ctx.fillStyle = pal.trim;
  ctx.fillRect(chimX, peakY + t * 0.25, t * 0.32, t * 0.7);
  ctx.fillStyle = pal.dark;
  ctx.fillRect(chimX - t * 0.05, peakY + t * 0.16, t * 0.42, t * 0.14);

  ctx.beginPath();
  ctx.moveTo(left, eaveY);
  ctx.lineTo(peakX, peakY);
  ctx.lineTo(right, eaveY);
  ctx.closePath();
  ctx.fillStyle = pal.main;
  ctx.fill();
  ctx.beginPath();
  ctx.moveTo(peakX, peakY);
  ctx.lineTo(right, eaveY);
  ctx.lineTo(right - t * 0.15, eaveY);
  ctx.closePath();
  ctx.fillStyle = pal.dark;
  ctx.fill();
  ctx.strokeStyle = pal.ridge;
  ctx.lineWidth = Math.max(2, t * 0.07);
  ctx.lineJoin = "round";
  ctx.lineCap = "round";
  ctx.beginPath();
  ctx.moveTo(left, eaveY);
  ctx.lineTo(peakX, peakY);
  ctx.lineTo(right, eaveY);
  ctx.stroke();
  // 軒
  ctx.fillStyle = pal.dark;
  ctx.fillRect(left, eaveY - t * 0.04, right - left, t * 0.1);

  // 名前ラベル（屋根の上）
  if (obj.name) drawNameLabel(ctx, obj.name, peakX, peakY - t * 0.06, t);
}

function drawWindow(ctx, x, y, w, h, t) {
  ctx.fillStyle = "#6a5a48";
  ctx.fillRect(x - 2, y - 2, w + 4, h + 4);
  ctx.fillStyle = "#c8e7ff";
  ctx.fillRect(x, y, w, h);
  ctx.fillStyle = "rgba(255,255,255,0.55)";
  ctx.fillRect(x, y, w * 0.45, h * 0.35);
  ctx.strokeStyle = "#6a5a48";
  ctx.lineWidth = Math.max(1.5, t * 0.05);
  ctx.beginPath();
  ctx.moveTo(x + w / 2, y);
  ctx.lineTo(x + w / 2, y + h);
  ctx.moveTo(x, y + h / 2);
  ctx.lineTo(x + w, y + h / 2);
  ctx.stroke();
}

function drawNameLabel(ctx, text, cx, bottom, t) {
  const fontSize = Math.max(12, Math.round(t * 0.38));
  ctx.font = `800 ${fontSize}px "Hiragino Maru Gothic ProN", "Hiragino Kaku Gothic ProN", "Hiragino Sans", "Yu Gothic", "Noto Sans JP", sans-serif`;
  ctx.textAlign = "center";
  ctx.textBaseline = "middle";
  const tw = ctx.measureText(text).width;
  const padX = t * 0.16;
  const padY = t * 0.1;
  const bw = tw + padX * 2;
  const bh = fontSize + padY * 2;
  const x = cx - bw / 2;
  const y = bottom - bh;
  roundedFill(ctx, x, y, bw, bh, bh / 2, "rgba(255,255,255,0.94)");
  ctx.strokeStyle = "rgba(40, 50, 30, 0.2)";
  ctx.lineWidth = 1.5;
  roundedPath(ctx, x, y, bw, bh, bh / 2);
  ctx.stroke();
  ctx.fillStyle = "#1d3b16";
  ctx.fillText(text, cx, y + bh / 2);
  lastDrawnLabels.push({ name: text, x: cx, y: y + bh / 2, left: x, top: y, w: bw, h: bh });
}

function roundedPath(ctx, x, y, w, h, rad) {
  const r = Math.min(rad, w / 2, h / 2);
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y, x + w, y + h, r);
  ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r);
  ctx.arcTo(x, y, x + w, y, r);
  ctx.closePath();
}

function roundedFill(ctx, x, y, w, h, rad, color) {
  ctx.fillStyle = color;
  roundedPath(ctx, x, y, w, h, rad);
  ctx.fill();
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
