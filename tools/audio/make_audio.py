"""게임 음악과 효과음을 코드로 연주해서 만든다 (외부 음원 없음, 모두 이 게임을 위해 새로 쓴 곡).

    python3 tools/audio/make_audio.py [이름 ...]     (numpy, ffmpeg 필요)

결과: public/assets/audio/bgm_<이름>.mp3, sfx_<이름>.mp3
배경음악은 처음과 끝이 이어지게 만든다. 음표와 울림을 한 바퀴 길이 안에서 돌려 감고(원형),
mp3 앞뒤 여백 때문에 이음새가 벌어지지 않게 0.5초를 더 붙인다 (src/sound.js 가 가운데 한 바퀴만 반복).
악보: 'D5:1' = 음 높이:박자, 'r' = 쉼표.
"""
import json
import subprocess
import sys
from pathlib import Path

import numpy as np

SR = 44100
OUT = Path(__file__).resolve().parents[2] / 'public' / 'assets' / 'audio'
PAD = 0.5
rng = np.random.default_rng(7)
NAMES = {'C': 0, 'D': 2, 'E': 4, 'F': 5, 'G': 7, 'A': 9, 'B': 11}


def hz(n):
    p = NAMES[n[0]] + n.count('#') - n[1:].count('b')
    return 440 * 2 ** ((p + 12 * (int(n[-1]) + 1) - 69) / 12)


def tone(f, dur, amps, decay, attack=0.004, release=0.08, vib=0.0, stretch=0.0):
    """배음을 더해 한 음을 만든다. decay: 배음마다 줄어드는 빠르기(0이면 계속 울림)"""
    t = np.arange(int((dur + release) * SR)) / SR
    ph = 2 * np.pi * f * t
    if vib:
        ph = ph + vib * np.minimum(1, t / 0.35) * np.sin(2 * np.pi * 5.1 * t)
    out = np.zeros_like(t)
    for k, a in enumerate(amps, 1):
        if f * k > 15000 or not a:
            continue
        env = np.exp(-decay * (1 + 0.55 * (k - 1)) * t) if decay else 1
        out += a * np.sin(ph * k * (1 + stretch * k * k) + k * 0.7) * env
    env = np.minimum(1, t / attack) * np.clip((dur + release - t) / release, 0, 1)
    return out * env


def harp(f, dur): return tone(f, max(dur, 1.6), [1, .55, .3, .16, .1, .05], 2.6 + f / 500, 0.003, 0.3)
def bell(f, dur): return tone(f, 2.2, [1, .1, .35, .04, .12], 3.0, 0.002, 0.3, stretch=0.0008)
def flute(f, dur):
    x = tone(f, dur * .96, [1, .32, .12, .05], 0, 0.05, 0.1, vib=0.16)
    n = rng.normal(size=len(x)); n = np.convolve(n, np.ones(6) / 6, 'same')
    return x + n * 0.03 * np.minimum(1, np.abs(x) * 3)
def pad(f, dur):
    a = [1 / k ** 1.7 for k in range(1, 9)]
    return sum(tone(f * d, dur, a, 0, min(.7, dur * .35), .9, vib=.05) for d in (.997, 1, 1.0035)) / 3
def strings(f, dur):
    a = [1 / k ** 1.15 for k in range(1, 15)]
    return sum(tone(f * d, dur * .8, a, 1.2, .012, .07) for d in (.996, 1.004)) / 2
def lead(f, dur):
    a = [1, .8, .62, .42, .3, .2, .12, .07]
    return sum(tone(f * d, dur * .94, a, .25, .035, .1, vib=.14) for d in (.998, 1.002)) / 2.4
def bass(f, dur): return tone(f, dur * .92, [1, .5, .2, .08], 1.1, .008, .08)
def reed(f, dur): return tone(f, dur * .9, [1, .15, .5, .1, .25, .05, .1], .3, .03, .07, vib=.08)


def drum(f0=110, f1=48, dur=.45, click=.3):
    t = np.arange(int(dur * SR)) / SR
    f = f1 + (f0 - f1) * np.exp(-t * 28)
    x = np.sin(2 * np.pi * np.cumsum(f) / SR) * np.exp(-t * 9)
    return x + click * rng.normal(size=len(t)) * np.exp(-t * 90)
def shake(dur=.07, a=1):
    t = np.arange(int(dur * SR)) / SR
    n = np.diff(rng.normal(size=len(t) + 1))
    return a * n * np.exp(-t * 60) * np.minimum(1, t / .006)
