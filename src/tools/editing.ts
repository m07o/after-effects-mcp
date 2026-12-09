import { spawnSync } from "node:child_process";
import { existsSync, readFileSync, unlinkSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import type { McpServer } from "@modelcontextprotocol/sdk/server/mcp.js";
import { z } from "zod";
import { runJsx } from "../bridge.js";
import { compRef, defineTool, json, optionalLayerRef, propertyPath } from "../mcp.js";

interface BeatAnalysis {
  audioPath: string;
  mode: "bass" | "full";
  durationSec: number;
  beatsSec: number[];
  dropsSec: number[];
  beatCount: number;
  dropCount: number;
}

function analyzeAudioBeatsFfmpeg(
  audioPath: string,
  mode: "bass" | "full" = "bass",
  minGapSec = 0.25,
  sensitivity = 1.45
): BeatAnalysis {
  if (!existsSync(audioPath)) {
    throw new Error(`Audio file not found: ${audioPath}`);
  }

  const sampleRate = 8000;
  const ffArgs = ["-v", "error", "-i", audioPath, "-vn", "-ac", "1", "-ar", String(sampleRate)];
  if (mode === "bass") {
    ffArgs.push("-af", "lowpass=f=180");
  }
  ffArgs.push("-f", "s16le", "pipe:1");

  const proc = spawnSync("ffmpeg", ffArgs, { maxBuffer: 256 * 1024 * 1024 });
  if (proc.error) {
    throw new Error(`Failed to run ffmpeg: ${proc.error.message}`);
  }
  if (proc.status !== 0) {
    const errText = proc.stderr ? proc.stderr.toString("utf8").trim() : "unknown ffmpeg error";
    throw new Error(`ffmpeg failed (exit ${proc.status}): ${errText}`);
  }

  const buf = proc.stdout;
  const totalSamples = Math.floor(buf.length / 2);
  if (totalSamples === 0) {
    throw new Error("ffmpeg returned 0 audio samples.");
  }

  const durationSec = Number((totalSamples / sampleRate).toFixed(3));
  const hopSamples = Math.floor(sampleRate * 0.02); // 20ms windows
  const energies: number[] = [];

  for (let i = 0; i + hopSamples <= totalSamples; i += hopSamples) {
    let sumSq = 0;
    for (let j = 0; j < hopSamples; j++) {
      const sample = buf.readInt16LE((i + j) * 2) / 32768;
      sumSq += sample * sample;
    }
    energies.push(Math.sqrt(sumSq / hopSamples));
  }

  // Compute positive spectral/RMS flux (onset strength)
  const flux: number[] = new Array(energies.length).fill(0);
  if (energies.length > 0) {
    flux[0] = energies[0];
  }
  for (let i = 1; i < energies.length; i++) {
    const diff = energies[i] - energies[i - 1];
    flux[i] = diff > 0 ? diff : 0;
  }

  // Local moving average threshold (1-second window = 50 hops)
  const win = 25;
  const peaks: { time: number; strength: number; energy: number }[] = [];
  const minGapHops = Math.max(1, Math.round(minGapSec / 0.02));
  let lastPeakIdx = -minGapHops;

  for (let i = 0; i < flux.length - 1; i++) {
    const val = flux[i];
    if (val <= 0) continue;
    if ((i > 0 && val < flux[i - 1]) || val < flux[i + 1]) continue;

    let localSum = 0;
    let count = 0;
    const start = Math.max(0, i - win);
    const end = Math.min(flux.length - 1, i + win);
    for (let j = start; j <= end; j++) {
      localSum += flux[j];
      count++;
    }
    const localMean = count > 0 ? localSum / count : 0;
    if (val > Math.max(0.015, localMean * sensitivity) && i - lastPeakIdx >= minGapHops) {
      peaks.push({
        time: Number((i * 0.02).toFixed(3)),
        strength: val,
        energy: energies[i],
      });
      lastPeakIdx = i;
    }
  }

  const beatsSec = peaks.map((p) => p.time);

  // Identify main drops: top onset+energy peaks separated by at least 4 seconds
  const sortedByImpact = [...peaks].sort((a, b) => b.strength * b.energy - a.strength * a.energy);
  const drops: number[] = [];
  const maxDrops = Math.max(2, Math.min(6, Math.round(durationSec / 12)));
  for (const p of sortedByImpact) {
    if (drops.length >= maxDrops) break;
    if (drops.every((d) => Math.abs(d - p.time) >= 4.0)) {
      drops.push(p.time);
    }
  }
  drops.sort((a, b) => a - b);

  return {
    audioPath,
    mode,
    durationSec,
    beatsSec,
    dropsSec: drops,
    beatCount: beatsSec.length,
    dropCount: drops.length,
  };
}

interface SceneAnalysis {
  videoPath: string;
  threshold: number;
  minGapSec: number;
  sceneCount: number;
  scenesSec: number[];
}

function analyzeScenesFfmpeg(videoPath: string, threshold = 0.35, minGapSec = 0.5): SceneAnalysis {
  if (!existsSync(videoPath)) {
    throw new Error(`Video file not found: ${videoPath}`);
  }

  // ffmpeg runs inside tmpdir with a plain relative score file, because Windows
  // tmp paths contain a colon that would break the filter option parser.
  const scoreName = `ae-scenes-${process.pid}-${Date.now()}.txt`;
  const ffArgs = [
    "-v", "error",
    "-nostats",
    "-i", videoPath,
    "-vf", `select='gt(scene,${threshold})',metadata=print:file=${scoreName}`,
    "-an",
    "-f", "null",
    "-",
  ];

  try {
    const proc = spawnSync("ffmpeg", ffArgs, { cwd: tmpdir(), maxBuffer: 64 * 1024 * 1024 });
    if (proc.error) {
      throw new Error(`Failed to run ffmpeg: ${proc.error.message}`);
    }
    if (proc.status !== 0) {
      const errText = proc.stderr ? proc.stderr.toString("utf8").trim() : "unknown ffmpeg error";
      throw new Error(`ffmpeg failed (exit ${proc.status}): ${errText}`);
    }

    const scorePath = join(tmpdir(), scoreName);
    if (!existsSync(scorePath)) {
      // No file means the detector never fired: a static video with no cuts above threshold.
      return { videoPath, threshold, minGapSec, sceneCount: 0, scenesSec: [] };
    }

    const text = readFileSync(scorePath, "utf8");
    const times: number[] = [];
    const re = /pts_time:([0-9]+(?:\.[0-9]+)?)/g;
    let m: RegExpExecArray | null;
    while ((m = re.exec(text)) !== null) {
      times.push(Number(m[1]));
    }
    times.sort((a, b) => a - b);

    const scenes: number[] = [];
    for (const t of times) {
      if (scenes.length === 0 || t - scenes[scenes.length - 1] >= minGapSec) {
        scenes.push(Number(t.toFixed(3)));
      }
    }

    return { videoPath, threshold, minGapSec, sceneCount: scenes.length, scenesSec: scenes };
  } finally {
    try {
      const scorePath = join(tmpdir(), scoreName);
      if (existsSync(scorePath)) { unlinkSync(scorePath); }
    } catch {
      // Best-effort cleanup; a leftover temp file must not fail the tool.
    }
  }
}

export function register(server: McpServer): void {
  defineTool(
    server,
    "ae_analyze_audio_beats",
    {
      title: "Analyze audio beats & drops",
      description:
        "Analyze an audio file using FFmpeg (default: 180Hz lowpass bass/kick filter) to detect beat timestamps " +
        "and main drop timestamps. Optionally places markers directly onto a composition or layer in After Effects.",
      inputSchema: {
        audioPath: z.string().describe("Absolute path to the local audio file (.mp3, .wav, .m4a, etc.)."),
        mode: z
          .enum(["bass", "full"])
          .optional()
          .describe("'bass' isolates Kick/808 drops via 180Hz lowpass (recommended). Default: 'bass'."),
        minGapSec: z
          .number()
          .min(0.05)
          .max(5)
          .optional()
          .describe("Minimum gap between detected beats in seconds. Default: 0.25."),
        sensitivity: z
          .number()
          .min(1.0)
          .max(4.0)
          .optional()
          .describe("Onset threshold multiplier (lower = more beats, higher = only strong hits). Default: 1.45."),
        addMarkers: z
          .boolean()
          .optional()
          .describe("If true, automatically add Beat and DROP markers onto the target comp/layer in AE."),
        comp: compRef,
        layer: optionalLayerRef,
        clearExistingMarkers: z
          .boolean()
          .optional()
          .describe("When addMarkers=true, remove existing markers first. Default: false."),
      },
    },
    async (args) => {
      const analysis = analyzeAudioBeatsFfmpeg(
        args.audioPath,
        args.mode ?? "bass",
        args.minGapSec ?? 0.25,
        args.sensitivity ?? 1.45
      );

      if (!args.addMarkers) {
        return json(analysis);
      }

      const dropSet = new Set(analysis.dropsSec);
      const markers = analysis.beatsSec.map((t, idx) => ({
        time: t,
        comment: dropSet.has(t) ? `DROP ${analysis.dropsSec.indexOf(t) + 1}` : `Beat ${idx + 1}`,
        label: dropSet.has(t) ? 1 : 9, // Red for drops, Green for beats
      }));

      const markerRes = await runJsx(
        `
        var comp = AEMCP.comp(ARGS.comp);
        var target = (ARGS.layer !== undefined && ARGS.layer !== null)
            ? AEMCP.layer(comp, ARGS.layer).property('ADBE Marker')
            : comp.markerProperty;
        if (!target) { AEMCP.err('Target does not support markers.'); }
        if (ARGS.clearExistingMarkers) {
            while (target.numKeys > 0) { target.removeKey(1); }
        }
        var added = 0;
        for (var i = 0; i < ARGS.markers.length; i++) {
            var m = ARGS.markers[i];
            var mv = new MarkerValue(m.comment || '');
            if (m.label !== undefined) { mv.label = m.label; }
            target.setValueAtTime(m.time, mv);
            added++;
        }
        return { comp: comp.name, markersAdded: added };
        `,
        {
          args: {
            comp: args.comp,
            layer: args.layer,
            clearExistingMarkers: args.clearExistingMarkers ?? false,
            markers,
          },
          undo: "MCP: add beat markers",
        }
      );

      return json({ ...analysis, markersResult: markerRes });
    }
  );

  defineTool(
    server,
    "ae_analyze_scenes",
    {
      title: "Detect scene cuts in a video",
      description:
        "Detect scene changes in a long video (VOD, match, podcast, stream) with FFmpeg's scene detector " +
        "(select='gt(scene,threshold)') and return cut timestamps. Optionally places Scene markers directly " +
        "on a comp/layer — the fast path for Clipping / Content Rewards workflows. Requires FFmpeg on PATH.",
      inputSchema: {
        videoPath: z.string().describe("Absolute path to the local video file (.mp4, .mkv, .mov, ...)."),
        threshold: z
          .number()
          .min(0.01)
          .max(1)
          .optional()
          .describe(
            "Scene-change sensitivity 0.01-1. Default 0.35 (hard cuts, skips slow fades). " +
              "Lower (e.g. 0.25) = more cuts, higher (e.g. 0.5) = only major shot changes."
          ),
        minGapSec: z
          .number()
          .min(0.1)
          .max(60)
          .optional()
          .describe("Minimum gap between kept cuts in seconds. Default 0.5."),
        addMarkers: z
          .boolean()
          .optional()
          .describe("If true, automatically add Scene markers onto the target comp/layer in AE."),
        comp: compRef,
        layer: optionalLayerRef,
        clearExistingMarkers: z
          .boolean()
          .optional()
          .describe("When addMarkers=true, remove existing markers first. Default: false."),
      },
    },
    async (args) => {
      const analysis = analyzeScenesFfmpeg(args.videoPath, args.threshold ?? 0.35, args.minGapSec ?? 0.5);

      if (!args.addMarkers) {
        return json(analysis);
      }

      const markers = analysis.scenesSec.map((t, idx) => ({
        time: t,
        comment: `Scene ${idx + 1}`,
        label: 3, // Aqua, to keep scene cuts visually distinct from beat (green) / drop (red) markers
      }));

      const markerRes = await runJsx(
        `
        var comp = AEMCP.comp(ARGS.comp);
        var target = (ARGS.layer !== undefined && ARGS.layer !== null)
            ? AEMCP.layer(comp, ARGS.layer).property('ADBE Marker')
            : comp.markerProperty;
        if (!target) { AEMCP.err('Target does not support markers.'); }
        if (ARGS.clearExistingMarkers) {
            while (target.numKeys > 0) { target.removeKey(1); }
        }
        var added = 0;
        for (var i = 0; i < ARGS.markers.length; i++) {
            var m = ARGS.markers[i];
            var mv = new MarkerValue(m.comment || '');
            if (m.label !== undefined) { mv.label = m.label; }
            target.setValueAtTime(m.time, mv);
            added++;
        }
        return { comp: comp.name, markersAdded: added };
        `,
        {
          args: {
            comp: args.comp,
            layer: args.layer,
            clearExistingMarkers: args.clearExistingMarkers ?? false,
            markers,
          },
          undo: "MCP: add scene markers",
        }
      );

      return json({ ...analysis, markersResult: markerRes });
    }
  );

  defineTool(
    server,
    "ae_add_markers",
    {
      title: "Add timeline markers",
      description:
        "Add one or more timeline markers to a composition or a specific layer (useful for beat sync, " +
        "drop cues, and edit sections).",
      inputSchema: {
        comp: compRef,
        layer: optionalLayerRef,
        markers: z
          .array(
            z.object({
              time: z.union([z.number(), z.string()]).describe('Seconds, or frames as "48f".'),
              comment: z.string().optional().describe("Marker label text."),
              duration: z.number().min(0).optional().describe("Optional marker span duration in seconds."),
              label: z.number().int().min(0).max(16).optional().describe("AE label color index (0-16)."),
            })
          )
          .min(1),
        clearExisting: z.boolean().optional().describe("Clear existing markers on the target first. Default: false."),
      },
    },
    async (args) =>
      json(
        await runJsx(
          `
          var comp = AEMCP.comp(ARGS.comp);
          var hasLayer = (ARGS.layer !== undefined && ARGS.layer !== null);
          var layer = hasLayer ? AEMCP.layer(comp, ARGS.layer) : null;
          var target = layer ? layer.property('ADBE Marker') : comp.markerProperty;
          if (!target) { AEMCP.err('Target does not support markers.'); }

          if (ARGS.clearExisting) {
              while (target.numKeys > 0) { target.removeKey(1); }
          }

          var placed = [];
          for (var i = 0; i < ARGS.markers.length; i++) {
              var m = ARGS.markers[i];
              var t = AEMCP.time(comp, m.time);
              var mv = new MarkerValue(m.comment || '');
              if (m.duration !== undefined) { mv.duration = m.duration; }
              if (m.label !== undefined) { mv.label = m.label; }
              target.setValueAtTime(t, mv);
              placed.push({ time: t, comment: m.comment || '' });
          }

          return {
              comp: comp.name,
              target: layer ? layer.name : 'Composition',
              added: placed.length,
              totalMarkers: target.numKeys,
              markers: placed
          };
          `,
          { args, undo: "MCP: add markers" }
        )
      )
  );

  defineTool(
    server,
    "ae_apply_preset",
    {
      title: "Apply or search .ffx Animation Presets",
      description:
        "Apply an After Effects .ffx Animation Preset file to a layer (e.g., text animations like Fade Up Words, " +
        "Increase Tracking, custom CC or shake presets), OR pass searchQuery to discover installed .ffx preset paths.",
      inputSchema: {
        comp: compRef,
        layer: optionalLayerRef,
        presetPath: z
          .string()
          .optional()
          .describe("Absolute path to a .ffx preset file. Required unless searchQuery is provided."),
        searchQuery: z
          .string()
          .optional()
          .describe("Case-insensitive substring to search for .ffx files inside AE's Presets folders."),
        atTime: z
          .union([z.number(), z.string()])
          .optional()
          .describe("Optional comp time where the preset keyframes should start (moves comp.time before applying)."),
        limit: z.number().int().min(1).max(200).optional().describe("Max search results. Default: 40."),
      },
    },
    async (args) =>
      json(
        await runJsx(
          `
          function scanPresets(folder, query, out, limit) {
              if (!folder || !folder.exists || out.length >= limit) { return; }
              var items = folder.getFiles();
              for (var i = 0; i < items.length && out.length < limit; i++) {
                  var item = items[i];
                  if (item instanceof Folder) {
                      scanPresets(item, query, out, limit);
                  } else if (item instanceof File) {
                      var name = decodeURI(item.name);
                      if (name.length >= 4 && name.slice(-4).toLowerCase() === '.ffx') {
                          if (!query || name.toLowerCase().indexOf(query) !== -1) {
                              out.push({ name: name, path: item.fsName });
                          }
                      }
                  }
              }
          }

          if (ARGS.searchQuery && !ARGS.presetPath) {
              var q = ARGS.searchQuery.toLowerCase();
              var limit = ARGS.limit || 40;
              var results = [];
              var roots = [
                  new Folder(Folder.appPackage.fsName + '/Presets'),
                  new Folder(Folder.appPackage.parent.fsName + '/Presets')
              ];
              var adobeDocs = new Folder(Folder.myDocuments.fsName + '/Adobe');
              if (adobeDocs.exists) {
                  var sub = adobeDocs.getFiles();
                  for (var s = 0; s < sub.length; s++) {
                      if (sub[s] instanceof Folder && decodeURI(sub[s].name).indexOf('After Effects') === 0) {
                          roots.push(new Folder(sub[s].fsName + '/User Presets'));
                      }
                  }
              }
              var seen = {};
              for (var r = 0; r < roots.length && results.length < limit; r++) {
                  var tmp = [];
                  scanPresets(roots[r], q, tmp, limit - results.length);
                  for (var j = 0; j < tmp.length; j++) {
                      if (!AEMCP.own(seen, tmp[j].path)) {
                          seen[tmp[j].path] = true;
                          results.push(tmp[j]);
                      }
                  }
              }
              return { query: ARGS.searchQuery, found: results.length, presets: results };
          }

          if (!ARGS.presetPath) {
              AEMCP.err('Provide either presetPath (to apply) or searchQuery (to find .ffx files).');
          }
          var f = new File(ARGS.presetPath);
          if (!f.exists) { AEMCP.err('Preset file not found: ' + ARGS.presetPath); }

          var comp = AEMCP.comp(ARGS.comp);
          var layer = AEMCP.layer(comp, ARGS.layer);
          if (ARGS.atTime !== undefined) {
              comp.time = AEMCP.time(comp, ARGS.atTime);
          }
          layer.applyPreset(f);
          return {
              comp: comp.name,
              layer: layer.name,
              appliedPreset: f.fsName,
              time: comp.time,
              effects: AEMCP.effectList(layer)
          };
          `,
          { args, undo: "MCP: apply preset" }
        )
      )
  );

  defineTool(
    server,
    "ae_set_keyframe_ease",
    {
      title: "Shape keyframe Speed Graph curves",
      description:
        "Apply pro Speed Graph / temporal ease curves to an existing keyframed property without writing ExtendScript. " +
        "Supports named presets ('water_slide', 'fast_in', 'fast_out', 's_curve', 'snap_cut', 'beat_spike', " +
        "'linear') or custom inInfluence/outInfluence values.",
      inputSchema: {
        comp: compRef,
        layer: optionalLayerRef,
        property: propertyPath,
        preset: z
          .enum(["water_slide", "fast_in", "fast_out", "s_curve", "snap_cut", "beat_spike", "linear"])
          .optional()
          .describe(
            "'water_slide': fast start & end, slow middle (velocity edits); 'fast_in': sharp snap into key 1; " +
              "'fast_out': accelerates hard into final key; 's_curve': balanced smooth zoom; " +
              "'snap_cut': pulls outer keys hard toward middle cut key; 'beat_spike': hold flat baseline, " +
              "rush into a sharp spike at the middle key and back (beat-hit speed spikes: baseline keys at " +
              "hit minus/plus 0.7-1s, spike value AT the hit); 'linear': resets to linear."
          ),
        inInfluence: z.number().min(0.1).max(100).optional().describe("Custom incoming ease influence (0.1-100)."),
        outInfluence: z.number().min(0.1).max(100).optional().describe("Custom outgoing ease influence (0.1-100)."),
        inSpeed: z.number().optional().describe("Custom incoming speed. Default: 0."),
        outSpeed: z.number().optional().describe("Custom outgoing speed. Default: 0."),
      },
    },
    async (args) =>
      json(
        await runJsx(
          `
          var comp = AEMCP.comp(ARGS.comp);
          var layer = AEMCP.layer(comp, ARGS.layer);
          var prop = AEMCP.prop(layer, ARGS.property);
          var n = prop.numKeys;
          if (n < 2) { AEMCP.err('Property "' + prop.name + '" needs at least 2 keyframes (has ' + n + ').'); }

          function dimsFor(p) {
              var vt = p.propertyValueType;
              if (vt === PropertyValueType.TwoD) { return 2; }
              if (vt === PropertyValueType.ThreeD) { return 3; }
              return 1;
          }

          function makeEaseArr(dims, speed, infl) {
              var arr = [];
              var clamped = Math.max(0.1, Math.min(100, infl));
              for (var d = 0; d < dims; d++) { arr.push(new KeyframeEase(speed, clamped)); }
              return arr;
          }

          var dims = dimsFor(prop);
          var preset = ARGS.preset || null;

          for (var k = 1; k <= n; k++) {
              if (preset === 'linear') {
                  prop.setInterpolationTypeAtKey(k, KeyframeInterpolationType.LINEAR, KeyframeInterpolationType.LINEAR);
                  continue;
              }

              var inInf = ARGS.inInfluence !== undefined ? ARGS.inInfluence : 50;
              var outInf = ARGS.outInfluence !== undefined ? ARGS.outInfluence : 50;
              var inSpd = ARGS.inSpeed !== undefined ? ARGS.inSpeed : 0;
              var outSpd = ARGS.outSpeed !== undefined ? ARGS.outSpeed : 0;

              if (preset === 'water_slide') {
                  if (k === 1) { inInf = 33.33; outInf = 15; }
                  else if (k === n) { inInf = 15; outInf = 33.33; }
                  else { inInf = 85; outInf = 85; }
              } else if (preset === 'fast_in') {
                  if (k === 1) { inInf = 33.33; outInf = 10; }
                  else { inInf = 88; outInf = 33.33; }
              } else if (preset === 'fast_out') {
                  if (k === 1) { inInf = 33.33; outInf = 88; }
                  else { inInf = 10; outInf = 33.33; }
              } else if (preset === 's_curve') {
                  inInf = 65; outInf = 65;
              } else if (preset === 'snap_cut') {
                  if (k === 1) { inInf = 33.33; outInf = 85; }
                  else if (k === n) { inInf = 85; outInf = 33.33; }
                  else { inInf = 15; outInf = 15; }
              } else if (preset === 'beat_spike') {
                  // Parthedits "Twixtor on beat" pattern: baseline keys (30-40% speed at
                  // hit -/+ 20-30 frames) hold flat, then the curve rushes into the spike
                  // key and back out — short influence on the spike = sharp apex.
                  if (k === 1) { inInf = 50; outInf = 85; }
                  else if (k === n) { inInf = 85; outInf = 50; }
                  else { inInf = 15; outInf = 15; }
              }

              prop.setInterpolationTypeAtKey(k, KeyframeInterpolationType.BEZIER, KeyframeInterpolationType.BEZIER);
              prop.setTemporalEaseAtKey(k, makeEaseArr(dims, inSpd, inInf), makeEaseArr(dims, outSpd, outInf));
          }

          return {
              layer: layer.name,
              property: prop.name,
              preset: preset || 'custom',
              numKeys: n
          };
          `,
          { args, undo: "MCP: set keyframe ease" }
        )
      )
  );

  defineTool(
    server,
    "ae_precompose",
    {
      title: "Pre-compose layers",
      description:
        "Pre-compose one or more layers together (or each layer individually when individually=true), " +
        "with optional Motion Blur and Pixel Motion frame blending enabled automatically.",
      inputSchema: {
        comp: compRef,
        layers: z
          .array(z.union([z.string(), z.number()]))
          .min(1)
          .describe("Layer names or 1-based indices to pre-compose."),
        name: z.string().optional().describe("Name (or name prefix when individually=true) for the pre-comp."),
        moveAllAttributes: z
          .boolean()
          .optional()
          .describe("Move all attributes into the new composition. Default: true."),
        individually: z
          .boolean()
          .optional()
          .describe("If true, pre-compose each listed layer into its own separate composition. Default: false."),
        enableMotionBlur: z.boolean().optional().describe("Enable motion blur on resulting pre-comp layer(s). Default: true."),
        pixelMotion: z
          .boolean()
          .optional()
          .describe("Set FrameBlendingType.PIXEL_MOTION on resulting pre-comp layer(s). Default: true."),
      },
    },
    async (args) =>
      json(
        await runJsx(
          `
          var comp = AEMCP.comp(ARGS.comp);
          var moveAttrs = ARGS.moveAllAttributes !== false;
          var enableMB = ARGS.enableMotionBlur !== false;
          var usePM = ARGS.pixelMotion !== false;

          var resolved = [];
          for (var i = 0; i < ARGS.layers.length; i++) {
              resolved.push(AEMCP.layer(comp, ARGS.layers[i]));
          }

          function findLayerByCompId(parentComp, compId, fallbackName) {
              for (var li = 1; li <= parentComp.numLayers; li++) {
                  var cand = parentComp.layer(li);
                  if (cand.source && cand.source.id === compId) { return cand; }
              }
              return parentComp.layer(fallbackName);
          }

          var created = [];
          if (ARGS.individually) {
              for (var j = 0; j < resolved.length; j++) {
                  var lyr = resolved[j];
                  var preName = ARGS.name ? (ARGS.name + '_' + (j + 1)) : (lyr.name + '_Precomp');
                  var inPt = lyr.inPoint;
                  var outPt = lyr.outPoint;
                  var newComp = comp.layers.precompose([lyr.index], preName, moveAttrs);
                  var newLayer = findLayerByCompId(comp, newComp.id, preName);
                  if (newLayer) {
                      newLayer.inPoint = inPt;
                      newLayer.outPoint = outPt;
                      if (enableMB) { newLayer.motionBlur = true; }
                      if (usePM) { newLayer.frameBlendingType = FrameBlendingType.PIXEL_MOTION; }
                  }
                  created.push({ compName: newComp.name, compId: newComp.id, inPoint: inPt, outPoint: outPt });
              }
          } else {
              var indices = [];
              for (var k = 0; k < resolved.length; k++) { indices.push(resolved[k].index); }
              var groupName = ARGS.name || 'Pre-comp 1';
              var grpComp = comp.layers.precompose(indices, groupName, moveAttrs);
              var grpLayer = findLayerByCompId(comp, grpComp.id, groupName);
              if (grpLayer) {
                  if (enableMB) { grpLayer.motionBlur = true; }
                  if (usePM) { grpLayer.frameBlendingType = FrameBlendingType.PIXEL_MOTION; }
              }
              created.push({ compName: grpComp.name, compId: grpComp.id, layerCount: indices.length });
          }

          return { parentComp: comp.name, precomps: created };
          `,
          { args, undo: "MCP: pre-compose layers" }
        )
      )
  );

  defineTool(
    server,
    "ae_time_remap",
    {
      title: "Apply Time Remapping & Speed Ramp",
      description:
        "Enable Time Remapping + Pixel Motion + Motion Blur on a footage/precomp layer and apply either a preset " +
        "('water_slide', 'microwave', 'speed_ramp', 'slow_mo') or custom compTime->sourceTime keyframes with Speed Graph ease.",
      inputSchema: {
        comp: compRef,
        layer: optionalLayerRef,
        preset: z
          .enum(["water_slide", "microwave", "speed_ramp", "slow_mo"])
          .optional()
          .describe(
            "'water_slide': fast-in -> slow-mo middle -> fast-out; 'microwave': forward to mid-beat then reverse back " +
              "to start; 'speed_ramp': fast buildup -> slow impact -> fast exit; 'slow_mo': smooth constant slow-motion."
          ),
        sourceStart: z.number().min(0).optional().describe("Source footage start time in seconds. Default: layer.startTime offset or 0."),
        sourcePeak: z.number().min(0).optional().describe("For 'microwave': source time at mid-beat peak."),
        slowFactor: z.number().min(0.05).max(1.0).optional().describe("For 'slow_mo' or middle hold. Default: 0.4."),
        keyframes: z
          .array(
            z.object({
              compTime: z.union([z.number(), z.string()]).describe('Composition time (seconds or "24f").'),
              sourceTime: z.number().min(0).describe("Source footage time in seconds."),
            })
          )
          .min(2)
          .optional()
          .describe("Custom Time Remapping keyframes (overrides preset)."),
        easeInfluence: z.number().min(0.1).max(100).optional().describe("Temporal ease influence percent. Default: 75."),
      },
    },
    async (args) =>
      json(
        await runJsx(
          `
          var comp = AEMCP.comp(ARGS.comp);
          var layer = AEMCP.layer(comp, ARGS.layer);
          if (!layer.canSetTimeRemapEnabled) {
              AEMCP.err('Layer "' + layer.name + '" does not support Time Remapping (must be footage or pre-comp).');
          }

          layer.motionBlur = true;
          layer.frameBlendingType = FrameBlendingType.PIXEL_MOTION;
          layer.timeRemapEnabled = true;

          var tr = layer.property('ADBE Time Remapping');
          while (tr.numKeys > 0) { tr.removeKey(1); }

          var t0 = layer.inPoint;
          var t1 = layer.outPoint;
          var dur = t1 - t0;
          var src0 = (ARGS.sourceStart !== undefined) ? ARGS.sourceStart : Math.max(0, t0 - layer.startTime);
          var infl = ARGS.easeInfluence !== undefined ? ARGS.easeInfluence : 75;
          var preset = ARGS.preset || 'water_slide';

          if (ARGS.keyframes && ARGS.keyframes.length >= 2) {
              for (var i = 0; i < ARGS.keyframes.length; i++) {
                  var kf = ARGS.keyframes[i];
                  tr.setValueAtTime(AEMCP.time(comp, kf.compTime), kf.sourceTime);
              }
          } else if (preset === 'microwave') {
              var tMid = (t0 + t1) / 2;
              var peak = (ARGS.sourcePeak !== undefined) ? ARGS.sourcePeak : (src0 + dur * 0.5);
              tr.setValueAtTime(t0, src0);
              tr.setValueAtTime(tMid, peak);
              tr.setValueAtTime(t1, src0);
              infl = ARGS.easeInfluence !== undefined ? ARGS.easeInfluence : 80;
          } else if (preset === 'slow_mo') {
              var factor = ARGS.slowFactor !== undefined ? ARGS.slowFactor : 0.4;
              tr.setValueAtTime(t0, src0);
              tr.setValueAtTime(t1, src0 + dur * factor);
          } else {
              // water_slide or speed_ramp: fast -> slow -> fast
              var slowF = ARGS.slowFactor !== undefined ? ARGS.slowFactor : 0.35;
              var tA = t0 + dur * 0.25;
              var tB = t0 + dur * 0.75;
              var fastSpan = dur * 0.25 * 2.2;
              var slowSpan = dur * 0.5 * slowF;
              tr.setValueAtTime(t0, src0);
              tr.setValueAtTime(tA, src0 + fastSpan);
              tr.setValueAtTime(tB, src0 + fastSpan + slowSpan);
              tr.setValueAtTime(t1, src0 + fastSpan + slowSpan + fastSpan);
          }

          if (preset !== 'slow_mo' || ARGS.easeInfluence !== undefined) {
              var eIn = new KeyframeEase(0, infl);
              var eOut = new KeyframeEase(0, infl);
              for (var k = 1; k <= tr.numKeys; k++) {
                  tr.setInterpolationTypeAtKey(k, KeyframeInterpolationType.BEZIER, KeyframeInterpolationType.BEZIER);
                  tr.setTemporalEaseAtKey(k, [eIn], [eOut]);
              }
          }

          return {
              comp: comp.name,
              layer: layer.name,
              preset: ARGS.keyframes ? 'custom' : preset,
              frameBlending: 'PIXEL_MOTION',
              numKeys: tr.numKeys,
              keys: AEMCP.serializeKeys(tr)
          };
          `,
          { args, undo: "MCP: time remap" }
        )
      )
  );

  defineTool(
    server,
    "ae_split_at_times",
    {
      title: "Split a layer at multiple beat/marker times",
      description:
        "Split a layer into sequential segments at the given timestamps (or automatically at composition/marker times) " +
        "using AE 2020-safe duplicate+trim (no undocumented layer.split()).",
      inputSchema: {
        comp: compRef,
        layer: optionalLayerRef,
        times: z
          .array(z.union([z.number(), z.string()]))
          .optional()
          .describe('Timestamps inside the layer bounds (seconds or "48f"). Omit when fromMarkers=true.'),
        fromMarkers: z
          .boolean()
          .optional()
          .describe("If true, split at all marker times on the composition (or markerSourceLayer)."),
        markerSourceLayer: optionalLayerRef.describe("Optional layer whose markers should be used when fromMarkers=true."),
        namePrefix: z.string().optional().describe("Optional prefix for naming resulting segments (e.g. 'BeatClip')."),
      },
    },
    async (args) =>
      json(
        await runJsx(
          `
          var comp = AEMCP.comp(ARGS.comp);
          var layer = AEMCP.layer(comp, ARGS.layer);
          var rawTimes = [];

          if (ARGS.fromMarkers) {
              var mTarget = (ARGS.markerSourceLayer !== undefined && ARGS.markerSourceLayer !== null)
                  ? AEMCP.layer(comp, ARGS.markerSourceLayer).property('ADBE Marker')
                  : comp.markerProperty;
              if (!mTarget || mTarget.numKeys === 0) {
                  AEMCP.err('No markers found to split at.');
              }
              for (var mi = 1; mi <= mTarget.numKeys; mi++) {
                  rawTimes.push(mTarget.keyTime(mi));
              }
          } else if (ARGS.times && ARGS.times.length > 0) {
              for (var ti = 0; ti < ARGS.times.length; ti++) {
                  rawTimes.push(AEMCP.time(comp, ARGS.times[ti]));
              }
          } else {
              AEMCP.err('Provide either times[] or fromMarkers=true.');
          }

          // Filter strictly inside layer bounds and deduplicate/sort ascending
          var cuts = [];
          var minBound = layer.inPoint + (1 / comp.frameRate);
          var maxBound = layer.outPoint - (1 / comp.frameRate);
          for (var c = 0; c < rawTimes.length; c++) {
              var t = rawTimes[c];
              if (t >= minBound && t <= maxBound) {
                  var dup = false;
                  for (var d = 0; d < cuts.length; d++) {
                      if (Math.abs(cuts[d] - t) < (0.5 / comp.frameRate)) { dup = true; break; }
                  }
                  if (!dup) { cuts.push(t); }
              }
          }
          cuts.sort(function(a, b) { return a - b; });
          if (cuts.length === 0) {
              AEMCP.err('No split times fell inside layer bounds (' + AEMCP.round(layer.inPoint) + 's - ' + AEMCP.round(layer.outPoint) + 's).');
          }

          var bounds = [layer.inPoint];
          for (var bi = 0; bi < cuts.length; bi++) { bounds.push(cuts[bi]); }
          bounds.push(layer.outPoint);

          var segments = [];
          var baseName = ARGS.namePrefix || layer.name;
          layer.outPoint = bounds[1];
          if (ARGS.namePrefix) { layer.name = baseName + '_1'; }
          segments.push({ index: layer.index, name: layer.name, inPoint: AEMCP.round(layer.inPoint), outPoint: AEMCP.round(layer.outPoint) });

          var prev = layer;
          for (var s = 1; s < bounds.length - 1; s++) {
              var seg = layer.duplicate();
              seg.moveBefore(prev);
              seg.inPoint = bounds[s];
              seg.outPoint = bounds[s + 1];
              if (ARGS.namePrefix) { seg.name = baseName + '_' + (s + 1); }
              segments.push({ index: seg.index, name: seg.name, inPoint: AEMCP.round(seg.inPoint), outPoint: AEMCP.round(seg.outPoint) });
              prev = seg;
          }

          return { comp: comp.name, splitCount: cuts.length, segmentCount: segments.length, segments: segments };
          `,
          { args, undo: "MCP: split layer at times" }
        )
      )
  );

  defineTool(
    server,
    "ae_apply_effect_stack",
    {
      title: "Apply multiple effects in one call",
      description:
        "Apply an ordered stack of effects (with optional parameters) to a layer in a single undo group — ideal for " +
        "4K CC presets (7 effects), 720p Sports CC, or Intro Text effect stacks (Bevel Alpha + Glow + Drop Shadow).",
      inputSchema: {
        comp: compRef,
        layer: optionalLayerRef,
        effects: z
          .array(
            z.object({
              effect: z.string().describe("Effect display name or matchName."),
              name: z.string().optional().describe("Optional custom name for this effect instance."),
              parameters: z
                .record(z.union([z.number(), z.string(), z.boolean(), z.array(z.number())]))
                .optional()
                .describe("Parameter values to set on this effect."),
            })
          )
          .min(1),
      },
    },
    async (args) =>
      json(
        await runJsx(
          `
          var comp = AEMCP.comp(ARGS.comp);
          var layer = AEMCP.layer(comp, ARGS.layer);
          var parade = layer.property('ADBE Effect Parade');
          if (!parade) { AEMCP.err('"' + layer.name + '" cannot take effects.'); }

          var applied = [];
          for (var i = 0; i < ARGS.effects.length; i++) {
              var spec = ARGS.effects[i];
              var matchName = AEMCP.resolveEffect(spec.effect);
              if (!parade.canAddProperty(matchName)) {
                  AEMCP.err('"' + spec.effect + '" cannot be applied to "' + layer.name + '".');
              }
              var fx = parade.addProperty(matchName);
              if (spec.name) { fx.name = spec.name; }

              var setParams = {};
              if (spec.parameters) {
                  for (var key in spec.parameters) {
                      if (!spec.parameters.hasOwnProperty(key)) { continue; }
                      var prop = AEMCP.prop(fx, key);
                      var value = spec.parameters[key];
                      if (prop.propertyValueType === PropertyValueType.COLOR && !(value instanceof Array)) {
                          value = AEMCP.color(value);
                          value.push(1);
                      }
                      prop.setValue(value);
                      setParams[prop.name] = AEMCP.value(prop);
                  }
              }
              applied.push({ effect: fx.name, matchName: fx.matchName, parameters: setParams });
          }

          return { comp: comp.name, layer: layer.name, appliedCount: applied.length, effects: applied };
          `,
          { args, undo: "MCP: apply effect stack" }
        )
      )
  );

  defineTool(
    server,
    "ae_add_mask",
    {
      title: "Add a mask to a layer",
      description:
        "Add a rectangle, ellipse, or custom polygon mask to a layer with optional feather, opacity, expansion, " +
        "mode, and inversion (useful for subject isolation, spotlights, and split-screen reveals).",
      inputSchema: {
        comp: compRef,
        layer: optionalLayerRef,
        shape: z.enum(["rect", "ellipse", "custom"]).describe("Mask shape geometry."),
        bounds: z
          .array(z.number())
          .length(4)
          .optional()
          .describe("[left, top, right, bottom] in layer pixels for 'rect' or 'ellipse'. Default: centered 60% box."),
        vertices: z
          .array(z.array(z.number()).length(2))
          .min(3)
          .optional()
          .describe("[[x, y], ...] polygon vertices in layer coordinates when shape='custom'."),
        closed: z.boolean().optional().describe("Whether the custom path is closed. Default: true."),
        mode: z
          .enum(["add", "subtract", "intersect", "difference", "none"])
          .optional()
          .describe("Mask blending mode. Default: 'add'."),
        inverted: z.boolean().optional().describe("Invert the mask. Default: false."),
        feather: z.number().min(0).optional().describe("Mask feather in pixels (uniform X/Y). Default: 0."),
        opacity: z.number().min(0).max(100).optional().describe("Mask opacity (0-100). Default: 100."),
        expansion: z.number().optional().describe("Mask expansion in pixels. Default: 0."),
        name: z.string().optional().describe("Optional mask name."),
      },
    },
    async (args) =>
      json(
        await runJsx(
          `
          var comp = AEMCP.comp(ARGS.comp);
          var layer = AEMCP.layer(comp, ARGS.layer);
          var masks = layer.property('ADBE Mask Parade');
          if (!masks) { AEMCP.err('Layer "' + layer.name + '" does not support masks.'); }

          var mask = masks.addProperty('ADBE Mask Atom');
          if (ARGS.name) { mask.name = ARGS.name; }

          var w = (layer.width && layer.width > 0) ? layer.width : comp.width;
          var h = (layer.height && layer.height > 0) ? layer.height : comp.height;
          var b = ARGS.bounds || [w * 0.2, h * 0.2, w * 0.8, h * 0.8];
          var myShape = new Shape();

          if (ARGS.shape === 'custom') {
              if (!ARGS.vertices || ARGS.vertices.length < 3) {
                  AEMCP.err("shape='custom' requires at least 3 vertices.");
              }
              myShape.vertices = ARGS.vertices;
              myShape.closed = ARGS.closed !== false;
          } else if (ARGS.shape === 'rect') {
              var l = b[0], t = b[1], r = b[2], bot = b[3];
              myShape.vertices = [[l, t], [r, t], [r, bot], [l, bot]];
              myShape.closed = true;
          } else {
              // Ellipse via 4 Bezier points
              var cx = (b[0] + b[2]) / 2;
              var cy = (b[1] + b[3]) / 2;
              var rx = (b[2] - b[0]) / 2;
              var ry = (b[3] - b[1]) / 2;
              var k = 0.5522847498;
              myShape.vertices = [[cx, cy - ry], [cx + rx, cy], [cx, cy + ry], [cx - rx, cy]];
              myShape.inTangents = [[-rx * k, 0], [0, -ry * k], [rx * k, 0], [0, ry * k]];
              myShape.outTangents = [[rx * k, 0], [0, ry * k], [-rx * k, 0], [0, -ry * k]];
              myShape.closed = true;
          }

          mask.property('ADBE Mask Shape').setValue(myShape);

          var modeMap = {
              add: MaskMode.ADD,
              subtract: MaskMode.SUBTRACT,
              intersect: MaskMode.INTERSECT,
              difference: MaskMode.DIFFERENCE,
              none: MaskMode.NONE
          };
          if (ARGS.mode && AEMCP.own(modeMap, ARGS.mode)) {
              mask.maskMode = modeMap[ARGS.mode];
          }
          if (ARGS.inverted !== undefined) { mask.inverted = ARGS.inverted; }
          if (ARGS.feather !== undefined) { mask.property('ADBE Mask Feather').setValue([ARGS.feather, ARGS.feather]); }
          if (ARGS.opacity !== undefined) { mask.property('ADBE Mask Opacity').setValue(ARGS.opacity); }
          if (ARGS.expansion !== undefined) { mask.property('ADBE Mask Offset').setValue(ARGS.expansion); }

          return {
              comp: comp.name,
              layer: layer.name,
              mask: mask.name,
              shape: ARGS.shape,
              totalMasks: masks.numProperties
          };
          `,
          { args, undo: "MCP: add mask" }
        )
      )
  );
}
