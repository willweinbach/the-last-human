# Hospital district

These three shots share one coordinate system. The camera moves through a physical city past the cell towers, then down a street toward the hospital and up the front of the emergency ward. The hospital remains lit when the cell network fails.

All three takes are 24 fps. Each source frame is a 4096 × 2160 RGB PNG with 16 bits per channel. The editor adds the matte outside rows 158 through 2001. The numbering starts at 0001.

| Take | Frames | Movement and sound cues |
| --- | ---: | --- |
| tower | 108 | The closest meter loses its bars between frames 20 and 30. The three relays drop on frames 32, 69 and 94 as the lens moves up and right. The hospital appears between the last two masts. |
| skyline | 92 | Fly forward between two towers. Follow the arterial traffic to the hospital and its helipad. |
| hospital | 72 | Track across the red EMERGENCY sign through frame 36. Crane up to the green bedside monitor by frame 58. |

## Render

From this folder on the production Mac with Apple Clang, Homebrew libpng and the game’s Node dependencies available, run

```sh
./render.sh
node verify.mjs
```

The renderer uses two CPU threads and does not allocate a GPU device. Each frame samples the 3D scene four times per pixel before the lens and atmosphere pass. A revision recorded in the work directory prevents accidental mixing of different source versions or quality settings. Frames appear at their final paths only once written completely.

Use a separate destination for fast camera checks. For example, render the first, middle and last frames at one quarter of the master width with one ray per pixel.

```sh
export CITY_OUTPUT="$PWD/../../../work/signal/exterior-proofs" CITY_WIDTH=1024 CITY_SAMPLES_ROOT=1
for shot in tower skyline hospital
do
  case "$shot" in
    tower) count=108 ;;
    skyline) count=92 ;;
    hospital) count=72 ;;
  esac
  for n in 1 $((count / 2)) "$count"
  do
    ./render.sh "$shot" "$n" "$n"
  done
done
node verify.mjs --anchors
unset CITY_OUTPUT CITY_WIDTH CITY_SAMPLES_ROOT
```

## Source

- `city.h` sets camera positions, ramps, focus distances, street layout, buildings, and traffic.
- `mast.h` and `plate.h` build the antennas, service labels, cables, hardware, status lights, and outage sequence.
- `clinic.h` builds the ward, physical channel lettering, equipment, curtains, and helipad.
- `lens.h` supplies the camera, ray intersections, geometry and spatial index.
- `light.h` shades the glass, wet metal, windows, ward lighting, moving monitor traces, and haze.
- `weather.h` projects the rain from two camera poses over each exposure and integrates the depth-dependent aperture.
- `shoot.cpp` samples the scene, applies the optical response and writes the 16-bit source frames.
