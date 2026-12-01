/**
 * キャラクターを追うカメラ。ワールド座標（マス）と画面ピクセルの変換。
 */
import { TARGET_TILE_PX } from "./config.js?v=3";

export function createCamera() {
  return {
    x: 0,
    y: 0,
    viewW: 8,
    viewH: 8,
    tilePx: TARGET_TILE_PX,
    tilePxOverride: null,
    followX: null,
    followY: null,
    cssW: 0,
    cssH: 0
  };
}

export function resizeCamera(cam, cssW, cssH, map) {
  const tilePx = cam.tilePxOverride || TARGET_TILE_PX;
  cam.tilePx = tilePx;
  cam.cssW = cssW;
  cam.cssH = cssH;
  cam.viewW = cssW / tilePx;
  cam.viewH = cssH / tilePx;
  return cam;
}

export function updateCamera(cam, player, map) {
  const fx = cam.followX != null ? cam.followX : player.x;
  const fy = cam.followY != null ? cam.followY : player.y;
  cam.x = fx - cam.viewW / 2;
  cam.y = fy - cam.viewH / 2;
  // 端ではマップの外（フェンスの外側）が少し見えるようにする
  const margin = 0.6;
  const minX = -margin;
  const minY = -margin;
  const maxX = map.width - cam.viewW + margin;
  const maxY = map.height - cam.viewH + margin;
  if (maxX > minX) cam.x = Math.max(minX, Math.min(maxX, cam.x));
  else cam.x = (map.width - cam.viewW) / 2;
  if (maxY > minY) cam.y = Math.max(minY, Math.min(maxY, cam.y));
  else cam.y = (map.height - cam.viewH) / 2;
}

export function worldToScreen(cam, wx, wy) {
  return {
    x: (wx - cam.x) * cam.tilePx,
    y: (wy - cam.y) * cam.tilePx
  };
}
