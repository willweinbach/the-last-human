# The Last Human · Object and material index

**Assembly 27 · `c570fecea4877ebb`**

Find an object below to see the real equipment that informed its shape, how the model fits together and which surfaces to inspect. The browser and the film share the room sources. The [camera record](../../Cinema/README.md) identifies the revisions used for the earlier shots. The exterior, opening title and agent portraits have separate construction records.

## Find the object

| What you see | Construction references | What to inspect up close |
| --- | --- | --- |
| Raised floor, air grilles, wall panels, kick strips, switches and outlets | [Building and room finishes](architecture.md) | [Skirting, receptacles and service bays](workplace-inspection.md#services-room-fabric-and-equipment-bays) |
| Sliding doors, access reader, windows and blinds | [Moving doors](fenestration.md#moving-doors) · [Glazing and entrance](fenestration.md#fixed-exterior-glazing-and-entrance) | [Pulls, bottom guides, seals and sensors](workplace-inspection.md#services-room-fabric-and-equipment-bays) |
| Ceiling lights, pendants, downlights and emergency lighting | [Linear fittings](luminaires.md#linear-fittings) · [Circular fittings](luminaires.md#circular-fittings) | [Diffusers, housings and optical surfaces](luminaires.md#surface-records) |
| Overhead trays, pipe clamps, ducts, cameras and fans | [Suspension and building connections](suspension.md) | [Cable routes](suspension.md#cable-distribution) · [Air returns](suspension.md#sheet-metal-ventilation) · [Monitoring equipment](suspension.md#monitoring-equipment) |
| North Hall racks, server modules, rails, latches and screw heads | [Equipment and service access](chassis.md) | [Face alignment](chassis.md#image-registration) · [Fasteners and fan clearance](chassis.md#registration-checks) |
| Copper plugs, optical ports, boots, straps and cable bundles | [Patch fields and cable construction](wiring.md) | [Bend and clearance checks](wiring.md#cable-checks) |
| North Hall control bays, witness cartridge, live clock and three withdrawal links | [Control mechanisms](interlocks.md) | [Cartridge and air path](interlocks.md#cartridge-and-air-path) |
| Open server, fan repair, removed board, tools and hearing protection | [Repair cart and grounding](repair.md) | [Logic boards and connector pins](repair.md#open-server-and-removed-part) · [Tools and loose parts](repair.md#what-the-technician-left) |
| Office desks, drawers, chairs, cable feeds and monitor arms | [Office and dispatch furniture](humans.md#night-desks-and-response-consoles) | [Drawer slides, casters, grommets and mounting hardware](workplace-inspection.md#furniture-mounting-and-wires) |
| Computer, monitor, keyboard, mouse, task light, desk lamp, printer and scanner | [Desktop equipment](humans.md#night-desks-and-response-consoles) | [Key legends, wheel recess, lamp joints, feeder and exit rollers](workplace-inspection.md#desktop-computing-and-lighting) |
| Call 041 recorder, reels, handsets, radios, cork boards and street map | [Recording and dispatch equipment](humans.md#call-041-routing-and-radio-equipment) | [Tape winding, cords, pins and paper placement](workplace-inspection.md#call-041-dispatch-and-route-control) |
| Pencils, pens, books, bookcases, storage, photo frame, badge, lanyard and bag | [Personal belongings and storage](humans.md#paper-belongings-and-small-items) | [Pencil ferrule, binding, frame miters, swivel clip and shelf joints](workplace-inspection.md#paper-books-personal-effects-and-storage) |
| Coffee, mug, coaster, dishes, coffee maker, microwave and unfinished meal | [Break room equipment](humans.md#break-space) | [Handle joints, coffee line, wet cork, rice and vegetables](workplace-inspection.md#galley-and-handover-table) |
| Intake counter, visitor log, pen, pass printer and guard stations | [Reception workstations](services.md#affidavit-desk-and-staff-workstations) | [Visitor counter](utilities-inspection.md#intake--transaction-station) · [Guard desks](utilities-inspection.md#intake--two-guard-desks) |
| Waiting seats, luggage, umbrellas, scanner and lockers | [Waiting and inspection equipment](services.md#intake-screening-and-waiting-area) | [Suitcase, stand and canopy](utilities-inspection.md#intake--structure-and-waiting-area) · [Checkpoint](utilities-inspection.md#intake--screening-and-access) |
| Archive reader, cartridges, reels, shelves, transport case and carts | [Storage and reader](vaults.md#moving-equipment-and-records) | [Picker, label cuts and tape path](vault-inspection.md#archive-storage-traveling-reader-and-transport) · [Cases and carts](vault-inspection.md#mobile-records-transport-case-and-carts) |
| Archive consent form, ledger, binder, lamp, stamp and filing drawers | [Document counter](vaults.md#work-surfaces-and-small-objects) | [Leaf curl, punched holes, pivots and drawer fronts](vault-inspection.md#document-counter-and-personal-evidence) |
| Compute test equipment, memory cards, cabinet rows, fan and cooling skid | [Compute and cooling](vaults.md#compute-and-cooling) | [Diagnostic bench](vault-inspection.md#compute-diagnostic-bench) · [Cradle](vault-inspection.md#cradle-and-air-moving-assemblies) · [Pipework and gauges](vault-inspection.md#cooling-skid-instrument-faces-and-air-handlers) |
| Plant shutdown handle, clear guard, switchgear, transformers and pumps | [Power and cooling](services.md#plant-distribution-and-cooling) | [Guard, spring and lever](utilities-inspection.md#plant--emergency-pull-station) · [Transformer pair](utilities-inspection.md#plant--transformer-pair) · [Circulation](utilities-inspection.md#plant--circulating-pumps-pressure-vessels-and-mains) |
| Plant workbench, meter, ladder, clothing and hand tools | [Workshop tools](services.md#workshop-and-inspection-tools) | [Bench, tools and storage](utilities-inspection.md#plant--bench-clothing-and-hand-tools) |
| Outside the windows, entrance canopy, wet approach and service van | [Approach from Intake](fenestration.md#south-approach-seen-through-intake) | [Film exterior](outside.md) · [Van hardware](outside.md#service-van-hardware) · [Rain and ground](outside.md#ground-and-practical-rain) |
| Opening operator, agent portraits and protective clothing | [Operator construction](operator.md) · [Ada, Atlas and Eve](finishes.md) | [Title model](../../Cinema/src/titlebody) · [Agent materials](../../Cinema/src/characters.py) |

For the paint, plastic, magnetic tape, circuit boards, umbrella cloth and food, see [the close inspection studies](finishes.md#close-inspection-during-a-shift).

## What the counts mean

The 17 reference documents contain **1,247 table rows with external links** and **1,597 distinct external URL strings**. The three room inspection books contain **538 rows linked to model source files**. One row can cover several parts. Repeated installations often share a reference. These are document counts. They cannot establish a separate reference for every modeled part or the availability of each external site.

The [material index](../../tools/material-index.mjs) counts the triangles in the exported scene. A **sheet** supplies material across a surface. A **plate** is a fitted image, such as a document, instrument face or printed component. Both are primary images. A separate **secondary image** changes the surface finish, often its roughness. The counts include hidden faces and movable parts. They exclude special layers from the material columns. Images shared across rooms count once in the final row.

| Room | Triangles excluding backdrop | Sheets | Plates | Primaries | Distinct secondary images |
| --- | ---: | ---: | ---: | ---: | ---: |
| Intake | 934,454 | 72 | 33 | 105 | 17 |
| North Hall | 3,108,678 | 74 | 70 | 144 | 18 |
| Shift Office | 1,040,284 | 76 | 43 | 119 | 20 |
| Operations | 1,150,326 | 72 | 32 | 104 | 17 |
| Archive | 1,154,874 | 68 | 31 | 99 | 18 |
| Compute | 1,516,048 | 67 | 35 | 102 | 17 |
| Plant | 1,352,622 | 64 | 32 | 96 | 15 |
| **All rooms** | **10,257,286** | **122** | **139** | **261** | **23** |

The assembled scene has 10,272,838 triangles, including 15,552 for the distant backdrop. For each of the 261 ordinary materials, the primary and secondary images have different file hashes. Nineteen secondary images also serve as primaries elsewhere. Four serve only as secondary images in this mesh — `fleetGrime`, `floorWear`, `grime` and `wokOil`.

The six special layers handle equipment lettering, live instruments, working displays, rain on windows, the forest and agent portraits. The scene references **267 distinct source images** when rain and the forest are included. That total excludes the separately rendered operator, agent models, exterior film set and live display content.

## What the camera can show

- **Physical construction.** The fitted North Hall layout contains 48 racks and eight end units. Its hardware check counts 6,350 modeled screw heads using `rackScrews` and 2,838 conical washers. The optical inserts carry 2,628 additional raised heads with photographed driver recesses, all on 1,314 flanges. Other fasteners use different construction.
- **Desk details.** The Call 041 boards use opposite cuts of `officeCork`. Operations uses `dispatchCork`. The two drink mats use separate parts of `trivetGranules`. The winding image `oxideWind` maps to the exposed reel faces in Shift Office and Archive. The running strip uses `magneticOxide`.
- **Archive labels.** The exported image coordinates encode 4,216 different intended serials. There are 4,214 formed from strips of label stock and two whole transit labels. This verifies the selection of characters. Readability still depends on the view. The barcode patterns are decorative.
- **4K source files.** All 294 [registered PNGs](../native/verified.json) matched their recorded SHA-256 digests and dimensions. There are 239 at 3840 × 2160 and 55 at 2160 × 3840. This verifies the files against the register. Cropping reduces the pixels available to an individual part.
- **Browser delivery.** All 275 [published page sets](../../public/surfaces/manifest.json) matched their recorded output digests. The mesh references 266 of them. The forest loads separately. The [browser shader](../../src/scene/site.frag) uses resident textures and higher resolution pages where available. Surface detail changes with the projected size, viewing angle and streaming state.
- **Film delivery.** [Blender’s importer](../../Cinema/src/walk.py) reads original images and [adds secondary finishes](../../Cinema/src/finish.py). Glass, displays, weather and portraits have separate shading paths. The browser forest uses a single sky image. The interior film adds a cloud layer. A matching mesh cannot establish identical appearance or performance in motion.

Nine published page sets have no primary, finish or window assignment in this export — `blackCeramic`, `circuitBoard`, `drives`, `joist`, `meal`, `rackback`, `wallBreaker`, `wallRiser` and `wetTracks`. This applies only to the shared room mesh. Some have other uses, including the film exterior. The current lunch uses `saltRice`.

## Follow a material through the build

Start with the model call in the inspection book. Trace its [material alias](../../tools/level/material.ts) to a [sheet](../../shared/library.ts) or [plate](../../shared/plates.ts), then look up the [secondary finish](../../shared/finish.ts). The [surface verification tool](../../tools/verify-surface-coverage.ts) checks packed image coordinates. The [page audit](../../tools/surfaces/audit.ts) checks the browser tiles. Earlier inspection tables and stills describe the versions they examined.
