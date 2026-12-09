---
name: ae-viral-minimal-and-clipping
description: Viral Minimal Storytelling Reels & Content Rewards Clipping playbook (15-25s 9:16) — Clean White/Grid BG, Chained Null Camera Rig, Free Realistic Shadow, B&W Tint + Red Accent, CC Cylinder 3D Flying Paper/Bills, Circular Carousels, and Texture Polish in AE 2020.
---

# Viral Minimal Storytelling & Content Rewards Clipping (AE 2020)

Use this style for **Content Rewards / Whop Clipping**, Instagram Reels, TikTok storytelling, creator/athlete bios, and stat breakdowns where low cognitive load and high retention beat noisy over-edited effects.

## 1. Viral Clipping & Retention Specs
- **Canvas**: `1080×1920` (9:16 vertical), **`30 fps`**.
- **Duration**: Target **15–25 seconds** (18s sweet spot). Cut all filler, pauses, and repetitive shots; every 2–3 seconds must introduce a new visual beat synced to the voiceover or music.
- **0–2s Hook**: Open immediately on the core subject + bold red accent keyword/number.
- **Motion Blur Polish**: Set Comp Settings -> Advanced -> **`Shutter Angle = 80`**, **`Shutter Phase = -40`** for crisp, subtle minimal motion blur.

## 2. Clean Minimal Background + Feathered Grid (100% Native AE 2020)
1. Create a White Solid (`whitebg`) at the bottom of the stack (`#FFFFFF`).
2. Duplicate `whitebg`, rename to `grid`, and apply **`Grid` (`ADBE Grid`)**:
   - `Color = Black (#000000)`
   - `Border = 2`
3. **Pre-Compose `grid`** (`Move all attributes`) so masks affect the rendered grid.
4. Add a centered **Ellipse Mask** (`ae_add_mask`, `shape: "ellipse"`, `feather: 200`, adjust `expansion` so the grid fades gently into white edges).
5. Apply **`Roughen Edges`** (`Border = 0.3`, `Complexity = 10`) + **`Fast Box Blur`** (`Blur Radius = 1`) on the pre-composed `grid` layer for a subtle tactile print texture.

## 3. Chained Null Camera Rig (Zero-Stop Momentum)
Never animate a single layer's Position/Scale repeatedly — chain Null controllers so camera momentum **never freezes** between scenes:
1. Create `Null 1` (`all_1`) and parent **ALL** scene assets (subjects, text, UI badges, flying bills, carousels) to `all_1`.
2. Animate `all_1` (`Scale` zoom-in or `Position` pan) with a **fast-left Speed Graph** (`ae_set_keyframe_ease` `preset: "fast_in"` or `"s_curve"`) so the scene arrives fast and drifts slowly while the viewer reads.
3. For the next camera move, create `Null 2` (`all_2`), parent `all_1 -> all_2`, and start `all_2`'s keyframes **BEFORE** `all_1` finishes moving (overlapping momentum!). Repeat (`all_2 -> all_3 -> all_4...`) for every scene transition.
4. Add subtle continuous life to `all_1`'s `Position` via expression:
   ```javascript
   wiggle(0.7, 10)
   ```

## 4. Subject Styling & Free Realistic Shadow (No Shadow Studio Plugin Needed!)
- **B&W + Red Focal Contrast**:
  - Apply **`Tint`** (Black & White) + subtle **`Curves`** S-curve + **`CC Light Sweep`** (`Shape: Smooth`, low `Intensity`, thin `Edge Thickness` for clean rim backlight) on the cutout subject.
  - Pair with **Red Accent Text** (`#E52525`) for the key city, name, or stat.
- **Free Realistic Drop Shadow (Native AE 2020 Shadow Studio Alternative)**:
  1. Duplicate the cutout subject layer, place the copy directly underneath (`subject_shadow`), and remove visual effects from it.
  2. Apply via `ae_apply_effect_stack`:
     - **`Fill`** (`Color = #000000`)
     - **`CC Radial Fast Blur`** (shift `Center` slightly opposite the light source, raise `Amount` for directional depth shadow)
     - **`Grow Bounds`** (raise `Pixels` e.g. `150` so the shadow never clips at layer boundaries!)
     - **`Fast Box Blur`** (`Blur Radius = 7`)

