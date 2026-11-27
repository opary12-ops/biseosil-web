#!/usr/bin/env python3
"""라파엘라 비서실 앱 아이콘 생성기.

초록색(#4F8F69) 둥근 사각 배경 + 흰색 'ㄹ' 글리프를 그려
assets/icon-512.png(512x512)와 assets/icon-192.png(192x192)를 만든다.
글리프 좌표는 index.html 의 브랜드 SVG(viewBox 0 0 64 64)와 같은 값을 쓴다.
"""
from pathlib import Path

from PIL import Image, ImageDraw

GREEN = (79, 143, 105)     # #4F8F69
WHITE = (255, 255, 255)

ASSETS = Path(__file__).resolve().parent.parent / "assets"

# SVG viewBox 0 0 64 64 기준 좌표
STROKE = 6.0
H_LINES = [16.0, 31.0, 46.0]           # 가로획 세 줄
X_LEFT, X_RIGHT = 18.0, 46.0
V_RIGHT = (X_RIGHT, 16.0, 31.0)        # 오른쪽 세로획: 위 가로 ~ 가운데 가로
V_LEFT = (X_LEFT, 31.0, 46.0)          # 왼쪽 세로획: 가운데 가로 ~ 아래 가로
RADIUS_RATIO = 16.0 / 64.0             # rx=16


def draw_icon(size: int, ss: int = 4) -> Image.Image:
    """size x size 아이콘을 ss 배 슈퍼샘플링으로 그린 뒤 줄여서 반환."""
    big = size * ss
    img = Image.new("RGBA", (big, big), (0, 0, 0, 0))
    draw = ImageDraw.Draw(img)

    draw.rounded_rectangle(
        [0, 0, big - 1, big - 1], radius=round(big * RADIUS_RATIO), fill=GREEN
    )

    k = big / 64.0
    w = max(1, round(STROKE * k))

    def line(x1, y1, x2, y2):
        draw.line([(x1 * k, y1 * k), (x2 * k, y2 * k)], fill=WHITE, width=w)
        r = w / 2.0
        for x, y in ((x1 * k, y1 * k), (x2 * k, y2 * k)):
            draw.ellipse([x - r, y - r, x + r, y + r], fill=WHITE)

    for y in H_LINES:
        line(X_LEFT, y, X_RIGHT, y)
    line(V_RIGHT[0], V_RIGHT[1], V_RIGHT[0], V_RIGHT[2])
    line(V_LEFT[0], V_LEFT[1], V_LEFT[0], V_LEFT[2])

    return img.resize((size, size), Image.LANCZOS)


def main() -> None:
    ASSETS.mkdir(parents=True, exist_ok=True)
    master = draw_icon(512, ss=4)
    master.save(ASSETS / "icon-512.png", optimize=True)
    master.resize((192, 192), Image.LANCZOS).save(ASSETS / "icon-192.png", optimize=True)
    for name in ("icon-192.png", "icon-512.png"):
        p = ASSETS / name
        print(f"{p.relative_to(ASSETS.parent)}  {p.stat().st_size} bytes")


if __name__ == "__main__":
    main()
