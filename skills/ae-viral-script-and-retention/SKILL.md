---
name: ae-viral-script-and-retention
description: Viral Shorts Script Engineering, Retention Pacing, Word-Synced Audio Mix, and No-Freeze Camera Discipline (55-70s Storytelling Shorts & 15-25s Clipping) — distilled from measured 20-short style benchmarks and free local TTS workflows.
---

# Viral Shorts Script Engineering, Retention & Audio Mix

Use this skill **before touching After Effects** whenever building a voiceover-driven YouTube Short, TikTok, Reels story, educational/history/science breakdown, or Content Rewards faceless clip. It turns raw topics into high-retention scripts, exact audio pacing, and frame-accurate timing contracts.

## 1. Format & Retention Targets (Measured Benchmarks)
- **Faceless Storytelling / History / Science / Geopolitics (YouTube Shorts)**: **55-70 seconds** (median ~60s), `1080x1920`, `30 fps`. YouTube Shorts rewards 55-65s videos with stronger watch-time weight than 30s clips when retention holds.
- **High-Energy Sports / Creator Clipping (Content Rewards / TikTok)**: **15-25 seconds**, `1080x1920` (or `1080x1080` square for football edits), `30 fps`.
- **Zero-Intro / Zero-Outro Rule**: Voice starts on **frame 1-4**. No logo reveal, no channel intro, no outro card, no CTA. End cleanly on the final word.
- **Related Video Funnel**: Pair every viral Short with a related long-form YouTube video (`Related Video` link) to funnel Short traffic into higher-RPM long-form watch hours.

## 2. Mandatory Fact-Check Gate (Zero-Hallucination Rule)
1. Research and lock real facts FIRST (exact years, numbers, country borders, flag colors, physical mechanisms) before writing line 1.
2. Never invent dates, statistics, or quotes.
3. For long videos (`10-20 min`), break production into **3-5 minute** modular chunks and never produce more than **2 full videos per agent chat** to avoid context degradation.

## 3. The 6-Beat Viral Script Formula (20/20 Measured Shorts)
Target ~13.5 words median per sentence, plain spoken language:
1. **Paradox Opener (Sentence 1, 10-16 words, 0-3s)**: Absurd/impossible true fact or high-stakes hypothetical with zero setup (e.g., *74 soldiers collapsed a giant iron bridge just by marching across it.*).
2. **Concrete Setting (1-2 lines)**: Year, place, named everyman, concrete numbers, present tense.
3. **Escalation (3-6 beats)**: Stakes climb step-by-step with short dialogue or 1-2 dry contrast jokes (*Luckily ... / Unluckily ...*).
4. **Mystery Beat / Re-Hook (Every 10s)**: Pattern interrupt or question (*Wait, how...?*) every ~10 seconds so attention never flatlines.
5. **The Pivot (*You see,* / *Here is why:*)**: Reveal the real mechanism via an everyday physical analogy.
6. **Ironic Payoff (Last 1-2 sentences)**: Short callback twist landing directly on the final word.

**Show, Do Not Repeat**: Never narrate what the viewer already sees on screen.

## 4. Narration Pacing, Free TTS & Word-Level Sync
- **Speaking Rate**: **3.5-4.1 words/second** (sweet spot `3.7 w/s`).
- **Zero Dead Air**: Strip silent gaps so total word pauses `> 0.25s` stay under `1.0s` across the entire video.
- **Free Commercial-Safe TTS**: Local **Piper TTS** (`OHF-Voice/piper1-gpl`) + local Whisper word timestamps (`words.json`), **Microsoft ClipChamp**, or **Google AI Studio**.
- **0-3 Frame Visual Lead Rule**: Every camera kick, flash, SFX hit, or prop reveal must land **0-3 frames BEFORE** its trigger word in `words.json`.

## 5. Audio Mix & Loudness Standards
- **Integrated Loudness**: **-14 LUFS**.
- **Level Staging**: Voiceover `0 dB`, Music bed `-12 to -18 dB` under speech (ducked `-5 to -10 dB` below voice), SFX `-6 to -10 dB`.
- Lock picture timing before finalizing SFX so cues never drift.

## 6. No-Freeze Camera & Motion Discipline
- **No Static Holds**: Never freeze the frame for `>= 12 frames`. Keep a **creeping push-in (`0.15%-0.35% scale/frame`)**, bumping to **`0.6%/frame`** on punch words.
- **Ease-Out Bursts**: Camera transitions peak on frame 1 and decay over `8-10 frames` (`ae_set_keyframe_ease` `preset: "fast_in"`).
- **Impact Shakes**: Flip sign every frame and decay over **7 frames** (`~0.23s` at 30fps).
- **Pre-Render Contact Sheet Gate**: Always run `ae_contact_sheet` (5-6 key beats) before final render.
