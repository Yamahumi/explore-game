/**
 * プレイヤーの状態・移動・描画（キャンバスで描くかわいいキャラ）。
 */
import { PLAYER_SPEED, PLAYER_RADIUS } from "./config.js?v=2";
import { clampPosition } from "./map.js?v=2";

const SKIN = "#f3c39a";
const SKIN_SHADOW = "#e0a878";
const HAIR = "#4a2c18";
const HAIR_LIGHT = "#6b4224";
const SHIRT = "#3db8e8";
const SHIRT_DARK = "#2a94c4";
const PANTS = "#3d5a9e";
const SHOE = "#3a2a1a";
const CHEEK = "#ff8a9a";
const EYE = "#2a1a10";
const PACK = "#c9843a";
const PACK_DARK = "#8a5620";

export function createPlayer(spawn) {
  return {
    x: spawn.x,
    y: spawn.y,
    facing: "down",
    moving: false,
    anim: 0
  };
}

export function updatePlayer(player, dir, dt, map) {
  player.moving = !!dir;
  if (dir) player.facing = dir;

  let vx = 0;
  let vy = 0;
  if (dir === "left") vx = -1;
  else if (dir === "right") vx = 1;
  else if (dir === "up") vy = -1;
  else if (dir === "down") vy = 1;

  if (vx || vy) {
    const nx = player.x + vx * PLAYER_SPEED * dt;
    const ny = player.y + vy * PLAYER_SPEED * dt;
    const c = clampPosition(map, nx, ny, PLAYER_RADIUS, player.x, player.y);
    player.x = c.x;
    player.y = c.y;
  }

  player.anim += dt * (player.moving ? 2.4 : 0.8);
}

export function drawPlayer(ctx, screenX, screenY, tilePx, player) {
  const s = tilePx;
  const walk = player.moving ? Math.sin(player.anim * Math.PI * 2) : 0;
  const bob = player.moving
    ? Math.abs(Math.sin(player.anim * Math.PI * 2)) * s * 0.06
    : Math.sin(player.anim * Math.PI) * s * 0.015;
  const leg = walk * s * 0.13;
  const arm = -walk * s * 0.14;

  ctx.save();
  ctx.translate(screenX, screenY);

  // 足元の影
  ctx.fillStyle = "rgba(0, 0, 0, 0.22)";
  ctx.beginPath();
  ctx.ellipse(0, s * 0.08, s * 0.28, s * 0.11, 0, 0, Math.PI * 2);
  ctx.fill();

  ctx.translate(0, -s * 0.08 - bob);

  const face = player.facing;
  if (face === "down") drawFront(ctx, s, leg, arm);
  else if (face === "up") drawBack(ctx, s, leg, arm);
  else drawSide(ctx, s, leg, arm, face === "left" ? -1 : 1);

  ctx.restore();
}

function drawFront(ctx, s, leg, arm) {
  drawLegs(ctx, s, leg, 1);
  drawPack(ctx, s, 0);
  // 胴
  roundRect(ctx, -s * 0.18, -s * 0.42, s * 0.36, s * 0.34, s * 0.08, SHIRT, SHIRT_DARK);
  // 腕
  ctx.fillStyle = SKIN;
  ellipse(ctx, -s * 0.26, -s * 0.22 + arm * 0.6, s * 0.08, s * 0.11);
  ellipse(ctx, s * 0.26, -s * 0.22 - arm * 0.6, s * 0.08, s * 0.11);
  // 頭
  drawHeadFront(ctx, s);
}

function drawBack(ctx, s, leg, arm) {
  drawLegs(ctx, s, leg, 1);
  // 腕（体の後ろに少し出す）
  ctx.fillStyle = SKIN;
  ellipse(ctx, -s * 0.24, -s * 0.22 + arm * 0.5, s * 0.08, s * 0.1);
  ellipse(ctx, s * 0.24, -s * 0.22 - arm * 0.5, s * 0.08, s * 0.1);
  roundRect(ctx, -s * 0.18, -s * 0.42, s * 0.36, s * 0.34, s * 0.08, SHIRT, SHIRT_DARK);
  drawPack(ctx, s, 1);
  drawHeadBack(ctx, s);
}

