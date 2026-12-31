"""Joins screenshots of the browser into docs/assets/demo.gif. Needs Pillow.

Usage: python tools/readme/demo_gif.py FOLDER
FOLDER has the screenshots, named NN-SECONDS-caption.png (for example 03-2.5-Ask_for_a_hint.png).
"""
import sys
from pathlib import Path

from PIL import Image, ImageDraw, ImageFont

ROOT = Path(__file__).resolve().parents[2]
WIDTH, BAR = 900, 44


def font(size):
    for name in ("segoeuib.ttf", "DejaVuSans-Bold.ttf", "Arial Bold.ttf"):
        try:
            return ImageFont.truetype(name, size)
        except OSError:
            pass
    return ImageFont.load_default(size)


def frame(path):
    _, seconds, caption = path.stem.split("-", 2)
    shot = Image.open(path).convert("RGB")
    shot = shot.resize((WIDTH, round(shot.height * WIDTH / shot.width)), Image.LANCZOS)
    out = Image.new("RGB", (WIDTH, shot.height + BAR), "#8cc8ff")
    out.paste(shot, (0, BAR))
    ImageDraw.Draw(out).text((18, BAR / 2), caption.replace("_", " "), font=font(21), fill="#0d2138", anchor="lm")
    return out, round(float(seconds) * 1000)


frames, times = zip(*(frame(p) for p in sorted(Path(sys.argv[1]).glob("*.*"))))
# One palette for all: otherwise the colours blink between frames.
strip = Image.new("RGB", (WIDTH, sum(f.height for f in frames)))
top = 0
for f in frames:
    strip.paste(f, (0, top))
    top += f.height
palette = strip.quantize(128, method=Image.Quantize.MEDIANCUT)
flat = [f.quantize(palette=palette, dither=Image.Dither.NONE) for f in frames]
target = ROOT / "docs/assets/demo.gif"
flat[0].save(target, save_all=True, append_images=flat[1:], duration=times, loop=0, optimize=True)
print(f"{target.relative_to(ROOT)}: {len(flat)} frames, {sum(times) / 1000:.0f} s, {target.stat().st_size / 1e6:.2f} MB")
