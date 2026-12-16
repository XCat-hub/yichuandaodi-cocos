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


def midi_to_freq(midi: float) -> float:
    return 440.0 * (2.0 ** ((midi - 69.0) / 12.0))


def apply_room_reverb(
    samples: list[float],
    sample_rate: int = 44100,
    wet: float = 0.22,
    tail_sec: float = 0.35,
) -> list[float]:
    """Lightweight damped multi-tap early reflections + feedback comb tail."""
    tail_n = int(sample_rate * tail_sec)
    n = len(samples) + tail_n
    dry = samples + [0.0] * tail_n

    # Early reflections (tap delay in sec, gain)
    early = [0.0] * n
    taps = [(0.019, 0.32), (0.031, 0.24), (0.047, 0.18), (0.067, 0.12)]
    for delay_s, gain in taps:
        d = int(delay_s * sample_rate)
        for i in range(d, n):
            early[i] += dry[i - d] * gain

    # Two damped comb filters for smooth warm decay
    comb_sum = [0.0] * n
    for delay_s, fb, damp in [(0.043, 0.56, 0.42), (0.061, 0.52, 0.48)]:
        d = int(delay_s * sample_rate)
        buf = [0.0] * n
        lp = 0.0
        for i in range(n):
            prev = buf[i - d] if i >= d else 0.0
            lp = lp + damp * (prev - lp)
            buf[i] = dry[i] + lp * fb
            comb_sum[i] += buf[i] * 0.5

    out = [0.0] * n
    for i in range(n):
        out[i] = dry[i] + wet * (0.45 * early[i] + 0.55 * comb_sum[i])
    return out


def master_audio(samples: list[float], target_peak: float = 0.90, sample_rate: int = 44100) -> list[float]:
    """Soft-saturate transients, normalize to target peak, and apply click-free edges."""
    if not samples:
        return samples
    # Remove DC offset
    mean = sum(samples) / len(samples)
    out = [math.tanh((v - mean) * 1.15) for v in samples]

    peak = max(abs(v) for v in out)
    if peak > 1e-6:
        scale = target_peak / peak
        out = [v * scale for v in out]

    # Gentle fade-in (2ms) and fade-out (35ms)
    fade_in = min(len(out), int(sample_rate * 0.002))
    for i in range(fade_in):
        out[i] *= i / max(1, fade_in)
    fade_out = min(len(out), int(sample_rate * 0.035))
    start = len(out) - fade_out
    for i in range(fade_out):
        u = 1.0 - (i / max(1, fade_out))
        out[start + i] *= u * u
    return out


def synth_marimba(midi: float, duration: float, amp: float = 0.36, sample_rate: int = 44100) -> list[float]:
    """Warm woody marimba bar with fast 4th-harmonic overtone and crisp mallet tap."""
    n = int(sample_rate * duration)
    freq = midi_to_freq(midi)
    rng = random.Random(int(midi * 100) + 17)
    out = [0.0] * n
    lp = 0.0
    for k in range(n):
        t = k / sample_rate
        attack = min(1.0, t / 0.003)
        env1 = attack * math.exp(-t / max(0.06, duration * 0.36))
        env2 = attack * math.exp(-t / 0.055)
        env4 = attack * math.exp(-t / 0.022)
        val = (
            1.00 * math.sin(2.0 * math.pi * freq * t) * env1
            + 0.22 * math.sin(2.0 * math.pi * (2.0 * freq) * t) * env2
            + 0.26 * math.sin(2.0 * math.pi * (3.98 * freq) * t) * env4
        )
        # Short mallet wood click (first 10ms)
        if t < 0.012:
            raw = rng.uniform(-1.0, 1.0)
            lp = lp + 0.30 * (raw - lp)
            click_env = math.exp(-t / 0.0028)
            val += lp * click_env * 0.22
        out[k] = val * amp
    return out


