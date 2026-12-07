---
name: ae-viral-intro-text-and-glitch
description: Viral mobile-safe intro typography stack (Bevel Alpha + Glow + Drop Shadow + Fade Up Words + Tracking) and Glitch Cut Bridge transitions in After Effects 2020.
---

# Viral Intro Text & Glitch Cut Bridges (AE 2020)

## 1. Mobile-Safe Typography Styling
- **Font**: Call `ae_list_fonts` first to get exact PostScript names (default: `Arial-BoldMT`; highlight key power words in **Red `#FF1E1E`** + `Arial-Black`).
- **Font Size**: Keep text compact so it never overflows on phone screens—**`35–40 px`** on `1080p` comps (`26–30 px` on `720p`).
- **Alignment**: Center horizontally and vertically in the safe zone; split text layers cleanly on each spoken phrase (`Ctrl+Shift+D`) and end all intro text BEFORE the first main beat drop.

## 2. Exact Text Effect Stack (Order Matters!)
Apply these 3 effects in strict top-to-bottom order on every intro text layer:
1. **`Bevel Alpha` (`ADBE Bevel Alpha`)**: default settings (subtle 3D edge catchlight).
2. **Glow**:
   - With **Deep Glow** (check `ae_search_effects`): `Exposure = 0.2` (never leave at `1.0`).
   - **Native AE 2020 Fallback (`ADBE Glo2`)**: `Glow Threshold = 55%`, `Glow Radius = 28`, `Glow Intensity = 0.45`.
3. **`Drop Shadow` (`ADBE Drop Shadow`)**: `Opacity = 100%` (`255`), `Distance = 0`, `Softness = 100` (creates a clean dark halo for instant readability over bright footage).

## 3. Text Animations
- **Word Reveal**: Apply `Fade Up Words` text animator (or Range Selector `Opacity 0% -> 100%` based on Words) timed precisely to the spoken cadence.
- **Subtle Expansion (`Increase Tracking`)**: Animate `Tracking Amount` from `0` at layer `inPoint` to a maximum of **`8`** at `outPoint` (never use the default `40`—it breaks readability), with smooth `Easy Ease`.
- **Clean Exit**: Fade `Opacity` `100% -> 0%` over the final 4–6 frames of each text layer.

## 4. Glitch Cut Bridge (Intro Scene Transitions)
To bridge two cuts inside the intro without a harsh jump:
1. Add a short Adjustment Layer (`10–14 frames`) centered on the cut point above all video layers.
2. **With `Glitchify`** (if installed): keyframe `Glitch Amount` `0` (start) -> `50` (exact cut frame) -> `0` (end) with `Easy Ease`.
3. **Native AE 2020 Fallback (Zero Plugins)**:
   - Apply **`Wave Warp` (`ADBE Wave Warp`)**: `Wave Type = Noise` (or `Square`), `Wave Height`: `0 -> 18 (at cut) -> 0`, `Wave Width = 45`, `Direction = 90°`.
   - Apply **`VR Chromatic Aberrations`** (or **`Shift Channels`** RGB split on a duplicated layer): `0 -> 6 (at cut) -> 0` with `Easy Ease`.
4. Verify the cut frame with `ae_save_frame` to ensure text remains legible and the glitch peaks cleanly on the cut.
