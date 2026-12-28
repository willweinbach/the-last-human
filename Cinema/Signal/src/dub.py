"""Signal, 24 fps. Edit the takes, not a mixed recording. All offsets in seconds."""
from pathlib import Path
import subprocess, json, re, functools
import numpy as np
import soundfile as sf
import pyloudnorm as pyln
from scipy import signal, ndimage

PROD = Path(__file__).resolve().parents[1]
RAW = PROD / 'audio'
OUT = PROD.parent / 'work' / 'signal' / 'dub'
OUT.mkdir(parents=True, exist_ok=True)
EDIT = json.loads((PROD / 'edit.json').read_text())
SHOTS = {s['name']: s for s in EDIT['shots']}
TAKES = json.loads((RAW / 'takes.json').read_text())['takes']
RATE = 48000
N = RATE * EDIT['frames'] // EDIT['rate']
meter = pyln.Meter(RATE)
rng = np.random.default_rng(4107)


def cut(name, frame=1):
    s = SHOTS[name]
    return (s['start'] + frame - s['first']) / EDIT['rate']


def n(seconds):
    return int(round(seconds * RATE))


def db(gain):
    return np.power(10., np.asarray(gain) * .05)


def level(x):
    return round(20 * np.log10(max(1e-10, float(abs(x).max()))), 3)


def normalize(x, peak):
    return x * db(peak - level(x))


def filter_audio(x, low=None, high=None, order=2):
    if low:
        x = signal.sosfilt(signal.butter(order, low, 'high', fs=RATE, output='sos'), x, axis=0)
    if high:
        x = signal.sosfilt(signal.butter(order, high, 'low', fs=RATE, output='sos'), x, axis=0)
    return x.astype('float32')


def fade(x, attack=.006, release=.02):
    x = x.copy()
    for t, sl in [(attack, x), (release, x[::-1])]:
        steps = min(n(t), len(x))
        if steps:
            curve = np.sin(np.linspace(0, np.pi / 2, steps)) ** 2
            sl[:steps] *= curve[:, None] if x.ndim == 2 else curve
    return x


def stereo(x):
    if x.ndim == 1:
        return np.column_stack([x, x])
    if x.shape[1] == 1:
        return np.repeat(x, 2, axis=1)
    return x


def pan(x, position=0):
    t = np.linspace(*position, len(x)) if isinstance(position, tuple) else float(position)
    return stereo(x) * np.stack([np.sqrt(1 - t), np.sqrt(1 + t)], axis=-1)


def envelope(x, points, logarithmic=False):
    t, gains = zip(*points)
    data = np.interp(np.arange(len(x)) / RATE, t, gains).astype(np.float32)
    if logarithmic:
        data = db(data)
    return x * (data[:, None] if x.ndim == 2 else data)


def place(bus, x, at, balance=0):
    start = n(at)
    stop = min(N, start + len(x))
    if stop > max(0, start):
        bus[max(0, start):stop] += pan(x[max(0, -start):stop-start], balance)


def track():
    return np.zeros((N, 2), dtype='float32')


@functools.lru_cache(None)
def sample(name):
    x, rate = sf.read(RAW / (name + ('.wav' if name == 'score' else '.mp3')), dtype='float32')
    if rate != RATE:
        x = signal.resample_poly(x, RATE, rate, axis=0)
    return x


def tempo(x, rate):
    """Time stretch a line with its original vocal pitch. Pad past the breath."""
    if rate == 1:
        return x
    src = np.pad(x.astype('<f4'), (0, n(.13)))
    options = ['-ar', str(RATE), '-ac', '1', '-f', 'f32le']
    data = subprocess.run(['ffmpeg', '-v', 'error', *options, '-i', '-',
                           '-af', f'atempo={rate}', *options, '-'],
                          input=src.tobytes(), stdout=subprocess.PIPE, check=True).stdout
    return np.frombuffer(data, dtype='<f4')[:int(len(x)/rate)]


