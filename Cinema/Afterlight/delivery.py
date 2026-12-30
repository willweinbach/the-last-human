"""Local export names must remain distinct on case-insensitive volumes."""
from dataclasses import dataclass
from unicodedata import normalize

TITLES = {'first-call': 'First Call', 'daybreak': 'Daybreak', 'blackout': 'Blackout'}


@dataclass(frozen=True)
class Prints:
    master: str
    screen: str
    game: str
    hd: str
    vtt: str
    report: str


def files(film):
    title = TITLES[film]
    names = Prints(title+'.mov', title+'.mp4', film+'-game.mp4', film+'-hd.mp4',
                   film+'.vtt', film+'.json')
    keys = [normalize('NFD', name).casefold() for name in vars(names).values()]
    if len(keys) != len(set(keys)):
        raise ValueError('Conflicting export paths for '+title)
    return names


def runtime(film):
    local = files(film)
    return {film+'.mp4': local.game, film+'-hd.mp4': local.hd, film+'.vtt': local.vtt}