def snap():
    t = np.arange(int(.18 * SR)) / SR
    return (np.diff(rng.normal(size=len(t) + 1)) * .6 + .5 * np.sin(2 * np.pi * 190 * t)) * np.exp(-t * 26)


class Track:
    """한 바퀴 길이의 원형 테이프. 끝을 넘어간 소리는 처음으로 돌아가 겹친다."""

    def __init__(self, bpm, beats):
        self.beat = 60 / bpm
        self.n = int(round(beats * self.beat * SR))
        self.dry = np.zeros((self.n, 2))
        self.wet = np.zeros((self.n, 2))

    def put(self, x, at, vol=1.0, pan=0.0, send=0.3):
        i = (int(at * self.beat * SR) + np.arange(len(x))) % self.n
        lr = np.array([np.cos((pan + 1) * np.pi / 4), np.sin((pan + 1) * np.pi / 4)]) * vol * 1.2
        y = x[:, None] * lr
        np.add.at(self.dry, i, y)
        np.add.at(self.wet, i, y * send)

    def line(self, inst, notes, at=0, vol=1.0, pan=0.0, send=0.3, swing=0.0):
        for tok in notes.replace('|', ' ').split():
            n, d = tok.split(':')
            d = float(d)
            if n != 'r':
                hum = 1 + rng.uniform(-.08, .08)
                self.put(inst(hz(n), d * self.beat), at + rng.uniform(0, .012), vol * hum, pan, send)
            at += d
        return at

    def render(self, room=2.2, wet=.9, tone_lp=5200):
        t = np.arange(min(self.n, int(room * SR))) / SR
        f = np.fft.rfftfreq(self.n, 1 / SR)
        out = self.dry.copy()
        for c in range(2):
            ir = np.zeros(self.n)
            ir[:len(t)] = rng.normal(size=len(t)) * np.exp(-t * 6.2 / room) * np.minimum(1, t / .02)
            ir /= np.sqrt((ir ** 2).sum())
            # 원형 합성곱이라 울림도 끝에서 처음으로 자연스럽게 이어진다
            H = np.fft.rfft(ir) / (1 + (f / tone_lp) ** 4) * (1 - np.exp(-(f / 160) ** 2))
            out[:, c] += wet * np.fft.irfft(np.fft.rfft(self.wet[:, c]) * H, self.n)
        return out


CH = {
    'D': 'D3 A3 D4 F#4', 'Bm': 'B2 F#3 B3 D4', 'G': 'G2 D3 G3 B3', 'A': 'A2 E3 A3 C#4', 'F#m': 'F#2 C#3 F#3 A3', 'Em': 'E2 B2 E3 G3',
    'C': 'C3 G3 C4 E4', 'Am': 'A2 E3 A3 C4', 'F': 'F2 C3 F3 A3', 'Dm': 'D3 A3 D4 F4', 'Bb': 'Bb2 F3 Bb3 D4', 'Gm': 'G2 D3 G3 Bb3',
    'Cm': 'C3 G3 C4 Eb4', 'Ab': 'Ab2 Eb3 Ab3 C4', 'Eb': 'Eb3 Bb3 Eb4 G4', 'Fm': 'F2 C3 F3 Ab3', 'G7': 'G2 D3 F3 B3', 'A7': 'A2 E3 G3 C#4',
    'B7': 'B2 F#3 A3 D#4', 'Esus': 'E2 B2 E3 A3', 'E': 'E2 B2 E3 G#3', 'Fmaj7': 'F2 C3 E3 A3', 'Dm9': 'D3 A3 E4 F4', 'Am9': 'A2 E3 B3 C4',
}
def up(n, o=1): return n[:-1] + str(int(n[-1]) + o)
def chords(s): return [CH[c].split() for c in s.split()]