def synth_bell_sparkle(midi: float, duration: float, amp: float = 0.16, sample_rate: int = 44100) -> list[float]:
    """Bright crystalline glockenspiel / fairy-dust chime."""
    n = int(sample_rate * duration)
    freq = midi_to_freq(midi)
    out = [0.0] * n
    for k in range(n):
        t = k / sample_rate
        attack = min(1.0, t / 0.002)
        env_main = attack * math.exp(-t / (duration * 0.34))
        env_hi = attack * math.exp(-t / 0.045)
        val = (
            1.00 * math.sin(2.0 * math.pi * freq * t) * env_main
            + 0.28 * math.sin(2.0 * math.pi * (2.0 * freq) * t) * env_main * 0.7
            + 0.18 * math.sin(2.0 * math.pi * (2.756 * freq) * t) * env_hi
        )
        out[k] = val * amp
    return out


def synth_warm_brass_note(midi: float, duration: float, amp: float = 0.22, sample_rate: int = 44100) -> list[float]:
    """Lush, sunny celebratory celesta-organ chord voice with gentle shimmer."""
    n = int(sample_rate * duration)
    base_freq = midi_to_freq(midi)
    out = [0.0] * n
    phase_a = 0.0
    phase_b = 0.0
    for k in range(n):
        t = k / sample_rate
        vib = 1.0 + 0.0024 * math.sin(2.0 * math.pi * 5.4 * t) * min(1.0, t / 0.20)
        f_a = base_freq * vib
        f_b = base_freq * 1.0025 * vib
        phase_a += 2.0 * math.pi * f_a / sample_rate
        phase_b += 2.0 * math.pi * f_b / sample_rate

        attack = min(1.0, t / 0.018)
        decay = math.exp(-max(0.0, t - 0.06) / max(0.12, duration * 0.44))
        bright = 0.22 + 0.78 * math.exp(-t / 0.16)

        sig_a = (
            1.00 * math.sin(phase_a)
            + 0.36 * bright * math.sin(2.0 * phase_a)
            + 0.14 * bright * math.sin(3.0 * phase_a)
            + 0.05 * bright * math.sin(4.0 * phase_a)
        )
        sig_b = (
            1.00 * math.sin(phase_b)
            + 0.30 * bright * math.sin(2.0 * phase_b)
            + 0.10 * bright * math.sin(3.0 * phase_b)
        )
        out[k] = 0.5 * (sig_a + sig_b) * attack * decay * amp
    return out


def synth_confetti_shimmer(duration: float = 0.65, amp: float = 0.13, sample_rate: int = 44100) -> list[float]:
    """Airy high-passed festive cymbal / confetti burst."""
    n = int(sample_rate * duration)
    rng = random.Random(20261214)
    out = [0.0] * n
    prev1 = 0.0
    prev2 = 0.0
    for k in range(n):
        t = k / sample_rate
        raw = rng.uniform(-1.0, 1.0)
        # 2-stage high-pass for crisp airy shimmer without muddy lows
        hp1 = raw - 0.88 * prev1
        prev1 = raw
        hp2 = hp1 - 0.85 * prev2
        prev2 = hp1
        env = min(1.0, t / 0.012) * math.exp(-t / 0.18)
        out[k] = hp2 * env * amp
    return out


