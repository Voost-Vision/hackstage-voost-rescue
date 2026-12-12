"""Afterglow — partitura de 22 de măsuri a filmului Voost Rescue Mesh."""

import argparse
import os
from pathlib import Path
import wave

# Keep concurrent renders friendly to the other film jobs.
if hasattr(os, "nice"):
    os.nice(max(0, 15 - os.nice(0)))
for backend in ("OMP", "OPENBLAS", "MKL", "BLIS", "NUMEXPR"):
    os.environ[backend + "_NUM_THREADS"] = "1"

import numpy as np

RATE = 48_000
BEAT = 60 / 120
BAR = 4 * BEAT
FRAMES = int(22 * BAR * RATE)
TAU = np.pi * 2


def times(seconds):
    return np.arange(round(seconds * RATE)) / RATE


def hz(note):
    return 440 * 2 ** ((note - 69) / 12)


def ramp(x):
    return np.sin(np.clip(x, 0, 1) * (np.pi / 2)) ** 2


def window(t, attack, release):
    return ramp(t / attack) * ramp((t[-1] - t) / release)


class Mix:
    def __init__(self):
        self.rng = np.random.default_rng(20261212)
        self.lr = np.zeros((2, FRAMES), dtype=np.float32)
        self.send = np.zeros(FRAMES, dtype=np.float32)

    def put(self, at, sound, pan=0, wet=0):
        """Pan can be a single position or a trajectory sampled at audio rate."""
        start = round(at * RATE)
        end = min(start + len(sound), FRAMES)
        n = end - start
        self.lr[0, start:end] += (sound * np.sqrt(1 - pan))[:n]
        self.lr[1, start:end] += (sound * np.sqrt(1 + pan))[:n]
        self.send[start:end] += wet * sound[:n]

    def noise(self, t, low, high):
        # Shape a fresh noise spectrum. Pad the FFT to a power of two.
        n = 1 << (len(t) - 1).bit_length()
        f = np.fft.rfftfreq(n, 1 / RATE)
        z = self.rng.standard_normal((2, len(f)))
        band = f**2 / (f**2 + low**2) / (1 + (f / high)**4)
        x = np.fft.irfft((z[0] + 1j * z[1]) * band)[:len(t)]
        return x / x.std()

    def space(self):
        # Stereo convolution with a synthetic room. Shorter decay above 3 kHz.
        t = times(2)
        block = 131072
        for channel in self.lr:
            ir = (self.noise(t, 320, 2900) * np.exp(-3.55 * t)
                  + self.noise(t, 1900, 9600) * np.exp(-8 * t) * .66)
            ir *= ramp((t - .021) / .062)
            ir /= np.linalg.norm(ir)
            for ms, gain in ((29, .32), (51, -.21), (83, .16)):
                ir[ms * RATE // 1000 + self.rng.integers(340)] += gain
            kernel = np.fft.rfft(ir, 2 * block)
            for start in range(0, FRAMES, block):
                dry = np.fft.rfft(self.send[start:start + block], 2 * block)
                tail = np.fft.irfft(dry * kernel)
                n = min(len(tail), FRAMES - start)
                channel[start:start + n] += tail[:n]

    def duck(self, at, amount, hold, release, attack=.018):
        start = max(0, round((at - attack) * RATE))
        end = round((at + hold + release) * RATE)
        t = np.arange(start, end) / RATE - at
        self.lr[:, start:end] *= 1 - amount * ramp(1 + t / attack) * ramp(1 - (t - hold) / release)


# Bass note, then the open voicing above it. The two suspended bars postpone A major.
F_SHARP = (30, 45, 52, 56, 61, 66)
D = (38, 50, 54, 57, 61, 64)
A = (33, 52, 57, 59, 61, 64)
B_MINOR = (35, 50, 54, 57, 61, 66)
E_SUS = (28, 47, 54, 57, 59, 64)
E = (28, 47, 54, 56, 59, 64)
# Chord, intensity, colour, bass level, syncopation. Each row lasts two seconds.
SCORE = (
    (F_SHARP, 1, 1, 1, True),       # 0 · stage
    (D, 1, 1, 1, True),
    (A, 1, 1, 1, True),
    (E, .75, .4, .79, True),        # 6 · descent
    (F_SHARP, .53, .1, .61, False),
    (F_SHARP, .44, .03, .32, False),  # 10 · waiting
    (B_MINOR, .5, .05, .34, False),
    (D, .63, .22, .45, False),      # 14 · a second phone
    (E_SUS, .77, .49, .7, True),
    (F_SHARP, .92, .8, .91, True),  # 18 · light
    (D, .99, .88, .95, True),
    (A, .86, .68, .92, True),
    (B_MINOR, .58, .26, .69, True),  # 24 · dispatch
    (E_SUS, .71, .38, .68, True),
    (F_SHARP, .63, .12, .51, False),  # 28 · receipt
    (D, .68, .34, .6, False),
    (B_MINOR, .56, .26, .6, True),  # 32 · one case
    (E, .48, .08, .45, False),
    (A, .92, .47, .58, False),      # 36 · acceptance
    (D, 1.13, .78, .87, True),
    (E, 1.25, 1.12, 1, True),       # 40 · title
    (A, 1.3, .92, 1, False),
)


def strings(m, at, notes, level, length, attack, colour):
    t = times(length + .38)
    env = level * window(t, attack, .49)
    for i, note in enumerate(notes):
        for side in (-1, 1):
            drift = m.rng.uniform(0, TAU)
            phase = TAU * hz(note) * (1 + side * (.0025 + i * .00053)) * t
            phase += drift + .28 * np.sin(3.9 * t + drift)
            bloom = (.73 + .24 * np.sin(2.2 * t + drift)) * colour
            tone = np.sin(phase) + .36 * np.sin(2 * phase)
            for k in range(3, 10):
                tone += bloom * (1.3 / k) * np.sin(k * phase)
            m.put(at, env * tone, side * (.51 + i * .084), .28)


def bass(m, at, root, duration, level):
    t = times(duration)
    p = TAU * (hz(root) * t + .04 * (1 - np.exp(-t * 64)))
    growl = np.sin(3 * p) + .64 * np.sin(5 * p) + .32 * np.sin(8 * p)
    sub = np.sin(p) + .38 * np.sin(2 * p) + (.16 + .26 * np.exp(-t * 15)) * growl
    m.put(at, level * window(t, .008, .065) * np.tanh(1.42 * sub) * np.exp(-.55 * t))


def key(m, at, note, level, decay, pan=0, bright=1, wet=.29):
    """Struck, slightly inharmonic keys. The mallet disappears before the body."""
    t = times(decay * 5)
    p = TAU * hz(note) * t
    strike = bright * np.exp(-5 * t / decay)
    tone = np.sin(p + 1.17 * strike * np.sin(2.008 * p))
    tone += .32 * np.sin(2.002 * p) * np.exp(-1.3 * t / decay)
    tone += strike * (.25 * np.sin(4.09 * p) + .14 * np.sin(6.18 * p))
    m.put(at, level * tone * window(t, .003, .061) * np.exp(-t / decay), pan, wet)


# The upward leap lands on the third attack, then the melody folds back down.
FLIGHT = ((0, 66, .32), (.375, 73, .33), (.75, 76, .54), (1.375, 71, .21),
          (1.625, 69, .16), (1.875, 66, .5))
ANSWER = ((.5, 69, .21), (.875, 73, .31), (1.25, 76, .34), (1.75, 78, .44),
          (2.375, 76, .3), (2.75, 73, .56), (3.5, 71, .18), (3.75, 69, .24))


def theme(m, at, melody, level):
    for offset, note, length in melody:
        t = times(length + .14)
        p = TAU * (hz(note) * t - .16 * (1 - np.exp(-t * 83)))
        p += .14 * np.sin(TAU * 5.2 * t) * ramp(t / .23)
        env = level * window(t, .006, .17) * (.49 + .51 * np.exp(-5.4 * t))
        key(m, at + offset, note, level * .46, .113, bright=.88)
        for side in (-1, 1):
            a = p * (1 + side * .0031)
            tone = np.sin(a) + .38 * np.sin(2 * a) + .21 * np.sin(3 * a)
            tone += np.exp(-6 * t) * sum(np.sin(k * a) / k for k in range(4, 12))
            s = env * tone * .53
            m.put(at + offset, s, side * .62, .29)
            m.put(at + offset + .375, s * .215, side * .87, .21)
            m.put(at + offset + .75, s * .105, -side * .89)


def harmony(m):
    for bar, (chord, level, colour, sub, moving) in enumerate(SCORE):
        at = BAR * bar
        length = {8: 1.08, 26: 1.48, 34: 1.11, 42: 1.41}.get(at, BAR)
        attack = .048 if moving or at == 42 else .49
        strings(m, at, chord[1:], .034 * level, length, attack, colour)
        if moving:
            for i, offset in enumerate((0, .375, .75, 1, 1.375, 1.75)):
                if offset < length:
                    bass(m, at + offset, chord[0] + (12 if i == 5 else 0),
                         .36 if i in (0, 1, 3, 4) else .24, .249 * sub)
        else:
            bass(m, at, chord[0], length, sub * .29)
    theme(m, 0, FLIGHT, .183)
    theme(m, 2, ANSWER, .167)
    theme(m, 40, FLIGHT[:-1] + ((1.75, 68, .23), (2, 69, .69)), .194)

    # The festival recedes, breaks into gated fragments, then drops out.
    for i, note in enumerate((68, 71, 76, 73, 71, 68, 66, 64)):
        key(m, 6 + i * .375, note, .135 - i * .009, .19, -.35, .39)
    for i in range(4):
        key(m, 8.86 + .152 * i, 73, .093 - i * .018, .046, .38, .12, .06)

    # A quiet question, an answer over to the right, and a return to the theme.
    for at, note, pan, gain in (
        (10.56, 54, -.36, .144), (11.375, 61, -.24, .123), (12.125, 64, -.21, .11),
        (13.25, 59, -.35, .078), (14, 66, .68, .154), (14.375, 73, .53, .124),
        (14.75, 76, .49, .095), (15.375, 71, .5, .092), (15.875, 69, .38, .107),
        (16.5, 71, .21, .105), (16.875, 76, .08, .084), (17.25, 78, -.21, .093),
        (29, 61, -.13, .116), (29.375, 66, .14, .104), (29.75, 68, .25, .099),
        (30.375, 69, .08, .118), (31, 64, -.23, .097), (31.5, 61, .1, .085),
        (37, 64, -.18, .133), (37.375, 69, .2, .135), (37.75, 71, .28, .112),
        (38.125, 73, .15, .12), (38.75, 76, -.11, .13), (39.375, 78, -.25, .12),
    ):
        key(m, at, note, gain, .39, pan, .4, .52)

    for bar in (0, 1, 2, 8, 9, 10, 11, 12, 13, 16, 19, 20):
        desk = bar in (12, 13, 16)
        for i, degree in enumerate((2, 3, 4, 5, 3, 2, 5, 4)):
            if (bar == 13 and i >= 6) or (bar == 16 and i == 7):
                break
            pan = (.5 if i % 2 else -.5) * (.42 if desk else 1)
            note = SCORE[bar][0][degree] + (12 if i in (2, 3, 6) else 0)
            key(m, BAR * bar + i * .25, note, .127 if desk else .067,
                .081 if desk else .115, pan, .93 if desk else .56, .14 if desk else .34)

    for i, note in enumerate((57, 64, 69, 73, 83)):
        key(m, 42 + i * .059, note, .14 - .016 * i, .43, -.38 + i * .19, .41)


def kick(m, at, level):
    t = times(.44)
    phase = TAU * (47 * t + 2.73 * (1 - np.exp(-t * 34)) + .61 * (1 - np.exp(-t * 232)))
    body = np.tanh(1.65 * np.sin(phase)) + .2 * m.noise(t, 1200, 4700) * np.exp(-420 * t)
    m.put(at, level * .63 * body * window(t, .0008, .096) * np.exp(-6.9 * t))


def rhythm(m):
    for start, count, level in ((0, 12, 1), (6, 4, .63), (8, 2, .36), (16, 4, .54),
                                (18, 12, .84), (24, 7, .66), (32, 4, .56),
                                (38, 4, .76), (40, 4, 1), (42, 1, 1.04)):
        for i in range(count):
            at = start + i * BEAT
            m.duck(at, level * .66, .024, .226)
            kick(m, at, level)
            if start in (6, 8, 42):
                continue
            if (i % 2 and start in (0, 18, 38, 40)) or (start in (16, 24) and i % 4 == 2):
                t = times(.32)
                slap = sum(np.exp(-72 * np.abs(t - x)) for x in (.012, .024, .037))
                s = m.noise(t, 930, 6400) * (.57 * slap + np.exp(-t * 12) * .54)
                m.put(at, .104 * level * s * window(t, .002, .046), .08, .3)
            for off, pan, vel in ((.139, -.42, .42), (.25, .27, 1), (.391, -.2, .33)):
                if vel < 1 and (start in (16, 24, 32) or i % 3 == 2):
                    continue
                t = times(.21)
                metal = m.noise(t, 5800, 12900)
                s = window(t, .0014, .031) * metal * np.exp(-t * (21 if vel == 1 else 67))
                m.put(at + off, .051 * vel * level * s, pan, .13)
    for at in (11, 12, 13, 14, 15, 29, 30, 31):
        kick(m, at, .23 if at < 14 else .32)


def sweep(m, at, length, level, start, end):
    t = times(length)
    u = t / length
    pan = start + (end - start) * ramp(u)
    low = m.noise(t, 160, 890)
    air = m.noise(t, 1900, 9600)
    s = window(t, length * .92, .078) * (.8 * low + (.12 + .49 * u**4) * air)
    m.put(at, level * s, pan, .18)


def ribbon(m, at, duration, left, right, notes):
    """A rising spray of grains for each arc. Their endpoints coincide at the relay."""
    t = times(duration)
    u = t / duration
    height = np.sin(np.pi * u)
    pan = left + (right - left) * ramp(u)
    s = m.noise(t, 550, 2100) * .026 + m.noise(t, 3600, 10400) * .031 * height
    m.put(at, s * window(t, .14, .09), pan, .12)
    for i, note in enumerate(notes):
        pos = left + (right - left) * ramp(i / len(notes))
        on = at + i * .125
        key(m, on, note, .149 if i % 3 == 0 else .081, .133, pos, .83, .21)
        key(m, on + .054, note + 12, .028, .055, pos, .36, .12)
    sweep(m, at + duration - .78, .78, .081, right - .3, right)
    key(m, at + duration, notes[-1] - 12, .215, .28, right, 1, .32)


def motion(m):
    for cue in ((4.7, 1.42, .076, .68, -.3), (6.14, 2.26, .046, -.58, .34),
                (9.48, .52, .035, .22, -.53), (13.19, .81, .049, -.29, .68),
                (16.15, 1.85, .082, .28, -.9), (23.31, .69, .062, .94, 0),
                (26.49, 1.19, .044, -.36, .23), (31.46, .54, .045, .54, -.1),
                (34.15, .91, .044, .24, -.35), (37.87, 2.13, .091, -.5, .47),
                (41.25, .75, .058, .52, 0)):
        sweep(m, *cue)
    ribbon(m, 18, 2, -.96, .02,
           (66, 69, 73, 76, 78, 81, 85, 88, 85, 81, 78, 76, 73, 69, 73, 78))
    ribbon(m, 20, 3, .02, .96,
           (66, 69, 73, 76, 78, 81, 85, 88, 90, 88, 85, 81,
            78, 81, 85, 88, 85, 83, 81, 76, 73, 71, 73, 76))

    # Wide downbeat wash with a centred, short sub drop.
    for at, level in ((0, .86), (6, .54), (10, .38), (18, .81), (24, .69),
                      (32, .41), (36.53, .42), (40, .9), (42, 1)):
        t = times(1.48)
        env = window(t, .007, .42)
        for side in (-.81, .81):
            air = m.noise(t, 2200, 10700) * np.exp(-3.41 * t)
            m.put(at, level * .056 * env * air, side, .27)
        drop = np.sin(TAU * (34 * t + 6.5 * (1 - np.exp(-4.3 * t))))
        m.put(at, level * .205 * env * np.exp(-4.1 * t) * drop)


def touch(m, at, pan, level):
    t = times(.14)
    s = (np.sin(TAU * 184 * t) + .43 * np.sin(TAU * 352 * t)) * np.exp(-t * 44)
    s += .94 * m.noise(t, 1300, 6600) * np.exp(-t * 227)
    m.put(at, level * s * window(t, .0011, .03), pan)


def foreground(m):
    # The first phone is on the left. No send, echo or second voice on the right.
    phone = -1
    touch(m, 10, -.45, .246)
    touch(m, 34, .05, .204)
    touch(m, 34.038, .05, .089)
    touch(m, 28, phone, .092)
    key(m, 28, 76, .203, .098, phone, .85, 0)
    key(m, 28.148, 83, .178, .142, phone, .69, 0)
    touch(m, 36, phone, .081)
    for dt, note, level in ((0, 64, .163), (.078, 69, .153), (.163, 73, .122)):
        key(m, 36 + dt, note, level, .285, phone, .29, 0)


def render():
    mix = Mix()
    harmony(mix)
    rhythm(mix)
    motion(mix)
    mix.space()
    for cue in ((9.41, .83, .54, .47, .24), (27.93, .71, .47, .62, .31),
                (33.95, .63, .21, .53, .17), (35.67, .78, .65, .71, .4)):
        mix.duck(*cue)
    foreground(mix)

    # Gentle saturation, peak headroom, triangular dither and a silent end.
    y = np.tanh(mix.lr * 1.07)
    y *= 10 ** (-2.35 / 20) / np.max(np.abs(y))
    y *= 32767
    for channel in y:
        channel += mix.rng.random(FRAMES) - mix.rng.random(FRAMES)
    stop = FRAMES - round(.03 * RATE)
    y[:, :stop] *= window(np.arange(stop) / RATE, .003, .61)
    y[:, stop:] = 0
    return np.rint(y.T).astype("<i2")


if __name__ == "__main__":
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("output", type=Path)
    path = parser.parse_args().output
    path.parent.mkdir(parents=True, exist_ok=True)
    pcm = render()
    with wave.open(str(path), "wb") as file:
        file.setparams((2, 2, RATE, FRAMES, "NONE", "not compressed"))
        file.writeframes(pcm.tobytes())
