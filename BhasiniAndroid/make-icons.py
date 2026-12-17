"""Launcher icons from the web app's icon-512.png (needs Pillow). Run from any directory."""
from pathlib import Path
from PIL import Image, ImageDraw

here = Path(__file__).resolve().parent
res = here / "app/src/main/res"
icon = Image.open(here / "../src/Bhasini.Web/wwwroot/icon-512.png").convert("RGB")
W = icon.width

# Adaptive foreground: lift the white artwork off the orange gradient, then shrink it into the safe zone.
start, end = (0xFF, 0x9A, 0x3C), (0xE2, 0x53, 0x1F)
alpha = Image.new("L", icon.size)
src, dst = icon.load(), alpha.load()
for y in range(W):
    for x in range(W):
        t = (x + y) / (2 * (W - 1))
        blue = start[2] + (end[2] - start[2]) * t
        a = (src[x, y][2] - blue) / (255 - blue)
        dst[x, y] = 0 if a < 0.04 else min(255, round(a * 255))
art = Image.new("RGBA", icon.size, (255, 255, 255, 0))
art.putalpha(alpha)

for name, scale in {"mdpi": 1, "hdpi": 1.5, "xhdpi": 2, "xxhdpi": 3, "xxxhdpi": 4}.items():
    size, inner = round(108 * scale), round(108 * scale * 0.84)
    layer = Image.new("RGBA", (size, size), (255, 255, 255, 0))
    layer.paste(art.resize((inner, inner), Image.LANCZOS), ((size - inner) // 2,) * 2)
    folder = res / f"drawable-{name}"
    folder.mkdir(parents=True, exist_ok=True)
    layer.save(folder / "ic_launcher_foreground.png", optimize=True)

    # Android 7 has no adaptive icons.
    legacy = round(48 * scale)
    mask = Image.new("L", (W, W))
    ImageDraw.Draw(mask).rounded_rectangle((0, 0, W - 1, W - 1), radius=W // 5, fill=255)
    rounded = icon.convert("RGBA")
    rounded.putalpha(mask)
    folder = res / f"mipmap-{name}"
    folder.mkdir(parents=True, exist_ok=True)
    rounded.resize((legacy, legacy), Image.LANCZOS).save(folder / "ic_launcher.png", optimize=True)
