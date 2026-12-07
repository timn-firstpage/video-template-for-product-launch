"""Procedural, royalty-free score locked to the film's scene table.

Reads film.json `duration` and `audio.score`, writes assets/music.wav (44.1 kHz stereo)
and points `audio.musicFile` at it. Example `audio.score`:

  {"bpm": 120,
   "progression": [[50,[62,66,69]],[45,[61,64,69]],[47,[62,66,71]],[43,[62,67,71]]],
   "sections": [[0,8,"intro"],[8,18,"pulse"],[18,26.5,"tension"],[26.5,28,"stop"],
                [28,52,"grooveA"],[52,86,"grooveB"],[106,111.5,"breakdown"],[112,144,"drop"],
                [160,170.75,"build"],[170.75,172,"stop"],[172,180,"outro"]],
   "risers": [[24.5,2.0],[106.5,5.0]], "impacts": [28,112,172], "whooshes": [51.8,85.8]}

Section modes: intro, pulse, tension, stop (hard silence), grooveA, grooveB (lighter,
for dense narration), breakdown, drop, build, outro. Gaps default to grooveA.
Progression: one chord per bar, [bass root midi, [chord midi notes]] (default D A Bm G).
Usage: python -I tools/make-score.py      (numpy + scipy required)
"""
import json, wave, os
import numpy as np
from scipy.signal import lfilter, butter

film = json.load(open('film.json', encoding='utf-8-sig'))
cfg = (film.get('audio') or {}).get('score') or {}
SR = 44100
DUR = float(film['duration'])
BPM = float(cfg.get('bpm', 120))
BEAT = 60.0 / BPM
BAR = 4 * BEAT
N = int(DUR * SR)
rng = np.random.default_rng(int(cfg.get('seed', 7)))
L = np.zeros(N); R = np.zeros(N)
PROG = cfg.get('progression') or [[50, [62, 66, 69]], [45, [61, 64, 69]], [47, [62, 66, 71]], [43, [62, 67, 71]]]
SECTIONS = sorted(cfg.get('sections') or [[0, DUR, 'grooveA']])

def hz(m): return 440.0 * 2 ** ((m - 69) / 12)
def section(t):
    for a, b, n in SECTIONS:
        if a <= t < b: return n
    return 'grooveA'
