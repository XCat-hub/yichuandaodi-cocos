"""Export SVG sprites (via headless Chrome/Edge) and procedural WAV audio into Cocos Creator resources."""
import math
import os
import struct
import subprocess
import tempfile
import wave
from pathlib import Path
from PIL import Image

ROOT = Path(__file__).resolve().parent.parent
TEX_DIR = ROOT / "assets" / "resources" / "textures"
AUD_DIR = ROOT / "assets" / "resources" / "audio"
TEX_DIR.mkdir(parents=True, exist_ok=True)
AUD_DIR.mkdir(parents=True, exist_ok=True)

BROWSER_CANDIDATES = [
    r"C:\Program Files (x86)\Microsoft\Edge\Application\msedge.exe",
    r"C:\Program Files\Google\Chrome\Application\chrome.exe",
    r"C:\Program Files (x86)\Google\Chrome\Application\chrome.exe",
]

GRADIENTS = """
<radialGradient id="red" cx="34%" cy="22%" r="80%"><stop stop-color="#ff9a87"/><stop offset=".7" stop-color="#ff464b"/><stop offset="1" stop-color="#e62336"/></radialGradient>
<radialGradient id="pear" cx="34%" cy="22%" r="80%"><stop stop-color="#edff88"/><stop offset=".7" stop-color="#afe233"/><stop offset="1" stop-color="#76bc22"/></radialGradient>
<radialGradient id="orange" cx="34%" cy="22%" r="80%"><stop stop-color="#ffe16a"/><stop offset=".7" stop-color="#ffab17"/><stop offset="1" stop-color="#ff7d17"/></radialGradient>
<radialGradient id="grape" cx="34%" cy="22%" r="80%"><stop stop-color="#e29bff"/><stop offset=".7" stop-color="#ad58e0"/><stop offset="1" stop-color="#8531c5"/></radialGradient>
<radialGradient id="blue" cx="34%" cy="22%" r="80%"><stop stop-color="#a7dcff"/><stop offset=".7" stop-color="#6498fc"/><stop offset="1" stop-color="#5062dc"/></radialGradient>
"""

