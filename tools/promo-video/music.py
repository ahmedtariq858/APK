"""Original background music for the Atithi TV promo (royalty-free: synthesized here, no samples).
96 BPM, A minor / C major pop progression (Am F C G), pad + plucked arpeggio + bass + soft drums.
Usage: python3 music.py out.wav [seconds]"""
import sys, wave
import numpy as np

SR = 44100
BPM = 96
BEAT = 60 / BPM
BAR = 4 * BEAT
dur = float(sys.argv[2]) if len(sys.argv) > 2 else 200
N = int(dur * SR) + SR
L = np.zeros(N); R = np.zeros(N)
rng = np.random.default_rng(7)

def hz(m): return 440.0 * 2 ** ((m - 69) / 12)
def t_(n): return np.arange(n) / SR

def add(buf, start, sig, gain=1.0):
    i = int(start * SR)
    if i >= N: return
    sig = sig[: N - i]
    buf[i:i + len(sig)] += sig * gain

def smooth(x, k):
    """Moving-average low-pass (k samples): takes the hiss off noise-based drums."""
    return np.convolve(x, np.ones(k) / k, mode='same')

def env_adsr(n, a, d, s, r):
    e = np.ones(n) * s
    A = int(a * SR); D = int(d * SR); Rr = int(r * SR)
    e[:A] = np.linspace(0, 1, A, endpoint=False) if A else e[:A]
    e[A:A + D] = np.linspace(1, s, max(0, min(D, n - A)), endpoint=False)
    if Rr and n > Rr: e[-Rr:] *= np.linspace(1, 0, Rr)
    return e

# chords: (root midi, chord tones)
CH = [(57, [57, 60, 64]), (53, [53, 57, 60]), (48, [48, 52, 55]), (55, [55, 59, 62])]  # Am F C G

def pad(start, notes, length, gain):
    n = int(length * SR); t = t_(n)
    sigL = np.zeros(n); sigR = np.zeros(n)
    for m in notes:
        for det, buf in ((-0.12, 'L'), (0.12, 'R')):
            f = hz(m + 12) * 2 ** (det / 12)
            w = sum(np.sin(2 * np.pi * f * h * t) / h ** 1.6 for h in (1, 2, 3, 4))
            if buf == 'L': sigL += w
            else: sigR += w
    e = env_adsr(n, 0.9, 0.5, 0.8, 1.2)
    add(L, start, sigL * e, gain); add(R, start, sigR * e, gain)

def pluck(start, m, gain, pan):
    n = int(0.9 * SR); t = t_(n)
    f = hz(m)
    s = (np.sin(2 * np.pi * f * t) + 0.35 * np.sin(2 * np.pi * 2 * f * t) + 0.12 * np.sin(2 * np.pi * 3 * f * t))
    s *= np.exp(-t * 5.5) * np.minimum(1, t * 400)
    add(L, start, s, gain * (1 - pan)); add(R, start, s, gain * pan)
    # echo (dotted eighth)
    d = BEAT * 0.75
    add(L, start + d, s, gain * 0.32 * pan); add(R, start + d, s, gain * 0.32 * (1 - pan))

def bass(start, m, length, gain):
    n = int(length * SR); t = t_(n)
    f = hz(m - 12)
    s = np.tanh(1.6 * (np.sin(2 * np.pi * f * t) + 0.25 * np.sin(2 * np.pi * 2 * f * t)))
    s *= env_adsr(n, 0.01, 0.2, 0.7, 0.08)
    add(L, start, s, gain); add(R, start, s, gain)

def kick(start, gain):
    n = int(0.35 * SR); t = t_(n)
    f = 45 + 90 * np.exp(-t * 30)
    ph = 2 * np.pi * np.cumsum(f) / SR
    s = np.sin(ph) * np.exp(-t * 9)
    add(L, start, s, gain); add(R, start, s, gain)

_noise = rng.standard_normal(int(0.4 * SR))
def hat(start, gain, open_=False):
    n = int((0.22 if open_ else 0.06) * SR); t = t_(n)
    raw = _noise[:n]
    s = raw - smooth(raw, 6)  # keep the 'tss', drop the rumble
    s *= np.exp(-t * (14 if open_ else 60))
    add(L, start, s, gain * 0.8); add(R, start, s, gain)

def snare(start, gain):
    n = int(0.25 * SR); t = t_(n)
    s = 0.6 * smooth(_noise[:n], 5) * np.exp(-t * 20) + 0.5 * np.sin(2 * np.pi * 190 * t) * np.exp(-t * 25)
    add(L, start, s, gain); add(R, start, s, gain)

bars = int(dur / BAR) + 1
ARP = [0, 1, 2, 1, 0, 2, 1, 2]  # chord-tone order per eighth note
for b in range(bars):
    t0 = b * BAR
    root, notes = CH[b % 4]
    sec = b // 8  # 8-bar sections: intro, build, full, ..., breakdown
    full = sec >= 1 and (b % 32) not in range(24, 28)  # short breakdown every 32 bars
    pad(t0, notes, BAR + 0.6, 0.030)
    if sec >= 0:
        for i, k in enumerate(ARP):
            m = notes[k] + 24 + (12 if (i == 7 and b % 2) else 0)
            pluck(t0 + i * BEAT / 2, m, 0.10 if sec else 0.07, 0.35 + 0.3 * (i % 2))
    if sec >= 1:
        bass(t0, root, BEAT * 1.9, 0.16); bass(t0 + 2 * BEAT, root, BEAT * 1.5, 0.14)
        bass(t0 + 3.5 * BEAT, notes[2] - 12 + 12, BEAT * 0.45, 0.10)
    if full:
        for q in range(4):
            if q in (0, 2): kick(t0 + q * BEAT, 0.55)
            if q in (1, 3): snare(t0 + q * BEAT, 0.085)
            hat(t0 + q * BEAT + BEAT / 2, 0.022, open_=(q == 3))
            hat(t0 + q * BEAT, 0.011)

# master: gentle fade in/out, soft clip, normalize to -1 dBFS
n = int(dur * SR)
L, R = L[:n], R[:n]
fade = np.ones(n); fi = int(2.5 * SR); fo = int(4 * SR)
fade[:fi] = np.linspace(0, 1, fi); fade[-fo:] = np.linspace(1, 0, fo)
mix = np.stack([L, R], 1) * fade[:, None]
mix = np.tanh(mix * 1.2)
mix *= 0.89 / np.max(np.abs(mix))
with wave.open(sys.argv[1], 'wb') as w:
    w.setnchannels(2); w.setsampwidth(2); w.setframerate(SR)
    w.writeframes((mix * 32767).astype('<i2').tobytes())
print('wrote', sys.argv[1], round(dur, 1), 's')
