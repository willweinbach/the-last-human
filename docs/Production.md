# Production record

All dates are UTC. The name, premise and ten-minute constraint came from the player brief. The workspace contains the contest brief in `12-days-of-astra.md` and reading notes in `mechanics.md`. This log documents the production decisions.

## December 25, 2026 · Pilot and first build

- Adapted the proposed three-agent negotiation into Incident 041, a 90-second Blender opening. Created the facility, digital twin, emergency switch, moving cameras and three animated signal sculptures with Blender 5.3.1. Composited in Metal. Cut and mixed a score and in-room server ambience generated with Sound. Spoken performances by OpenAI GPT-Live-1.2, with Ash as the engineer, Marin as Ada, Cedar as Atlas and Shimmer as Eve. The film is a dramatization. No recording of a player was used.
- Exported a 1080p H.264 master and a 720p streaming copy with permanent on-screen English dialogue. Retained the source Blender scene, camera, procedural geometry, compositing and mix scripts. The web copy is 2,160 frames at 24 fps and exactly 90 seconds. Source passes include half-rate camera passes with in-between motion frames and full-rate agent passes.
- Began the interactive production pass at 22:24. Planned the physical spaces and emotional rules in [Direction](../design/Direction.md). Began generating images of real materials and front-on equipment textures with GPT-Image-2.6 Sunburst. Asset prompts are in the design directory. The OpenAI credential stays on the local server.

## December 26, 2026 · Facility and second film

### Shared construction

The browser and the film use the same interior mesh, scale, surface coordinates and actuator pivots. The [object index](../design/references/README.md) traces physical construction and image assignments by room. The revised set has no wayfinding signs. Readouts, printed evidence and markings on controls belong to the incident.

At assembly `2096ca646a832718`, the mesh contains 9,456,692 physical triangles and 15,552 backdrop triangles. The set has 117 moving parts, 422 collision volumes, seven connected rooms and 13 places to investigate. The navigation rehearsal covered 1,352 walks and 1,352 runs against the exported geometry. Its 864 door scenarios and randomized movement stress case left no unresolved collisions at the playable eye height. C changes the player's pace while keeping the same eye height.

### Image provenance

The [source register](../design/native/verified.json) records 294 individual GPT-Image-2.6 Sunburst images, including plates and surfaces used only in film. Each is a native 3840 × 2160 or 2160 × 3840 image. The material tools derive correlated shading data from the same images to keep relief, wear and color registered. The browser uses smaller resident copies and selected high-resolution pages. Moving displays, character loops, lettering, calculated lighting and shadows have separate production paths. See the [object index](../design/references/README.md) for image reuse and actual coverage.

To verify registered image hashes and the UVs on a rebuilt scene, run this from the game directory.

```sh
node tools/verify-surface-coverage.ts .local/site --masters --fail-collapse --json .local/coverage.json
```

The UV test catches lost surface area and extreme stretching. Inspect silhouettes, contact, wear scale and reflection response in the game as well.

### Camera comparison

The [second edit](../Cinema/edit.json) uses 24 frames per second and 4096 × 2160 deliverables. Its 17 interior cameras use the horizontal angle of a 36 mm sensor and keep foreground and distance in focus. [Camera matching](../tools/film-lenses.ts) reproduces the same framing at the middle of each cut. The [inspection page](../tools/compare-optics.mjs) opens the 16-bit Cycles images and browser screenshots from disk, cropping only the mattes in the comparison view. Links above the slider open either entire file. The tool uses the reduced-motion setting so the screen loops hold the same pose during visual comparisons.

With the authoring server running and Playwright installed, run this from the game directory after rendering the interior midpoints. Point `ORIGIN` at the development server.

```sh
ORIGIN=http://127.0.0.1:4177 WIDTH=4096 HEIGHT=2160 EXTRA='&poster&fourK=1' NATIVE=1 TAG=lenses node tools/scout.mjs interiors
node tools/compare-optics.mjs lenses-chromium
```

The report is local to the workspace in `.local/inspection/comparison.html`. A static camera can wait for the highest detail to arrive. Use [the separate motion test](../tools/motion.mjs) to examine normal texture streaming, door transitions and frame times.