SHARED_DEFS = """
<g id="face" fill="#472218" stroke="none">
  <ellipse cx="-12" cy="3" rx="4.2" ry="2.6" fill="#ff7467"/>
  <ellipse cx="12" cy="3" rx="4.2" ry="2.6" fill="#ff7467"/>
  <ellipse cx="-8" cy="0" rx="2.3" ry="3.1"/>
  <ellipse cx="8" cy="0" rx="2.3" ry="3.1"/>
  <path d="M-3 2Q0 7 3 2" fill="none" stroke="#472218" stroke-width="2" stroke-linecap="round"/>
</g>
<g id="leaf">
  <path d="M3 27Q-4 2 32 1Q34 29 3 27Z" fill="#8cd534" stroke="#45651b" stroke-width="3"/>
  <path d="M4 26L23 9Q15 24 4 26" fill="#508626"/>
  <path d="M8 14Q11 8 19 7" fill="none" stroke="#d9f691" stroke-width="3" stroke-linecap="round"/>
</g>
<g id="S" stroke="#93251b" stroke-width="2.6" stroke-linejoin="round">
  <path fill="url(#red)" d="M32 59C19 59 5 35 6 23C7 8 24 9 32 12C46 7 60 12 58 27C56 41 42 59 32 59Z"/>
  <path d="M13 25Q14 21 18 20" fill="none" stroke="#fff9d7" stroke-width="5" stroke-linecap="round"/>
  <path d="M31 13Q26 6 17 6L21 12L12 15Q18 21 26 18L31 24L37 18Q46 21 52 15L44 12L48 7Q39 5 35 11L37 4L32 3Z" fill="#84cf29" stroke="#426318" stroke-width="2.3"/>
  <path d="M22 43l1 2m8 4v2m9-8-1 2m9-20-1 2" fill="none" stroke="#ffed87" stroke-linecap="round" stroke-width="3"/>
  <use href="#face" transform="translate(32 33)"/>
</g>
<g id="O" stroke="#ae4815" stroke-width="2.6">
  <path d="M32 12C-2 7 -4 60 31 58C68 62 68 6 32 12Z" fill="url(#orange)"/>
  <path d="M13 27Q14 21 20 20" fill="none" stroke="#fff6b4" stroke-linecap="round" stroke-width="5"/>
  <path d="M30 15L27 6" fill="none" stroke-linecap="round" stroke-width="4"/>
  <use href="#leaf" transform="translate(32 -3) rotate(16) scale(.59)"/>
  <use href="#face" transform="translate(32 35)"/>
  <path d="M43 47h.1M48 43h.1M46 49h.1" stroke="#e77a13" stroke-linecap="round"/>
</g>
<g id="P" stroke="#647518" stroke-width="2.6">
  <path d="M32 14Q30 8 35 4" stroke="#77401c" stroke-width="4" fill="none" stroke-linecap="round"/>
  <use href="#leaf" transform="translate(33 0) scale(-.57 .55)"/>
  <path d="M32 12C18 12 22 22 13 32C-6 58 27 61 32 58C48 62 65 50 51 32C42 23 46 12 32 12Z" fill="url(#pear)"/>
  <path d="M18 34L23 27" fill="none" stroke="#f7ffbd" stroke-width="5" stroke-linecap="round"/>
  <use href="#face" transform="translate(32 40)"/>
</g>
<g id="B" stroke="#313981" stroke-width="2.6">
  <circle cx="32" cy="34" r="25" fill="url(#blue)"/>
  <path d="M22 12L24 5L31 10L38 5L39 11L46 14L38 17L35 22L29 17L21 18L24 14Z" fill="#5354ac"/>
  <path d="M14 28L17 23" fill="none" stroke="#c7f6ff" stroke-width="5" stroke-linecap="round"/>
  <use href="#face" transform="translate(32 36)"/>
</g>
<g id="G" stroke="#61248b" stroke-width="2.4" fill="url(#grape)">
  <circle cx="32" cy="49" r="11"/><circle cx="21" cy="38" r="12"/><circle cx="43" cy="38" r="12"/>
  <circle cx="16" cy="24" r="11"/><circle cx="48" cy="24" r="11"/><circle cx="32" cy="29" r="17"/>
  <path d="M13 20l-2 3M25 22l-2 2" fill="none" stroke="#ffe3ff" stroke-width="4" stroke-linecap="round"/>
  <path d="M31 14L27 5" fill="none" stroke="#704321" stroke-width="4" stroke-linecap="round"/>
  <use href="#leaf" transform="translate(33 -3) rotate(15) scale(.6)"/>
  <use href="#face" transform="translate(32 32) scale(.92)"/>
</g>
<g id="spark">
  <path d="M32 2Q36 28 59 32Q36 36 32 62Q28 36 5 32Q28 28 32 2Z" fill="#ffbd28" stroke="#ffffff" stroke-width="5"/>
</g>
"""

