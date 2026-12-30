"""Builds the transparent logo and Android launcher/splash images from assets/ant-original.png."""
from collections import deque
from pathlib import Path

from PIL import Image, ImageDraw

ROOT = Path(__file__).resolve().parent.parent
RES = ROOT / "android/app/src/main/res"
CREAM = (251, 246, 238, 255)
TOLERANCE = 60


def remove_background(img: Image.Image) -> Image.Image:
    """Makes the near-white region connected to the border transparent."""
    img = img.convert("RGBA")
    w, h = img.size
    px = img.load()
    seen = bytearray(w * h)
    queue = deque((x, y) for x in range(w) for y in (0, h - 1))
    queue.extend((x, y) for y in range(h) for x in (0, w - 1))
    while queue:
        x, y = queue.popleft()
        if not (0 <= x < w and 0 <= y < h) or seen[y * w + x]:
            continue
        r, g, b, _ = px[x, y]
        if min(r, g, b) < 255 - TOLERANCE:
            continue
        seen[y * w + x] = 1
        px[x, y] = (r, g, b, 0)
        queue.extend(((x + 1, y), (x - 1, y), (x, y + 1), (x, y - 1)))
    return img


def square(img: Image.Image, size: int, fill: float = 1.0) -> Image.Image:
    """Crops to content, then centres it on a transparent square, scaled to `fill` of the side."""
    img = img.crop(img.getbbox())
    scale = size * fill / max(img.size)
    img = img.resize((round(img.width * scale), round(img.height * scale)), Image.LANCZOS)
    canvas = Image.new("RGBA", (size, size), (0, 0, 0, 0))
    canvas.paste(img, ((size - img.width) // 2, (size - img.height) // 2), img)
    return canvas


def on_cream(logo: Image.Image, size: int, fill: float, round_mask: bool = False) -> Image.Image:
    base = Image.new("RGBA", (size, size), CREAM)
    base.alpha_composite(square(logo, size, fill))
    if round_mask:
        mask = Image.new("L", (size * 4, size * 4), 0)
        ImageDraw.Draw(mask).ellipse((0, 0, size * 4 - 1, size * 4 - 1), fill=255)
        base.putalpha(mask.resize((size, size), Image.LANCZOS))
    return base


def main() -> None:
    logo = remove_background(Image.open(ROOT / "assets/ant-original.png"))
    big = square(logo, 1024)
    big.save(ROOT / "assets/logo.png")
    square(logo, 256).save(ROOT / "public/logo.png")

    for density, (legacy, adaptive) in {"mdpi": (48, 108), "hdpi": (72, 162), "xhdpi": (96, 216), "xxhdpi": (144, 324), "xxxhdpi": (192, 432)}.items():
        folder = RES / f"mipmap-{density}"
        on_cream(logo, legacy, 0.82).save(folder / "ic_launcher.png")
        on_cream(logo, legacy, 0.70, round_mask=True).save(folder / "ic_launcher_round.png")
        square(logo, adaptive, 0.58).save(folder / "ic_launcher_foreground.png")

    for path in RES.glob("drawable*/splash.png"):
        w, h = Image.open(path).size
        canvas = Image.new("RGBA", (w, h), CREAM)
        mark = square(logo, round(min(w, h) * 0.4))
        canvas.alpha_composite(mark, ((w - mark.width) // 2, (h - mark.height) // 2))
        canvas.convert("RGB").save(path)


main()
