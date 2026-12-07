---
name: ae-microwave-boomerang-edit
description: Microwave / ping-pong bounce Time Remapping edit with synchronized zoom-in/zoom-out adjustment layer cut bridges in After Effects 2020.
---

# Microwave / Boomerang Beat Edit (AE 2020)

Use this style for hypnotic, high-energy beat edits (sports skills, anime/AMV, character showcases) where each clip plays forward to the mid-beat and smoothly bounces in reverse before snapping into the next clip.

## 1. Ping-Pong ("Microwave") Time Remapping
1. Place and trim each clip to its exact beat interval (`inPoint` to `outPoint`).
2. Enable `PIXEL_MOTION` frame blending and `Motion Blur` on every clip.
3. Apply the 3-keyframe bounce formula via `ae_run_script`:
   - **Keyframe 1 (`inPoint`)**: source start time (`srcStart`)
   - **Keyframe 2 (`midPoint = (inPoint + outPoint) / 2`)**: peak action moment (`srcPeak`, e.g., `srcStart + (outPoint - inPoint) * 0.5`)
   - **Keyframe 3 (`outPoint`)**: copy **Keyframe 1's exact value (`srcStart`)** (delete the default end keyframe) so the clip plays forward then reverses back to the start.
   - Apply `Easy Ease` (`F9`) with steep speed-graph handles (`influence: 80%`) so the reversal snaps right on the beat.

```javascript
// AE 2020 ExtendScript: Microwave / Boomerang Time Remap on a beat clip
function applyMicrowaveRemap(layer, srcStart, srcPeak) {
  layer.motionBlur = true;
  layer.frameBlendingType = FrameBlendingType.PIXEL_MOTION;
  layer.timeRemapEnabled = true;
  var tr = layer.property("ADBE Time Remapping");
  var t0 = layer.inPoint;
  var t2 = layer.outPoint;
  var t1 = (t0 + t2) / 2;
  while (tr.numKeys > 0) tr.removeKey(1);
  tr.setValueAtTime(t0, srcStart);
  tr.setValueAtTime(t1, srcPeak);
  tr.setValueAtTime(t2, srcStart);
  var eIn = new KeyframeEase(0, 80);
  var eOut = new KeyframeEase(0, 80);
  for (var k = 1; k <= tr.numKeys; k++) {
    tr.setTemporalEaseAtKey(k, [eIn], [eOut]);
  }
}
```

## 2. Zoom-In / Zoom-Out Transition Adjustment Layer
Create an Adjustment Layer spanning each cut between clips (centered on the cut point, ~16–24 frames total):
- **Option A (Sapphire `S_BlurMoCurves`)**:
  - `Wrap X` & `Wrap Y`: `Reflect`
  - `Z Dist`: Start (`cut - 10f`) `1.0` -> Cut (`cut`) `0.65` (zoom in) or `1.35` (zoom out) -> End (`cut + 10f`) `1.0`.
  - Apply `Easy Ease` with peak speed right at the cut frame.
- **Option B (Native AE 2020 Fallback)**:
  - Add `Motion Tile` (`Output Width: 200`, `Output Height: 200`, `Mirror Edges: true`).
  - Add `Transform` (`ADBE Geometry2`), set `Use Composition's Shutter Angle = false`, `Shutter Angle = 180`.
  - Keyframe `Scale`: Start `100%` -> Cut `145%` (or `75%` for zoom-out) -> End `100%` with steep `Easy Ease` (`influence: 80%`) toward the cut frame.
- Duplicate the Adjustment Layer for every beat cut and scale keyframe spacing proportionally when beat lengths vary.

## 3. Visual Verification
Call `ae_save_frame` at the exact cut frame and mid-bounce frame to confirm zero black borders and crisp `PIXEL_MOTION` playback.