# ---------------------------------------------------------------- 곡
# '등불' 선율(라-레-미-파#)이 제목, 마을 집, 전투에서 모습을 바꿔 다시 나온다.
def title():
    T = Track(84, 16 * 3)
    for i, c in enumerate(chords('D Bm G A D F#m G A Bm F#m G D Em G A D')):
        b = i * 3
        for n in c[1:]: T.put(pad(hz(n), 3 * T.beat), b, .10, 0, .6)
        for k, n in enumerate([c[0], c[2], c[3], up(c[1]), c[3], c[2]]):
            T.put(harp(hz(n), .8), b + k * .5, .20 if k else .28, -.35 + k * .08, .4)
        T.put(bass(hz(c[0]), 2.6 * T.beat), b, .22, 0, .1)
    m = ('A4:1 D5:1 E5:1 | F#5:2 E5:1 | D5:1 B4:1 D5:1 | E5:3 | F#5:1 A5:1 F#5:1 | E5:2 C#5:1 | D5:1 E5:.5 D5:.5 B4:1 | A4:3 |'
         'B4:1 D5:1 F#5:1 | A5:2 F#5:1 | G5:1 F#5:1 E5:1 | F#5:3 | E5:1 G5:1 F#5:1 | E5:1 D5:1 B4:1 | C#5:1.5 B4:.5 C#5:1 | D5:3')
    T.line(bell, m, 0, .20, .25, .7)
    T.line(flute, m.split('A4:3 |')[1], 24, .13, .1, .6)
    return T.render(2.8)


def yard():
    T = Track(92, 64)
    for i, c in enumerate(chords('G Em C D G Bm C D Em Bm C G Am C D D')):
        b = i * 4
        for n in c[1:]: T.put(pad(hz(n), 4 * T.beat), b, .075, 0, .5)
        for k, j in enumerate([0, 2, 3, 2, 1, 2, 3, 2]):
            T.put(harp(hz(c[j] if j else up(c[0])), .6), b + k * .5, .17 if k % 4 else .22, -.4, .3)
        T.put(bass(hz(c[0]), 1.7 * T.beat), b, .26, 0, .08); T.put(bass(hz(c[1]), 1.4 * T.beat), b + 2, .18, 0, .08)
        for k in range(8): T.put(shake(.05), b + k * .5, .018 if k % 2 else .03, .5, .1)
    a = ('D5:1 G5:1.5 A5:.5 B5:1 | A5:1 G5:1 E5:2 | E5:1 G5:1 C6:1 B5:1 | A5:3 r:1 | B5:1.5 A5:.5 G5:1 D5:1 | F#5:2 D5:2 |'
         'E5:1 F#5:.5 G5:.5 A5:1 G5:1 | F#5:3 r:1 |')
    z = ('G5:1 F#5:1 E5:2 | D5:1 F#5:1 B5:2 | C6:1 B5:1 A5:1 G5:1 | B5:2 D5:2 | C5:1 E5:1 A5:1 G5:1 | E5:1 G5:1 C6:2 |'
         'A5:1.5 B5:.5 A5:1 F#5:1 | F#5:2 r:2')
    T.line(flute, a, 0, .15, .2, .45); T.line(bell, z, 32, .17, .3, .6)
    return T.render(2.0)


def forest():
    T = Track(76, 64)
    for i, c in enumerate(chords('Em Em G A Em D C Bm Am Em C D Em G A B7')):
        b = i * 4
        for n in c: T.put(pad(hz(n), 4 * T.beat), b, .095, 0, .6)
        for k, j in enumerate([0, 2, 1, 3]): T.put(harp(hz(up(c[j])), .9), b + k + (.5 if k == 3 else 0), .13, -.45 + .3 * k, .6)
        T.put(drum(80, 45, .5, .08), b, .16, 0, .4)
    T.line(flute, 'r:2 B4:1 E5:1 | F#5:1.5 G5:.5 F#5:1 E5:1 | D5:3 B4:1 | C#5:3 r:1 | E5:1 G5:1 F#5:1.5 E5:.5 | D5:2 A4:2 | G4:1 C5:1 E5:1 D5:1 | B4:3 r:1',
           0, .14, .15, .7)
    T.line(bell, 'r:1 A5:1 C6:1 B5:1 | G5:2 E5:2 | r:1 E5:1 G5:1 C6:1 | A5:3 r:1 | r:1 B5:1 G5:1 E5:1 | D5:1 G5:1 B5:2 | C#6:2 A5:1 E5:1 | D#5:2 r:2',
           32, .13, .35, .8)
    return T.render(3.2)


