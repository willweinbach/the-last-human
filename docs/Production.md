# Production record

All dates are UTC. The name, premise and ten-minute constraint came from the player brief. The workspace contains the contest brief in `12-days-of-astra.md` and reading notes in `mechanics.md`. This log documents the production decisions.

## December 25, 2026 · Pilot and first build

- Adapted the proposed three-agent negotiation into Incident 041, a 90-second Blender opening. Created the facility, digital twin, emergency switch, moving cameras and three animated signal sculptures with Blender 5.3.1. Composited in Metal. Cut and mixed a score and in-room server ambience generated with Sound. Spoken performances by OpenAI GPT-Live-1.2, with Ash as the engineer, Marin as Ada, Cedar as Atlas and Shimmer as Eve. The film is a dramatization. No recording of a player was used.
- Exported a 1080p H.264 master and a 720p streaming copy with permanent on-screen English dialogue. Retained the source Blender scene, camera, procedural geometry, compositing and mix scripts. The web copy is 2,160 frames at 24 fps and exactly 90 seconds. Source passes include half-rate camera passes with in-between motion frames and full-rate agent passes.
- Began the interactive production pass at 22:24. Planned the physical spaces and emotional rules in [Direction](../design/Direction.md). Began generating images of real materials and front-on equipment textures with GPT-Image-2.6 Sunburst. Asset prompts are in the design directory. The OpenAI credential stays on the local server.

## December 26, 2026 · Facility and second film

### Shared construction

The browser and Blender import the same family of interior meshes with matching scale, surface coordinates and actuator pivots. The first five interior shots to finish retain their original takes. The other interior shots use the latest assembly listed in the [camera record](../Cinema/README.md). The [object index](../design/references/README.md) traces physical construction and image assignments by room. The revised set has no wayfinding signs. Readouts, printed evidence and markings on controls belong to the incident.

In assembly `c570fecea4877ebb`, the mesh contains 10,257,286 physical triangles and 15,552 backdrop triangles. The set has 117 moving parts, 422 collision volumes, seven connected rooms and 13 places to investigate. The revised rooms retain all collision volumes and actor assignments. They include 5,148 cable routes spanning 7,079 metres. Compared with the desk lamp revision, 44 groups of parts changed shape or surface data. A further 247 moved within the lightmap without changing their shape, material or texture placement.

The inspection pass covers new microphone heads, floor dampers, hardware on the cutoff guard, cable tray bonds, driver tips, mugs, food wrappers, pens, tape rolls and a thermal printer. The signed paper advances 155 mm over seven runners. The gap between the underside of the paper and the runners is 0.01 mm.

The four ring pairs in the Archive pass through punched stocks. The optical bank uses separate plug and fastener crowns, the two Compute banks differ in their cooling stacks, and 167 desk leads now have shaped returns or attached boots.

The navigation rehearsal covered 1,352 walks and 1,352 runs against the exported geometry. Its 864 door scenarios and randomized movement stress case left no unresolved collisions at the playable eye height. C changes the player's pace while keeping the same eye height.

### Image provenance

The [source register](../design/native/verified.json) records 294 individual GPT-Image-2.6 Sunburst images, including plates and surfaces used only in film. Each is a native 3840 × 2160 or 2160 × 3840 image. The material tools derive correlated shading data from the same images to keep relief, wear and color registered. The browser uses smaller resident copies and selected high-resolution pages. Moving displays, character loops, lettering, calculated lighting and shadows have separate production paths. See the [object index](../design/references/README.md) for image reuse and actual coverage.

For v1, the [print register](../design/native/press.json) identifies five pieces of Kestrel artwork that replace photographs on the set. The [waterfront survey](../design/native/valley.json) records the two exposures used to light the skyline. The private game restore includes their finished textures. You can build and play the browser game without the studio files.

To check a rebuilt studio scene, run these commands from the game directory with the original images in `output/imagegen`, the native prints in `output/press` and the exported level in `.local/site`. The [material index](../tools/material-index.mjs) reads the packed mesh and counts both image sources for each ordinary material. It checks each original and active print, then reads back the published pages in their original order and compares their combined hash against the catalog. Append `--json` for a per-room breakdown.

```sh
node tools/material-index.mjs .local/site --hash
node tools/verify-surface-coverage.ts .local/site --masters --fail-collapse --json .local/coverage.json
```

The v1 runtime uses assembly `3c2e8bff497f1cc5`, with 11,334,764 physical triangles, 15,552 backdrop triangles, 142 moving parts, 423 collision volumes and 343 lights. The earlier assembly numbers above describe the production history.

The UV test catches lost surface area and extreme stretching. On this assembly the strict check reports four triangles on the Call 041 reels with coincident texture coordinates and exits with status 1. They cover 0.79 mm² in total. All four have valid physical geometry. Inspect silhouettes, contact, wear scale and reflection response in the game as well.

