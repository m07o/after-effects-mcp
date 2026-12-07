---
name: ae-editing-grammar-and-timing
description: Core After Effects 2020 editing grammar, effect budget, energy arc, beat extraction, plugin auto-detection, and mandatory ae_save_frame visual verification loop. Load before any AE edit.
---

# After Effects 2020 Editing Grammar & Timing

## 1. Environment & AE 2020 Compatibility Rules
- **Target Version**: Adobe After Effects 2020 (v17.7).
- **Track Mattes**: In AE 2020, a track matte layer MUST sit directly above the layer it mattes (`trackMatteType`). Never use AE 2023+ APIs such as `setTrackMatte()`.
- **Plugin Auto-Detection**: Always call `ae_search_effects` before applying any third-party plugin (`Twixtor`, `S_BlurMoCurves`, `S_Shake`, `BCC`, `Looks`, `Deep Glow`, `Glitchify`). If a plugin is missing, automatically fall back to the Native AE 2020 equivalent documented in each skill.
- **Smooth Motion Defaults**: For edits, enable **Motion Blur** on all animated layers and the comp (`comp.motionBlur = true`), and use **Pixel Motion** (`FrameBlendingType.PIXEL_MOTION`)—never `FRAME_MIX`—when time-remapping clips to avoid ghosting.
- **No Black Borders**: Keep clip scale `>= 104%` (or apply `Motion Tile` with `Mirror Edges = true`) whenever adding camera shake, zoom, or slide transitions.

## 2. Beat & Drop Detection Before Cutting
1. Inspect the audio duration with `ffprobe` and lock the composition duration to match the audio exactly.
2. Extract Kick/Bass beats using a `180Hz` lowpass filter (`ffmpeg -i audio.mp3 -af "lowpass=f=180" ...` + Python energy onset detection) OR in AE via `Convert Audio to Keyframes` (`Both Channels` spikes).
3. Classify timestamps into:
   - **Main Drops** (highest bass onset jumps): reserve heavy impact effects here.
   - **Regular Beats**: use clean hard cuts or subtle camera movement.
   - **Tension Pauses / Breathers**: slow motion or gentle slow zoom with zero shake/flash.

## 3. Effect Budget & Energy Arc (From Classic Editing Grammar)
- **70/30 Effect Budget**: At least 70% of cuts should be clean Hard Cuts or subtle motion; reserve heavy effects (Shake, Exposure Flash, Glitch, Speed Ramp) strictly for **Drops** and major scene transitions so the viewer does not become numb.
- **Standard 30s–45s Edit Energy Arc**:
  - **Hook (0–4s)**: Strongest opening visual or buildup, slow zoom (`104% -> 114%`), clean fade-in (`0.3s–0.4s`), optional viral intro typography.
  - **Buildup (4s–Drop 1)**: Rhythmic hard cuts on beats, alternating wide and close-up framing, centered subject faces.
  - **Drop 1**: Impact moment—Zoom Punch + short Shake (`0.20s–0.30s` max) + Exposure Flash (`0.12s–0.18s`).
  - **Action Beats**: Clean rhythmic cuts on beats; alternate horizontal/vertical slide transitions if using stylized transitions.
  - **Tension Pause**: Brief slow-down (`1.5s–2.5s`) right before the climax drop.
  - **Climax Drop**: Velocity / Time Remap Speed Ramp + Zoom Punch + short Shake + Flash.
  - **Outro (last 4–8s)**: Celebration / emotional payoff, smooth slow-mo, audio + video fade-out over the final `1.5s`.

## 4. Mandatory Visual Self-Review (`ae_save_frame`)
After building or modifying any edit, ALWAYS call `ae_save_frame` on 4–6 key timestamps (Hook, Drop 1, Speed Ramp mid-frame, Climax, Outro) and visually inspect the rendered PNGs for:
- Black edges or un-mirrored borders
- Ghosting / double images (switch `FRAME_MIX` -> `PIXEL_MOTION`)
- Over-exposed flashes or clipped highlights
- Off-center faces (adjust Position / Anchor Point / `Center X, Y`)
Fix any defect immediately, re-render the affected frame, and call `ae_save_project`.
