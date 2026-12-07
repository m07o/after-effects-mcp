import { spawnSync } from "node:child_process";
import { existsSync } from "node:fs";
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

  const proc = spawnSync("ffmpeg", ffArgs, { maxBuffer: 64 * 1024 * 1024 });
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
  for (let i = 1; i < energies.length; i++) {
    const diff = energies[i] - energies[i - 1];
    flux[i] = diff > 0 ? diff : 0;
  }

  // Local moving average threshold (1-second window = 50 hops)
  const win = 25;
  const peaks: { time: number; strength: number; energy: number }[] = [];
  const minGapHops = Math.max(1, Math.round(minGapSec / 0.02));
  let lastPeakIdx = -minGapHops;

  for (let i = 2; i < flux.length - 2; i++) {
    const val = flux[i];
    if (val <= 0) continue;
    if (val < flux[i - 1] || val < flux[i + 1]) continue;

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
        "Supports named presets ('water_slide', 'fast_in', 'fast_out', 's_curve', 'snap_cut', 'linear') or custom " +
        "inInfluence/outInfluence values.",
      inputSchema: {
        comp: compRef,
        layer: optionalLayerRef,
        property: propertyPath,
        preset: z
          .enum(["water_slide", "fast_in", "fast_out", "s_curve", "snap_cut", "linear"])
          .optional()
          .describe(
            "'water_slide': fast start & end, slow middle (velocity edits); 'fast_in': sharp snap into key 1; " +
              "'fast_out': accelerates hard into final key; 's_curve': balanced smooth zoom; " +
              "'snap_cut': pulls outer keys hard toward middle cut key; 'linear': resets to linear."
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
}
