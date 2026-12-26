"""Opt into a full-width Cycles tile on a separately ledgered camera run.

The ordinary units and their existing digests stay unchanged. Importing
the unit after configuring its device lets its own scene setup, preflight,
blend export, interruption handling and atomic writes run normally.
"""
from pathlib import Path
import os
import sys

def run(kind, args, tile):
    if tile != 4096 or kind not in ('room', 'exterior'):
        raise ValueError('Only full-frame DCI tiles on room/exterior units')
    import stage
    original = stage.device

    def select_device():
        original()
        scene = stage.s
        scene.cycles.tile_size = tile
        if scene.cycles.tile_size != tile:
            raise ValueError('Cycles refused the requested tile size')
        print('Camera tile', tile, flush=True)

    # This process renders one setup only. Both units call device before
    # exporting the stage and before the first frame. No preferences persist.
    stage.device = select_device
    try:
        if kind == 'room':
            import unit
            if unit.device is not select_device:
                raise RuntimeError('Unit was imported before its device was selected')
            unit.take(args[0], [int(i) for i in args[1:]])
        else:
            import approach
            if approach.outside.stage.device is not select_device:
                raise RuntimeError('Outside unit has a different device')
            approach.take([int(i) for i in args], Path('work/master/approach'))
    finally:
        stage.device = original

if __name__ == '__main__':
    run(sys.argv[1], sys.argv[2:], int(os.environ['TILE']))