def cave():
    T = Track(60, 48)
    for i, c in enumerate(chords('Am9 Fmaj7 Dm9 Esus Am9 C Fmaj7 E Dm9 Am9 Fmaj7 Esus')):
        b = i * 4
        for n in c: T.put(pad(hz(n), 4.2 * T.beat), b, .13, 0, .8)
        T.put(bass(hz(c[0]) / (1 if hz(c[0]) < 90 else 2), 3.5 * T.beat), b, .20, 0, .3)
    # 물방울처럼 떨어졌다가 양쪽에서 메아리치는 소리
    drops = 'E6:1.5 B5:.5 r:2 | C6:1 A5:1 r:2 | r:1 F5:1 E5:2 | r:2 A5:1 B5:1 | C6:1.5 B5:.5 E5:2 | r:1 G5:1 E5:2 | A5:1 E6:1 C6:2 | B5:2 G#5:2 | r:1 D6:1 A5:2 | E6:2 C6:1 B5:1 | A5:1 F5:1 C6:2 | B5:3 r:1'
    for d, v, p in ((0, .15, .3), (.75, .06, -.6), (1.5, .03, .7)): T.line(bell, drops, d, v, p, 1.0)
    return T.render(4.5, 1.1)


def village():
    T = Track(116, 48 * 1)
    for i, c in enumerate(chords('F Bb F C F Dm Gm C Bb F Gm C Dm Bb C F')):
        b = i * 3
        T.put(bass(hz(c[0]), .8 * T.beat), b, .30, 0, .06)
        for k in (1, 2):
            for n in c[1:]: T.put(harp(hz(n), .3), b + k, .12, -.35, .2)
        T.put(drum(120, 60, .25, .1), b, .16, 0, .1)
        for k in (1, 2): T.put(shake(.05), b + k, .05, .4, .1)
    m = ('C5:1 F5:1 A5:1 | Bb5:1.5 A5:.5 G5:1 | A5:1 F5:1 C5:1 | E5:2 r:1 | F5:1 A5:1 C6:1 | A5:1.5 G5:.5 F5:1 | G5:1 Bb5:1 A5:1 | G5:3 |'
         'D5:1 F5:1 Bb5:1 | A5:1 C6:1 A5:1 | G5:1 A5:1 Bb5:1 | G5:1 E5:1 C5:1 | F5:1 E5:1 D5:1 | F5:1 Bb5:1 D6:1 | C6:1 Bb5:1 G5:1 | F5:2 r:1')
    T.line(reed, m, 0, .13, .2, .3); T.line(bell, m.split('G5:3 |')[1], 24, .09, .4, .4)
    return T.render(1.5, .8)


def battle(boss=False):
    T = Track(152 if boss else 138, 64)
    prog = 'Cm Cm Ab Bb Cm Fm G7 G7 Ab Bb Eb Cm Fm Ab G7 G7' if boss else 'Dm Dm Bb C Dm Gm A7 A7 Bb C F Dm Gm Bb A7 A7'
    for i, c in enumerate(chords(prog)):
        b = i * 4
        for k, j in enumerate([0, 0, 1, 0, 2, 0, 1, 2] if boss else [0, 1, 2, 1, 0, 1, 2, 3]):
            T.put(strings(hz(c[j]), .5 * T.beat), b + k * .5, .16 if k % 4 else .22, -.3, .2)
        for n in c[1:]: T.put(pad(hz(n), 4 * T.beat), b, .08, .2, .4)
        root = hz(c[0]); root = root / 2 if root > 90 else root
        for k in (0, 1.5, 3) if boss else (0, 2): T.put(bass(root, .9 * T.beat), b + k, .30, 0, .05)
        for k in (0, 1.5, 2.5) if boss else (0, 2.5): T.put(drum(130 if boss else 115, 42, .5, .35), b + k, .42 if boss else .34, 0, .18)
        for k in (1, 3): T.put(snap(), b + k, .11 if boss else .09, .1, .25)
        for k in range(8): T.put(shake(.04), b + k * .5, .045 if k % 2 else .025, .45, .05)
        if i % 8 == 7:
            for k in range(4): T.put(drum(170 - 20 * k, 60, .3, .3), b + 2 + k * .5, .28, -.4 + .25 * k, .2)
    if boss:
        m = ('G4:1.5 C5:.5 D5:1 Eb5:1 | D5:1.5 C5:.5 G4:2 | Ab4:1 C5:1 Eb5:1 Ab5:1 | G5:1.5 F5:.5 D5:2 | Eb5:1 G5:1 C6:1 G5:1 | Ab5:1.5 G5:.5 F5:1 C5:1 | B4:1 D5:1 F5:1 Ab5:1 | G5:3 r:1 |'
             'C6:1.5 Bb5:.5 Ab5:1 Eb5:1 | F5:1 Bb5:1 D6:2 | Eb6:1.5 D6:.5 Bb5:1 G5:1 | C6:2 G5:2 | Ab5:1 F5:1 C5:1 F5:1 | Eb5:1 Ab5:1 C6:2 | B5:1 G5:1 D5:1 F5:1 | G5:2 r:2')
    else:
        m = ('A4:1 D5:1 E5:1 F5:1 | E5:1.5 D5:.5 A4:2 | Bb4:1 D5:1 F5:1 G5:1 | E5:3 r:1 | F5:1 A5:1 F5:1 D5:1 | G5:1.5 F5:.5 D5:1 Bb4:1 | C#5:1 E5:1 G5:1 E5:1 | A5:3 r:1 |'
             'Bb5:1.5 A5:.5 F5:1 D5:1 | G5:1 E5:1 C5:2 | F5:1 G5:1 A5:1 C6:1 | A5:2 F5:2 | G5:1 Bb5:1 A5:1 G5:1 | F5:1 D5:1 Bb4:2 | C#5:1 E5:1 A5:1 G5:1 | E5:2 r:2')
    T.line(lead, m, 0, .17, .2, .35)
    return T.render(1.4, .7)


