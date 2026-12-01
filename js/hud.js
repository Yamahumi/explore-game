/**
 * ばしょ（座標）と、世界全体を見渡すミニマップ。
 */
export function createHud() {
  const xEl = document.getElementById("coord-x");
  const yEl = document.getElementById("coord-y");
  const canvas = document.getElementById("minimap");
  const ctx = canvas ? canvas.getContext("2d") : null;

  function update(player, camera, map) {
    if (xEl) xEl.textContent = "X " + player.x.toFixed(1);
    if (yEl) yEl.textContent = "Y " + player.y.toFixed(1);
    if (ctx && canvas) drawMinimap(ctx, canvas, player, camera, map);
  }

  return { update };
}

function drawMinimap(ctx, canvas, player, camera, map) {
  const w = canvas.width;
  const h = canvas.height;
  const pad = 6;
  const iw = w - pad * 2;
  const ih = h - pad * 2;
  const sx = iw / map.width;
  const sy = ih / map.height;

  ctx.clearRect(0, 0, w, h);
  ctx.fillStyle = "#d8c28a";
  ctx.fillRect(0, 0, w, h);
  ctx.fillStyle = "#6fbe45";
  ctx.fillRect(pad, pad, iw, ih);

  // ごく薄いマス目（大きさの感覚用）
  ctx.strokeStyle = "rgba(255,255,255,0.18)";
  ctx.lineWidth = 1;
  ctx.beginPath();
  for (let i = 0; i <= 8; i++) {
    const x = pad + (iw * i) / 8;
    const y = pad + (ih * i) / 8;
    ctx.moveTo(x, pad);
    ctx.lineTo(x, pad + ih);
    ctx.moveTo(pad, y);
    ctx.lineTo(pad + iw, y);
  }
  ctx.stroke();

  // カメラの見える範囲
  const vx = pad + camera.x * sx;
  const vy = pad + camera.y * sy;
  const vw = camera.viewW * sx;
  const vh = camera.viewH * sy;
  ctx.fillStyle = "rgba(255,255,255,0.28)";
  ctx.fillRect(vx, vy, vw, vh);
  ctx.strokeStyle = "rgba(255,255,255,0.85)";
  ctx.lineWidth = 1.5;
  ctx.strokeRect(vx + 0.5, vy + 0.5, vw, vh);

  // 今後: objects / landmarks の点をここに足す

  // プレイヤー
  const px = pad + player.x * sx;
  const py = pad + player.y * sy;
  ctx.fillStyle = "#fff6a8";
  ctx.beginPath();
  ctx.arc(px, py, 5, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = "#e23a2e";
  ctx.beginPath();
  ctx.arc(px, py, 3.2, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = "#3a1a10";
  ctx.lineWidth = 1;
  ctx.stroke();
}
