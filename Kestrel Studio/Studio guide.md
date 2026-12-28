# Kestrel 07

Open `Kestrel 07.blend` in Blender 5.3.1. If you have the ZIP, extract it first. Keep the `Media` folder beside the Blender file. Save a working copy in the same folder before changing the cameras or animation.

## Find a shot

Use the **Scene** selector in Blender’s top bar. Choose the camera in **Scene Properties → Camera**, then enter the frame number in the Timeline. Use **View → Cameras → Active Camera** or Numpad 0 in the 3D Viewport.

| Scene | Start here | Explore |
| --- | --- | --- |
| Incident 041 | **A camera** at frame 49 | Frame 192 for the badge, 1,337 for the transmission and 1,840 for the emergency lever. The original camera runs through frame 2,160. |
| South approach | **Unit A** at frame 60 | Scrub frames 1–120 for the rainy arrival. Try **E46 Sealed entry** for a fixed view of the doors. |
| Campus | **F01 North hall** at frame 1 | Choose **F08 Shift office**, **F14 Archive** or **F20 Plant** for individual rooms. **H17 Site axon** shows the site from above. |

For the 17 interior shots, choose **Unit B / Interior cuts** in Campus. The G01–G17 Timeline markers identify each take. Try frames 625–698 for dispatch or 1,729–1,896 for the breaker. The camera holds between takes while the film cuts away. The NLA Editor separates continuous service motion from the Unit B shot strips.

## Work on an assembly

Stay in Solid shading while moving through the building. Search the Outliner by object name or camera code. Some camera and light icons start hidden in the viewport. Use the eye beside the item to reveal it. Select a part and choose **View → Frame Selected** to orbit it. Use **View → Local View → Toggle Local View** for a close inspection.

To see the rear ports, switch to Incident 041 at frame 49 and choose **A69 Port termination**. Turn off Auto Keying. Search for `E13` in the Outliner and select each **VENT** hinge in turn. Set local Z rotation to +90° for the cam leaf and −90° for the bolts leaf. The hinge’s `opening` custom property gives the travel. Return both values to 0° to close the cabinet.

Many repeated parts share meshes. To change just one, use **Object → Relations → Make Single User → Object & Data** before entering Edit Mode. Duplicate the material too if the finish should change on only that part.

## Render and transfer

Use **Render → Render Image** for a Cycles still, then **Image → Save As** in the render window. Keep the scene’s AgX transform and native aspect ratio. Use 25% resolution for a framing check and 100% with 16-bit PNG for delivery. If GPU memory runs low, switch the render device to CPU.

The full workspace includes a background inspection script. Run this example from the folder containing `Kestrel Studio` and `Cinema`. It writes a preview under `Kestrel Studio/Work/Port-check` and leaves the source file unchanged.

```sh
K_STAGE_OVERRIDE=1 K_SERVICE="E13 W13" K_CLEAN=1 \
  zsh "Kestrel Studio/Source/proof.sh" \
  "Kestrel Studio/02 Stages/Incident v039.blend" Work/Port-check 1280 24 A69
```

`K_SERVICE` selects racks. The override also moves other controls, including the emergency lever. Omit the override for the saved pose. `K_CLEAN` disables depth of field and motion blur. Use a fresh output folder for each variation because the script skips existing images.

After moving a copy, use **File → External Data → Report Missing Files**. If Blender reports a missing texture, point **Find Missing Files** at that copy’s `Media` folder.