BGM = {'title': title, 'yard': yard, 'forest': forest, 'cave': cave, 'village': village, 'battle': battle, 'boss': lambda: battle(True)}


# ---------------------------------------------------------------- 효과음
def ts(d): return np.arange(int(d * SR)) / SR
def noise(d, lo, hi):
    n = int(d * SR)
    f = np.fft.rfftfreq(n, 1 / SR)
    x = np.fft.irfft(np.fft.rfft(rng.normal(size=n)) * np.exp(-((np.log2(np.maximum(f, 1) / np.sqrt(lo * hi)) / np.log2(hi / lo) * 2) ** 2)), n)
    return x / np.abs(x).max()
def mix(d, *parts):
    out = np.zeros(int(d * SR))
    for at, v, x in parts:
        i = int(at * SR); m = min(len(x), len(out) - i); out[i:i + m] += v * x[:m]
    return out
def sweep(f0, f1, d, decay=6):
    t = ts(d); return np.sin(2 * np.pi * np.cumsum(f0 * (f1 / f0) ** (t / d)) / SR) * np.exp(-t * decay)
def arp(notes, gap, inst=bell, v=.5): return [(i * gap, v, inst(hz(n), .3)) for i, n in enumerate(notes.split())]


def sfx():
    e = lambda x, k, a=.004: x * np.exp(-ts(len(x) / SR)[:len(x)] * k) * np.minimum(1, ts(len(x) / SR)[:len(x)] / a)
    swell = lambda x: x * np.sin(np.pi * np.linspace(0, 1, len(x))) ** 1.5
    return {
        'move': mix(.09, (0, .35, e(sweep(880, 990, .08, 40), 20))),
        'ok': mix(.22, (0, .4, e(sweep(660, 660, .2, 18), 5)), (.05, .4, e(sweep(990, 990, .17, 20), 5))),
        'back': mix(.2, (0, .4, e(sweep(620, 420, .18, 14), 5))),
        'page': mix(.25, (0, .5, swell(noise(.2, 1500, 7000)))),
        'pick': mix(.6, (0, .25, e(noise(.12, 900, 4000), 30)), *[(.04 + a, v, x) for a, v, x in arp('E5 A5', .07, harp, .6)]),
        'coin': mix(.7, *arp('B5 E6', .07, bell, .6)),
        'step': mix(.1, (0, .5, e(noise(.09, 200, 1400), 45))),
        'gate': mix(.7, (0, .5, swell(noise(.6, 300, 2200)))),
        'lamp': mix(1.6, (0, .4, e(noise(.4, 700, 4000), 9)), *arp('D5 F#5 A5 D6', .09, bell, .45)),
        'brew': mix(1.4, *[(k * .13, .4, e(sweep(260 + 60 * (k % 3), 520 + 80 * (k % 2), .11, 12), 6)) for k in range(5)], *[(.65 + a, v, x) for a, v, x in arp('A5 E6', .08, bell, .5)]),
        'burst': mix(.8, (0, .9, e(noise(.6, 80, 900), 9)), (0, .7, drum(140, 45, .5, .4))),
        'learn': mix(2.0, *arp('D5 E5 F#5 A5 D6', .1, bell, .5)),
        'up': mix(.9, *arp('G5 C6 E6', .07, harp, .6)),
        'sleep': mix(2.4, *arp('A5 F#5 D5 A4', .28, bell, .5)),
        'swing': mix(.3, (0, .6, swell(noise(.24, 500, 3000)))),
        'hit': mix(.4, (0, .8, drum(190, 70, .3, .6)), (0, .4, e(noise(.15, 900, 5000), 28))),
        'hurt': mix(.45, (0, .9, drum(150, 55, .4, .5)), (0, .35, e(noise(.2, 200, 1500), 16))),
        'block': mix(.6, (0, .5, tone(520, .35, [1, .3, .6, .2, .4], 7, stretch=.004)), (0, .4, drum(200, 90, .2, .3))),
        'miss': mix(.35, (0, .5, swell(noise(.3, 1200, 6000)))),
        'flame': mix(1.0, (0, .7, swell(noise(.5, 250, 1800))), (.28, .9, e(noise(.6, 120, 1400), 7)), (.28, .5, drum(150, 45, .5, .2))),
        'moss': mix(.9, (0, .4, e(sweep(140, 320, .5, 3), 2)), (.1, .5, e(noise(.5, 300, 1500), 8)), *[(.25 + a, v, x) for a, v, x in arp('E4 B4', .07, harp, .5)]),
        'mist': mix(1.2, (0, .6, swell(noise(1.1, 700, 5000))), (.2, .3, bell(hz('B5'), .6)), (.32, .25, bell(hz('F#6'), .6))),
        'star': mix(1.8, *arp('D6 A5 F#6 D6 A6', .07, bell, .35), (.4, .7, e(noise(.8, 200, 3000), 6)), (.4, .6, drum(170, 40, .6, .3))),
        'heal': mix(1.6, *arp('F5 A5 C6 F6', .11, bell, .4), (0, .2, swell(noise(1.0, 2000, 8000)))),
        'glass': mix(.7, (0, .4, e(noise(.3, 2500, 9000), 16)), (.02, .3, bell(hz('G6'), .3)), (.07, .25, bell(hz('C#7'), .3)), (0, .5, e(noise(.4, 200, 1200), 10))),
        'shield': mix(1.0, (0, .4, tone(392, .7, [1, .5, .3, .2], 4)), (.04, .35, tone(587, .7, [1, .4, .2], 4))),
        'charge': mix(1.2, (0, .6, swell(sweep(70, 190, 1.1, .1))), (0, .4, swell(noise(1.1, 100, 700)))),
        'spirit': mix(.7, *arp('A5 E6', .05, bell, .4), (0, .25, swell(noise(.3, 1500, 6000)))),
        'win': mix(2.6, *arp('D5 F#5 A5', .12, harp, .7), *[(.4 + a, v, x) for a, v, x in arp('D6 A5 D6', .16, bell, .5)], (.4, .25, pad(hz('D4'), 1.2)), (.4, .25, pad(hz('A4'), 1.2))),
        'lose': mix(2.6, *arp('A4 F4 D4', .35, harp, .8), (.7, .25, pad(hz('D3'), 1.2))),
        'dawn': mix(2.4, *arp('G4 D5 G5 B5', .16, harp, .6), (.3, .15, pad(hz('G4'), 1.4))),
    }