def resonances(x, decay, gap, gain, cutoff=5200):
    """Small early reflections, then an uncorrelated stereo tail."""
    t = np.arange(n(decay)) / RATE
    impulse = rng.normal(size=(len(t), 2))
    impulse = filter_audio(impulse, 210, cutoff)
    impulse *= (np.exp(-6.2*t/decay) * np.minimum(t * 250, 1.))[:, None]
    impulse /= np.sqrt((impulse**2).sum(axis=0))
    impulse *= .54
    for f, p, a in [(0, 0, .46), (.001, 1, .38), (.011, 1, -.23), (.017, 0, .19)]:
        impulse[n(f), p] += a
    mono = x.mean(axis=1) if x.ndim == 2 else x
    wet = signal.fftconvolve(mono[:, None], impulse, axes=0)
    result = np.zeros((len(wet) + n(gap), 2), dtype='float32')
    result[:len(x)] = stereo(x)
    result[n(gap):] += wet * db(gain)
    return result


def timestamp(t):
    ms = round(t * 1000)
    return f'00:{ms//60000:02}:{ms//1000%60:02}.{ms%1000:03}'


def active(line, x):
    name, begin, end, at, speed, target, until, caption = line
    voice = TAKES[name]['voice']
    hpf = {'june': 130, 'engineer': 72, 'ada': 85, 'atlas': 70, 'eve': 95}[voice]
    dry = filter_audio(x, hpf, 15600)
    # Taper the studio bed at the long pauses between the engineer's lines.
    if name in ('death', 'mission'):
        dry = fade(dry, .082 if name == 'death' else .013, .12)
    # Keep the close breaths, gentle compression rather than gating syllables.
    rms = np.sqrt(np.maximum(0, ndimage.uniform_filter1d(dry**2, n(.048))))
    dry *= np.maximum(rms / .071, 1.)**-.34
    dry += .115 * filter_audio(dry, 1500, 4400)
    if voice in ('eve', 'ada', 'atlas'):
        # Short, low-level opposing reflections give each electronic voice a
        # separate acoustic fingerprint while leaving the centre track dry.
        delay, echo, tail = {'eve': (.012, .12, .58), 'ada': (.0067, .11, .33),
                             'atlas': (.009, .145, .44)}[voice]
        x = stereo(dry)
        glass = filter_audio(dry, 520, 8800)
        for i in [0, 1]:
            step = n(delay * (1 + .43*i))
            x[step:, i] += echo * glass[:-step]
        x = resonances(x, tail, .022, -16 if name != 'stay' else -19)
    elif voice == 'june':
        # The line narrows as the last bars go out. Keep June intelligible.
        amount = [.26, .48, .61][int(begin > 0) + int(begin > 3)]
        narrow = filter_audio(dry, 270, 4450, 3)
        x = dry * (1 - amount) + amount * narrow
        x = resonances(x, .29, .014, -19.)
    else:
        x = resonances(dry, .23, .017, -26)
    x *= db(target - meter.integrated_loudness(x[:len(dry)]))
    # Avoid an isolated plosive setting the level of the whole print.
    ceiling = db(-5.0)
    return x / (1 + (np.abs(x)/ceiling)**6)**(1/6)


def dialogue():
    lines = json.loads((PROD / 'dialogue.json').read_text())['lines']
    credits, captions = {}, ['WEBVTT\n']
    bus = track()
    prev = 0.
    for line in lines:
        name, begin, end, at, speed, target, until, text = line
        source = TAKES[name]
        words = [w for w in source['words'] if w[1] >= begin and w[1] < end and
                 not re.search(r'[\[\]]', w[0])]
        src = sample(name)
        assert src.ndim == 1
        assert n(end) <= len(src)+n(.01)
        clip = tempo(fade(src[n(begin):n(end)], .004, .008), speed)
        x = active(line, clip)
        onset = at + (words[0][1] - begin)/speed
        start = round(max(prev, onset - .11), 3)
        assert until > start and until - start > 1.15 and onset >= prev-.01, (name, text, onset, prev)
        assert len(text.splitlines()) <= 2 and max(map(len, text.splitlines())) <= 40
        prev = until
        captions += [timestamp(start)+' --> '+timestamp(until)+'\n'+text+'\n']
        credits.setdefault(name, []).append(re.sub(r'^\[.*?\]\s*', '', text))
        place(bus, x, at)
    norm = lambda text: re.sub(r'[^a-z0-9]', '', text.lower())
    for name, spoken in credits.items():
        assert norm(' '.join(spoken)) == norm(re.sub(r'\[.*?\]', '', TAKES[name]['prompt'])), name
    (PROD / 'briefing.vtt').write_text('\n'.join(captions))
    return bus


