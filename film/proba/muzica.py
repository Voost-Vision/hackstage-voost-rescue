"""Partitură originală și efecte, 120 BPM. Niciun fișier audio la intrare."""
import wave
import numpy as np
from cadre import BUILD, SECONDS

RATE = 48000
N = RATE*SECONDS
rng = np.random.default_rng(20261212)
main = np.zeros((N, 2))
ambience = np.zeros_like(main)
tau = 2*np.pi


def clock(length):
    return np.arange(round(length*RATE))/RATE


def pitch(key):
    return 440*2**((key-69)/12)


def ramp(t):
    x = np.clip(t, 0, 1)
    return x*x*(3-2*x)


def play(at, data, gain, pan=0, wet=.2):
    # Panoramare la putere constantă. Păstrăm centrul pentru registrul grav.
    i = round(at*RATE)
    j = min(N, i+len(data))
    angle = (pan+1)*np.pi/4
    sig = data[:j-i, None] * gain * np.column_stack((np.cos(angle), np.sin(angle)))[:j-i]
    main[i:j] += sig
    ambience[i:j] += sig*wet


def veil(at, length, keys, gain=.075):
    """Fibre cu vibrato lent. Fiecare voce are atac și acordaj proprii."""
    t = clock(length)
    for i, key in enumerate(keys):
        f = tau*pitch(key)
        env = ramp(t/(.32+.065*i))*ramp((length-t)/.83)
        for side in (-1, 1):
            drift = .16*np.sin(tau*(.32+.035*i)*t+side)
            a = f*t*(1+.0017*side) + drift + .43*i
            body = np.sin(a) + .21*np.sin(2*a+.4) + .10*np.sin(3*a+drift)
            pan = side*(.31+i*.12)
            play(at, env*body, gain*(.69-.08*i), pan, .55)


def glass(at, key, gain=.13, pan=0, length=1.65):
    """Lamă acordată, cu atac scurt și parțiale care se sting pe rând."""
    t = clock(length)
    w = tau*pitch(key)*t
    phase = w + .42*np.sin(2.003*w)*np.exp(-18*t)
    env = ramp(t/.004)*ramp((length-t)/.15)
    note = (np.sin(phase)*np.exp(-3.1*t)
            + .35*np.sin(2.01*w+.5)*np.exp(-6.9*t)
            + .23*np.sin(3.96*w)*np.exp(-12*t)
            + .14*np.sin(5.47*w)*np.exp(-36*t))
    play(at, note*env, gain, pan, .66)
    for delay, v in [(.375, .21), (.75, .083)]:
        play(at+delay, note*env, gain*v, -pan, .72)


def bass(at, key, length, gain=.21):
    t = clock(length)
    a = tau*pitch(key)*t
    env = ramp(t/.042)*ramp((length-t)/.17)*np.exp(-.69*t)
    play(at, env*(np.sin(a)+.32*np.sin(2*a)+.11*np.sin(3*a)), gain, 0, .04)


def pulse(at, gain=.37):
    t = clock(.65)
    a = tau*(50*t+3.1*(1-np.exp(-43*t)))
    body = np.sin(a)*np.exp(-10*t) + .16*np.sin(2*a)*np.exp(-31*t)
    play(at, body*ramp(t/.0018)*ramp((.65-t)/.06), gain, wet=.03)


def noise(t, width):
    x = np.cumsum(rng.standard_normal(len(t)))
    return (x - np.roll(x, width))/np.sqrt(width)


def rim(at, gain, pan, key=79):
    t = clock(.155)
    air = noise(t, 7) - noise(t, 11)*.4
    click = .62*air*np.exp(-78*t) + np.sin(tau*pitch(key)*t)*np.exp(-43*t)
    play(at, click*ramp(t/.0008)*ramp((.155-t)/.03), gain, pan, .34)


def swell(end, length, gain, direction):
    """Trecere stereo cu accent la schimbarea cadrului."""
    t = clock(length+.64)
    x = ramp(t/length)
    envelope = x**2*np.exp(-7*np.maximum(t-length, 0))*ramp((length+.64-t)/.15)
    wind = noise(t, 134)+.29*noise(t, 32)+.067*noise(t, 4)
    play(end-length, wind*envelope, gain, direction*(.88-1.76*x), .61)