def synth_win(sample_rate: int = 44100) -> list[float]:
    """Cheerful, radiant fruit-stall victory fanfare (~1.80s)."""
    tracks: list[tuple[float, list[float]]] = []

    # 1. Upbeat bouncy marimba melody: C5 -> E5 -> G5 -> C6! ... G5 -> C6!!
    melody = [
        (0.00, 72, 0.24, 0.38),  # C5
        (0.088, 76, 0.24, 0.40), # E5
        (0.176, 79, 0.26, 0.42), # G5
        (0.275, 84, 0.36, 0.48), # C6 (bright accent!)
        (0.405, 79, 0.22, 0.36), # G5 (playful syncopated bounce)
        (0.515, 84, 0.88, 0.52), # C6 (triumphant landing!)
    ]
    for offset, midi, dur, amp in melody:
        tracks.append((offset, synth_marimba(midi, dur, amp, sample_rate)))

    # 2. Bright glockenspiel doubles on the accented peaks
    tracks.append((0.275, synth_bell_sparkle(84, 0.48, 0.24, sample_rate)))
    tracks.append((0.515, synth_bell_sparkle(84, 0.96, 0.30, sample_rate)))
    tracks.append((0.515, synth_bell_sparkle(96, 0.85, 0.18, sample_rate)))

    # 3. Warm festive chord support (clean Cmaj9 glow on landing)
    tracks.append((0.275, synth_warm_brass_note(60, 0.24, 0.11, sample_rate)))  # C4
    tracks.append((0.275, synth_warm_brass_note(67, 0.24, 0.10, sample_rate)))  # G4
    tracks.append((0.275, synth_warm_brass_note(76, 0.24, 0.10, sample_rate)))  # E5

    for midi, amp in [(60, 0.14), (67, 0.13), (72, 0.14), (76, 0.16), (79, 0.15), (86, 0.09)]:
        tracks.append((0.515, synth_warm_brass_note(midi, 0.96, amp, sample_rate)))

    # 4. Crisp festive confetti shimmer on the big landing
    tracks.append((0.515, synth_confetti_shimmer(0.65, 0.10, sample_rate)))

    # 5. Sparkling magic star-cascade tail right after the triumphant chord
    sparkles = [
        (0.58, 88, 0.42, 0.16),  # E6
        (0.645, 91, 0.44, 0.17), # G6
        (0.71, 95, 0.46, 0.15),  # B6
        (0.775, 96, 0.56, 0.18), # C7
        (0.85, 100, 0.54, 0.14), # E7
        (0.93, 103, 0.62, 0.11), # G7
    ]
    for offset, midi, dur, amp in sparkles:
        tracks.append((offset, synth_bell_sparkle(midi, dur, amp, sample_rate)))

    mixed = mix_tracks(tracks, sample_rate)
    reverbed = apply_room_reverb(mixed, sample_rate, wet=0.25, tail_sec=0.30)
    return master_audio(reverbed, target_peak=0.88, sample_rate=sample_rate)


def synth_cartoon_wah(
    start_midi: float,
    end_midi: float,
    duration: float,
    amp: float = 0.38,
    vibrato_depth: float = 0.0,
    slide_curve: float = 1.6,
    sample_rate: int = 44100,
) -> list[float]:
    """Expressive muted cartoon trombone 'wah' note with dynamic formant lowpass sweep."""
    n = int(sample_rate * duration)
    out = [0.0] * n
    phase = 0.0
    lp = 0.0

    for k in range(n):
        t = k / sample_rate
        u = t / max(1e-6, duration)
        # Smooth sagging pitch trajectory
        midi = start_midi + (end_midi - start_midi) * (u ** slide_curve)
        if vibrato_depth > 0.0:
            vib_env = min(1.0, max(0.0, (u - 0.10) / 0.22)) * (1.0 - 0.30 * u)
            midi += vibrato_depth * vib_env * math.sin(2.0 * math.pi * 6.5 * t)
        freq = midi_to_freq(midi)
        phase += 2.0 * math.pi * freq / sample_rate

        # Warm muted cartoon brass wave (expressive nasal harmonics, band-limited)
        raw = (
            1.00 * math.sin(phase)
            + 0.78 * math.sin(2.0 * phase)
            + 0.54 * math.sin(3.0 * phase)
            + 0.34 * math.sin(4.0 * phase)
            + 0.20 * math.sin(5.0 * phase)
            + 0.10 * math.sin(6.0 * phase)
        )
        buzzed = math.tanh(raw * 0.72)

        # Single-pole dynamic "wah" sweep for crisp, expressive muted-brass clarity
        wah = math.sin(math.pi * min(1.0, (u ** 0.52)))
        cutoff_hz = 520.0 + 1650.0 * wah * (1.0 - 0.42 * u)
        alpha = min(0.85, (2.0 * math.pi * cutoff_hz) / (2.0 * math.pi * cutoff_hz + sample_rate))
        lp += alpha * (buzzed - lp)

        # Envelope: quick expressive tongue attack, warm sustain, smooth release
        attack = min(1.0, t / 0.014)
        release = min(1.0, (duration - t) / max(0.035, duration * 0.24))
        sustain = 1.0 - 0.28 * u
        out[k] = lp * attack * release * sustain * amp
    return out


def synth_soft_thud(duration: float = 0.11, amp: float = 0.32, sample_rate: int = 44100) -> list[float]:
    """Cute cushioned wooden 'boof' thud when the bamboo skewer fills up."""
    n = int(sample_rate * duration)
    out = [0.0] * n
    phase = 0.0
    for k in range(n):
        t = k / sample_rate
        freq = 165.0 * math.exp(-t / 0.032) + 68.0
        phase += 2.0 * math.pi * freq / sample_rate
        env = min(1.0, t / 0.004) * math.exp(-t / 0.032)
        out[k] = (math.sin(phase) + 0.25 * math.sin(2.0 * phase)) * env * amp
    return out


