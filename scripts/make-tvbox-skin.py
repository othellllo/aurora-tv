#!/usr/bin/env python3
"""生成 Aurora 风格老电视皮肤：深色极光背景 + TV 桌面 banner。"""
from pathlib import Path
import math
import random

from PIL import Image, ImageDraw, ImageFilter, ImageFont

ROOT = Path(__file__).resolve().parent.parent
OUT = ROOT / "legacy-tvbox-skin"
OUT.mkdir(exist_ok=True)

W, H = 1920, 1080
base = Image.new("RGB", (W, H), (8, 8, 13))
img = base.convert("RGBA")


def glow(cx, cy, radius, color, strength=255):
    layer = Image.new("RGBA", (W, H), (0, 0, 0, 0))
    draw = ImageDraw.Draw(layer)
    steps = 40
    for i in range(steps, 0, -1):
        ratio = i / steps
        alpha = int(strength * (1 - ratio) ** 2)
        r = radius * ratio
        draw.ellipse((cx - r, cy - r, cx + r, cy + r), fill=(*color, alpha))
    layer = layer.filter(ImageFilter.GaussianBlur(120))
    img.alpha_composite(layer)


glow(330, 900, 820, (18, 104, 96), 230)
glow(1600, 130, 760, (72, 42, 128), 220)
glow(1180, 620, 700, (14, 52, 86), 180)
glow(760, 260, 520, (24, 120, 105), 90)

# 轻微暗角
vignette = Image.new("L", (W, H), 0)
vdraw = ImageDraw.Draw(vignette)
vdraw.ellipse((-W * 0.18, -H * 0.25, W * 1.18, H * 1.25), fill=255)
vignette = vignette.filter(ImageFilter.GaussianBlur(260))
dark = Image.new("RGBA", (W, H), (0, 0, 0, 255))
img = Image.composite(img, dark, vignette)

# 轻微噪点，避免渐变断层
noise = Image.effect_noise((W, H), 6).convert("L").filter(ImageFilter.GaussianBlur(0.4))
noise_layer = Image.new("RGBA", (W, H), (255, 255, 255, 0))
noise_layer.putalpha(noise.point(lambda _p: 7))
img = Image.alpha_composite(img, noise_layer)

img.convert("RGB").save(OUT / "app_bg.jpg", quality=92, optimize=True)

# TV 桌面 banner 320x180
banner = Image.new("RGB", (320, 180), (10, 10, 16))
bimg = banner.convert("RGBA")
bglow = Image.new("RGBA", (320, 180), (0, 0, 0, 0))
bd = ImageDraw.Draw(bglow)
for i in range(40):
    alpha = int(70 * (1 - i / 40))
    bd.ellipse((200 - i * 3, 20 - i * 2, 340 + i * 3, 160 + i * 2), fill=(18, 104, 96, alpha))
bglow = bglow.filter(ImageFilter.GaussianBlur(30))
bimg.alpha_composite(bglow)

bd = ImageDraw.Draw(bimg)
bd.rounded_rectangle((10, 10, 310, 170), radius=18, outline=(154, 230, 207, 120), width=1)
font_path = Path("C:/Windows/Fonts/arialbd.ttf")
title_font = ImageFont.truetype(str(font_path), 38)
sub_font = ImageFont.truetype(str(font_path), 15)
bd = ImageDraw.Draw(bimg)
bd.text((30, 58), "AURORA", font=title_font, fill=(245, 245, 247, 255))
bd.text((30, 102), "T V", font=title_font, fill=(154, 230, 207, 255))
bd.text((30, 142), "APPLE TV STYLE", font=sub_font, fill=(245, 245, 247, 130))
bimg.convert("RGB").save(OUT / "app_banner.png", optimize=True)

print("skin assets ->", OUT)
