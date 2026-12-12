"""Atlas · partitură și sinteză stereo pentru filmul de 30 de secunde."""

import argparse
import wave
from math import cos, pi, sin, tau
from pathlib import Path

import numpy as np


RATE = 48_000
FRAMES = 30 * RATE


def clock(seconds):
    return np.arange(round(seconds * RATE)) / RATE


def frequency(note):
    return 440 * 2 ** ((note - 69) / 12)


def rise(x):
    return .5 - .5 * np.cos(pi * np.clip(x, 0, 1))


class Mix:
    def __init__(self):
        self.rng = np.random.default_rng(2735)
        self.stereo = np.zeros((FRAMES, 2))
        self.room = np.zeros(FRAMES)

    def place(self, at, sound, pan=0, send=0):
        start = round(at * RATE)
        part = slice(start, start + len(sound))
        sound = sound[:len(self.stereo[part])]
        angle = (1 + pan) * pi / 4
        self.stereo[part, 0] += sound * cos(angle)
        self.stereo[part, 1] += sound * sin(angle)
        if send:
            self.room[part] += send * sound

    def air(self, size, width, spread=5):
        # Două neteziri ale aceluiași zgomot izolează o bandă de frecvențe.
        noise = self.rng.standard_normal(size)

        def smooth(n):
            window = np.hanning(n)
            return np.convolve(noise, window / window.sum(), mode="same")

        return (smooth(width) - smooth(width * spread)) * width**.5

    def tap(self, at, level, pan, width=9):
        t = clock(.065)
        hit = self.air(len(t), width) * np.exp(-118 * t)
        hit += .55 * np.sin(tau * 1170 * t) * np.exp(-280 * t)
        self.place(at, level * hit * rise(t / .0008), pan, .32)

    def porcelain(self, at, note, level, pan, length=1.6):
        # Coada acordată rămâne după ce se sting modurile scurte ale marginii.
        t = clock(length)
        x = tau * frequency(note) * t
        u = t / length
        tone = np.sin(x + .24 * np.exp(-38 * t) * np.sin(2.01 * x))
        tone = (.86 * tone + .14 * np.sin(1.003 * x)) * np.exp(-4.1 * u)
        for ratio, gain, decay in ((2.006, .35, 7), (2.68, .21, 12),
                                   (4.17, .17, 16), (6.41, .12, 21),
                                   (8.08, .08, 25), (10.65, .065, 31)):
            tone += gain * np.sin(ratio * x) * np.exp(-decay * u)
        tone *= rise(t / .002) * rise((length - t) / .055)
        self.place(at, level * tone, pan, .9)
        self.tap(at, level * .12, pan, 8)

    def pluck(self, at, note, level, pan, length=.53):
        t = clock(length)
        x = tau * frequency(note) * t
        tone = np.sin(x + (.17 + 1.05 * np.exp(-27 * t)) * np.sin(x))
        tone += .14 * np.sin(5.01 * x) * np.exp(-24 * t)
        env = rise(t / .006) * np.exp(-5 * t / length) * rise((length - t) / .04)
        self.place(at, level * env * tone, pan, .55)

    def chord(self, at, end, notes, level):
        # Perechi ușor dezacordate, pe laturi opuse ale câmpului stereo.
        t = clock(end - at + .45)
        env = rise(t / .43) * rise((end + .45 - at - t) / .62)
        for i, note in enumerate(notes):
            for side in (-1, 1):
                phase = self.rng.uniform(0, tau)
                vib = .33 * np.sin(phase + tau * (.29 + .06 * i) * t)
                x = tau * frequency(note) * (1 + side * .0017) * t + vib + phase
                tone = np.sin(x + (.4 + .31 * env) * np.sin(x))
                self.place(at, level * env * tone, .59 * side + .14 * (-1)**i, .38)

    def bass(self, at, note, length, level):
        t = clock(length)
        x = tau * frequency(note) * t + .34 * (1 - np.exp(-42 * t))
        octave = (.35 + .25 * np.exp(-18 * t)) * np.sin(2 * x)
        tone = .80 * np.sin(x) + octave + .18 * np.sin(3 * x)
        env = rise(t / .012) * np.exp(-1.85 * t / length) * rise((length - t) / .15)
        self.place(at, level * env * tone)

    def beat(self, at, level):
        t = clock(.29)
        x = tau * (56 * t + 1.95 * (1 - np.exp(-49 * t)))
        self.place(at, level * rise(t / .002) * np.exp(-19 * t) * np.sin(x))

    def lift(self, end, note, length, pan):
        t = clock(length)
        env = rise(t / length)**3 * rise((length - t) / .055)
        tone = np.sin(tau * frequency(note) * t) + .25 * self.air(len(t), 11)
        self.place(end - length, .073 * env * tone, pan, .95)

    def reflections(self):
        # Convoluție pe blocuri cu un răspuns difuz propriu fiecărui canal.
        block = 65_536
        t = np.arange(block) / RATE
        decay = rise(t / .065) * np.exp(-4.6 * t) * rise((t[-1] - t) / .064)
        for channel in range(2):
            ir = self.air(block, 12, 10) * decay
            ir *= .23 / np.sqrt(12 * np.sum(decay**2))
            for left, right, gain in ((.019, .023, .068), (.034, .032, -.051),
                                      (.052, .055, .033)):
                delay = left if channel == 0 else right
                ir[round(delay * RATE)] += gain
            response = np.fft.rfft(ir, 2 * block)
            for start in range(0, FRAMES, block):
                part = np.fft.rfft(self.room[start:start + block], 2 * block)
                wet = np.fft.irfft(part * response)
                dest = self.stereo[start:start + 2 * block, channel]
                dest += wet[:len(dest)]

    def write(self, path):
        self.reflections()
        mix = self.stereo
        mix *= 1.55
        np.tanh(mix, out=mix)
        peak = max(mix.max(), -mix.min())
        mix *= 32767 * 10**(-1.8 / 20) / peak
        # Dither triunghiular înainte de rotunjire. Ultimele 30 ms rămân mute.
        for start in range(0, FRAMES, RATE):
            part = mix[start:start + RATE]
            part += self.rng.random(part.shape) - self.rng.random(part.shape)
        head = clock(.001)
        mix[:len(head)] *= rise(head / .001)[:, None]
        tail = clock(.65)
        mix[-len(tail):] *= rise((.62 - tail) / .62)[:, None]
        path.parent.mkdir(parents=True, exist_ok=True)
        with wave.open(str(path), "wb") as output:
            output.setparams((2, 2, RATE, FRAMES, "NONE", "NONE"))
            for start in range(0, FRAMES, RATE):
                block = mix[start:start + RATE]
                output.writeframesraw(np.rint(block).astype("<i2").tobytes())


