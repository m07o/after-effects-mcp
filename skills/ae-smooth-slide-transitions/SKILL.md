---
name: ae-smooth-slide-transitions
description: 4-way alternating Smooth Slide Transitions (Left, Up, Right, Down) with paired Slide-Out/Slide-In motion, post-slide Zoom Out, and 20-frame Directional Blur cut bridges in After Effects 2020.
---

# 4-Way Smooth Slide Transitions (AE 2020)

## 1. Mandatory Axis Alternation Rule
Always alternate between **Horizontal** and **Vertical** slides for visual unity:
`Left -> Up -> Right -> Down -> Left ...`
Never repeat the same axis twice in a row.

## 2. Paired Slide-Out + Slide-In Formula
Every transition requires TWO matched animations so motion flows continuously across the cut:
- **Outgoing clip (`Slide Out`)**: starts at `0` at `inPoint`, accelerates sharply into `-500` (or `+500`) at `outPoint` (fast-at-end ease).
- **Incoming clip (`Slide In`)**: starts at the **opposite sign** (`+500` or `-500`) at `inPoint`, decelerates sharply into `0` at `outPoint` (fast-at-start ease).

| Direction | Outgoing Clip (`Slide Out`) | Incoming Clip (`Slide In`) | Directional Blur Angle |
| :--- | :--- | :--- | :--- |
| **Left** | `Shift X: 0 -> -500` | `Shift X: +500 -> 0` | `90°` |
| **Up** | `Shift Y: 0 -> -500` | `Shift Y: +500 -> 0` | `0°` (or `-180°`) |
| **Right** | `Shift X: 0 -> +500` | `Shift X: -500 -> 0` | `90°` |
| **Down** | `Shift Y: 0 -> +500` | `Shift Y: -500 -> 0` | `0°` (or `-180°`) |

### Option A: With Sapphire (`S_BlurMoCurves`)
- Apply **two separate `S_BlurMoCurves`** instances per middle clip (Instance 1 = `Slide In`, Instance 2 = `Slide Out`).
- Always set `Wrap X = Reflect` for horizontal slides and `Wrap Y = Reflect` for vertical slides to eliminate black bars.

### Option B: Native AE 2020 Fallback (Zero Plugins)
- Apply `Motion Tile` (`ADBE Tile`): `Output Width: 250`, `Output Height: 250`, `Mirror Edges: true`.
- Apply two `Transform` (`ADBE Geometry2`) effects (one for Slide In, one for Slide Out) with `Shutter Angle: 180`, shifting `Position` by `±comp.width * 0.5` (horizontal) or `±comp.height * 0.5` (vertical) with steep `Easy Ease` (`influence: 85%` at the cut side, `15%` at the rest side).

## 3. Post-Slide Pre-Compose & Zoom Out
To keep clips from looking stiff after sliding:
1. Pre-Compose each clip individually (`Move all attributes`) so the slide effects live inside the pre-comp.
2. Add a smooth **Zoom Out** on the pre-composed clip:
   - With `S_BlurMoCurves`: `Z Dist: 0.5 -> 1.0`, `Center Y` adjusted up onto the face, diagonal S-curve ease.
   - Native AE 2020 Fallback: `Transform` `Scale: 135% -> 104%` centered on the face with S-curve ease.

## 4. Secret 20-Frame Directional Blur Cut Bridge
Add a **20-frame** Adjustment Layer (`10 frames` before cut + `10 frames` after cut) centered directly on every cut point:
- Effect: `BCC Directional Blur` (if installed) or **Native AE 2020 `Directional Blur` (`ADBE Motion Blur`)**.
- Keyframes on `Blur Length`:
  - `cut - 10f`: `0`
  - `cut`: `50`
  - `cut + 10f`: `0`
- Apply `Easy Ease` (`F9`) pulling outer handles inward toward the cut.
- Set `Direction` angle to **`90°`** for Left/Right slides and **`0°`** (or **`-180°`**) for Up/Down slides.