SPRITES = [
    # (name, x, y, w, h, viewbox, svg_inner, extra_style)
    ("S", 0, 0, 192, 192, "-6 -8 76 76", '<use href="#S"/>', "filter:drop-shadow(0 4px 0 rgba(145,70,29,0.22))"),
    ("O", 200, 0, 192, 192, "-6 -8 76 76", '<use href="#O"/>', "filter:drop-shadow(0 4px 0 rgba(145,70,29,0.22))"),
    ("P", 400, 0, 192, 192, "-6 -8 76 76", '<use href="#P"/>', "filter:drop-shadow(0 4px 0 rgba(145,70,29,0.22))"),
    ("B", 600, 0, 192, 192, "-6 -8 76 76", '<use href="#B"/>', "filter:drop-shadow(0 4px 0 rgba(145,70,29,0.22))"),
    ("G", 800, 0, 192, 192, "-6 -8 76 76", '<use href="#G"/>', "filter:drop-shadow(0 4px 0 rgba(145,70,29,0.22))"),
    ("leaf", 0, 200, 128, 128, "-6 -6 46 44", '<use href="#leaf"/>', ""),
    ("spark", 140, 200, 128, 128, "-4 -4 72 72", '<use href="#spark"/>', ""),
    ("icon_help", 280, 200, 96, 96, "-2 -2 28 28",
     '<path d="M7 7C7 1 18 1 17 8Q17 10 14 11Q12 12 12 14M12 20v.1" fill="none" stroke="#713621" stroke-width="3.5" stroke-linecap="round"/>', ""),
    ("icon_sound_on", 390, 200, 96, 96, "-1 -1 28 26",
     '<path d="M3 9H7L13 4V20L7 15H3Z" fill="#713621" stroke="#713621" stroke-width="2.5" stroke-linejoin="round"/>'
     '<path d="M17 9Q20 12 17 15M20 5Q26 12 20 19" fill="none" stroke="#713621" stroke-width="2.5" stroke-linecap="round"/>', ""),
    ("icon_sound_off", 500, 200, 96, 96, "-1 -1 28 26",
     '<path d="M3 9H7L13 4V20L7 15H3Z" fill="#713621" stroke="#713621" stroke-width="2.5" stroke-linejoin="round"/>'
     '<path d="M17 9L22 15M22 9L17 15" fill="none" stroke="#713621" stroke-width="2.5" stroke-linecap="round"/>', ""),
    ("icon_undo", 610, 200, 96, 96, "-1 -1 26 26",
     '<path d="M10 3L2 10L10 17V13Q19 12 21 21Q24 8 10 8Z" fill="#62c9ed" stroke="#38516a" stroke-width="1.8" stroke-linejoin="round"/>', ""),
    ("icon_reset", 720, 200, 96, 96, "-1 -1 26 26",
     '<path d="M6 7A8 8 0 1 1 4 14" stroke="#426226" stroke-width="5" fill="none"/>'
     '<path d="M6 7A8 8 0 1 1 4 14" stroke="#92d54d" stroke-width="2.3" fill="none"/>'
     '<path d="M2 3L2 11L10 10Z" stroke="#426226" stroke-width="1.8" fill="#92d54d" stroke-linejoin="round"/>', ""),
    ("icon_hint", 830, 200, 96, 96, "-1 -1 26 26",
     '<path d="M9 17C9 14 5 13 5 9A7 7 0 1 1 19 9C19 13 15 14 15 17Z" fill="#fff595" stroke="#86441a" stroke-width="1.9" stroke-linejoin="round"/>'
     '<path d="M9 20H15M11 23H13M12 16V12L10 10M12 12L14 10" fill="none" stroke="#86441a" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round"/>', ""),
    ("icon_arrow", 0, 340, 84, 84, "0 0 24 24",
     '<path d="M7 4Q7 1 10 3L21 11Q22 12 21 13L10 21Q7 23 7 20Z" fill="#ffffff"/>', ""),
    ("dot", 100, 340, 64, 64, "0 0 64 64",
     '<circle cx="32" cy="32" r="28" fill="#ffffff"/>', ""),
    ("logo", 0, 440, 640, 200, "-10 -12 310 110",
     '<g transform="rotate(-3 145 45)">'
     '<use href="#S" transform="translate(3 14) rotate(-16 32 32) scale(.93)"/>'
     '<g font-family="Microsoft YaHei, PingFang SC, sans-serif" font-size="53" font-weight="900" stroke-linejoin="round" text-anchor="middle">'
     '<text x="168" y="62" letter-spacing="3" stroke="#fffdf1" stroke-width="15">一串到底</text>'
     '<text x="168" y="65" letter-spacing="3" stroke="#843516" stroke-width="8">一串到底</text>'
     '<text x="168" y="62" letter-spacing="3" stroke="#843516" stroke-width="8">一串到底</text>'
     '<text x="168" y="62" letter-spacing="3" stroke="#ffdc64" fill="#ffdc64" stroke-width="1.4">一串<tspan fill="#fff8db" stroke="#fff8db">到底</tspan></text>'
     '</g><use href="#spark" transform="translate(263 5) scale(.35)"/></g>',
     "filter:drop-shadow(0 8px 0 rgba(181,74,34,0.18))"),
]


def find_browser() -> str:
    for b in BROWSER_CANDIDATES:
        if os.path.exists(b):
            return b
    raise FileNotFoundError("Neither Edge nor Chrome found for SVG rasterization")


