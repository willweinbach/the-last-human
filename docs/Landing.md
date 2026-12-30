# The Last Human landing page

The public site opens on the game's **Begin Shift** screen. This rooftop page stays available at `/landing.html`.

Open [localhost:5173](http://localhost:5173/). The preview binds to loopback. **Play** goes to `/index.html` on the same server. The usual game launcher still goes straight to the game. Both entry points ship in the Vite build.

To restart the compiled preview, run this in the project directory. Run `npm run build` first on a fresh checkout or after changing any source files.

```sh
npm start -- --landing --port 5173
```

For development, stop the preview with Control-C and run `npm run landing` on the same port. To keep both running, use `npm run landing -- --port 0` and open the address it prints. Refresh the landing page manually to see changes. This keeps a development socket reconnect from reloading the scene.

Both commands use the [game's radio settings](../server/README.md). Look for **Live radio ready** at startup. In-game radio can send audio, dialogue and game context to OpenAI and incur charges. For local text dialogue only, run `npm start -- --landing --offline` or `npm run landing -- --offline`. The landing page itself plays local media.

Vite refuses to serve source files from any folder under `.local`. In a worktree stored there, build first and use `npm start -- --landing`.

## Experience

The opening view shows the title and **Play** over the animated rooftop.

1. **Rooftop.** The key art, taken apart and stood up at real distances. The pointer shifts the view and parts the rain. A click or tap on the sky calls lightning.
2. **Flight.** Scrolling, swiping or the arrow beside Play moves the camera past the two faces, up to the operator and through the dispatch ring.
3. **The machines.** Eve, Atlas and Ada each have a red vote light. Selecting one changes the vote. Two changed votes turn Play white.

- **Play** is a plain link to `/index.html` in the first HTML. It works before the script loads and without JavaScript. An unmodified click adds a 400 ms rush, handed over by a timer. Enter also starts the game when nothing has focus.
- **Sound** is off until pressed, and no audio downloads before then. With sound on, selecting a machine plays its line with a caption.
- **Motion** swaps the scene for the still painting. The page starts that way with reduced motion, and falls back to it without WebGL or after a lost context.
- Lightning strikes are at least 1.6 seconds apart to limit red flashes.

## How the scene works

[stage.ts](../src/landing/stage.ts) draws textured layers with WebGL2 and no 3D library. Positions come from the painting's own perspective, so the opening view lines up with the still image beneath it. [shaders.ts](../src/landing/shaders.ts) adds moving clouds, lightning, rain, reflections and the glitch. [main.ts](../src/landing/main.ts) reads the native scroll position and runs the controls. Rendering stops in a hidden tab. The resolution steps down if a device can't keep up.

| File | Source |
| --- | --- |
| `horizon*.webp` | The still page in three shapes. |
| `roof.webp` | `horizon.webp` with the faces and operator removed. Prompt below. |
| `face-*.webp`, `person.webp` | Cut from `horizon.webp`. |
| `head-*.webp`, `operator.webp` | Trimmed from the portraits in `public/interface`. |
| `ring.webp` | `dispatch.webp`, compressed for this page. |
| `kestrel.mp3`, `tune.mp3`, `ada.mp3`, `atlas.mp3`, `stay.mp3` | Signal score, radio cue and dialogue. |

The gameplay clips, trailer and story images remain in the source folder. The landing page no longer loads them.

After changing the art, regenerate the individual layers with the following command.

```sh
uv run --with opencv-python-headless --with pillow python tools/landing/layers.py
```

## Verification

Run `npm run build` first. The check starts its own offline server and tests desktop, phone, short landscape, reduced motion, no JavaScript, no WebGL, missing artwork, interrupted audio and a lost context. It never records a microphone or starts a hosted radio turn. Screenshots go to `.local/landing-review`.

```sh
node tools/landing/verify.mjs
ENGINE=webkit node tools/landing/verify.mjs
```

## Source media

Only run the following when source media changes. They use FFmpeg, the local 3D level and the Signal production files on this Mac. Run the capture before cutting the trailer. It verifies the WebGL drawing buffer and keeps the lossless camera frames in `.local/landing-review/frames`. The trailer uses these frames directly. Set `LANDING_WORK` to use another scratch directory and `LANDING_ART` to stage the output away from the site.

The offline scout can render at 7680 × 4320 with `--supersample`. It reduces each frame to UHD once with a Lanczos filter so the cables, lettering and metal grilles stay clear in motion. This leaves the game’s drawing buffer unchanged. Omit the option to render directly at 3840 × 2160.

The dispatch shot also uses Ada's [original monitor frames](../Cinema/Signal/README.md#native-camera-pass) in `Cinema/work/signal-native/ada`. Set `LANDING_PORTRAITS` to the parent of `ada` if you keep those frames elsewhere. The scout advances the full 2624 × 1476 crop one frame at a time. The game renderer applies perspective, glass and illumination. Use `TAKE=negotiate FRAME=105` with `--check` to inspect an individual frame.

```sh
node tools/landing/capture.mjs --supersample --check  # Contact frames under .local/landing-review/lenses
node tools/landing/capture.mjs --supersample          # Re-render the four clips and posters
node tools/landing/trailer.mjs --native  # Cut the graded camera frames, mix and captions
node tools/landing/audio.mjs             # Mix the score and voices and sample the radio waveforms
```

For final delivery, `--native` verifies the original film cameras with [the native finishing pass](../Cinema/Signal/README.md#native-camera-pass). It grades only the frames used by the trailer, writes approximately 24 GB of scratch RGB, then removes that scratch data after encoding. Both the gallery shots and the opening footage reach the trailer encoder before any lossy video compression.

For a timing preview without camera files, omit `--native`. This uses the local `public/film/briefing.mp4`. Set `SIGNAL_FILM` to preview an alternate 2,160-frame Signal print with the same edit.

## Artwork prompts

All four images used the built-in ImageGen tool. The portrait and square compositions use the original wide image as the reference. The dispatch scene is a separate generation. The prompts describe the requested composition. Actual dimensions of the saved WebP files are listed here.

### [src/landing/art/horizon.webp](../src/landing/art/horizon.webp) · 1672 × 941

```text
Ultra-wide 16:9 landscape 4K theatrical key art. This is an original, breathtaking AAA cinematic science fiction game poster BACKGROUND PAINTING, full bleed with NO typography whatsoever. A nightmarish fragile human versus enormous machines. Low angle. In the middle distance at the very bottom CENTER a single small full-body human operator with her back to the camera stands on the wet brutally industrial rooftop of a city, staring up into an overwhelming incandescent carmine red sky. She wears a dark utility jacket, dark cargo pants, boots, tied-back dark hair blowing slightly, her silhouette outlined by scarlet behind her. She is isolated, TINY but sharp and iconic, about 19 percent of the height, head at 64% down the frame and feet at 83%, NOT center height. Reflections of crimson lights in puddles lead the eye, dark rubble, stray cables at the very bottom. Clusters of architectural concrete rooftops and distant monolithic futuristic tower blocks dotted with pinpricks of red warning lights fade into glowing red mist at the low horizon beside her.
The single striking design idea: TWO COLOSSAL hyper-real synthetic humanoid robot heads in perfectly opposed PROFILE rise out of that city and fill the leftmost and rightmost quarters, cropped dramatically by the outer edges like cinematic framing elements, facing inward and slightly down toward the tiny woman. Left hand android has a sleek feminine glossy polished obsidian metal face, very smooth mannequin, realistic human nose lips and closed mouth, the eye an eerie tiny glowing RED point of light. Right hand android is masculine, intersected with thin horizontal mechanical segments and digital shards peeling off his temple. Both are made of black gunmetal with barely visible fine scratches, industrial optic mechanisms in temples, elegant articulated seams; a few thin black fiber optic cables and dark debris disintegrate around them into the storm. Deep black shadows and smoky silver-blue metallic highlights on the outside of their heads, fierce thin RED rim light against the scarlet storm. No bodies. They must be distinct, handsome, intimidating, tasteful and intricately mechanical, not identical. Their faces and lips clearly read in profile. KEEP THE MIDDLE 50% WIDTH FREE of faces, noses, buildings or anything except luminous deep crimson, black and charcoal rolling clouds in the top half, vibrating scarlet red mist at the horizon. Controlled negative space for type that I will add later. Near-black top edge. Pure saturated signal red lighting, deep black and cool graphite, restrained neutral steely whites for contrast. No orange tones. Photographed 35mm, extraordinarily rich painterly photoreal detail, premium dramatic film compositing, deep atmospheric scale, wisps of fog, fine airborne sparks, rain in the air, tasteful analog grain. Power, tension, dark beauty. NO letters, no title, NO text, no graphical overlays, no logos, no border, no watermark. Just the spectacular scene.
```

### [src/landing/art/horizon-portrait.webp](../src/landing/art/horizon-portrait.webp) · 941 × 1672

```text
Adapt this exact original cinematic key art for a mobile game poster, vertical 9:16 portrait orientation. Keep the same two huge robot faces, rain, colors, woman and city skyline with dystopian red mist. Recompose for a tall poster: expand the dramatic near-black blood-red cloud sky above them to occupy the top 45 percent, leaving the top completely open, richly atmospheric crimson dark negative space. The opposing robotic faces should look at each other from the left and right edges at about 59% of the image height, both eyes clearly visible and in frame, each head about 32% of canvas width. At bottom center, the small woman standing on the rooftop still occupies about 16% of the canvas height. Full body shown, her head at 69% down, feet at 85%. Dark wet concrete with red reflections in the bottom 15 percent. Preserve the cinematic tactile details, the scarlet backlight outlining each figure, graphic intensity of the original, realism and deep blacks. No title, NO text, no graphics, no logo. Full bleed portrait image.
```

### [src/landing/art/horizon-square.webp](../src/landing/art/horizon-square.webp) · 1254 × 1254

```text
Make a SQUARE 1:1 version of this exact cinematic science fiction game key art for tablet and square screens. Retain the same two opposing intricate black android faces, fierce glowing eyes, red city skyline, sky and rain and the single silhouetted full-body operator woman in bottom center. Only change framing/composition to a square: extend the dark crimson storm cloud area above the scene to make the top 28% of the image empty dramatic near-black blood-red skies. Put the two heads on the far left and far right, staring at each other, each no more than 27% of total frame width, cropped by the left and right sides. Their eyes are at 44% height. Keep the middle 46% clear and negative red space above the woman's head as this is where game title lettering will overlay later. The woman's head should be at 68% down from top of the frame and feet at 86%. She remains small but sharp. Ground is in the lowest 14% of the frame, red reflections in wet puddles, powerful dramatic red backlight. Keep the same impeccably detailed photographic realism, cinematic tone, rich texture, moody dark crimson-black color grading. No titles, no letters, NO typography, no logos. Just the stunning full-bleed scene in a square.
```

### [src/landing/art/dispatch.webp](../src/landing/art/dispatch.webp) · 1672 × 941

```text
Ultra wide 16:9, full bleed environment art for a premium cinematic first-person science fiction thriller game. A sweeping establishing shot of an abandoned emergency dispatch facility during a storm at 2 a.m., set inside a cavernous concrete and black steel machine hall. Looking through a dark, vast CIRCULAR opening at its center. A huge almost complete ring of thin, segmented red neon maintenance lights on the inner edge of a massive weathered circular aperture of industrial metal, surrounded by the very detailed construction of the structure. This centered ring perfectly frames a near-black softly misty empty space of great depth, no light in there whatsoever, NO detail inside, a big disk of dramatic stillness, diameter about 76 percent of the height of the frame. This is where typography will overlay later. Keep all the rest of detail to the sides. A few neat rows of empty chairs in front of dispatch desks with scattered radio gear, red LEDs, cables, cold desaturated grey CRT monitors tilted inwards, high random piles of server racks and exposed conduits on the FAR left and FAR right only, completely uninhabited and miniature relative to the ring. Dark steel rafters and cable trays hung overhead. On far right, through towering steel grid windows we glimpse the cold glimmering glass skyline of a rainy night city through mist. White light shafts slant across machines near the edges only. Wet polished concrete floor with deep black and red reflections in the foreground. Dark moody cinematic lighting. Smoky steel blue greys and deep blacks with glowing signal red and white equipment lights. Incredible photographic realism, intricate, painterly, tactile, ominous and beautiful, AAA game promotional art, exquisite cinematic matte painting. Vivid but deeply shadowed and restrained. No characters, no people. No title, NO text, NO logos, NO borders, NO watermark, no icons or graphic elements.
```

### [src/landing/art/roof.webp](../src/landing/art/roof.webp) · 2560 × 1440

Edited from `horizon.webp`. Generated at 1672 × 941 and resampled.

> Use the supplied horizon.webp as the edit target. Deliver a clean cinematic environment plate for the same game, 16:9, highest available detail, ideally 2560×1440. Remove BOTH giant android heads entirely, all their cables and fragments in the sky, and the single standing human at center including the person's shadow and reflection. Restore the underlying scene where they used to be. Preserve the composition exactly, the framing and camera height, smoky deep crimson storm with an almost black upper edge, fine slanting rain, strong glowing red horizon, distant industrial skyline low on the left and right with the valley of red mist at center, horizontal railing behind the person's former feet, wet rooftop with pooling reflections, foreground pipes and ground rubble. Keep the skyline base at about 84 percent of the height, the top of the tallest background towers at about 64 percent. Preserve the look of the original artwork and its contrast, scale, texture and color grading. Seamlessly extend the red-black cloudscape across both upper corners. This is an empty rooftop scene with clear open sky across the whole width. No figures, people, faces, robots, eyes, logos, letters, text, UI or additional objects.