## 5. 3D Flying Paper / $100 Bills (`CC Cylinder` — 100% Native AE 2020)
Use this to fly screenshots, headlines, or $100 bills across the frame to cover scene swaps:
1. Pre-compose the graphic/bill (`bill_inner`), open it, and **expand comp dimensions** (e.g., `1920×1080` or `2500px` wide) so edges don't clip when curved.
2. Animate slight `Position` + `Rotation` across ~3–4s with fast-left ease (`fast_in`).
3. Pre-compose a second time (`bill_cylinder`) and apply **`CC Cylinder`**:
   - Keyframe `Rotation X / Y / Z`: e.g., Start `80, 140, 140` -> End `-35, -40, -35` with fast-left ease.
   - Animate layer `Position` sweeping left-to-right across the main comp, add **`Drop Shadow`** (`Distance: 0`, `Softness: 80+`), and enable `Motion Blur`.
4. Duplicate 3–4 times, vary angles/directions, and stagger start times by 3–6 frames so bills/papers organically wipe the old visual out and reveal the next stat!

## 6. Clean Mask Wipe Reveal & Circular Fan-Out Carousel
- **Hard-Edge Stat Reveal (e.g., `5x`, `$400M`)**:
  - Pre-compose the number, animate `Position` sliding up fast (`fast_in`), pre-compose again, and apply a crisp `rect` mask (`ae_add_mask`, `feather: 0`) so it emerges cleanly out of thin air.
- **Circular Fan-Out Carousel (Album Covers / Logos / Achievements)**:
  1. Place items in a dedicated pre-comp (`covers`), move every item's **Anchor Point** far below center (`Y + 300..500px`).
  2. Keyframe `Rotation` fanning evenly into a full circle (`0°, 45°, 90°, ...`) with `fast_in` ease + `Opacity 0% -> 100%` + `Drop Shadow` (`Distance: 0`, `Softness: 150`).
  3. Parent all items to a center Null rotating `-90°` while fanning out, then collapse back to `0°` and stagger out-points by 1 frame each for a slick rapid exit.

## 7. Final Texture Grit Polish (Adjustment & Overlay Stack)
- **Paper/Dust Texture** (top layer): `Blending Mode = SCREEN`, `Opacity = 40%–50%`, add `Curves` to deepen blacks so only clean grain shows.
- **Halftone/Dot Texture**: `Blending Mode = SOFT_LIGHT` (`20%`) or `MULTIPLY` (`18%`).
- **Top Adjustment Layer**: **`CC Vignette`** (subtle edge focus).
- Finish with **`ae_contact_sheet`** across 5–6 beats to verify clean typography, zero clipped shadows, and crisp framing.

## 8. Reframe & Export for TikTok / Reels (Content Rewards)
- **Target comps**: `1080×1920` (9:16 TikTok / Reels / Shorts) or `1080×1080` (square feed), **30 fps**. Re-crop landscape `16:9` source footage by scaling the layer to **≥ 200%** and re-centering the subject.
- **Safe Zone — keep the middle 60% clean**: TikTok's right rail (like/comment/share buttons), top bar, and bottom caption/username overlay cover the edges. Faces, keywords, numbers and key text must stay inside the **central 60% of width AND height** — never place critical content in the outer 20% on any side. Verify with `ae_contact_sheet` before rendering.
- **Render**: call `ae_render_templates` to list the AE output-module templates on the machine, pick an **H.264** template (e.g. "H.264 - Match Render Settings - 15 Mbps", VBR 2-pass, ~10–15 Mbps for 1080p), then `ae_render` (or `queueOnly: true` + `ae_exec_menu` to start the render queue manually). Keep **Maximum Render Quality ON** when the layer was scaled ≥ 200% so the upscale stays sharp — soft/blurry clips get penalized by platform recompression.