def harmony(m):
    # Secunde de film, apoi numere de note (69 = La 440 Hz).
    for at, end, notes, level in (
        (0, 3.5, (50, 57, 64, 66), .047),
        (3.5, 7, (47, 54, 57, 62), .031),
        (7, 10, (50, 57, 59, 66), .046),
        (10, 11.5, (50, 57, 62, 64), .039),
        (11.5, 13, (47, 54, 62, 69), .043),
        (13, 14.5, (52, 57, 62, 66), .044),
        (14.5, 16, (52, 57, 61, 71), .048),
        (16, 17.5, (50, 57, 61, 64), .047),
        (17.5, 19.5, (50, 55, 59, 62), .042),
        (19.5, 20.95, (52, 59, 62, 66), .029),
        (21.5, 23.5, (52, 57, 62, 71), .034),
        (23.5, 25.5, (50, 57, 59, 66), .052),
        (25.5, 27.1, (52, 57, 61, 66), .048),
        (27.5, 29.45, (50, 57, 59, 64, 66), .045),
    ):
        m.chord(at, end, notes, level)

    for at, root, length, level in (
        (0, 38, 2, .30), (2, 33, .92, .17), (3.5, 35, 2.3, .21),
        (5.75, 35, .86, .13), (7, 31, 1.52, .33), (8.75, 38, .82, .22),
        (10, 30, 1.35, .32), (11.5, 35, 1.35, .30), (13, 33, 1.15, .32),
        (14.25, 40, .52, .19), (15, 33, .81, .26), (16, 38, 1.37, .30),
        (17.5, 31, 1.65, .29), (19.5, 40, 1.43, .18), (21.5, 33, 1.58, .24),
        (23.5, 31, 1.34, .35), (24.875, 38, .5, .21), (25.5, 33, 1.64, .30),
        (27.5, 38, 2.33, .35),
    ):
        m.bass(at, root, length, level)


