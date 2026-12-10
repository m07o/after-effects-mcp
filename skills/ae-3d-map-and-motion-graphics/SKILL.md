---
name: ae-3d-map-and-motion-graphics
description: 3D Map Animations (Geopolitics/History), Vector-Sharp Zooms, Reverse-Engineered Visual DNA Master Prompts, and Code-to-AE Hybrid 3D Workflows (Three.js/Remotion/Blender + AE 2020).
---

# 3D Map Animations, Visual DNA Reverse-Engineering & Hybrid 3D Workflows (AE 2020)

Use this skill for:
1. **Geopolitics & History 3D Map Animations** (GeoGlobeTales / Zero History style — crisp zooming maps, animated border/route paths, flags, and callout cards).
2. **Reverse-Engineering Any Motion Graphic Reference** into a reusable Visual DNA spec / effect stack for consistent series production.
3. **Code-to-AE Hybrid 3D Pipelines** (Three.js/Remotion, 8-bit pixel 3D, or headless Blender composited in After Effects 2020).

## 1. 3D Map Animations in Native AE 2020 (Zero-Pixelation Zoom)
Raster map PNGs blur on zoom. Always keep maps razor-sharp using **Vector / Shape Layers + Continuously Rasterize**:

### Step A — Vector Map & 3D Plane Setup
1. Import SVG/AI vector maps (or Shape Layers) and enable **Continuously Rasterize (`collapseTransformation = true`)** + **`threeDLayer = true`** via `ae_set_layer`.
2. Angle the map in 3D space (`X Rotation = -45 to -60 deg`) over a subtle textured ocean/grid solid.
3. Create a **35mm Two-Node Camera** (`ae_add_layer`, `type: "camera"`, `cameraPreset: "35mm"`, `depthOfField: true`, `aperture: 25-40`) parented to a **3D Null (`Map_Cam_Control`)**.
   - Animate `Map_Cam_Control` Position/Rotation between countries with `ae_set_keyframe_ease` (`preset: "s_curve"` or `"fast_in"`).
   - Keep `focusDistance` locked onto the active country so distant borders fall into soft cinematic blur.

### Step B — Country Highlights, Animated Routes & Visual Audit
1. **Country Highlight**: Duplicate the target country layer, apply **Fill** (`#E52525` red or `#F5B700` gold) + **Glow** (`threshold 70%`, `radius 20`, `intensity 0.6`), animate `Opacity 0% -> 85%` over `8-12 frames` (`0-3 frames` before the country is spoken).
2. **Animated Route Path**: Draw a Shape Layer stroke (`Stroke Width = 6-10px`), add **Trim Paths** (`End: 0% -> 100%`, `s_curve`), plus **Drop Shadow** (`Opacity 60%`, `Distance 12`, `Softness 18`).
3. **3D Pins & Flags**: Place at `Z = -30 to -80px` above the map plane with `Scale 0% -> 108% -> 100%` pop (`10 frames`).
4. **Mandatory Visual Accuracy Audit**: Run **`ae_contact_sheet`** on every flag, border highlight, and city pin frame before final export — verify flag colors, star layouts, and city coordinates.

## 2. Reverse-Engineering Visual DNA into a Reusable Style Spec
When a user provides a reference motion graphic for a repeatable series:
1. **Extract 7 Measured Visual DNA Pillars**:
   - **Canvas & FPS**: Aspect ratio, fps (`15`/`24`/`30`/`60`), shutter angle.
   - **Color Palette**: Background hex, primary text hex, accent hex, shadow tint.
   - **Typography**: AE 2020 system-safe PostScript font (`ae_list_fonts`), size ratio, tracking (`<= 8` mobile).
   - **Camera & Motion**: Hard cuts vs chained Null glides, shot length (`2-4s` or `10s` beats), ease profile, creeping push-in rate.
   - **Depth & Texture**: Grid/paper overlays, vignette, blur/DOF, drop shadow values.
   - **Transitions**: Whip pan, 4f flash, 6-8f crossfade, `CC Cylinder` 3D card wipe, or mask wipe.
   - **Audio & Pacing**: Words/sec, SFX density, music ducking.
2. Save the exact AE effect stacks (`ae_apply_effect_stack`), comp settings, and camera rig as a reusable template for any future script. Always produce original scripts and assets.

## 3. Code-to-AE Hybrid 3D Workflows (Zero AI-Video Credits)
- **2D Stickman / Cartoon in 3D World (Three.js + Remotion)**: Render `1080x1920 @ 30fps` (or 2K `1440x2560`, `--codec h264 --crf 16`) locally with headless Chromium + FFmpeg, then import the MP4 into AE 2020 for final CC, SFX, overlays, and titles.
- **8-Bit Pixel-Art 3D**: Render at low resolution with nearest-neighbor upscale, or apply native AE 2020 **Mosaic** + **Posterize** on a 3D pre-comp (100% CPU-safe).
- **Headless Blender 3D + Free Models (CGTrader)**: Render scenes via Blender Python scripts, then composite camera shakes, glow, and titles in AE 2020.
- **AE 2020 CPU Rule**: Never use `VR *` GPU-only effects in `Mercury Software Only` mode — use CPU-safe native effects (`Curves`, `Glow`, `Fill`, `Drop Shadow`, `Shift Channels`, `Fast Box Blur`, `CC Cylinder`, `Mosaic`, `Posterize`).