def save(path, x, rate):
    x = np.clip(x, -1, 1)
    pcm = (x * 32767).astype('<i2').tobytes()
    ch = 1 if x.ndim == 1 else 2
    subprocess.run(['ffmpeg', '-y', '-loglevel', 'error', '-f', 's16le', '-ar', str(SR), '-ac', str(ch), '-i', '-',
                    '-map_metadata', '-1', '-b:a', rate, str(path)], input=pcm, check=True)


def main():
    OUT.mkdir(parents=True, exist_ok=True)
    only = set(sys.argv[1:])
    loops = {}
    for name, make in BGM.items():
        if only and name not in only:
            continue
        x = make()
        x -= x.mean(axis=0)
        x = np.tanh(x / (np.sqrt((x ** 2).mean()) * 7.5) * 1.05)  # 크기를 비슷하게 맞추고 튀는 곳만 부드럽게 누른다
        n = int(PAD * SR)
        save(OUT / f'bgm_{name}.mp3', np.concatenate([x, x[:n]]), '112k')
        loops[name] = round(len(x) / SR, 5)
        print(name, f'{len(x) / SR:.2f}s peak {np.abs(x).max():.2f} rms {20 * np.log10(np.sqrt((x ** 2).mean())):.1f}dB')
    for name, x in sfx().items():
        if only and name not in only:
            continue
        x = x / np.abs(x).max() * .8
        k = int(.01 * SR); x[-k:] *= np.linspace(1, 0, k)
        save(OUT / f'sfx_{name}.mp3', x, '80k')
    print(json.dumps(loops))


main()