def export_sprites():
    sheet_w, sheet_h = 1024, 660
    items_html = []
    for name, x, y, w, h, vb, inner, style in SPRITES:
        items_html.append(
            f'<svg style="position:absolute;left:{x}px;top:{y}px;width:{w}px;height:{h}px;{style}" '
            f'viewBox="{vb}" xmlns="http://www.w3.org/2000/svg">{inner}</svg>'
        )

    html = f"""<!doctype html>
<html><head><meta charset="utf-8"><style>
html,body{{margin:0;padding:0;width:{sheet_w}px;height:{sheet_h}px;background:transparent;overflow:hidden}}
</style></head><body>
<svg width="0" height="0" style="position:absolute"><defs>{GRADIENTS}{SHARED_DEFS}</defs></svg>
{''.join(items_html)}
</body></html>"""

    browser = find_browser()
    with tempfile.TemporaryDirectory() as tmp:
        html_path = Path(tmp) / "sheet.html"
        png_path = Path(tmp) / "sheet.png"
        html_path.write_text(html, encoding="utf-8")

        cmd = [
            browser,
            "--headless=new",
            "--disable-gpu",
            "--no-sandbox",
            "--hide-scrollbars",
            "--force-device-scale-factor=1",
            "--default-background-color=00000000",
            f"--window-size={sheet_w},{sheet_h}",
            f"--screenshot={png_path}",
            html_path.as_uri(),
        ]
        res = subprocess.run(cmd, capture_output=True, text=True, timeout=30)
        if not png_path.exists():
            raise RuntimeError(f"Browser screenshot failed: {res.stderr}")

        sheet = Image.open(png_path).convert("RGBA")
        for name, x, y, w, h, *_ in SPRITES:
            crop = sheet.crop((x, y, x + w, y + h))
            crop.save(TEX_DIR / f"{name}.png")


def write_wav(path: Path, samples: list[float], sample_rate: int = 44100):
    with wave.open(str(path), "wb") as wf:
        wf.setnchannels(1)
        wf.setsampwidth(2)
        wf.setframerate(sample_rate)
        frames = bytearray()
        for s in samples:
            v = max(-1.0, min(1.0, s))
            frames += struct.pack("<h", int(v * 32767))
        wf.writeframes(bytes(frames))


def synth_note(semitone: float, duration: float, amp: float = 0.28, sample_rate: int = 44100) -> list[float]:
    n = int(sample_rate * duration)
    freq = 330.0 * (2.0 ** (semitone / 12.0))
    attack = int(sample_rate * 0.008)
    out = []
    for k in range(n):
        t = k / sample_rate
        if k < attack:
            env = 0.001 + (amp - 0.001) * (k / max(1, attack))
        else:
            frac = (k - attack) / max(1, n - attack)
            env = amp * ((0.002 / amp) ** frac)
        val = math.sin(2.0 * math.pi * freq * t) + 0.12 * math.sin(4.0 * math.pi * freq * t)
        out.append(val * env)
    return out


def mix_tracks(tracks: list[tuple[float, list[float]]], sample_rate: int = 44100) -> list[float]:
    total = 0
    for offset, data in tracks:
        total = max(total, int(offset * sample_rate) + len(data))
    buf = [0.0] * total
    for offset, data in tracks:
        start = int(offset * sample_rate)
        for i, v in enumerate(data):
            buf[start + i] += v
    return buf


def export_audio():
    for idx in range(7):
        write_wav(AUD_DIR / f"pick_{idx}.wav", synth_note(idx * 2, 0.13))
    for combo in range(1, 6):
        n1 = synth_note(9 + combo * 3, 0.24, 0.30)
        n2 = synth_note(13 + combo * 3, 0.22, 0.30)
        write_wav(AUD_DIR / f"pop_{combo}.wav", mix_tracks([(0.0, n1), (0.14, n2)]))
    write_wav(AUD_DIR / "undo.wav", synth_note(0, 0.13, 0.26))
    write_wav(AUD_DIR / "hint.wav", synth_note(7, 0.16, 0.28))
    win = mix_tracks([
        (0.00, synth_note(7, 0.16, 0.26)),
        (0.09, synth_note(11, 0.16, 0.26)),
        (0.18, synth_note(14, 0.18, 0.28)),
        (0.27, synth_note(19, 0.34, 0.32)),
    ])
    write_wav(AUD_DIR / "win.wav", win)
    fail = mix_tracks([
        (0.00, synth_note(4, 0.18, 0.26)),
        (0.14, synth_note(0, 0.28, 0.26)),
    ])
    write_wav(AUD_DIR / "fail.wav", fail)


if __name__ == "__main__":
    export_sprites()
    export_audio()
    print("Textures:", sorted(p.name for p in TEX_DIR.glob("*.png")))
    print("Audio:", sorted(p.name for p in AUD_DIR.glob("*.wav")))
