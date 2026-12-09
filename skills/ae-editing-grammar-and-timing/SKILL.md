---
name: ae-editing-grammar-and-timing
description: Core After Effects 2020 editing grammar, MANDATORY Pre-Production Discussion & Storyboard Gate, viral duration advice, effect budget, energy arc, beat extraction, plugin auto-detection, and ae_contact_sheet visual verification. Load before ANY AE edit.
---

# After Effects 2020 Editing Grammar, Planning & Timing

## 0. MANDATORY Pre-Production Discussion & Storyboard Gate (BEFORE Touching AE!)
**NEVER jump straight into `ae_create_comp` or building a timeline on a new edit without planning and discussing with the user first** (unless the user explicitly says "skip planning and execute directly"):
1. **Inspect First**: Check footage duration/highlights (via FFmpeg contact sheet) and analyze audio beats/drops (`ae_analyze_audio_beats`, `addMarkers: false`).
2. **Actively Challenge Duration & Retention**:
   - For **Viral Clipping / Content Rewards / TikTok / Instagram Reels**, **15–25 seconds** retains dramatically better than 45s+.
   - If the user's audio or requested length (e.g., 45s) feels padded or repetitive for the available footage, **proactively tell the user** and propose trimming to the sharpest 15–25s hook-to-payoff arc before editing!
3. **Choose ONE Cohesive Style** (never mash every effect into one video):
   - *Minimal Viral Storytelling / Clipping* (`ae-viral-minimal-and-clipping`)
   - *Documentary 3D Camera Collage* (`ae-documentary-3d-camera`)
   - *High-Energy Sports / AMV Beat Edit* (`ae-smooth-velocity-and-zoom`, `ae-smooth-slide-transitions`, `ae-microwave-boomerang-edit`)
4. **Enforce Rising Chronological Story Order**:
   - Build tension -> Key skill/turning point -> Silence/Tension pause -> **Climax / Goal / Payoff** -> Aftermath / Celebration Outro.
   - **NEVER** place celebrations before the climax or jump backwards in the story!
5. **Present a Shot-by-Shot Storyboard Table** (Timeline `in -> out`, Raw Source `in -> out`, What happens in the shot, Planned move/effect) and **ask the user to approve or tweak** before executing in After Effects.

## 1. Environment & AE 2020 Compatibility Rules
- **Target Version**: Adobe After Effects 2020 (v17.7).
- **Track Mattes**: In AE 2020, a track matte layer MUST sit directly above the layer it mattes (`trackMatteType`). Never use AE 2023+ APIs such as `setTrackMatte()`.
- **Splitting Layers**: Use `ae_split_at_times` or `ae_layer_op` (`op: "split"`, which uses AE 2020-safe `duplicate + trim`) — never rely on undocumented `layer.split()`.
- **Plugin Auto-Detection**: Always call `ae_search_effects` before applying any third-party plugin (`Twixtor`, `S_BlurMoCurves`, `S_Shake`, `BCC`, `Looks`, `Deep Glow`, `Glitchify`, `Shadow Studio`, `Twitch`). If missing, automatically use the Native AE 2020 fallback documented in each skill.
- **GPU / Mercury Software Only — BAN `VR *` effects**: when `File > Project Settings > Video Rendering and Effects` is set to **Software Only**, any `VR *` effect (`VR Chromatic Aberrations`, `VR Glow`, ...) hard-fails with a red banner ("This effect requires GPU acceleration") — never use them in that mode. CPU-safe replacements: `Shift Channels` (RGB split), `Wave Warp` (displacement), `Transform`, `Fast Box Blur`. Other GPU effects (Lumetri, CC Force Motion Blur) do fall back to CPU but render slower — preview at **Half resolution** and purge cache (`Edit > Purge > All Memory`) between batches.
- **Smooth Motion Defaults**: Enable **Motion Blur** (`comp.motionBlur = true`) and **Pixel Motion** (`FrameBlendingType.PIXEL_MOTION`) — never `FRAME_MIX` — on time-remapped clips to avoid ghosting.
- **No Black Borders**: Keep clip scale `>= 104%` (or apply `Motion Tile` with `Mirror Edges = true`) whenever adding shake, zoom, or slide transitions.

## 2. Beat & Drop Detection
1. Lock the comp duration to match the chosen audio cut exactly.
2. Call `ae_analyze_audio_beats` (`mode: "bass"`, `addMarkers: true`) to place green Beat markers and red DROP markers directly on the comp.
3. **Tuning `sensitivity` / `minGapSec` (aim for 9–16 markers on a TikTok cut, not 98)**:
   - First run with **`addMarkers: false`** and inspect `beatCount` in the result — iterate BEFORE committing markers.
   - Dense edit (cut on every hi-hat): defaults (`sensitivity: 1.45`, `minGapSec: 0.25`) are fine.
   - Strong-hits-only style (rdylt09 "hard/smooth TikTok" lands on **9–16 audible markers**): raise to **`sensitivity: 1.7–2.2`** and **`minGapSec: 0.5–0.8`**.
   - Still >30 markers on a 30–60s song → push `sensitivity` toward `2.2+`; <6 markers → step it down by 0.2.
   - Once `beatCount` is in range, re-run with `addMarkers: true` + `clearExistingMarkers: true`.
4. **Long VOD / podcast / match (Clipping)**: scene cuts, not beats, drive the edit — call **`ae_analyze_scenes`** (`threshold: 0.35` default; `0.25` = more cuts, `0.5` = only major shot changes; `minGapSec: 0.5`) and place Scene markers the same way. Note: FFmpeg's scene score is **luma-weighted** — a cut that only changes color at the same brightness (graphic swaps, similar-luma shots) can score near 0; if a clearly visible cut is missed, lower `threshold` toward `0.15–0.25`.
5. Classify moments:
   - **Main Drops**: reserve impact effects (Velocity/Speed Ramp, Zoom Punch, short 0.20s–0.30s Shake, 0.12s–0.18s Flash).
   - **Regular Beats**: clean Hard Cuts or subtle camera drift.
   - **Tension Pauses**: slow zoom or slow-mo with ZERO shake/flash.

## 3. Effect Budget (70/30 Rule)
- At least **70%** of cuts should be clean Hard Cuts or subtle motion; reserve heavy effects strictly for **Drops** and key story turns so the viewer doesn't suffer visual fatigue.
- Match effect intensity to audio energy: chill/smooth audio = clean minimal cuts; hard bass drops = punchy velocity & transitions.

## 4. Mandatory Visual Self-Review (`ae_contact_sheet`)
After building or editing any comp, ALWAYS call **`ae_contact_sheet`** on 5–6 key timestamps (Hook, Pre-Drop, Drop 1, Mid Transition, Climax, Outro) in a single call and inspect the rendered PNGs for:
- Black edges or un-mirrored borders
- Ghosting / double images (verify `PIXEL_MOTION`)
- Over-exposed flashes, crushed shadows, or unreadable text
- Off-center faces
Fix any defect immediately, re-check with `ae_contact_sheet` or `ae_save_frame`, and call `ae_save_project`.
