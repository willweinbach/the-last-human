# Rescue photography

The opening follows a single ambulance carrying the fleet number 07. Its second
appearance is the empty station, with the same number on the jamb. The rescue
lights, work lamps, traffic and rain are all part of the 3D scenes. Sound, the
release grade and the final matte belong to the master edit.

| Take | Negative | Camera and action |
| --- | --- | --- |
| `run-wide` | 100 frames | A 35 mm tracking camera starts near the road. The ambulance gains on the camera and overtakes traffic at dawn. |
| `run-close` | 72 frames | A low 31 mm rig falls behind the fender. The two running shots share a clock for the truck, wheels, wipers, lights and traffic. |
| `bay` | 84 frames | A 36 mm dolly retreats through the open door into the rain. The ambulance stays parked with the cab and warning lights off. |

The camera records 4096 × 2160 at 24 fps in AgX. The middle 1844 lines are the
composed area. PNGs are 16-bit RGB with no bars, burned titles or sound.

## Render

Use Blender 5.3 with Cycles from the repository root. Metal is selected only
by `--gpu`. The command below reads the current ranges in
`Cinema/Signal/edit.json` and renders one take at a time.

```bash
for shot in run-wide run-close bay; do
    env -u CPU blender -b -t 2 --factory-startup --python-exit-code 1 \
        -P Cinema/Signal/src/rescue/rush.py -- "$shot" --cut --gpu --samples 12 || break
done
```

Remove `--cut` for all handles. `--first` and `--last` limit a range.
`--frames 5 24 100` selects individual frames. Omit `--gpu` for CPU Cycles.

Final frames go to `Cinema/work/signal/<take>/0001.png` and following numbers.
Each file is staged separately and checked before replacement. A restart skips
already complete frames. Use `--force` after changing the camera, lighting or
sampling to replace existing frames.

## Review

This quick stage check leaves the final sequences alone.

```bash
blender -b -t 2 --factory-startup --python-exit-code 1 \
    -P Cinema/Signal/src/rescue/rush.py -- run-wide \
    --test --tag Look --width 1024 --samples 6 --frames 5 43 100
```

A test goes to `Cinema/work/signal/.rescue/<take><tag>-0005.png`. Add `--save`
to retain an editable Blender scene there with the material images packed.
`--studio` provides a plain turntable for checking the ambulance.
`--check` tests the vehicle animation and key framing marks over the entire
shot, then exits without tracing any frames.

For a low-resolution motion test, use FFmpeg and Python 3 from the same root.

```bash
bash Cinema/Signal/src/rescue/previz.sh Camera 640 4
```

The review script checks the current edit ranges and writes a silent contact
sheet and MP4 under `Cinema/work/signal/.rescue/`. Add `--full` as a fourth
argument to include handles. Check the final negative with
`python3 Cinema/Signal/src/rescue/rescue_edit.py`. Pass `--preview` to make
the same review files from the full-resolution negatives.

## Sources

- `rescue_vehicle.py` builds the cutaway, insulated module, cab, running gear,
  warning banks and lettering in meters. +X is the driver's side and travel is
  along −Y at 17.85 m/s.
- `boulevard.py`, `elevated.py` and `traffic.py` build the city and moving traffic.
- `depot.py` builds the firehouse, clock, work areas, door gear and gutter runoff.
- `weather.py` adds the dawn sky, atmospheric depth, lens response and moving
  water. The wheel spray uses initial velocity and gravity for each throw.
- `unit.py` shares the camera, shaders and fabrication helpers. It imports
  `Cinema/src/stage.py` and `Cinema/src/outside/fabricate.py`.
- The material cache in `output/imagegen/` supplies asphalt, roadPools, rain,
  fleetTopcoat, rubber, highwayPaint, concrete, rainCrete and floorWear as PNGs.
  These supply surface detail. The scene builds procedural material substitutes
  when the local cache is missing. The release look uses the full cache and the
  system DIN and Arial fonts on macOS.

