#!/usr/bin/env python3
"""Render static layout previews matching the rewarded button geometry."""
from pathlib import Path
from PIL import Image, ImageDraw, ImageFont

OUT = Path('/workspace/ycdd-rewarded-preview')
OUT.mkdir(parents=True, exist_ok=True)
S = 2
INK = '#7a3b1e'
TEXT = '#713621'
BG = '#fff8e8'
ZH_FONT = '/usr/share/fonts/opentype/noto/NotoSansCJK-Bold.ttc'
EN_FONT = '/usr/share/fonts/truetype/sand-box/google/Roboto/Roboto-VariableFont_wdth,wght.ttf'

def font(lang, size):
    path = ZH_FONT if lang == 'zh' else EN_FONT
    return ImageFont.truetype(path, size * S)

def rounded(draw, box, radius, fill, outline=None, width=1):
    draw.rounded_rectangle(tuple(round(v * S) for v in box), radius * S, fill=fill, outline=outline, width=width * S)

def video(draw, cx, cy, size, tone):
    outline = INK if tone == 'warm' else '#fff3d2'
    inside = '#fff0b6' if tone == 'warm' else '#ff8a68'
    left, bottom, width, height = cx-size*.37, cy-size*.27, size*.74, size*.54
    rounded(draw, (left, bottom, left+width, bottom+height), size*.13, inside, outline, max(2, round(size*.1)))
    x = cx-size*.08
    draw.polygon([(round((x)*S), round((cy-size*.17)*S)),
                  (round((x+size*.29)*S), round(cy*S)),
                  (round(x*S), round((cy+size*.17)*S))], fill=outline)

def bulb(draw, cx, cy):
    draw.ellipse(((cx-15)*S, (cy-22)*S, (cx+15)*S, (cy+8)*S), fill='#ffb930', outline=INK, width=4*S)
    rounded(draw, (cx-9, cy+3, cx+9, cy+15), 4, '#ffb930', INK, 4)
    draw.line(((cx-7)*S,(cy+18)*S,(cx+7)*S,(cy+18)*S), fill=INK, width=4*S)

def center_text(draw, text, cx, cy, f, fill):
    box = draw.textbbox((0, 0), text, font=f)
    draw.text((round(cx*S-(box[2]-box[0])/2), round(cy*S-(box[3]-box[1])/2-box[1])), text, font=f, fill=fill)

def hint_preview():
    w, h = 900, 430
    im = Image.new('RGB', (w*S,h*S), BG)
    d = ImageDraw.Draw(im)
    for i, (lang, ad) in enumerate([('zh',True),('en',True),('zh',False),('en',False)]):
        x, y = 30+(i%2)*430, 38+(i//2)*190
        rounded(d, (x,y,x+186,y+94), 38, '#ffdb58', '#ca7026', 4)
        d.rounded_rectangle((x*S,(y+6)*S,(x+186)*S,(y+100)*S), 38*S, fill='#b85e22')
        rounded(d, (x,y,x+186,y+94), 38, '#ffdb58', '#ca7026', 4)
        d.text((x*S,(y-25)*S), f"Hint · {lang} · {'ad' if ad else 'free'}", font=font('en',15), fill=TEXT)
        bulb(d, x+93 + (-65 if ad else -50), y+47)
        label = '提示' if lang == 'zh' else 'Hint'
        center_text(d, label, x+93+(0 if ad else 24), y+47, font(lang,32), TEXT)
        if ad:
            video(d, x+93+65, y+47, 28, 'warm')
    im.resize((w,h), Image.Resampling.LANCZOS).save(OUT/'rewarded-hint-preview.png')

def rescue_preview():
    w, h = 1280, 430
    im = Image.new('RGB', (w*S,h*S), BG)
    d = ImageDraw.Draw(im)
    for i, (lang, ad) in enumerate([('zh',True),('en',True),('zh',False),('en',False)]):
        x, y = 22+(i%2)*625, 38+(i//2)*190
        rounded(d, (x,y,x+596,y+96), 44, '#ff6546', '#cb4633', 4)
        d.rounded_rectangle((x*S,(y+7)*S,(x+596)*S,(y+103)*S), 44*S, fill='#b63e2a')
        rounded(d, (x,y,x+596,y+96), 44, '#ff6546', '#cb4633', 4)
        d.text((x*S,(y-25)*S), f"Rescue · {lang} · {'ad' if ad else 'free'}", font=font('en',15), fill=TEXT)
        if ad:
            text = '看广告救援' if lang == 'zh' else 'Watch Ad · Rescue'
            width = len(text)*35 if lang == 'zh' else min(596-110, len(text)*17.2)
            video(d, x + 298 - (width + 14)/2, y+48, 40, 'light')
            center_text(d, text, x+298+27, y+48, font(lang,35), '#ffffff')
        else:
            center_text(d, '救援' if lang == 'zh' else 'Rescue', x+298, y+48, font(lang,35), '#ffffff')
    im.resize((w,h), Image.Resampling.LANCZOS).save(OUT/'rewarded-rescue-preview.png')

hint_preview()
rescue_preview()
print(f'Wrote rewarded button previews to {OUT}')
