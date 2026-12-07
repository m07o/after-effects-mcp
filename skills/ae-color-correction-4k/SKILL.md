---
name: ae-color-correction-4k
description: Three proven After Effects 2020 Color Correction Adjustment Layer presets — 100% Free Native 4K Crisp CC, Broadcast 720p Anti-Pixelation Sports CC, and Pro Plugin CC (BCC + Magic Bullet Looks).
---

# After Effects 2020 Color Correction Presets

Always apply Color Correction on a single top **Adjustment Layer** spanning the full edit (never clip-by-clip) so the visual grade stays consistent and easy to tweak. Check installed plugins with `ae_search_effects` before choosing Preset C.

## Preset A: 100% Free "4K Crisp" CC (Native AE 2020 — Zero Plugins)
Add these built-in effects in exact order on `CC_4K_Native`:
1. **`Sharpen` (`ADBE Sharpen`)**: `Sharpen Amount = 50` (reduce to `25–35` if source is noisy 720p).
2. **`Unsharp Mask` (`ADBE Unsharp Mask2`)**: `Amount = 40`, `Radius = 20`.
3. **`Exposure` (`ADBE Exposure2`)**: `Exposure = 0.35` (adjust `0.15–0.35` based on footage brightness).
4. **`CC Vignette` (`CC Vignette`)**: default settings (`Amount = 20`, `Angle of View = 50`).
5. **`Curves` (`ADBE CurvesCustom`)**: subtle S-curve (slight shadow anchor down, slight mid-highlight lift).
6. **`Brightness & Contrast` (`ADBE Brightness & Contrast 2`)**: `Brightness = 0`, `Contrast = 20`.
7. **`Hue/Saturation` (`ADBE HUE SATURATION`)**: `Master Saturation = +5`.

```javascript
// AE 2020 ExtendScript: Apply Native 4K Crisp CC Adjustment Layer
var cc = comp.layers.addSolid([1, 1, 1], "CC_4K_Native", comp.width, comp.height, comp.pixelAspect, comp.duration);
cc.adjustmentLayer = true;
var fx = cc.property("ADBE Effect Parade");
fx.addProperty("ADBE Sharpen").property(1).setValue(50);
var usm = fx.addProperty("ADBE Unsharp Mask2");
usm.property(1).setValue(40); // Amount
usm.property(2).setValue(20); // Radius
fx.addProperty("ADBE Exposure2").property("ADBE Exposure2-0003").setValue(0.35);
fx.addProperty("CC Vignette");
var bc = fx.addProperty("ADBE Brightness & Contrast 2");
bc.property(2).setValue(20); // Contrast
fx.addProperty("ADBE HUE SATURATION").property("ADBE HUE SATURATION-0005").setValue(5);
```

## Preset B: 720p Broadcast / Sports Anti-Pixelation CC (Native AE 2020)
Best for compressed TV sports footage (`720p` / `25fps`) to hide macroblocking while keeping sharp team colors:
1. **`Lumetri Color`**: `Contrast = +22`, `Highlights = -12`, `Shadows = -10`, `Blacks = -8`, `Saturation = 106`, `Vibrance = +22`, `Vignette Amount = -1.1`, `Midpoint = 42`, `Feather = 65`.
2. **`Unsharp Mask`**: `Amount = 35`, `Radius = 1.0`, `Threshold = 4`.
3. **`Noise` (`ADBE Noise2`)**: `Amount of Noise = 2.5%`, `Use Color Noise = false` (monochrome film grain masks compression blocks).

## Preset C: Pro Plugin CC (Only if `BCC` + `Magic Bullet Looks` are Installed)
Verify with `ae_search_effects` first; apply in exact order:
1. `Sharpen`: `50`
2. `BCC Unsharp Mask`: `Radius = 30`, `Amount = 15`
3. `Looks` #1 (`Strength = 70%`):
   - `Colorista`: `Exposure = +0.2`, `Contrast = 1.2`, `Saturation = 45%`, `Hue = -3`
   - `Channel Mixer`: `Red = 1.5`, `Green = 0`, `Blue = 0.2`
   - `Spot Exposure`: `0.4`
4. `Curves`: slight shadow dip
5. `Hue/Saturation`: `Master Saturation = +12`
6. `Looks` #2 (`Strength = 25%`):
   - `Haze/Flare`: `Spillage = 30%`, `Softness = 60–65%`, `Reach = 100%`, `Exposure = -0.3`, Color = White
   - `2-Strip Process`: default

## Visual Check
Always call `ae_save_frame` on a bright frame and a dark frame after applying CC to verify highlights are not clipped and shadows are not crushed.
