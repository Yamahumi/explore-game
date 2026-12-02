/**
 * マップの読み込み・歩行判定・地面と建物の描画。
 *
 * data/map.json の座標は、画面の「ばしょ」と同じ（X は右、Y は上向き、下端が 0）。
 * オブジェクトの x,y は標準で中心（anchor: "center"）。
 * 内部の歩行・カメラはワールド座標（Y は下向き）を使う。
 */
import { ASSET_Q } from "./config.js?v=5";

const DEFAULT_MAP = {
  name: "ひろっぱ",
  width: 200,
  height: 200,
  tileSize: 48,
  spawn: { x: 100, y: 100.5 },
  ground: "grass",
  objects: [
    { id: "okuda-house", type: "house", name: "奥田家", x: 100, y: 103, anchor: "center", w: 4, h: 3, solid: true, roof: "red" },
    { id: "naito-house", type: "house", name: "内藤家", x: 105, y: 95, anchor: "center", w: 4, h: 3, solid: true, roof: "blue" },
    { id: "mie-denshi", type: "office", name: "三重電子(株)", x: 115, y: 95, anchor: "center", w: 5, h: 3, solid: true },
    { id: "shrine", type: "shrine", name: "神社", x: 125, y: 103, anchor: "center", w: 5, h: 4, solid: true, solidFront: 1.4 },
    { id: "kominkan", type: "hall", name: "公民館", x: 107, y: 100, anchor: "bottom-center", w: 4, h: 3, solid: true },
    { id: "myojo-school", type: "school", name: "明星小学校", x: 135, y: 130, anchor: "center", w: 10, h: 5, solid: true, solidFront: 1.5 },
    { id: "myojo-station", type: "station", name: "明星駅", x: 140, y: 150, anchor: "center", w: 6, h: 3, solid: true }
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
 * JSON の x,y は HUD 座標。標準の基準点は中心（anchor: "center"）。
 * bottom-center は手前（南）の辺の中心で、建物は上方向へ伸びる。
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
  } else if (anchor === "bottom-center" || anchor === "front" || anchor === "front-center") {
    // 手前（南側）の辺の中心が (x,y)。建物はそこから上（HUD の Y が増える方）へ伸びる。
    worldX = hudX - w / 2;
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
    solidFront: Math.max(0, Number(obj.solidFront) || 0),
    roof: obj.roof || "red",
    worldX,
    worldY,
    cx: worldX + w / 2,
    cy: worldY + h / 2
  };
}

/** 衝突に使う矩形。solidFront は手前（南・ワールドYが大きい側）の通行可能な幅。 */
export function solidRect(obj) {
  const r = objectRect(obj);
  const front = obj && obj.solid ? (Number(obj.solidFront) || 0) : 0;
  if (front <= 0) return r;
  return { x: r.x, y: r.y, w: r.w, h: Math.max(0.1, r.h - front) };
}


export function isWalkable(map, x, y) {
  if (x < 0 || y < 0 || x >= map.width || y >= map.height) return false;
  for (const obj of map.objects) {
    if (!obj || !obj.solid) continue;
    const r = solidRect(obj);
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
    const box = solidRect(obj);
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
    if (obj.type === "office") drawOffice(ctx, obj, cam);
    else if (obj.type === "shrine") drawShrine(ctx, obj, cam);
    else if (obj.type === "hall") drawHall(ctx, obj, cam);
    else if (obj.type === "school") drawSchool(ctx, obj, cam);
    else if (obj.type === "station") drawStation(ctx, obj, cam);
    else if (obj.type === "house" || obj.type === "building") drawHouse(ctx, obj, cam);
  }
}

export function roofStyle(obj) {
  return ROOF_STYLES[obj && obj.roof] || ROOF_STYLES.red;
}

