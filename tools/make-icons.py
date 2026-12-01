#!/usr/bin/env python3
"""かわいいキャラ顔の PWA アイコンを生成する。"""
from pathlib import Path
from PIL import Image, ImageDraw

ROOT = Path(__file__).resolve().parents[1]

SKIN = (243, 195, 154, 255)
SKIN_SHADOW = (224, 168, 120, 255)
HAIR = (74, 44, 24, 255)
CHEEK = (255, 138, 154, 220)
EYE = (42, 26, 16, 255)
SHIRT = (61, 184, 232, 255)
GRASS_A = (126, 198, 79, 255)
GRASS_B = (111, 190, 69, 255)
SKY = (142, 207, 240, 255)


def ellipse(draw, cx, cy, rx, ry, fill, outline=None, width=1):
    draw.ellipse((cx - rx, cy - ry, cx + rx, cy + ry), fill=fill, outline=outline, width=width)


def rounded_rect(img, r, fill):
    w, h = img.size
    mask = Image.new("L", (w, h), 0)
    d = ImageDraw.Draw(mask)
    d.rounded_rectangle((0, 0, w - 1, h - 1), radius=r, fill=255)
    bg = Image.new("RGBA", (w, h), (0, 0, 0, 0))
    solid = Image.new("RGBA", (w, h), fill)
    bg.paste(solid, mask=mask)
    return bg


def draw_icon(size: int) -> Image.Image:
    img = Image.new("RGBA", (size, size), (0, 0, 0, 0))
    draw = ImageDraw.Draw(img)
    # 背景（角丸の草原）
    base = rounded_rect(img, int(size * 0.22), GRASS_A)
    img.alpha_composite(base)
    draw = ImageDraw.Draw(img)

    # 空の上部
    draw.pieslice((0, 0, size, int(size * 0.9)), 180, 360, fill=SKY)

    # 地面のチェック
    tile = max(8, size // 10)
    for y in range(int(size * 0.42), size, tile):
        for x in range(0, size, tile):
            if ((x // tile) + (y // tile)) % 2 == 0:
                draw.rectangle((x, y, x + tile, y + tile), fill=GRASS_B)

    # もう一度角丸マスクをかけてはみ出しを切る
    mask = Image.new("L", (size, size), 0)
    ImageDraw.Draw(mask).rounded_rectangle((0, 0, size - 1, size - 1), radius=int(size * 0.22), fill=255)
    rounded = Image.new("RGBA", (size, size), (0, 0, 0, 0))
    rounded.paste(img, mask=mask)
    img = rounded
    draw = ImageDraw.Draw(img)

    cx, cy = size * 0.5, size * 0.52
    s = size

    # 影（別レイヤで半透明）
    shade = Image.new("RGBA", img.size, (0, 0, 0, 0))
    sd = ImageDraw.Draw(shade)
    ellipse(sd, cx, cy + s * 0.28, s * 0.22, s * 0.07, (40, 80, 20, 70))
    img.alpha_composite(shade)
    draw = ImageDraw.Draw(img)


    # 胴
    body = [
        (cx - s * 0.16, cy + s * 0.02),
        (cx + s * 0.16, cy + s * 0.02),
        (cx + s * 0.18, cy + s * 0.28),
        (cx - s * 0.18, cy + s * 0.28),
    ]
    draw.rounded_rectangle(
        (cx - s * 0.17, cy + s * 0.00, cx + s * 0.17, cy + s * 0.30),
        radius=int(s * 0.06),
        fill=SHIRT,
    )

    # 頭
    hx, hy = cx, cy - s * 0.10
    r = s * 0.24
    ellipse(draw, hx, hy - s * 0.02, r * 1.05, r * 1.08, HAIR)
    ellipse(draw, hx, hy, r, r * 0.98, SKIN)
    # 前髪
    draw.pieslice(
        (hx - r * 0.98, hy - r * 1.15, hx + r * 0.98, hy - r * 0.1),
        180, 360, fill=HAIR,
    )
    ellipse(draw, hx - r * 0.45, hy - r * 0.72, r * 0.28, r * 0.28, HAIR)
    ellipse(draw, hx + r * 0.12, hy - r * 0.82, r * 0.32, r * 0.32, HAIR)
    ellipse(draw, hx + r * 0.52, hy - r * 0.62, r * 0.26, r * 0.26, HAIR)

    # アホ毛
    hair_w = max(2, int(s * 0.035))
    draw.arc(
        (hx - s * 0.02, hy - r * 1.55, hx + s * 0.22, hy - r * 0.7),
        200, 320, fill=HAIR, width=hair_w,
    )

    # 耳
    ellipse(draw, hx - r * 0.98, hy + s * 0.01, s * 0.05, s * 0.07, SKIN)
    ellipse(draw, hx + r * 0.98, hy + s * 0.01, s * 0.05, s * 0.07, SKIN)

    # 目
    ellipse(draw, hx - s * 0.08, hy + s * 0.01, s * 0.038, s * 0.05, EYE)
    ellipse(draw, hx + s * 0.08, hy + s * 0.01, s * 0.038, s * 0.05, EYE)
    ellipse(draw, hx - s * 0.065, hy - s * 0.01, s * 0.014, s * 0.016, (255, 255, 255, 255))
    ellipse(draw, hx + s * 0.095, hy - s * 0.01, s * 0.014, s * 0.016, (255, 255, 255, 255))

    # ほほ
    cheek = Image.new("RGBA", img.size, (0, 0, 0, 0))
    cd = ImageDraw.Draw(cheek)
    ellipse(cd, hx - s * 0.15, hy + s * 0.08, s * 0.045, s * 0.028, CHEEK)
    ellipse(cd, hx + s * 0.15, hy + s * 0.08, s * 0.045, s * 0.028, CHEEK)
    img.alpha_composite(cheek)
    draw = ImageDraw.Draw(img)

    # 口
    draw.arc(
        (hx - s * 0.05, hy + s * 0.06, hx + s * 0.05, hy + s * 0.16),
        20, 160, fill=(192, 90, 74, 255), width=max(2, int(s * 0.025)),
    )

    return img


def main() -> None:
    icon512 = draw_icon(512)
    icon192 = icon512.resize((192, 192), Image.Resampling.LANCZOS)
    icon180 = icon512.resize((180, 180), Image.Resampling.LANCZOS)
    icon512.save(ROOT / "icon-512.png", "PNG")
    icon192.save(ROOT / "icon-192.png", "PNG")
    icon192.save(ROOT / "icon.png", "PNG")
    icon180.save(ROOT / "apple-touch-icon.png", "PNG")
    print("wrote icon-512.png, icon-192.png, icon.png, apple-touch-icon.png")


if __name__ == "__main__":
    main()