function drawSide(ctx, s, leg, arm, dir) {
  ctx.save();
  ctx.scale(dir, 1);
  drawLegs(ctx, s, leg, 0.85);
  // 遠い腕
  ctx.fillStyle = SKIN;
  ellipse(ctx, s * 0.04, -s * 0.2 - arm * 0.5, s * 0.07, s * 0.1);
  drawPack(ctx, s, 0.6);
  roundRect(ctx, -s * 0.15, -s * 0.42, s * 0.3, s * 0.34, s * 0.08, SHIRT, SHIRT_DARK);
  // 近い腕
  ctx.fillStyle = SKIN;
  ellipse(ctx, s * 0.12, -s * 0.18 + arm * 0.7, s * 0.075, s * 0.11);
  drawHeadSide(ctx, s);
  ctx.restore();
}

function drawLegs(ctx, s, leg, scaleX) {
  const hy = -s * 0.1;
  // ズボン
  ctx.fillStyle = PANTS;
  roundRect(ctx, -s * 0.15 * scaleX, hy - s * 0.04, s * 0.3 * scaleX, s * 0.16, s * 0.05, PANTS);
  // 左足・右足
  drawLimb(ctx, -s * 0.08 * scaleX, hy + Math.max(0, -leg), s * 0.08, s * 0.2, PANTS, SHOE);
  drawLimb(ctx, s * 0.08 * scaleX, hy + Math.max(0, leg), s * 0.08, s * 0.2, PANTS, SHOE);
}

function drawLimb(ctx, x, y, w, h, pant, shoe) {
  ctx.fillStyle = pant;
  ctx.fillRect(x - w / 2, y, w, h * 0.55);
  ctx.fillStyle = shoe;
  roundRect(ctx, x - w * 0.65, y + h * 0.5, w * 1.3, h * 0.28, w * 0.3, shoe);
}

function drawPack(ctx, s, visible) {
  if (visible <= 0) return;
  ctx.globalAlpha = Math.min(1, visible);
  roundRect(ctx, -s * 0.14, -s * 0.38, s * 0.28, s * 0.22, s * 0.05, PACK, PACK_DARK);
  ctx.fillStyle = PACK_DARK;
  ctx.fillRect(-s * 0.14, -s * 0.3, s * 0.28, s * 0.03);
  ctx.globalAlpha = 1;
}

function drawHeadFront(ctx, s) {
  const r = s * 0.26;
  ctx.fillStyle = HAIR;
  ellipse(ctx, 0, -s * 0.58, r * 1.05, r * 1.08);
  ctx.fillStyle = SKIN;
  ellipse(ctx, 0, -s * 0.54, r, r * 0.98);
  // 前髪
  ctx.fillStyle = HAIR;
  ctx.beginPath();
  ctx.ellipse(0, -s * 0.72, r * 0.98, r * 0.48, 0, Math.PI, 0, true);
  ctx.fill();
  ctx.beginPath();
  ctx.arc(-r * 0.45, -s * 0.68, r * 0.28, 0, Math.PI * 2);
  ctx.arc(r * 0.15, -s * 0.74, r * 0.32, 0, Math.PI * 2);
  ctx.arc(r * 0.55, -s * 0.66, r * 0.26, 0, Math.PI * 2);
  ctx.fill();
  // アホ毛
  ctx.strokeStyle = HAIR;
  ctx.lineWidth = Math.max(2, s * 0.05);
  ctx.lineCap = "round";
  ctx.beginPath();
  ctx.moveTo(s * 0.02, -s * 0.86);
  ctx.quadraticCurveTo(s * 0.08, -s * 0.98, s * 0.16, -s * 0.92);
  ctx.stroke();
  // 耳
  ctx.fillStyle = SKIN;
  ellipse(ctx, -r * 0.98, -s * 0.54, s * 0.06, s * 0.08);
  ellipse(ctx, r * 0.98, -s * 0.54, s * 0.06, s * 0.08);
  // 目
  ctx.fillStyle = EYE;
  ellipse(ctx, -s * 0.09, -s * 0.54, s * 0.045, s * 0.06);
  ellipse(ctx, s * 0.09, -s * 0.54, s * 0.045, s * 0.06);
  ctx.fillStyle = "#fff";
  ellipse(ctx, -s * 0.075, -s * 0.56, s * 0.018, s * 0.02);
  ellipse(ctx, s * 0.105, -s * 0.56, s * 0.018, s * 0.02);
  // ほほ
  ctx.fillStyle = CHEEK;
  ctx.globalAlpha = 0.7;
  ellipse(ctx, -s * 0.16, -s * 0.46, s * 0.05, s * 0.03);
  ellipse(ctx, s * 0.16, -s * 0.46, s * 0.05, s * 0.03);
  ctx.globalAlpha = 1;
  // 口
  ctx.strokeStyle = "#c05a4a";
  ctx.lineWidth = Math.max(1.5, s * 0.035);
  ctx.beginPath();
  ctx.arc(0, -s * 0.45, s * 0.05, 0.15 * Math.PI, 0.85 * Math.PI);
  ctx.stroke();
}