### Camera comparison

The [second edit](../Cinema/edit.json) uses 24 frames per second and 4096 × 2160 deliverables. Its 17 interior cameras use the horizontal angle of a 36 mm sensor and keep foreground and distance in focus. [Camera matching](../tools/film-lenses.ts) reproduces the same framing at the middle of each cut. The [inspection page](../tools/compare-optics.mjs) opens the 16-bit Cycles images and browser screenshots from disk, cropping only the mattes in the comparison view. Links above the slider open either entire file. The tool uses the reduced-motion setting so the screen loops hold the same pose during visual comparisons.

With the authoring server running and Playwright installed, run this from the game directory after rendering the interior midpoints. Point `ORIGIN` at the development server.

```sh
ORIGIN=http://127.0.0.1:4177 WIDTH=4096 HEIGHT=2160 EXTRA='&poster&fourK=1' NATIVE=1 TAG=lenses node tools/scout.mjs interiors
node tools/compare-optics.mjs lenses-chromium
```

The report is local to the workspace in `.local/inspection/comparison.html`. A static camera can wait for the highest detail to arrive. Use [the separate motion test](../tools/motion.mjs) to examine normal texture streaming, door transitions and frame times.

### Walking and inspection

The [field cameras](../tools/field.ts) cover the entrance, work area, closest approach and a surface detail in every room. The first three use the player’s standing height, collision map and 66° vertical field of view. The fourth is a free inspection camera with a longer lens. The [gallery](../tools/field-gallery.mjs) opens from disk and reads the original PNGs for full-size viewing. It checks every recorded pose, viewport, room, WebGL status and completed high-resolution page load. The contact sheet and navigation tiles are smaller copies.

```sh
ORIGIN=http://127.0.0.1:4177 WIDTH=3840 HEIGHT=2160 EXTRA='&poster&fourK=1' NATIVE=1 TAG=walkthrough node tools/scout.mjs field
node tools/field-gallery.mjs walkthrough-chromium
open .local/inspection/walkthrough-chromium/index.html
```

### Continuous gameplay recording

After a build, the [recorder](../tools/gameplay/record.mjs) serves a temporary copy of the packaged game. In a fresh Chromium window it walks to the recorder using ordinary keyboard input and the directions on the HUD. It plays the evidence, sends a copy and asks Ada why June stayed on the line. The recorder taps only that page’s Web Audio mix. It leaves the microphone, desktop and system volume alone. By default the demonstration runs locally. Setting `LIVE=1` on the recording command uses the configured OpenAI account for text interpretation and voiced replies and can incur charges.

```sh
WIDTH=1920 HEIGHT=1080 node tools/gameplay/record.mjs shift
FROM=hall TO=office RATE=30 ALIGN=35 node tools/gameplay/develop.mjs .local/gameplay/shift
open .local/gameplay/shift/gameplay.mp4
```

The [exporter](../tools/gameplay/develop.mjs) orders the frames by browser presentation time. JPEGs can arrive late. It samples the most recent complete frame at each output time, preserving stalls. The audio offset is in milliseconds. Recheck it when changing capture devices. The timing report lists every chosen frame, the audio drift, gaps and the longest wait between source pictures. Measure frame rates separately without recording.

### The hearing demonstration

The [second take](../tools/gameplay/hearing.mjs) continues past the first conversation to an objection at Intake. The player has to walk there, sign and make another request. The uplink panel confirms the result. Use the following commands for an offline rehearsal.

```sh
TAKE=hearing node tools/gameplay/record.mjs rehearsal
FROM=hall TO=out RATE=30 ALIGN=35 node tools/gameplay/develop.mjs .local/gameplay/rehearsal
```

Adding `LIVE=1` to the recording command with a new take name opts into billable radio calls. This demonstration uses three authored player lines performed with a synthetic voice. The [operator harness](../tools/gameplay/operator.mjs) checks those recordings against known hashes and substitutes them for the browser's microphone before loading the game. It holds the ordinary Talk control and waits for each live response. The recorder saves the simulated operator and game mix in separate channels. The rehearsal uses the same words as typed input. All takes skip the film and use incident seed 41 for a repeatable starting point.

### One shift through all seven rooms

The [full walk](../tools/gameplay/circuit.mjs) uses the offline radio and the ordinary game controls. It reads the dispatch log and uses its three clues in Operations. The final decision is whether to give Eve the recording she requests. The recorder checks the live vote tally along the way and reads the verdict and individual findings from the case report. This run contains ending spoilers.

```sh
TAKE=circuit node tools/gameplay/record.mjs circuit
FROM=hall TO=out RATE=30 ALIGN=35 node tools/gameplay/develop.mjs .local/gameplay/circuit
```

Screen recording adds work to each frame. Use the separate [motion test](../tools/motion.mjs) for frame times.
