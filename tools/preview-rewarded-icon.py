#!/usr/bin/env python3
"""Render static layout previews matching the rewarded button geometry and actual PNG sprites."""
import sys
from pathlib import Path
from PIL import Image, ImageDraw, ImageFont

ROOT = Path(__file__).resolve().parent.parent
TEX_DIR = ROOT / 'assets' / 'resources' / 'textures'
OUT = Path(sys.argv[1]) if len(sys.argv) > 1 else ROOT / 'build' / 'verification' / 'rewarded-preview'
OUT.mkdir(parents=True, exist_ok=True)

S = 2
TEXT = '#713621'
BG = '#fff8e8'

ZH_FONTS = [
    '/System/Library/Fonts/PingFang.ttc',
    '/System/Library/Fonts/STHeiti Medium.ttc',
    '/usr/share/fonts/opentype/noto/NotoSansCJK-Bold.ttc',
]
EN_FONTS = [
    '/System/Library/Fonts/Supplemental/Arial Bold.ttf',
    '/System/Library/Fonts/Helvetica.ttc',
    '/usr/share/fonts/truetype/sand-box/google/Roboto/Roboto-VariableFont_wdth,wght.ttf',
]

def find_font(candidates, size):
    for p in candidates:
        if Path(p).exists():
            try:
                return ImageFont.truetype(p, size * S)
            except OSError:
                continue
    return ImageFont.load_default()

def font(lang, size):
    return find_font(ZH_FONTS if lang == 'zh' else EN_FONTS, size)

def rounded(draw, box, radius, fill, outline=None, width=1):
    draw.rounded_rectangle(tuple(round(v * S) for v in box), radius * S, fill=fill, outline=outline, width=width * S)

def paste_sprite(im, name, cx, cy, size):
    icon = Image.open(TEX_DIR / f'{name}.png').convert('RGBA')
    px = round(size * S)
    icon = icon.resize((px, px), Image.Resampling.LANCZOS)
    im.alpha_composite(icon, (round(cx * S - px / 2), round(cy * S - px / 2)))

def center_text(draw, text, cx, cy, f, fill):
    box = draw.textbbox((0, 0), text, font=f)
    draw.text((round(cx * S - (box[2] - box[0]) / 2), round(cy * S - (box[3] - box[1]) / 2 - box[1])), text, font=f, fill=fill)

def hint_preview():
    w, h = 600, 380
    im = Image.new('RGBA', (w * S, h * S), BG)
    d = ImageDraw.Draw(im)
    for i, (lang, ad) in enumerate([('zh', True), ('en', True), ('zh', False), ('en', False)]):
        x, y = 44 + (i % 2) * 280, 48 + (i // 2) * 168
        d.rounded_rectangle((x * S, (y + 6) * S, (x + 186) * S, (y + 100) * S), 38 * S, fill='#b85e22')
        rounded(d, (x, y, x + 186, y + 94), 38, '#ffac2a', '#ca7026', 4)
        rounded(d, (x + 2, y + 2, x + 184, y + 86), 34, '#ffdb58')
        rounded(d, (x, y, x + 186, y + 94), 38, None, '#ca7026', 4)
        d.text((x * S, (y - 26) * S), f"Hint · {lang} · {'ad' if ad else 'free'}", font=font('en', 15), fill=TEXT)
        paste_sprite(im, 'icon_hint', x + 93 + (-61 if ad else -50), y + 45, 48)
        label = '提示' if lang == 'zh' else 'Hint'
        center_text(d, label, x + 93 + (-1 if ad else 24), y + 45, font(lang, 32), TEXT)
        if ad:
            paste_sprite(im, 'icon_video_warm', x + 93 + 61, y + 45, 34)
    im.convert('RGB').resize((w, h), Image.Resampling.LANCZOS).save(OUT / 'rewarded-hint-preview.png')

def rescue_preview():
    w, h = 1280, 380
    im = Image.new('RGBA', (w * S, h * S), BG)
    d = ImageDraw.Draw(im)
    for i, (lang, ad) in enumerate([('zh', True), ('en', True), ('zh', False), ('en', False)]):
        x, y = 24 + (i % 2) * 625, 48 + (i // 2) * 168
        d.rounded_rectangle((x * S, (y + 7) * S, (x + 596) * S, (y + 103) * S), 44 * S, fill='#b63e2a')
        rounded(d, (x, y, x + 596, y + 96), 44, '#f44e37', '#cb4633', 4)
        rounded(d, (x + 2, y + 2, x + 594, y + 88), 40, '#ff6546')
        rounded(d, (x, y, x + 596, y + 96), 44, None, '#cb4633', 4)
        d.text((x * S, (y - 26) * S), f"Rescue · {lang} · {'ad' if ad else 'free'}", font=font('en', 15), fill=TEXT)
        if ad:
            text = '看广告救援' if lang == 'zh' else 'Watch Ad · Rescue'
            width = len(text) * 35 if lang == 'zh' else min(596 - 110, len(text) * 19.2)
            icon_size = 44
            icon_gap = 16
            paste_sprite(im, 'icon_video_light', x + 298 - (width + icon_gap) / 2, y + 46, icon_size)
            center_text(d, text, x + 298 + (icon_size + icon_gap) / 2, y + 46, font(lang, 35), '#ffffff')
        else:
            center_text(d, '救援' if lang == 'zh' else 'Rescue', x + 298, y + 46, font(lang, 35), '#ffffff')
    im.convert('RGB').resize((w, h), Image.Resampling.LANCZOS).save(OUT / 'rewarded-rescue-preview.png')

hint_preview()
rescue_preview()
print(f'Wrote rewarded button previews to {OUT}')