/** ミニマップ用の色。家以外の建物も含む。 */
export function markerStyle(obj) {
  if (obj && obj.type === "office") {
    return { wall: "#9aafc0", minimap: "#4d6f8c", main: "#4d6f8c" };
  }
  if (obj && obj.type === "shrine") {
    return { wall: "#f3e4c4", minimap: "#c43c2c", main: "#c43c2c" };
  }
  if (obj && obj.type === "hall") {
    return { wall: "#f3e6c8", minimap: "#4f8a4a", main: "#4f8a4a" };
  }
  if (obj && obj.type === "school") {
    return { wall: "#f3ddb8", minimap: "#c47a2a", main: "#c47a2a" };
  }
  if (obj && obj.type === "station") {
    return { wall: "#e8eef4", minimap: "#3d4f6a", main: "#3d4f6a" };
  }
  return roofStyle(obj);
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


function drawOffice(ctx, obj, cam) {
  const t = cam.tilePx;
  const r = objectRect(obj);
  const sx = (r.x - cam.x) * t;
  const sy = (r.y - cam.y) * t;
  const w = r.w * t;
  const h = r.h * t;
  if (sx + w < -t * 2 || sy + h < -t * 2 || sx > cam.cssW + t * 2 || sy > cam.cssH + t * 2) return;

  const wall = "#7e96ad";
  const wallDark = "#5f788f";
  const wallLight = "#98b0c4";
  const roof = "#3f5568";
  const frame = "#2f4252";
  const glass = "#cfe6f6";

  ctx.fillStyle = "rgba(0, 0, 0, 0.18)";
  ctx.beginPath();
  ctx.ellipse(sx + w / 2, sy + h - t * 0.02, w * 0.46, t * 0.14, 0, 0, Math.PI * 2);
  ctx.fill();

  // 屋根（フラット）
  roundedFill(ctx, sx - t * 0.06, sy + t * 0.04, w + t * 0.12, t * 0.28, t * 0.04, roof);
  ctx.fillStyle = "#51687a";
  ctx.fillRect(sx - t * 0.02, sy + t * 0.22, w + t * 0.04, t * 0.08);

  // 壁
  roundedFill(ctx, sx + t * 0.06, sy + t * 0.28, w - t * 0.12, h - t * 0.32, t * 0.06, wall);
  ctx.fillStyle = wallDark;
  ctx.fillRect(sx + t * 0.06, sy + h - t * 0.18, w - t * 0.12, t * 0.08);

  // 窓 3列×2段
  const cols = 3;
  const rows = 2;
  const winW = t * 0.7;
  const winH = t * 0.48;
  const gapX = (w - t * 0.28 - cols * winW) / (cols + 1);
  const top0 = sy + t * 0.42;
  for (let row = 0; row < rows; row++) {
    for (let col = 0; col < cols; col++) {
      const wx = sx + t * 0.14 + gapX + col * (winW + gapX);
      const wy = top0 + row * (winH + t * 0.16);
      ctx.fillStyle = frame;
      ctx.fillRect(wx - 2, wy - 2, winW + 4, winH + 4);
      ctx.fillStyle = glass;
      ctx.fillRect(wx, wy, winW, winH);
      ctx.fillStyle = "rgba(255,255,255,0.45)";
      ctx.fillRect(wx, wy, winW * 0.45, winH * 0.4);
      ctx.strokeStyle = frame;
      ctx.lineWidth = Math.max(1, t * 0.04);
      ctx.beginPath();
      ctx.moveTo(wx + winW / 2, wy);
      ctx.lineTo(wx + winW / 2, wy + winH);
      ctx.stroke();
    }
  }

  // 玄関
  const doorW = t * 0.7;
  const doorH = t * 0.7;
  const doorX = sx + w / 2 - doorW / 2;
  const doorY = sy + h - doorH - t * 0.04;
  roundedFill(ctx, doorX, doorY, doorW, doorH, t * 0.05, "#3d4e5c");
  ctx.fillStyle = "#2a3844";
  ctx.fillRect(doorX + t * 0.08, doorY + t * 0.1, doorW - t * 0.16, doorH - t * 0.16);
  ctx.fillStyle = "#d7c36a";
  ctx.beginPath();
  ctx.arc(doorX + doorW - t * 0.16, doorY + doorH * 0.55, t * 0.05, 0, Math.PI * 2);
  ctx.fill();

  // 看板
  const signW = t * 2.2;
  const signH = t * 0.42;
  const signX = sx + w / 2 - signW / 2;
  const signY = sy + t * 0.32;
  roundedFill(ctx, signX, signY, signW, signH, t * 0.06, "#2b4a6a");
  ctx.font = `800 ${Math.max(10, Math.round(t * 0.26))}px "Hiragino Maru Gothic ProN", "Hiragino Sans", "Yu Gothic", "Noto Sans JP", sans-serif`;
  ctx.fillStyle = "#f4f8fc";
  ctx.textAlign = "center";
  ctx.textBaseline = "middle";
  ctx.fillText("三重電子", sx + w / 2, signY + signH / 2);

  if (obj.name) drawNameLabel(ctx, obj.name, sx + w / 2, sy - t * 0.04, t);
}

function drawShrine(ctx, obj, cam) {
  const t = cam.tilePx;
  const r = objectRect(obj);
  const sx = (r.x - cam.x) * t;
  const sy = (r.y - cam.y) * t;
  const w = r.w * t;
  const h = r.h * t;
  if (sx + w < -t * 2 || sy + h < -t * 2 || sx > cam.cssW + t * 2 || sy > cam.cssH + t * 2) return;

  const verm = "#d44533";
  const vermDark = "#a32f22";
  const vermLight = "#e86a55";
  const wood = "#5a3a22";
  const plaster = "#f7f1e3";
  const roof = "#4a3322";
  const roofLight = "#6a4a30";
  const gravel = "#d8d0be";

  // 敷石
  ctx.fillStyle = gravel;
  ctx.fillRect(sx + t * 0.15, sy + t * 0.2, w - t * 0.3, h - t * 0.15);
  ctx.fillStyle = "rgba(90, 80, 60, 0.12)";
  for (let i = 0; i < 8; i++) {
    ctx.fillRect(sx + t * 0.2 + (i % 4) * t * 1.1, sy + t * 0.35 + Math.floor(i / 4) * t * 1.4, t * 0.7, t * 0.5);
  }

  // 参道
  ctx.fillStyle = "#cfc4aa";
  ctx.fillRect(sx + w / 2 - t * 0.35, sy + h * 0.42, t * 0.7, h * 0.55);

  // 社殿（奥・上側）
  const hallW = w - t * 0.5;
  const hallH = h * 0.48;
  const hallX = sx + (w - hallW) / 2;
  const hallY = sy + t * 0.08;
  ctx.fillStyle = "rgba(0,0,0,0.14)";
  ctx.fillRect(hallX + t * 0.08, hallY + hallH - t * 0.04, hallW - t * 0.16, t * 0.14);
  roundedFill(ctx, hallX + t * 0.12, hallY + hallH * 0.38, hallW - t * 0.24, hallH * 0.62, t * 0.05, plaster);
  ctx.fillStyle = wood;
  ctx.fillRect(hallX + w * 0.5 - hallW / 2 + t * 0.12 - t * 0.12, hallY + hallH * 0.38, t * 0.08, hallH * 0.62);
  ctx.fillRect(hallX + hallW - t * 0.2, hallY + hallH * 0.38, t * 0.08, hallH * 0.62);
  // 扉
  ctx.fillStyle = wood;
  const dw = t * 0.7;
  ctx.fillRect(sx + w / 2 - dw / 2, hallY + hallH * 0.5, dw, hallH * 0.5 - t * 0.02);
  ctx.strokeStyle = "#3a2414";
  ctx.lineWidth = 1;
  ctx.strokeRect(sx + w / 2 - dw / 2, hallY + hallH * 0.5, dw, hallH * 0.5 - t * 0.02);
  // 屋根
  const peakX = sx + w / 2;
  const peakY = hallY - t * 0.08;
  const eaveY = hallY + hallH * 0.42;
  ctx.beginPath();
  ctx.moveTo(hallX - t * 0.15, eaveY);
  ctx.lineTo(peakX, peakY);
  ctx.lineTo(hallX + hallW + t * 0.15, eaveY);
  ctx.closePath();
  ctx.fillStyle = roof;
  ctx.fill();
  ctx.fillStyle = roofLight;
  ctx.beginPath();
  ctx.moveTo(peakX, peakY);
  ctx.lineTo(hallX + hallW + t * 0.15, eaveY);
  ctx.lineTo(hallX + hallW, eaveY);
  ctx.closePath();
  ctx.fill();
  // 千木
  ctx.strokeStyle = roof;
  ctx.lineWidth = Math.max(2, t * 0.07);
  ctx.lineCap = "round";
  ctx.beginPath();
  ctx.moveTo(peakX - t * 0.22, peakY - t * 0.02);
  ctx.lineTo(peakX + t * 0.08, peakY - t * 0.28);
  ctx.moveTo(peakX + t * 0.22, peakY - t * 0.02);
  ctx.lineTo(peakX - t * 0.08, peakY - t * 0.28);
  ctx.stroke();

  // 灯籠（左右）
  for (const side of [-1, 1]) {
    const lx = sx + w / 2 + side * t * 1.55;
    const ly = sy + h * 0.62;
    ctx.fillStyle = "#8a8678";
    ctx.fillRect(lx - t * 0.1, ly, t * 0.2, t * 0.35);
    ctx.fillRect(lx - t * 0.16, ly - t * 0.18, t * 0.32, t * 0.22);
    ctx.fillStyle = "#f6d27a";
    ctx.globalAlpha = 0.85;
    ctx.fillRect(lx - t * 0.1, ly - t * 0.14, t * 0.2, t * 0.14);
    ctx.globalAlpha = 1;
  }

  // 鳥居（手前。通り抜けできる）
  const gateY = sy + h - t * 1.15;
  const postW = t * 0.16;
  const left = sx + t * 0.7;
  const right = sx + w - t * 0.7;
  ctx.fillStyle = vermDark;
  ctx.fillRect(left, gateY - t * 0.15, postW, t * 1.15);
  ctx.fillRect(right - postW, gateY - t * 0.15, postW, t * 1.15);
  ctx.fillStyle = verm;
  ctx.fillRect(left, gateY - t * 0.15, postW, t * 1.1);
  ctx.fillRect(right - postW, gateY - t * 0.15, postW, t * 1.1);
  // 笠木・貫
  const barY = gateY - t * 0.22;
  roundedFill(ctx, left - t * 0.28, barY, right - left + t * 0.56, t * 0.16, t * 0.04, verm);
  ctx.fillStyle = vermDark;
  ctx.fillRect(left - t * 0.2, barY + t * 0.16, right - left + t * 0.4, t * 0.08);
  ctx.fillStyle = vermLight;
  ctx.fillRect(left - t * 0.12, barY + t * 0.32, right - left + t * 0.24, t * 0.1);

  if (obj.name) drawNameLabel(ctx, obj.name, peakX, peakY - t * 0.3, t);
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


function drawHall(ctx, obj, cam) {
  const t = cam.tilePx;
  const r = objectRect(obj);
  const sx = (r.x - cam.x) * t;
  const sy = (r.y - cam.y) * t;
  const w = r.w * t;
  const h = r.h * t;
  if (sx + w < -t * 2 || sy + h < -t * 2 || sx > cam.cssW + t * 2 || sy > cam.cssH + t * 2) return;

  const roof = "#4f8a4a";
  const roofDark = "#3a6a36";
  const wall = "#f3e6c8";
  const wallDark = "#e0d0ac";
  const trim = "#6a8a5a";

  ctx.fillStyle = "rgba(0,0,0,0.16)";
  ctx.beginPath();
  ctx.ellipse(sx + w / 2, sy + h - t * 0.02, w * 0.46, t * 0.14, 0, 0, Math.PI * 2);
  ctx.fill();

  const wallH = h * 0.62;
  const wallY = sy + h - wallH;
  roundedFill(ctx, sx + t * 0.08, wallY, w - t * 0.16, wallH, t * 0.06, wall);
  ctx.fillStyle = wallDark;
  ctx.fillRect(sx + t * 0.08, wallY + wallH * 0.72, w - t * 0.16, wallH * 0.08);

  // 窓
  const winW = t * 0.55;
  const winH = t * 0.48;
  drawWindow(ctx, sx + w * 0.26 - winW / 2, wallY + t * 0.18, winW, winH, t);
  drawWindow(ctx, sx + w * 0.74 - winW / 2, wallY + t * 0.18, winW, winH, t);

  // 玄関
  const doorW = t * 0.72;
  const doorH = t * 0.9;
  const doorX = sx + w / 2 - doorW / 2;
  const doorY = sy + h - doorH - t * 0.02;
  roundedFill(ctx, doorX, doorY, doorW, doorH, t * 0.06, "#7b5a38");
  ctx.fillStyle = "#5c3f24";
  ctx.fillRect(doorX + t * 0.08, doorY + t * 0.1, doorW - t * 0.16, doorH - t * 0.16);
  ctx.fillStyle = "#e7c85a";
  ctx.beginPath();
  ctx.arc(doorX + doorW - t * 0.16, doorY + doorH * 0.55, t * 0.05, 0, Math.PI * 2);
  ctx.fill();

  // 緑の屋根
  const eaveY = sy + h * 0.44;
  const peakX = sx + w / 2;
  const peakY = sy + t * 0.04;
  ctx.beginPath();
  ctx.moveTo(sx - t * 0.08, eaveY);
  ctx.lineTo(peakX, peakY);
  ctx.lineTo(sx + w + t * 0.08, eaveY);
  ctx.closePath();
  ctx.fillStyle = roof;
  ctx.fill();
  ctx.beginPath();
  ctx.moveTo(peakX, peakY);
  ctx.lineTo(sx + w + t * 0.08, eaveY);
  ctx.lineTo(sx + w - t * 0.1, eaveY);
  ctx.closePath();
  ctx.fillStyle = roofDark;
  ctx.fill();
  ctx.fillStyle = roofDark;
  ctx.fillRect(sx - t * 0.08, eaveY - t * 0.04, w + t * 0.16, t * 0.1);

  if (obj.name) drawNameLabel(ctx, obj.name, peakX, peakY - t * 0.04, t);
}

function drawSchool(ctx, obj, cam) {
  const t = cam.tilePx;
  const r = objectRect(obj);
  const sx = (r.x - cam.x) * t;
  const sy = (r.y - cam.y) * t;
  const w = r.w * t;
  const h = r.h * t;
  if (sx + w < -t * 2 || sy + h < -t * 2 || sx > cam.cssW + t * 2 || sy > cam.cssH + t * 2) return;

  const wall = "#f3ddb8";
  const wallDark = "#e2c89a";
  const roof = "#b85c3a";
  const roofDark = "#8f3e26";
  const frame = "#6a4a32";
  const glass = "#cfe8f8";

  // 校庭（手前の walkable 部分）
  const yardH = (obj.solidFront || 1.5) * t;
  ctx.fillStyle = "#8fbf5e";
  ctx.fillRect(sx + t * 0.06, sy + h - yardH, w - t * 0.12, yardH);
  ctx.fillStyle = "#d2c4a0";
  ctx.fillRect(sx + w / 2 - t * 0.45, sy + h - yardH, t * 0.9, yardH);

  ctx.fillStyle = "rgba(0,0,0,0.14)";
  ctx.beginPath();
  ctx.ellipse(sx + w / 2, sy + h - yardH, w * 0.46, t * 0.12, 0, 0, Math.PI * 2);
  ctx.fill();

  // 校舎本体
  const bldgY = sy + t * 0.15;
  const bldgH = h - yardH - t * 0.1;
  roundedFill(ctx, sx + t * 0.08, bldgY + t * 0.35, w - t * 0.16, bldgH - t * 0.25, t * 0.06, wall);
  ctx.fillStyle = wallDark;
  ctx.fillRect(sx + t * 0.08, bldgY + bldgH - t * 0.12, w - t * 0.16, t * 0.1);

  // 屋根
  roundedFill(ctx, sx, bldgY, w, t * 0.42, t * 0.04, roof);
  ctx.fillStyle = roofDark;
  ctx.fillRect(sx, bldgY + t * 0.3, w, t * 0.1);

  // 窓 8列×2段
  const cols = 8;
  const rows = 2;
  const winW = t * 0.62;
  const winH = t * 0.48;
  const inner = w - t * 0.4;
  const gap = (inner - cols * winW) / (cols + 1);
  for (let row = 0; row < rows; row++) {
    for (let col = 0; col < cols; col++) {
      const wx = sx + t * 0.2 + gap + col * (winW + gap);
      const wy = bldgY + t * 0.55 + row * (winH + t * 0.22);
      ctx.fillStyle = frame;
      ctx.fillRect(wx - 1.5, wy - 1.5, winW + 3, winH + 3);
      ctx.fillStyle = glass;
      ctx.fillRect(wx, wy, winW, winH);
      ctx.fillStyle = "rgba(255,255,255,0.4)";
      ctx.fillRect(wx, wy, winW * 0.4, winH * 0.35);
    }
  }

  // 玄関
  const doorW = t * 1.1;
  const doorH = t * 0.85;
  const doorX = sx + w / 2 - doorW / 2;
  const doorY = sy + h - yardH - doorH;
  roundedFill(ctx, doorX, doorY, doorW, doorH, t * 0.05, "#6a4a32");
  ctx.fillStyle = "#4a3220";
  ctx.fillRect(doorX + t * 0.1, doorY + t * 0.1, doorW - t * 0.2, doorH - t * 0.12);

  // 時計
  const cx = sx + w / 2;
  const cy = bldgY + t * 0.22;
  ctx.fillStyle = "#fffaf0";
  ctx.beginPath();
  ctx.arc(cx, cy, t * 0.16, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = frame;
  ctx.lineWidth = Math.max(1.5, t * 0.04);
  ctx.stroke();
  ctx.beginPath();
  ctx.moveTo(cx, cy);
  ctx.lineTo(cx, cy - t * 0.1);
  ctx.moveTo(cx, cy);
  ctx.lineTo(cx + t * 0.07, cy);
  ctx.stroke();

  // 旗竿
  const fx = sx + w - t * 0.55;
  const fy = sy + h - yardH;
  ctx.fillStyle = "#888";
  ctx.fillRect(fx, fy - t * 2.2, t * 0.07, t * 2.2);
  ctx.fillStyle = "#d23a3a";
  ctx.beginPath();
  ctx.moveTo(fx + t * 0.07, fy - t * 2.2);
  ctx.lineTo(fx + t * 0.55, fy - t * 2.0);
  ctx.lineTo(fx + t * 0.07, fy - t * 1.78);
  ctx.closePath();
  ctx.fill();

  if (obj.name) drawNameLabel(ctx, obj.name, sx + w / 2, bldgY - t * 0.06, t);
}

function drawStation(ctx, obj, cam) {
  const t = cam.tilePx;
  const r = objectRect(obj);
  const sx = (r.x - cam.x) * t;
  const sy = (r.y - cam.y) * t;
  const w = r.w * t;
  const h = r.h * t;
  if (sx + w < -t * 3 || sy + h < -t * 2 || sx > cam.cssW + t * 3 || sy > cam.cssH + t * 2) return;

  const wall = "#e8eef4";
  const wallDark = "#cfd8e4";
  const roof = "#3d4f6a";
  const roofDark = "#2a384c";
  const frame = "#3a4555";

  // 短い線路とホーム（建物の手前。衝突なし）
  const trackY = sy + h + t * 0.08;
  ctx.fillStyle = "#6a5a48";
  ctx.fillRect(sx - t * 0.4, trackY + t * 0.28, w + t * 0.8, t * 0.08);
  ctx.fillRect(sx - t * 0.4, trackY + t * 0.5, w + t * 0.8, t * 0.08);
  ctx.fillStyle = "#8a7a62";
  for (let i = 0; i < 8; i++) {
    ctx.fillRect(sx - t * 0.3 + i * t * 0.85, trackY + t * 0.18, t * 0.1, t * 0.5);
  }
  ctx.fillStyle = "#cfc6b4";
  ctx.fillRect(sx - t * 0.1, sy + h - t * 0.02, w + t * 0.2, t * 0.28);

  ctx.fillStyle = "rgba(0,0,0,0.16)";
  ctx.beginPath();
  ctx.ellipse(sx + w / 2, sy + h, w * 0.46, t * 0.12, 0, 0, Math.PI * 2);
  ctx.fill();

  // 駅舎
  const bldgY = sy + t * 0.28;
  const bldgH = h - t * 0.28;
  roundedFill(ctx, sx + t * 0.1, bldgY, w - t * 0.2, bldgH, t * 0.06, wall);
  ctx.fillStyle = wallDark;
  ctx.fillRect(sx + t * 0.1, bldgY + bldgH * 0.72, w - t * 0.2, t * 0.08);

  // 屋根
  ctx.beginPath();
  ctx.moveTo(sx - t * 0.08, bldgY + t * 0.08);
  ctx.lineTo(sx + w / 2, sy + t * 0.02);
  ctx.lineTo(sx + w + t * 0.08, bldgY + t * 0.08);
  ctx.lineTo(sx + w + t * 0.08, bldgY + t * 0.28);
  ctx.lineTo(sx - t * 0.08, bldgY + t * 0.28);
  ctx.closePath();
  ctx.fillStyle = roof;
  ctx.fill();
  ctx.fillStyle = roofDark;
  ctx.fillRect(sx - t * 0.08, bldgY + t * 0.2, w + t * 0.16, t * 0.1);

  // 窓
  const winW = t * 0.7;
  const winH = t * 0.5;
  drawWindow(ctx, sx + t * 0.45, bldgY + t * 0.42, winW, winH, t);
  drawWindow(ctx, sx + w - t * 0.45 - winW, bldgY + t * 0.42, winW, winH, t);

  // 入口
  const doorW = t * 0.7;
  const doorH = t * 0.8;
  const doorX = sx + w / 2 - doorW / 2;
  const doorY = sy + h - doorH;
  roundedFill(ctx, doorX, doorY, doorW, doorH, t * 0.05, "#3a4555");
  ctx.fillStyle = "#2a3340";
  ctx.fillRect(doorX + t * 0.08, doorY + t * 0.08, doorW - t * 0.16, doorH - t * 0.12);

  // 駅名標
  const signW = t * 2.4;
  const signH = t * 0.48;
  const signX = sx + w / 2 - signW / 2;
  const signY = bldgY + t * 0.22;
  roundedFill(ctx, signX, signY, signW, signH, t * 0.06, "#2a3a28");
  ctx.fillStyle = "#f4f8e8";
  ctx.font = `800 ${Math.max(10, Math.round(t * 0.28))}px "Hiragino Maru Gothic ProN", "Hiragino Sans", "Yu Gothic", "Noto Sans JP", sans-serif`;
  ctx.textAlign = "center";
  ctx.textBaseline = "middle";
  ctx.fillText("明星駅", sx + w / 2, signY + signH / 2);

  if (obj.name) drawNameLabel(ctx, obj.name, sx + w / 2, sy - t * 0.04, t);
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
