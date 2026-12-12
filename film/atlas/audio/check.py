"""Probe pe fișierul PCM livrat, independente de generator."""

import argparse
import wave

import numpy as np


RATE = 48_000


def check(condition, message):
    if not condition:
        raise SystemExit(message)


def verify(path):
    with wave.open(path, "rb") as wav:
        check(wav.getparams()[:5] == (2, 2, RATE, 30 * RATE, "NONE"),
              "Se așteaptă 30 s de PCM16 stereo la 48 kHz.")
        data = wav.readframes(30 * RATE)
    check(len(data) == 30 * RATE * 4, "Fișier trunchiat.")
    audio = np.frombuffer(data, dtype="<i2").reshape(-1, 2) / 32768
    peak = np.max(np.abs(audio))
    check(0 < peak < .9, "Lipsește semnalul sau rezerva de nivel.")
    check(not audio[0].any() and not audio[-1440:].any(), "Capete nenule.")

    def section(start, length):
        i = round(start * RATE)
        return audio[i:i + round(length * RATE)]

    # Măsurăm fundamentala fiecărei lovituri timp de 120 ms pe ambele canale.
    t = np.arange(round(.12 * RATE)) / RATE
    window = np.hanning(len(t))

    def amplitude(at, note):
        hz = 440 * 2 ** ((note - 69) / 12)
        reference = window * np.exp(2j * np.pi * hz * t)
        return 2 * np.abs(reference @ section(at, .12)) / window.sum()

    def pair(at, notes, side):
        for offset, note in zip((0, .1875), notes):
            amp = amplitude(at + offset, note)
            if amp[side] < .1 or amp[side] <= amp[1 - side]:
                return False
        return True

    for at in (3.5, 16.5, 23.5):
        check(pair(at, (66, 69), 0), f"Lipsește perechea A la {at} s.")
    for at in (4.5, 18):
        check(pair(at, (64, 66), 1), f"Lipsește perechea B la {at} s.")
    for at in np.arange(23.5, 27.5, .025):
        check(not pair(at, (64, 66), 1), f"Pereche B neașteptată la {at:.3f} s.")
    before = np.max(np.abs(section(21.45, .05)))
    check(np.max(np.abs(section(21.5, .01))) > 10 * before, "Gest absent la 21,5 s.")
    for offset, note in zip((0, .1875, .625, 1), (66, 69, 76, 74)):
        check(amplitude(27.5 + offset, note).min() > .1, "Motiv final incomplet.")

    rms = 10 * np.log10(np.mean(audio**2))
    mono = 10 * np.log10(np.mean(audio.mean(axis=1)**2))
    print(f"{len(audio)} cadre · PCM16 stereo · {RATE} Hz · {len(audio)/RATE:.3f} s")
    print(f"Vârf {20*np.log10(peak):.2f} dBFS · RMS {rms:.2f} dBFS · mono {mono:.2f} dBFS")


if __name__ == "__main__":
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("wav")
    verify(parser.parse_args().wav)
