---
name: ae-sfx-overlays-and-asset-pack
description: Organizing and auto-integrating local Editing Asset Packs (SFX whooshes/risers/impacts, Film Burns, Light Leaks, CRT/Paper Overlays, Green-Screen Memes via Keylight 1.2, and PNG callouts) directly into After Effects 2020 timelines.
---

# SFX Layering, Overlays, Memes & Local Asset Pack Integration (AE 2020)

Use this skill whenever the user has a local folder of editing assets (SFX, Overlays, Memes, PNGs) and wants After Effects to add tactile sound design, organic textures, and high-retention visual interrupts.

## 1. Recommended Local Asset Folder Structure
Keep large binary asset packs on a local drive (never commit them to Git) and import only the needed clips via `ae_import`:
- `SFX/Whooshes/` — transition swooshes (`0.2s-0.5s`)
- `SFX/Risers/` — tension build-ups (`1.0s-2.5s`)
- `SFX/Impacts/` — bass drops, sub-hits, cinematic booms
- `SFX/UI_and_Pops/` — text pops, camera shutters, glitch zaps, cash registers
- `SFX/Memes/` — short punchline sound cues
- `Overlays/Film_Burns/` & `Overlays/Light_Leaks/` — dark-background organic flashes
- `Overlays/Textures/` — paper grit, dust/scratches, CRT scanlines, halftone dots
- `Memes/GreenScreen/` — HD green-screen reaction clips
- `PNGs/` — transparent arrows, circles, paper rips, icons, UI badges

## 2. Beat-Synced Sound Design Placement
Layer SFX directly against beat/scene markers (`ae_analyze_audio_beats` / `ae_analyze_scenes`):
- **Before Drop / Reveal (`Riser`)**: Tail ends at `beat - 0.05s` | `-10 to -8 dB`
- **Beat Drop / Goal / Twist (`Bass Drop / Impact`)**: Peak at `beat - 0.03s` (0-3f lead) | `-6 to -4 dB`
- **Slide / Whip-Pan / Zoom (`Whoosh`)**: Center on cut frame | `-8 to -6 dB`
- **Text Pop / Stat / Arrow (`Pop / Click`)**: `1 frame` before 100% scale | `-10 dB`
- **Glitch Bridge (`Digital Zap / Static`)**: Exact `0.15s-0.30s` bridge window | `-9 dB`

Keep Voiceover at `0 dB`, Music ducked to `-12 to -18 dB` under speech, and SFX at `-6 to -10 dB` (Master `< -1 dB`).

## 3. Overlay Blending Cheat Sheet (100% Native CPU-Safe AE 2020)
Set blending modes via `ae_set_layer`:
- **Film Burns & Light Leaks (Cut Bridges)**: `blendingMode: "SCREEN"` (or `"ADD"`), `opacity: 55-85%`, centered over hard cuts (`0.4s-0.8s`). Add **Curves** pulling bottom-left black point right if blacks look milky grey.
- **Dust, Scratches & Film Grain**: `blendingMode: "SCREEN"`, `opacity: 30-45%` (turn OFF if grain bloats 2K/4K bitrate).
- **Paper Grit, Halftone & Grunge**: `blendingMode: "SOFT_LIGHT"` (`18-25%`) or `"MULTIPLY"` (`15-20%`).
- **CRT / Scanlines**: `blendingMode: "OVERLAY"` (`15-25%`) or native **Venetian Blinds** fallback.

## 4. Green-Screen Memes & Transparent PNG Callouts (AE 2020 Built-In)
- **Green-Screen Keying (Zero Plugins)**:
  1. Apply built-in **Keylight (1.2)** (`ADBE Keylight 906`).
  2. Set `Screen Colour` to the green background RGB.
  3. Clean edges in `Screen Matte`: `Clip Black = 5-15`, `Clip White = 85-95`.
  4. Keep inserts short (`0.8s-2.0s`), `Scale 80% -> 100%` pop (`4 frames`, `fast_in`) + pop SFX.
- **Transparent PNG Callouts**:
  - Verify real alpha transparency via `ae_save_frame` (reject fake checkerboard PNGs).
  - Animate with `Wipe` / `Radial Wipe` or `Scale 0% -> 110% -> 100%` (`6 frames`) + **Drop Shadow** (`Distance 8`, `Softness 15`).
  - Keep memes and arrows inside the **Middle-60% Safe Zone** on 9:16 TikTok/Reels.
