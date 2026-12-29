"""Regenerates the WebP assets. Requires Pillow. Run from the project root."""
import random
from pathlib import Path

from PIL import Image, ImageDraw, ImageFont

out = Path("public/assets")
out.mkdir(parents=True, exist_ok=True)
random.seed(7)

noise = Image.new("RGBA", (128, 128))
noise.putdata([(v, v, v, 14) for v in (random.randint(0, 255) for _ in range(128 * 128))])
noise.save(out / "noise.webp", lossless=True)


def cassette(w, h):
    im = Image.new("RGB", (w, h), (52, 54, 60))
    d = ImageDraw.Draw(im)
    s = w / 480
    d.rounded_rectangle([20 * s, 20 * s, w - 20 * s, h - 20 * s], 18 * s, fill=(201, 193, 176))
    d.rectangle([50 * s, 45 * s, w - 50 * s, 80 * s], fill=(181, 58, 30))
    d.rounded_rectangle([80 * s, 100 * s, w - 80 * s, 195 * s], 40 * s, fill=(28, 29, 33))
    for x in (145, 335):
        d.ellipse([(x - 30) * s, 118 * s, (x + 30) * s, 178 * s], fill=(236, 232, 222))
        d.ellipse([(x - 10) * s, 138 * s, (x + 10) * s, 158 * s], fill=(28, 29, 33))
    return im


cassette(480, 270).save(out / "cassette.webp", quality=88)
demo = cassette(480, 270)
ImageDraw.Draw(demo).text((240, 225), "DEMO TAPE", anchor="mm", fill=(30, 30, 30), font=ImageFont.load_default(28))
demo.save(out / "demo-thumb.webp", quality=88)

icon = cassette(480, 270).resize((128, 72))
square = Image.new("RGB", (128, 128), (52, 54, 60))
square.paste(icon, (0, 28))
square.save(out / "icon.webp", quality=90)