def score():
    source = sample('score')
    assert len(source) == N
    cue = track()
    # Keep the original fragile piano note underneath June. Let her last
    # sentence die in the room. The restart lands directly on the grid cut.
    place(cue, fade(source[:n(52.96)], .002, .5), 0.)
    pulse = source[n(52.98):n(78.58)]
    length = n(78.69 - cut('grid'))
    time_factor = len(pulse) / length
    # A small varispeed within this isolated passage keeps the stereo attacks
    # and pitch relationship intact. There is silence at both boundaries.
    pulse = signal.resample_poly(pulse, 1000, round(1000*time_factor), axis=0)[:length]
    place(cue, fade(pulse, .005, .21), cut('grid')-.003)
    place(cue, fade(source[n(83.7):], .02, .42), 83.7)
    cue = envelope(cue, [(0, 14), (4, 14), (6.6, 15), (14, 14.5), (17.6, 12),
      (19.6, 5.2), (22.15, 5), (23.25, 3), (25.6, 3), (28.8, .5), (30.95, -1),
      (32, -4.6), (33.9,-6.3), (36, 6), (39.7, 15.2), (42, 12), (48, 7), (52, 1),
      (54.9, 6.5), (58, 5.7), (63, 6), (66.75, 4.5), (70, 2.8), (73, 2.55),
      (76, -.5), (77, -1.2), (78.2, -3.8), (78.66, -3), (82, -2), (83.8, 10.8),
      (84.38, 10.8), (85.75, 14), (89.9, 12)], True)
    return cue.astype(np.float32)


def write(name, data):
    print(f'{name:16} {meter.integrated_loudness(data):.1f} LUFS   {level(data):.2f} dBFS')
    sf.write(OUT / (name+'.wav'), data, RATE, subtype='PCM_24')
    if name in ('Dialogue','Foley','Ambience','Score'):
        folder=PROD/'sound'
        folder.mkdir(exist_ok=True)
        subprocess.run(['ffmpeg', '-v', 'error', '-y', '-i', OUT / (name+'.wav'),
                        '-c:a', 'flac', '-compression_level', '8', '-metadata',
                        'title=The Last Human • '+name, folder / (name+'.flac')], check=True)


def print_mix(buses):
    # A stereo-linked 5 ms lookahead only catches peaks. Store the common
    # gain in every isolated stem so the editable session sums to the print.
    full = sum(buses.values())
    level_target = -16.5
    gain = db(level_target-meter.integrated_loudness(full))
    peak = np.max(np.abs(full), axis=1)
    peak = ndimage.maximum_filter1d(peak, n(.085), origin=n(.035))
    reduction = np.minimum(db(-1.8) / np.maximum(peak*gain, .00001), 1.)
    envelope = ndimage.uniform_filter1d(reduction, n(.008))
    print(f'Headroom   {level(full):.1f} dBFS input, {20*np.log10(gain):+.1f} dB trim, '
          f'{20*np.log10(envelope.min()):.1f} dB peak control')
    for key, data in buses.items():
        data *= (gain*envelope)[:, None]
        assert level(data) <= 0
        write(key, data)
    master = sum(buses.values())
    assert level(master) < -.75
    write('Signal', master)


if __name__ == '__main__':
    import sys
    selected = set(sys.argv[1:])
    if selected:
        if 'dialogue' in selected:
            write('dialogue-test', dialogue())
        if 'score' in selected:
            write('score-test', score())
    else:
        from foley import design
        tracks = {'Dialogue': dialogue(), 'Score': score(), **design()}
        print_mix(tracks)