def score():
    # 19 măsuri. Mi și Fa diez leagă cele două intervenții de pe telefoane.
    # (start, durată, bas, acord)
    bars = [
        (0, 4, 35, (50, 57, 61, 66)),
        (4, 2, 31, (50, 54, 59, 64)),
        (6, 2, 38, (52, 57, 62, 66)),
        (8, 2, 35, (50, 54, 61, 69)),
        (10, 2, 33, (52, 57, 61, 66)),
        (12, 2, 31, (50, 54, 59, 69)),
        (14, 2, 38, (52, 57, 62, 66)),
        (16, 1, 33, (52, 57, 61, 64)),
        (17, 4, 35, (47, 54, 61, 64)),
        (21, 2, 31, (47, 54, 62, 69)),
        (23, 2.5, 33, (52, 57, 62, 64)),
        (25.5, 3, 35, (50, 57, 61, 66)),
        (28.5, 2, 31, (50, 54, 59, 66)),
        (30.5, 2, 38, (50, 54, 61, 64)),
        (32.5, 1.5, 33, (52, 57, 61, 69)),
        (34, 4, 38, (50, 57, 64, 66)),
    ]
    for start, duration, root, chord in bars:
        rest = start == 17
        veil(start, duration+(.05 if start == 16 else .82), chord, .034 if rest else .072)
        if rest:
            continue
        pulse(start, .47 if start in (0, 12, 28.5, 34) else .34)
        bass(start+.04, root, min(2.7, duration))
        if start in (0, 34):
            continue
        for offset in (.75, 1.5, 2.25):
            if offset < duration-.18:
                pulse(start+offset, .15 if offset == .75 else .23)
                bass(start+offset, root+12, .37, .09)
        if start < 17 or 25.5 <= start < 34:
            for i in range(round(4*duration)):
                at = start+i/4
                if i%4 == 2:
                    rim(at, .055, .28, 73)
                elif i%2:
                    rim(at, .022+.01*(i%4==1), -.42, 91)
                if i%8 in (0, 3, 5, 6):
                    k = chord[(i*3//2) % 4]
                    glass(at, k, .092 if i%8 == 0 else .069, (.3 if i%2 else -.3))

    # Motivul A în stânga, răspunsul B în dreapta. După întrerupere,
    # doar motivul A primește ultima notă a frazei.
    for at, key, pan in [(0, 74, -.33), (.5, 69, .33), (1.0, 76, -.33),
                         (2.5, 66, .32), (3.25, 69, .25),
                         (4, 74, -.54), (4.5, 69, -.48), (5, 76, -.46),
                         (6.75, 73, -.31), (7.5, 69, -.17),
                         (8, 71, .53), (8.5, 66, .50), (9, 73, .45),
                         (10.75, 69, .31), (11.5, 73, .17),
                         (12.5, 74, -.72), (13, 76, -.37), (13.5, 78, 0),
                         (14.5, 81, .58), (15.25, 76, .23), (16, 73, 0),
                         (21.5, 59, -.35), (22, 66, -.28), (23.75, 64, .23),
                         (24.5, 69, .37), (25.5, 73, .67),
                         (26, 78, .68), (27, 76, .02), (28, 74, -.62),
                         (28.5, 74, -.54), (29, 69, -.48), (29.5, 76, -.46),
                         (30.5, 78, -.40), (31.75, 69, -.12), (32.5, 73, 0),
                         (34, 62, 0), (34.17, 69, .33), (34.34, 76, -.33),
                         (35, 78, -.25)]:
        glass(at+.012, key, .135, pan, 2.1)

    for at, d, g, side in [(4, .82, .041, 1), (8, .83, .038, -1), (12, 1.1, .06, -1),
                           (16.88, .53, .038, 1), (21, .53, .029, 1),
                           (25.5, 1.17, .055, -1), (28.5, .82, .053, 1),
                           (34, 1.22, .051, -1)]:
        swell(at, d, g, side)
    # Întrerupere, așteptare și un clic la consolă. Efecte de montaj.
    for at, key, side in [(17, 75, -.25), (17.053, 62, .18), (21.32, 83, -.23),
                          (21.377, 79, .13), (25.53, 78, .42)]:
        rim(at, .154, side, key)
    for at in (18, 19, 20):
        rim(at, .042, -.21, 71)
        pulse(at, .109)


def room():
    # Reflexii timpurii și reverberație sintetică de 1,8 s.
    t = clock(1.8)
    for side in (0, 1):
        impulse = noise(t, 18)*np.exp(-3.3*t)*ramp(t/.047)
        impulse *= .66/np.sqrt(np.dot(impulse, impulse))
        for delay, gain in [(.039, .19), (.071, .14), (.118, .11), (.181, .09)]:
            impulse[round(RATE*(delay+side*.009))] += gain
        length = 1 << (len(t)+N-1).bit_length()
        dry = .57*ambience[:, side]+.43*ambience[:, 1-side]
        wet = np.fft.irfft(np.fft.rfft(dry, length)*np.fft.rfft(impulse, length), length)
        main[:, side] += wet[:N]


def export():
    score()
    room()
    t = clock(SECONDS)
    main[:] *= (ramp(t/.005)*ramp((SECONDS-t)/1.8))[:, None]
    out = np.tanh(main*1.12)
    out *= .69 / np.max(np.abs(out))
    print('Mix stereo RMS', np.round(20*np.log10(np.sqrt(np.mean(out*out, axis=0))), 2))
    with wave.open(str(BUILD/'fibre.wav'), 'wb') as dest:
        dest.setnchannels(2)
        dest.setsampwidth(2)
        dest.setframerate(RATE)
        dest.writeframes(np.rint(32767*out).astype('<i2').tobytes())


if __name__ == '__main__':
    export()
