---
name: ae-smooth-velocity-and-zoom
description: Viral TikTok/Reels/Sports smooth & hard velocity (Water Slide speed ramp), face-targeted zoom, continuous subtle camera panning, and seamless looping in After Effects 2020 (with Twixtor/Sapphire + Native AE fallbacks).
---

# Smooth Velocity, Focus Zoom & Camera Life (AE 2020)

## 1. Clip Preparation (Before Effects)
1. Set comp to `60 fps` for ultra-smooth social edits (or match source fps when fast renders are preferred).
2. Mute all video clip layers except intro dialogue (`layer.audioEnabled = false`).
3. Center the subject's face in every clip (`Position X/Y`).
4. Enable **Motion Blur** and **Pixel Motion** in one call: `ae_set_layer` with `motionBlur: true` and `frameBlending: "pixelMotion"` (also available: `"frameMix"` / `"off"`).
5. **Pre-Compose each edit clip individually** (`Move all attributes into new composition`) before applying velocity or zoom effects so timing stays isolated.

## 2. "Water Slide" Velocity Curve (Fast -> Slow -> Fast)

### Option A: With Twixtor / Twixtor Pro (Check via `ae_search_effects`)
Apply `Twixtor` or `Twixtor Pro` to each pre-composed edit clip (NOT the intro):
- `In FPS is Out FPS`: `OFF`
- `Input Frame Rate`: exact source clip fps (e.g., `23.976`, `25`, or `60`)
- `Motion Sensitivity`: `100`
- `Image Prep`: `Contrast/Edge Enhance`
- `Frame Interp`: `Motion Weighted Blend`
- `Warping`: `Inverse w/ Smart Blend`
- Keyframes on `Speed %`:
  - **Hard Edit**: Start `600%` -> Middle `40%` -> End `600%`
  - **Smooth Edit**: Start `200%` -> Middle `60%` -> End `200%`
- Apply `Easy Ease` (`F9`) and steepen the speed graph at both ends ("water slide" U-shape: very fast in, smooth slow-mo middle, very fast out).

### Option B: Native AE 2020 Fallback (Zero Plugins)
Use `Time Remapping` + `PIXEL_MOTION` via `ae_run_script`:
```javascript
// Fast-in -> slow-mo middle -> fast-out via Time Remapping
layer.frameBlendingType = FrameBlendingType.PIXEL_MOTION;
layer.timeRemapEnabled = true;
var tr = layer.property("ADBE Time Remapping");
var t0 = layer.inPoint, t1 = layer.outPoint, dur = t1 - t0;
var tMid1 = t0 + dur * 0.25, tMid2 = t0 + dur * 0.75;
// Advance quickly into the action, hold slow-mo across the middle, exit fast
var s0 = srcStart, s1 = srcStart + 0.9, s2 = srcStart + 1.35, s3 = srcStart + 2.25;
while (tr.numKeys > 0) tr.removeKey(1);
tr.setValueAtTime(t0, s0);
tr.setValueAtTime(tMid1, s1);
tr.setValueAtTime(tMid2, s2);
tr.setValueAtTime(t1, s3);
var easeIn = new KeyframeEase(0, 75);
var easeOut = new KeyframeEase(0, 75);
for (var k = 1; k <= tr.numKeys; k++) {
  tr.setTemporalEaseAtKey(k, [easeIn], [easeOut]);
}
```

## 2.5 Beat-Spike Speed Hit (Parthedits "Twixtor on Beat" pattern)
For a speed **spike exactly ON the beat** (instead of the full water-slide U):
1. On `Speed %` (Twixtor) or Time Remap values, place **3 keys per hit**:
   - **Baseline** `30–40` at `hit − 20..30 frames` (0.7–1s before the beat),
   - **Spike** (high value, e.g. `150–300`) **AT the beat**,
   - **Baseline** `30–40` at `hit + 20..30 frames`.
2. Apply `ae_set_keyframe_ease` with **`preset: "beat_spike"`** — holds the baseline flat, rushes into a sharp apex at the spike key and back out.
3. **Temporal blur (native, no plugin)**: add a top **Adjustment Layer** over the speed-ramped clips and apply **`CC Force Motion Blur`** (`Sample Steps: 16` — native AE 2020, CPU-safe; raise for smoothness, lower for speed). This is the video's "Temporal Blur adjustment layer" with zero plugins.
4. If `CC Force Motion Blur` renders too slowly on your machine, fall back to `ae_set_layer` `frameBlending: "pixelMotion"` on each clip (optical-flow blending, no adjustment layer needed).

## 3. Face-Targeted Smooth Zoom

### Option A: With Sapphire (`S_BlurMoCurves`)
- Apply `S_BlurMoCurves` to the clip.
- Keyframe `Z Dist`: Start `1.0` -> End `0.7` (smooth zoom in) with `Easy Ease` diagonal S-curve (50% handle pull on both ends).
- Adjust `Center X, Y` so the zoom targets the **face**, not the chest/center (watch for black edges; never push `Center Y` so far that borders appear).

### Option B: Native AE 2020 Fallback
- Apply `Motion Tile` (`Output Width: 120`, `Output Height: 120`, `Mirror Edges: true`).
- Apply `Transform` (`ADBE Geometry2`), set `Anchor Point` and `Position` to the face coordinates, keyframe `Scale` `104% -> 122%` with `Easy Ease` (`influence: 65%`), and set `Shutter Angle: 180` for natural zoom blur.

## 4. Subtle Continuous Panning (Final Camera Life)
Pre-compose the finished edit, then add a top Adjustment Layer:
- **With Sapphire (`S_Shake`)**: `Amplitude: 0.18`, `Frequency: 2`, `Motion Blur: ON`.
- **Native AE 2020 Fallback**: Add `Motion Tile` (`Output Width/Height: 112`, `Mirror Edges: true`) + `Transform` with expression on `Position`:
  ```javascript
  wiggle(2, 6)
  ```

## 5. Seamless Beat-Section Looping
When the edit section should repeat seamlessly over a second drop:
1. Select all beat-edit layers (exclude intro), Pre-Compose (`Move all attributes`).
2. Duplicate (`Ctrl+D`) and snap the duplicate's `inPoint` directly to the first pre-comp's `outPoint` with zero gap frames.
