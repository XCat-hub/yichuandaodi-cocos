"""Export SVG sprites (via resvg) and procedural WAV audio into Cocos Creator resources."""
import argparse
import math
import random
import struct
import subprocess
import wave
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
TEX_DIR = ROOT / "assets" / "resources" / "textures"
AUD_DIR = ROOT / "assets" / "resources" / "audio"
TEX_DIR.mkdir(parents=True, exist_ok=True)
AUD_DIR.mkdir(parents=True, exist_ok=True)

def export_sprites():
    # Only vector artwork lives here. Keep the painted PNGs in resources intact.
    for source in sorted((ROOT / "tools" / "art").glob("*.svg")):
        target = TEX_DIR / (source.stem + ".png")
        subprocess.run(["resvg", str(source), str(target)], check=True)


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


def synth_skewer(slot_idx: int, sample_rate: int = 44100) -> list[float]:
    """Synthesize a crisp, juicy cartoon 'pierce + squish + boing' skewer impact sound."""
    duration = 0.165
    n = int(sample_rate * duration)
    rng = random.Random(2026 + slot_idx * 97)
    base_freq = 285.0 * (2.0 ** (slot_idx * 1.2 / 12.0))

    out = [0.0] * n
    # 1. Crisp skin-puncture / wet squish noise burst (0..32ms), band-limited via diff+smoothing
    prev_raw = 0.0
    lp = 0.0
    noise_n = int(sample_rate * 0.036)
    for k in range(min(n, noise_n)):
        t = k / sample_rate
        raw = rng.uniform(-1.0, 1.0)
        hp = raw - 0.82 * prev_raw
        prev_raw = raw
        lp = lp + 0.35 * (hp - lp)
        env = (k / (sample_rate * 0.0025)) if k < sample_rate * 0.0025 else math.exp(-(t - 0.0025) / 0.009)
        out[k] += lp * env * 0.42

    # 2. Bamboo wood tap impulse (0..24ms)
    wood_phase = 0.0
    wood_n = int(sample_rate * 0.028)
    for k in range(min(n, wood_n)):
        t = k / sample_rate
        freq = 1520.0 * math.exp(-t / 0.011) + 520.0
        wood_phase += 2.0 * math.pi * freq / sample_rate
        env = math.exp(-t / 0.0065)
        out[k] += math.sin(wood_phase) * env * 0.24

    # 3. Juicy cartoon squish-dip -> comedic rubbery pop-up + wobble tail (0..165ms)
    body_phase = 0.0
    for k in range(n):
        t = k / sample_rate
        if t < 0.026:
            # Fast squish compression downward
            u = t / 0.026
            freq = base_freq * (1.55 - 0.80 * (u * u))
        elif t < 0.088:
            # Juicy snap rebound upward onto the bamboo stick
            u = (t - 0.026) / 0.062
            s = u * u * (3.0 - 2.0 * u)
            freq = base_freq * (0.75 + 0.92 * s)
        else:
            # Playful dizzy wobble tail
            u = t - 0.088
            wobble = 1.0 + 0.045 * math.sin(2.0 * math.pi * 29.0 * u) * math.exp(-u / 0.045)
            freq = base_freq * (1.67 - 0.14 * min(1.0, u / 0.075)) * wobble

        body_phase += 2.0 * math.pi * freq / sample_rate
        attack = min(1.0, t / 0.004)
        decay = math.exp(-t / 0.056)
        env = attack * decay * 0.50
        sample = (
            math.sin(body_phase)
            + 0.24 * math.sin(2.0 * body_phase)
            + 0.07 * math.sin(3.0 * body_phase)
        )
        out[k] += sample * env

    # Soft clip / normalize safety
    peak = max((abs(v) for v in out), default=1.0)
    if peak > 0.88:
        scale = 0.88 / peak
        out = [v * scale for v in out]
    return out


def export_audio():
    for idx in range(7):
        write_wav(AUD_DIR / f"pick_{idx}.wav", synth_note(idx * 2, 0.13))
        write_wav(AUD_DIR / f"skewer_{idx}.wav", synth_skewer(idx))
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
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--audio-only", action="store_true", help="Skip SVG rendering")
    args = parser.parse_args()
    if not args.audio_only:
        export_sprites()
    export_audio()
    print("Textures:", sorted(p.name for p in TEX_DIR.glob("*.png")))
    print("Audio:", sorted(p.name for p in AUD_DIR.glob("*.wav")))