def pulse(m):
    # Puls în jumătăți de timp. Accentele ușoare intră puțin după grilă.
    for at in (0, 7, 8, 8.75, 10, 11.5, 12.5, 13, 14, 15, 16, 17.5,
               19.5, 21.5, 23.5, 24.875, 25.5, 27.5):
        m.beat(at, .12 if at in (8, 12.5, 19.5, 21.5) else .21)
    for at in (2, 5.75, 7, 8, 9, 10, 11, 12, 13, 14, 15, 16, 17.5, 23.5, 24.5, 25.5):
        m.tap(at + .263, .021, -.33, 6)
        m.tap(at + .51, .032, .23, 14)
        m.tap(at + .772, .024, .39, 5)
    for end, note, length, pan in (
        (3.5, 57, .62, -.16), (7, 62, 1.27, .17), (10, 69, .69, -.25),
        (13, 64, .6, .25), (16, 69, 1, .14), (19.5, 59, .66, 0),
        (23.5, 57, 1.12, -.28), (27.5, 64, .83, 0),
    ):
        m.lift(end, note, length, pan)


def signature(m, at, level, pan=0, notes=(66, 69, 76, 74)):
    # Fa♯ – La – Mi – Re. Atacul moale dublează porțelanul cu o octavă mai jos.
    for note, delay, strength, length in zip(notes, (0, .1875, .625, 1),
                                            (.94, .72, .87, 1), (.8, 1, .81, 1.82)):
        m.porcelain(at + delay, note, level * strength, pan, length)
        m.pluck(at + delay + .009, note - 12, level * .41 * strength, pan, length)


def melody(m):
    signature(m, .25, .31)
    m.porcelain(2.25, 69, .16, .15)
    m.porcelain(2.64, 64, .12, -.09)

    # A și B rămân distincte și în mono, prin înălțime.
    for at, reply, notes, pan in ((3.5, 16.5, (66, 69), -.37), (4.5, 18, (64, 66), .37)):
        for delay, note in zip((0, .1875), notes):
            m.porcelain(at + delay, note, .215, pan, .76)
            m.porcelain(reply + delay, note, .261, pan, 1.21)

    m.pluck(5.75, 57, .14, .08, 1.1)
    m.pluck(6.375, 62, .13, 0)
    signature(m, 7, .30)
    m.porcelain(8.75, 71, .18, -.12)
    m.porcelain(9.25, 69, .15, .09)

    # Două arpegii BLE spre releu și o frază continuă spre dispecerat.
    for at, pan, notes in ((10, -.45, (54, 62, 69, 76)), (11.5, .45, (59, 66, 71, 74))):
        for i, delay in enumerate((0, .25, .625, .875)):
            m.pluck(at + delay, notes[i], .21, pan * (1 - i / 3))
        m.porcelain(at + .875, notes[-1], .18, 0, .93)
    for i, note in enumerate((57, 64, 66, 69, 62, 66, 61, 64, 69, 73, 71, 64)):
        m.pluck(13 + i * .25, note, .132 if i % 2 == 0 else .085, -.15 + i * .045)
    signature(m, 13, .26, .12, (69, 71, 78, 76))
    m.porcelain(14.75, 73, .177, .18, .95)
    m.porcelain(15.375, 71, .163, .22, .88)

    # Întoarcerea spre cele două telefoane, înaintea fiecărei perechi de note.
    m.porcelain(16, 74, .235, -.08)
    m.pluck(16.25, 69, .128, -.21)
    m.porcelain(17.5, 71, .221, .08)
    m.pluck(17.75, 67, .128, .21)

    # Pauză, apoi cursa scurtă a butonului. Răspunsul melodic vine abia la A.
    m.pluck(19.5, 59, .19, 0, 1.22)
    m.pluck(20.25, 64, .13, 0, 1.12)
    m.tap(21.5, .122, 0, 17)
    m.tap(21.532, .061, .07, 8)
    m.pluck(21.5, 52, .23, 0, 1.31)
    m.pluck(22.25, 57, .125, -.08)
    m.pluck(22.875, 64, .146, -.18)
    signature(m, 23.5, .32, -.34)
    m.porcelain(25.25, 71, .19, -.19)
    m.porcelain(25.6875, 69, .18, -.14)
    m.porcelain(26.125, 66, .16, -.09)

    signature(m, 27.5, .335)
    m.porcelain(28.511, 86, .074, .1, 1.47)


if __name__ == "__main__":
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("output", type=Path, help="fișier WAV, stereo PCM16 la 48 kHz")
    destination = parser.parse_args().output
    score = Mix()
    harmony(score)
    pulse(score)
    melody(score)
    score.write(destination)
