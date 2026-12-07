---
name: ae-documentary-3d-camera
description: Documentary 3D Camera Collage style (15 fps, 35mm Two-Node Camera, Z-Depth Parallax, Animated Rack Focus DOF, Procedural Turbulent Displace Clouds) plus ±20-30 frame Beat-Anchor Twixtor/Time Remap timing and CC Toner/PiP tricks in AE 2020.
---

# Documentary 3D Camera Style & Beat-Anchor Techniques (AE 2020)

Use this style for **storytelling clips, streamer/creator documentaries, sports legend profiles, and stylized AMV/edit transitions**.

## 1. Documentary 3D Collage Setup (`15 fps`)
1. **Comp Settings**: `1920×1080` (or `1080×1920` for vertical), **`15 fps`** (the low frame rate gives the signature tactile documentary stop-motion feel!).
2. **35mm Two-Node 3D Camera + Chained `Cam Control` Nulls**:
   - Add a **Camera** (`35mm` preset, `Two-Node Camera`, `Depth of Field = OFF` while blocking layout).
   - Add a **3D Null** (`cam_control_1`, `threeD = true`) and parent the Camera to `cam_control_1`.
   - Set `threeD = true` on all cutout subjects, headlines, social posts, and clouds.
3. **True Z-Depth Parallax**:
   - Push background text/headlines **back along Z** (e.g., `Z = +300` to `+800`) and scale them up to compensate. When the camera moves in X/Y/Z, foreground cutouts naturally separate from background text!
   - Example jump/elevation illusion: push a jumping subject slightly further/higher in Z relative to a foreground object (e.g., car/defender) so camera tilt makes them rise naturally.
4. **Overlapping Chained Camera Moves**:
   - Duplicate `cam_control_1` -> `cam_control_2`, delete the old trailing keyframe, parent `cam_control_1 -> cam_control_2`, and start the new move **before** the previous move stops (smooth continuous flow with steep peak-left or mid-peak Speed Graph).

## 2. Animated Depth of Field (Rack Focus)
Once layout and camera travel are locked:
1. Enable **`Depth of Field = ON`** on the 35mm Camera.
2. Keyframe **`Focus Distance`** to match the foreground subject's distance from the camera so the subject is razor-sharp while background text/cards are softly blurred.
3. At the exact moment a background card/headline becomes the focus, animate **`Focus Distance`** to that layer's Z plane (Rack Focus!).
4. Whenever both foreground and background must be readable together, animate **`Aperture` down to `0`** to cleanly disable blur.

## 3. Procedural Moving Clouds (100% Native AE 2020)
Great for dreamy documentary depth and seamless scene wipes:
1. Create a White Solid (`cloud`), **Pre-Compose** (`Move all attributes`).
2. Inside the pre-comp: add an irregular polygon mask (`ae_add_mask`, `shape: "custom"`, `feather: 150`) + **`Turbulent Displace`** (`Size = 50`, `Complexity = 10`).
3. On the pre-comp layer in the main comp:
   - Add a second **`Turbulent Displace`** (`Amount = 70`, `Complexity = 2.5`) and attach this expression to `Evolution`:
     ```javascript
     time * 15
     ```
   - Enable `3D = true`, place behind or in front of subjects along Z, and duplicate (`cloud_2`, scaled up `~400–800%`) with staggered `Opacity` cross-fades to dissolve smoothly into the next scene.

## 4. Documentary Text Glow & Color Polish
- **Glowing Collage Text**:
  - `Drop Shadow` (`Color = Red #E52525`, `Opacity = 100%`, medium distance) -> `Fast Box Blur` (`Blur Radius = 8`) -> `Glow` (or `Deep Glow` `Exposure = 0.25`) so text blends organically into grainy textures.
- **Textures & Grade**:
  - Black Solid BG (`#000000`) + grit texture (`Screen`, `40%` opacity, `Curves` shadow lift) + dot texture (`Multiply`, `18%` opacity).
  - Top Adjustment Layer: **`Lumetri Color`** with gentle S-curve + slight cool blue tint in Color Wheels.

## 5. Beat-Anchor Speed Ramp Timing (`±20–30 Frame Rule`)
For ultra-tight beat-synced Twixtor or `ae_time_remap` edits (on `60 fps` comps; scale to `±10–15 frames` on `25–30 fps` comps):
1. Set keyframe 1 at clip start.
2. **20–30 frames BEFORE the beat**: drop speed to **`30%–40%`** (slow-mo buildup).
3. **Right on the beat / action hit**: spike speed UP sharply (`200%–600%`).
4. **20–30 frames AFTER the beat**: drop speed back down to **`30%–40%`**.
5. Apply `Easy Ease` (`ae_set_keyframe_ease` `preset: "water_slide"`), add an Adjustment Layer with `CC Force Motion Blur` (or `Temporal Blur` / `RSMB`) + Zoom In/Out + short `Twitch` or `wiggle` shake on the hit.

## 6. Stylized Clip Accents (PiP Depth & `CC Toner`)
- **Layered Picture-in-Picture (PiP) Depth**: Duplicate the active clip, scale the top copy down to `55–70%` (add a `rect` mask + `Drop Shadow` over the darker/blurred full-frame copy behind it), then zoom smoothly back to `100%` on the beat.
- **`CC Toner` Beat Shifts**: Apply `CC Toner` briefly on a transition clip or Adjustment Layer for bold duotone/tritone color pops between scenes without breaking the main CC.