function drawHeadBack(ctx, s) {
  const r = s * 0.26;
  ctx.fillStyle = SKIN_SHADOW;
  ellipse(ctx, 0, -s * 0.54, r, r * 0.98);
  ctx.fillStyle = HAIR;
  ellipse(ctx, 0, -s * 0.58, r * 1.08, r * 1.1);
  // アホ毛
  ctx.strokeStyle = HAIR;
  ctx.lineWidth = Math.max(2, s * 0.05);
  ctx.lineCap = "round";
  ctx.beginPath();
  ctx.moveTo(0, -s * 0.88);
  ctx.quadraticCurveTo(-s * 0.06, -s * 1.0, -s * 0.16, -s * 0.94);
  ctx.stroke();
  // 耳
  ctx.fillStyle = SKIN;
  ellipse(ctx, -r * 0.95, -s * 0.54, s * 0.06, s * 0.08);
  ellipse(ctx, r * 0.95, -s * 0.54, s * 0.06, s * 0.08);
}

function drawHeadSide(ctx, s) {
  const r = s * 0.25;
  ctx.fillStyle = HAIR;
  ellipse(ctx, -s * 0.02, -s * 0.58, r * 1.05, r * 1.08);
  ctx.fillStyle = SKIN;
  ellipse(ctx, s * 0.02, -s * 0.54, r * 0.92, r * 0.96);
  // 前髪
  ctx.fillStyle = HAIR;
  ctx.beginPath();
  ctx.ellipse(-s * 0.02, -s * 0.72, r * 0.95, r * 0.46, 0, Math.PI, 0, true);
  ctx.fill();
  ctx.beginPath();
  ctx.arc(s * 0.08, -s * 0.7, r * 0.28, 0, Math.PI * 2);
  ctx.fill();
  // アホ毛
  ctx.strokeStyle = HAIR;
  ctx.lineWidth = Math.max(2, s * 0.05);
  ctx.lineCap = "round";
  ctx.beginPath();
  ctx.moveTo(s * 0.02, -s * 0.86);
  ctx.quadraticCurveTo(s * 0.1, -s * 0.98, s * 0.18, -s * 0.9);
  ctx.stroke();
  // 耳（後ろ側）
  ctx.fillStyle = SKIN_SHADOW;
  ellipse(ctx, -s * 0.18, -s * 0.54, s * 0.06, s * 0.08);
  // 目
  ctx.fillStyle = EYE;
  ellipse(ctx, s * 0.1, -s * 0.54, s * 0.045, s * 0.06);
  ctx.fillStyle = "#fff";
  ellipse(ctx, s * 0.115, -s * 0.56, s * 0.016, s * 0.018);
  // ほほ
  ctx.fillStyle = CHEEK;
  ctx.globalAlpha = 0.7;
  ellipse(ctx, s * 0.14, -s * 0.46, s * 0.045, s * 0.028);
  ctx.globalAlpha = 1;
  // 口
  ctx.strokeStyle = "#c05a4a";
  ctx.lineWidth = Math.max(1.5, s * 0.03);
  ctx.beginPath();
  ctx.arc(s * 0.1, -s * 0.45, s * 0.04, 0.1 * Math.PI, 0.75 * Math.PI);
  ctx.stroke();
}

function ellipse(ctx, x, y, rx, ry) {
  ctx.beginPath();
  ctx.ellipse(x, y, rx, ry, 0, 0, Math.PI * 2);
  ctx.fill();
}

function roundRect(ctx, x, y, w, h, r, color, shadow) {
  const rr = Math.min(r, w / 2, h / 2);
  ctx.fillStyle = color;
  ctx.beginPath();
  ctx.moveTo(x + rr, y);
  ctx.arcTo(x + w, y, x + w, y + h, rr);
  ctx.arcTo(x + w, y + h, x, y + h, rr);
  ctx.arcTo(x, y + h, x, y, rr);
  ctx.arcTo(x, y, x + w, y, rr);
  ctx.closePath();
  ctx.fill();
  if (shadow) {
    ctx.fillStyle = shadow;
    ctx.fillRect(x + w * 0.12, y + h * 0.55, w * 0.76, h * 0.1);
  }
}
