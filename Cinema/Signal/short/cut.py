"""Conform the short opening. All trims are in 24 fps frames, out exclusive."""
from pathlib import Path
import json

HERE = Path(__file__).resolve().parent
SIGNAL = HERE.parent
SOURCE = json.loads((SIGNAL / 'edit.json').read_text())
RATE = SOURCE['rate']
LENGTH = 1800
# Remove whole lines or pauses on the isolated dialogue bus.
LIFTS = [(78, 156), (218, 266), (318, 372), (662, 670), (751, 757),
         (992, 1032), (1078, 1126), (2082, 2160)]

# Record frame, camera roll, zero-based offset inside the original edit.
# Reserve ten frames from each first look for the three cuts at the switch.
PICTURE = [
    (0, 'run-wide', 0), (78, 'run-close', 0),
    (85, 'ada-birth', 0), (124, 'voice-coil', 3),
    (146, 'atlas-birth', 0), (192, 'eve-birth', 0),
    (254, 'memory', 0), (300, 'voice-coil', 37),
    (322, 'memory', 49), (337, 'ada-birth', 40),
    (351, 'ada-plan', 0), (423, 'atlas-plan', 0), (487, 'eve-plan', 0),
    (565, 'tower', 0), (673, 'june-floor', 0), (769, 'june-call', 47),
    (819, 'intercept', 0), (889, 'run-wide', 83),
    (902, 'bay', 42), (955, 'june-empty', 42), (1019, 'black', 0),
    (1039, 'grid', 0), (1111, 'skyline', 0), (1181, 'hospital', 0),
    (1237, 'room', 0), (1313, 'proof', 0), (1373, 'radio', 0),
    (1446, 'code', 0), (1520, 'switch', 0),
    (1578, 'ada-birth', 54), (1588, 'atlas-birth', 46), (1598, 'eve-birth', 62),
    (1608, 'eve-final', 0), (1734, 'title', 0), (1794, 'black', 0)
]


def picture():
    rolls = {s['name']: s for s in SOURCE['shots']}
    shots = []
    for (start, name, offset), (end, *_) in zip(PICTURE, PICTURE[1:]+[(LENGTH,)]):
        duration = end - start
        assert duration > 0 and offset >= 0
        shot = dict(start=start, name=name, count=duration)
        if name != 'black':
            camera = rolls[name]
            locked = name in ('bay', 'june-empty')
            assert offset + (1 if locked else duration) <= camera['count']
            shot.update(first=camera['first'] + offset, grade=camera['grade'])
            if locked:
                shot.update(lighting=True)
        shots.append(shot)
    return shots


def stamp(timecode):
    hours, minutes, seconds = map(float, timecode.split(':'))
    frame = (3600*hours + 60*minutes + seconds)*RATE
    frame -= sum(max(0, min(frame, b)-a) for a, b in LIFTS)
    seconds, ms = divmod(round(frame * 1000/RATE), 1000)
    return f'00:{seconds//60:02}:{seconds%60:02}.{ms:03}'


def captions():
    text = (SIGNAL / 'briefing.vtt').read_text().strip().split('\n\n')
    result = [text[0]]
    for i, cue in enumerate(text[1:], 1):
        if i in (2, 4, 6, 15, 17):
            continue
        times, words = cue.split('\n', 1)
        start, end = map(stamp, times.split(' --> '))
        if i == 18:
            words = '[Engineer] ' + words
        assert start < end and max(map(len, words.splitlines())) <= 40
        result.append(f'{start} --> {end}\n{words}')
    assert len(result) == 28
    return '\n\n'.join(result)+'\n'


if __name__ == '__main__':
    assert RATE == 24 and SOURCE['frames'] - sum(b-a for a, b in LIFTS) == LENGTH
    doc = dict(edition='dispatch', rate=RATE, frames=LENGTH, width=4096, height=2160, safe=1844,
               shots=picture(), dialogueLifts=LIFTS)
    (HERE / 'edit.json').write_text(json.dumps(doc, indent=2)+'\n')
    (HERE / 'dispatch.vtt').write_text(captions())
