"""Fundal ritmat pentru Reels, sintetizat de la zero (fără drepturi de la terți). 120 BPM: o bătaie = 15 cadre la 30 fps.
Folosire: python muzica.py"""
import wave
import numpy as np

SR, BEAT, rng = 44100, 0.5, np.random.default_rng(7)
t_ = lambda d: np.arange(int(d * SR)) / SR
hz = lambda n: 440 * 2 ** ((n - 69) / 12)

def kick():
    t = t_(0.28); return np.sin(2 * np.pi * (48 * t + 9 * (1 - np.exp(-t * 28)))) * np.exp(-t * 13)
def clap():
    t = t_(0.18); n = np.diff(rng.standard_normal(len(t) + 1)); return n * np.exp(-t * 26) * 0.4
def hat():
    t = t_(0.05); n = np.diff(rng.standard_normal(len(t) + 2), 2); return n * np.exp(-t * 90) * 0.12
def bass(n, d):
    t = t_(d); w = sum(np.sin(2 * np.pi * hz(n) * k * t) / k for k in (1, 2, 3)); return w * np.minimum(1, t * 200) * np.exp(-t * 5) * 0.5
def pluck(n):
    t = t_(0.45); w = sum(np.sin(2 * np.pi * hz(n) * k * t) / k ** 1.6 * np.exp(-t * 5 * k) for k in range(1, 6)); return w * np.minimum(1, t * 400) * 0.3

def track(name, root, seconds):
    out = np.zeros(int((seconds + 1) * SR))
    def put(s, at, v=1.0):
        i = int(at * SR); e = min(len(out), i + len(s)); out[i:e] += s[: e - i] * v
    chords = [(0, 3, 7), (-4, 0, 3), (3, 7, 10), (-2, 2, 5)]
    for b in range(int(seconds / BEAT)):
        at, c = b * BEAT, chords[(b // 4) % 4]
        put(kick(), at, 0.9)
        if b % 2: put(clap(), at, 0.5)
        put(hat(), at + BEAT / 2); put(hat(), at + BEAT / 4, 0.4)
        put(bass(root - 24 + c[0], 0.22), at + BEAT / 2, 0.55)
        if b % 4 == 0: put(bass(root - 24 + c[0], 0.3), at, 0.45)
        for k in range(2): put(pluck(root + 12 * ((b + k) % 2) + c[(b * 2 + k) % 3]), at + k * BEAT / 2, 0.5)
    out = out[: int(seconds * SR)]
    out[-SR:] *= np.linspace(1, 0, SR) ** 1.5
    out = np.tanh(out * 1.1); out *= 0.6 / np.abs(out).max()
    with wave.open(f"public/{name}.wav", "wb") as f:
        f.setnchannels(1); f.setsampwidth(2); f.setframerate(SR); f.writeframes((out * 32767).astype("<i2").tobytes())

track("ritm-factura", 57, 18); track("ritm-tva", 60, 19); track("ritm-orixas", 55, 20)