def synth_fail(sample_rate: int = 44100) -> list[float]:
    """Playful cartoon 'wah-wah-wah-waaaah' defeat sound (~1.30s)."""
    tracks: list[tuple[float, list[float]]] = []

    # 1. Soft physical 'skewer full' wooden thud at onset
    tracks.append((0.00, synth_soft_thud(0.10, 0.24, sample_rate)))

    # 2. Classic playful descending cartoon trombone: G4 -> F#4 -> F4 -> E4~~>C4
    tracks.append((0.015, synth_cartoon_wah(67.0, 66.65, 0.18, 0.38, 0.0, 1.8, sample_rate)))
    tracks.append((0.215, synth_cartoon_wah(66.0, 65.65, 0.18, 0.38, 0.0, 1.8, sample_rate)))
    tracks.append((0.415, synth_cartoon_wah(65.0, 64.60, 0.18, 0.40, 0.0, 1.8, sample_rate)))
    tracks.append((0.630, synth_cartoon_wah(64.0, 59.80, 0.48, 0.45, 0.42, 1.25, sample_rate)))

    # 3. Subtle hollow marimba plunks underneath to tie into the wood-tray sound world
    for offset, midi, dur, amp in [
        (0.015, 55, 0.16, 0.22),  # G3
        (0.215, 54, 0.16, 0.22),  # F#3
        (0.415, 53, 0.16, 0.22),  # F3
        (0.630, 48, 0.40, 0.28),  # C3
    ]:
        tracks.append((offset, synth_marimba(midi, dur, amp, sample_rate)))

    mixed = mix_tracks(tracks, sample_rate)
    reverbed = apply_room_reverb(mixed, sample_rate, wet=0.19, tail_sec=0.22)
    return master_audio(reverbed, target_peak=0.84, sample_rate=sample_rate)


def synth_bonk(sample_rate: int = 44100) -> list[float]:
    """Crisp hollow wooden 'tok-bonk!' stopper knock when the skewer hits a wooden block."""
    tracks: list[tuple[float, list[float]]] = []
    tracks.append((0.0, synth_marimba(55.0, 0.14, 0.48, sample_rate)))   # G3 woody knock
    tracks.append((0.0, synth_soft_thud(0.09, 0.36, sample_rate)))       # hollow thud
    tracks.append((0.045, synth_marimba(50.0, 0.11, 0.24, sample_rate))) # quick wooden rebound
    mixed = mix_tracks(tracks, sample_rate)
    return master_audio(mixed, target_peak=0.86, sample_rate=sample_rate)


def synth_wild(sample_rate: int = 44100) -> list[float]:
    """Sparkling rainbow chime arpeggio when a Wild Starfruit triggers a match."""
    tracks: list[tuple[float, list[float]]] = []
    for offset, midi, dur, amp in [
        (0.000, 84, 0.30, 0.28),  # C6
        (0.042, 88, 0.32, 0.26),  # E6
        (0.084, 91, 0.36, 0.28),  # G6
        (0.126, 96, 0.44, 0.30),  # C7
    ]:
        tracks.append((offset, synth_bell_sparkle(midi, dur, amp, sample_rate)))
    mixed = mix_tracks(tracks, sample_rate)
    reverbed = apply_room_reverb(mixed, sample_rate, wet=0.22, tail_sec=0.18)
    return master_audio(reverbed, target_peak=0.86, sample_rate=sample_rate)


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
    write_wav(AUD_DIR / "bonk.wav", synth_bonk())
    write_wav(AUD_DIR / "wild.wav", synth_wild())
    write_wav(AUD_DIR / "win.wav", synth_win())
    write_wav(AUD_DIR / "fail.wav", synth_fail())


if __name__ == "__main__":
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--audio-only", action="store_true", help="Skip SVG rendering")
    args = parser.parse_args()
    if not args.audio_only:
        export_sprites()
    export_audio()
    print("Textures:", sorted(p.name for p in TEX_DIR.glob("*.png")))
    print("Audio:", sorted(p.name for p in AUD_DIR.glob("*.wav")))
