# South approach

The exterior spans frames 1–120 inclusive, at 24 fps. Each frame uses Cycles, AgX and a 36 mm sensor. The camera tracks 12.75 m past the south gate on a 28.5 mm lens. The delivery frame is 4096 × 2160, with a protected 20∶9 centre crop. The active lens and the study cameras all have depth of field disabled. Camera motion blur is off for the delivery pass. The optional comparison shutter covers 0.438 frames. Real camera translation, rotor motion, wind, water, rain and flashers still advance on every frame.

Run the following commands from `Cinema`. The production Python environment is the one supplied with the film.

## Check the scene

```sh
PYTHONPATH=src ../Intro/production/blender/bin/python -m outside.verify --certify
```

This assembles the production scene and checks camera motion, gate clearance, framing, weather and fan rotation across 120 frames. It rejects unassigned surfaces, visible lettering geometry and material graphs with fewer than two distinct linked images. It checks each image against the native dimensions and SHA-256 recorded in `design/native/verified.json`. It checks that each fitted face has finite coordinates, an in-bounds image footprint and nonzero area. The report is written to `work/outside/verified.json`. The uniform air volume has no surface. The moving exhaust volumes have their own image inputs.

## Actual lens clearance

```sh
PYTHONPATH=src ../Intro/production/blender/bin/python -m outside.clearance
```

This evaluates the nearby meshes and wire curves at their built thickness. `work/outside/clearance.json` contains the nearest surface, point and near-plane margin for each frame. A further allowance covers travel between frames and during the shutter. This three-dimensional check is distinct from the horizontal post-centre check in the scene verifier.

## CPU proof

```sh
PYTHONPATH=src ../Intro/production/blender/bin/python -m outside --dci --width 864 --samples 12 --threads 2 --folder work/outside/proof 1 72 120
```

Use `--study gate --study camera --study pad` with one frame for close inspection. Other study angles are listed in `inspection.py`. A study replaces the production lens in that run.

## Production handoff

```python
from pathlib import Path
import outside
import stage

scene = outside.build(gpu=True)
path = Path("work/outside/masters")
path.mkdir(parents=True, exist_ok=True)
stage.render(1, path / "0001.png")
```

The library builds once. Subsequent calls to `stage.render` reuse the scene. The CLI supports inclusive ranges such as `1:120` or `1:120:6`. It defaults to a small widescreen CPU proof. For a full DCI frame pass `--dci --width 4096 --samples 768 --gpu`. For the 4800 × 2160 alternate pass `--width 4800 --samples 768 --gpu` or call `outside.build(4800, aspect=20/9, gpu=True)`. The standalone quality preset uses adaptive sampling with 32 minimum samples, 768 maximum and a 0.015 threshold. Output is 16-bit RGB PNG. Denoising uses CPU, accurate prefiltering, albedo and normal guides. The render includes no overlay or visible location signage. The main film driver in `src/approach.py` can override the standalone sampling, denoising and border settings. It uses the same builder.

All source images come from the production GPT Image 2.6 library. The builder prefers installed 4K images in `output/imagegen`. During a migration it can use a native replacement with the same name in `output/negative-4k`. Only working controls use fitted markings. The scene restores the shared material library and statistics function after assembly.

## Controls

- `--density` sets the uniform atmospheric density. The default is 0.0045.
- `--rain` scales the population of the moving 3D droplets. Zero suppresses these and the small showers directly below practical lights.
- `--squall` sets the camera-ray contribution from the practical lights on those moving droplets. The default is 0.24.
- `--waves` sets the density of animated capillary rings over the photographed water mask. The default is 1.
- `--steam` controls image-driven, moving cooling exhaust. The default is 0.32.
- `--ev` adjusts AgX exposure in stops. The default is 0.
- `--raw` disables the denoiser. `--motion` enables the alternate shutter. `--no-motion` retains the sharp production setting.

## Motion review

For a silent viewing copy, render to numbered 16-bit PNG files. Use an even pixel width and height. This utility checks the dimensions, frame count, display luma and cadence. It rejects duplicate or missing frames and will not overwrite an existing movie.

```sh
../Intro/production/blender/bin/python src/outside/sequence.py work/outside/frames --movie looks/outside/approach.mp4
```

## Construction review

Use `--study` for a static close inspection camera. Options include `cab`, `rim`, `truck`, `repair`, `pouch`, `seal`, `plant`, `lock`, `threshold`, `pad`, `keyboard`, `gauges` and `fan`. Production framing is unchanged when the option is omitted.

The reference dossier is in `design/references/outside.md`. No external product photographs or manufacturer meshes are shipped in the scene.