def chord_at(t): return PROG[int(t // BAR) % len(PROG)]

def add(sig, t, gain=1.0, pan=0.0):
    i = int(round(t * SR))
    if i >= N or i < 0: return
    sig = sig[: N - i]
    L[i:i + len(sig)] += sig * gain * (1 - max(pan, 0))
    R[i:i + len(sig)] += sig * gain * (1 + min(pan, 0))

def env(n, a, d):
    t = np.arange(n) / SR
    return (1 - np.exp(-t / max(a, 1e-4))) * np.exp(-t / d)
def lowpass(x, fc):
    b, a = butter(2, min(fc, SR / 2 - 100) / (SR / 2)); return lfilter(b, a, x)
def saw(freq, n, detune=(0.0,), bright=12):
    t = np.arange(n) / SR; out = np.zeros(n)
    for d in detune:
        f = freq * 2 ** (d / 1200)
        for k in range(1, bright): out += np.sin(2 * np.pi * f * k * t + k * 0.3) / k
    return out / len(detune)

def kick():
    n = int(0.42 * SR); t = np.arange(n) / SR
    ph = 2 * np.pi * np.cumsum(46 + 110 * np.exp(-t * 28)) / SR
    return (np.sin(ph) * np.exp(-t * 7.5) + rng.standard_normal(n) * np.exp(-t * 400) * 0.25) * 0.95
def clap():
    n = int(0.28 * SR); t = np.arange(n) / SR
    b, a = butter(2, [900 / (SR / 2), 5200 / (SR / 2)], 'band')
    x = lfilter(b, a, rng.standard_normal(n)); e = np.exp(-t * 14) * 0.5
    for off in (0, 0.011, 0.022):
        k = int(off * SR); e[k:] += np.exp(-t[: n - k] * 38)
    return x * e * 0.55
def hat(open_=False):
    n = int((0.22 if open_ else 0.05) * SR); t = np.arange(n) / SR
    b, a = butter(2, 7000 / (SR / 2), 'high')
    return lfilter(b, a, rng.standard_normal(n)) * np.exp(-t * (14 if open_ else 90)) * 0.22
def riser(dur):
    n = int(dur * SR); t = np.arange(n) / SR; x = rng.standard_normal(n); out = np.zeros(n); seg = int(0.05 * SR)
    for s in range(0, n, seg):
        b, a = butter(2, (400 + 9000 * (s / n) ** 2) / (SR / 2)); out[s:s + seg] = lfilter(b, a, x[s:s + seg])
    return out * (t / dur) ** 2 * 0.35
def impact():
    n = int(2.5 * SR); t = np.arange(n) / SR
    return np.sin(2 * np.pi * (38 + 40 * np.exp(-t * 6)) * t) * np.exp(-t * 2.2) * 0.9 + lowpass(rng.standard_normal(n), 9000) * np.exp(-t * 1.6) * 0.18
def whoosh():
    n = int(0.7 * SR); t = np.arange(n) / SR
    return lowpass(rng.standard_normal(n), 2500) * np.sin(np.pi * t / 0.7) ** 2 * 0.22

K, C, H, HO = kick(), clap(), hat(), hat(True)
GROOVE = ('grooveA', 'grooveB', 'drop', 'build')
side = np.ones(N)
for s in range(int(DUR / (BEAT / 4))):
    t = s * BEAT / 4; sec = section(t); q = s % 4; bb = (s // 4) % 4
    if sec == 'stop': continue
    if q == 0:
        on = sec in GROOVE or sec == 'tension' or (sec == 'outro' and t < DUR - 3) or (sec == 'pulse' and bb in (0, 2))
        if on:
            add(K, t, 0.75 if sec == 'grooveB' else 0.9)
            i = int(t * SR); n = min(int(0.3 * SR), N - i)
            side[i:i + n] = np.minimum(side[i:i + n], 1 - 0.7 * np.exp(-np.arange(n) / SR * 9))
        if bb in (1, 3) and sec in GROOVE: add(C, t, 0.45 if sec == 'grooveB' else 0.7)
    if sec in ('intro', 'pulse', 'tension') and q in (0, 2): add(H, t, 0.35 if q == 2 else 0.2, 0.2)
    elif sec in GROOVE:
        add(H, t, 0.42 if q == 2 else 0.18, 0.25 if q % 2 else -0.15)
        if q == 2 and sec in ('drop', 'grooveA'): add(HO, t, 0.35, -0.2)
    elif sec == 'breakdown' and q == 2: add(H, t, 0.25)
    # snare roll in the last 2 s before a stop
    nxt_stop = next((a for a, b, n in SECTIONS if n == 'stop' and a > t), None)
    if nxt_stop is not None and nxt_stop - t <= 2.0 and (q in (0, 2) or (t % 2) > 1):
        add(C, t, 0.25 + 0.4 * (1 - (nxt_stop - t) / 2.0))

bass = np.zeros(N)
for s in range(int(DUR / (BEAT / 2))):
    t = s * BEAT / 2; sec = section(t)
    if sec in ('stop', 'intro', 'breakdown') or (sec == 'outro' and t > DUR - 4) or (sec == 'pulse' and s % 2): continue
    root = chord_at(t)[0] - 12 + (12 if s % 4 == 3 and sec in ('drop', 'grooveA') else 0)
    n = int(BEAT / 2 * SR * 0.92)
    x = lowpass(saw(hz(root), n, bright=8), 900 if sec == 'drop' else 650) * env(n, 0.004, 0.18)
    i = int(t * SR); bass[i:i + n] += x[: N - i] * 0.42
L += bass * side; R += bass * side

for s in range(int(DUR / BEAT)):
    t = s * BEAT; sec = section(t); notes = chord_at(t)[1]
    if sec in GROOVE:
        n = int(0.22 * SR)
        x = lowpass(sum(saw(hz(m), n, (-9, 0, 9), 10) for m in notes), 1700 if sec == 'grooveB' else 2600) * env(n, 0.003, 0.09)
        add(x, t + BEAT / 2, 0.05 if sec == 'grooveB' else 0.07)
    if sec in ('intro', 'pulse', 'tension', 'breakdown', 'outro') and s % 4 == 0:
        n = int(BAR * SR); tt = np.arange(n) / SR
        x = lowpass(sum(saw(hz(m - 12), n, (-12, 0, 12), 6) for m in notes + [notes[0] + 12]), 900 if sec == 'intro' else 1500)
        add(x * np.minimum(1, tt / 0.4) * np.minimum(1, (BAR - tt) / 0.3), t, 0.065 if sec == 'tension' else 0.05)

ARP = [0, 1, 2, 1, 2, 0, 2, 1]
for s in range(int(DUR / (BEAT / 2))):
    t = s * BEAT / 2; sec = section(t)
    if sec not in ('drop', 'grooveA', 'build'): continue
    notes = chord_at(t)[1]; m = notes[ARP[s % 8] % len(notes)] + 12
    n = int(0.25 * SR); tt = np.arange(n) / SR
    x = (np.sin(2 * np.pi * hz(m) * tt) + 0.35 * np.sin(4 * np.pi * hz(m) * tt)) * env(n, 0.002, 0.07)
    add(x, t, 0.11 if sec == 'drop' else 0.07, 0.35 if s % 2 else -0.35)

for at, dur in cfg.get('risers', []): add(riser(dur), at, 0.9)
for at in cfg.get('impacts', []): add(impact(), at, 1.0)
for at in cfg.get('whooshes', []): add(whoosh(), at, 1.0)

mix = np.tanh(np.stack([L, R], 1) * 1.4) / 1.4
mix = mix / (np.max(np.abs(mix)) + 1e-9) * 0.9
for a, b, n in SECTIONS:
    if n == 'stop': mix[int((a + 0.02) * SR):int(b * SR)] = 0
os.makedirs('assets', exist_ok=True)
with wave.open('assets/music.wav', 'wb') as w:
    w.setnchannels(2); w.setsampwidth(2); w.setframerate(SR)
    w.writeframes((mix * 32767).astype('<i2').tobytes())
film.setdefault('audio', {})['musicFile'] = 'assets/music.wav'
film['audio']['music'] = True
json.dump(film, open('film.json', 'w', encoding='utf-8'), indent=1, ensure_ascii=False)
print(f'wrote assets/music.wav ({DUR:.1f} s, {BPM:g} BPM) and set audio.musicFile')
