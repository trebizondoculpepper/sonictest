import { TIMELINE_FPS, type Frame } from "../blocking/types";
import type { Cue, CueSource, DialogueCue } from "../screenplay/cues";

/**
 * One human performance chosen for a dialogue beat: the recording file and the in and out
 * points, in seconds from the start of that file. The blocking still decides when the line
 * plays, so choosing another take never moves a beat.
 */
export interface TakeBinding {
  /** The recording: recordings/<file> for a staged human take (see doc/private-assets.md), or test-takes/<file>. */
  readonly asset: string;
  /** Seconds into the file where the line starts. */
  readonly in: number;
  /** Seconds into the file where the line ends. */
  readonly out: number;
  /** A note for the edit, such as "take 2, drier read". */
  readonly note?: string;
}

/** The takes chosen for a scene's dialogue, keyed by screenplay beat ID. Every entry is optional. */
export interface RecordingManifest {
  readonly takes: Readonly<Record<string, TakeBinding>>;
}

/** A dialogue cue with its chosen take. Cue timing comes from the blocking, unchanged. */
export interface BoundTake {
  readonly cue: DialogueCue;
  readonly take: TakeBinding;
}

/** A dialogue beat with no take in the manifest yet. */
export interface MissingTake {
  readonly cue: DialogueCue;
  readonly reason: string;
}

export type RecordingProblem = "unknown-beat" | "not-dialogue" | "invalid-take";

/** A manifest entry that can't be bound, located by manifest entry and, when known, screenplay line. */
export interface RecordingDiagnostic {
  readonly code: RecordingProblem;
  /** The manifest module and beat ID, such as src/scenes/x.recordings.ts#officer-calls. */
  readonly entry: string;
  readonly message: string;
  readonly source?: CueSource;
}

export type RecordingBinding =
  | {
      readonly ok: true;
      readonly takes: readonly BoundTake[];
      readonly missing: readonly MissingTake[];
    }
  | { readonly ok: false; readonly diagnostics: readonly RecordingDiagnostic[] };

/** Problems with a take's own metadata, or none. */
function takeProblems({ asset, in: start, out }: TakeBinding): string[] {
  const problems: string[] = [];
  if (typeof asset !== "string" || asset.trim() === "") problems.push("needs an asset path");
  if (!Number.isFinite(start) || start < 0) problems.push("needs an in point of 0 s or more");
  if (!Number.isFinite(out) || !(out > start))
    problems.push("needs an out point after its in point");
  return problems;
}

/**
 * Bind a manifest to a scene's compiled cues. Dialogue beats without an entry are missing, which
 * is not an error: rehearsal captions them. An entry for an unknown beat, a beat that isn't
 * dialogue, or a take with invalid points is an error, and nothing is bound.
 */
export function bindRecordings(
  cues: readonly Cue[],
  manifest: RecordingManifest,
  manifestFile: string,
): RecordingBinding {
  // A beat can have several cues, such as a line and its rehearsal stand-in note; the line wins.
  const byBeat = new Map<string, Cue>();
  for (const cue of cues) {
    if (cue.type === "dialogue" || !byBeat.has(cue.beat)) byBeat.set(cue.beat, cue);
  }
  // Only the manifest's own entries count, so a beat named like an Object property isn't bound.
  const chosen = new Map(Object.entries(manifest.takes));
  const diagnostics: RecordingDiagnostic[] = [];
  for (const [beat, take] of chosen) {
    const entry = `${manifestFile}#${beat}`;
    const cue = byBeat.get(beat);
    if (!cue) {
      diagnostics.push({ code: "unknown-beat", entry, message: `No beat "${beat}" in the scene` });
      continue;
    }
    if (cue.type !== "dialogue") {
      diagnostics.push({
        code: "not-dialogue",
        entry,
        source: cue.source,
        message: `Beat "${beat}" is a ${cue.type} cue; only dialogue beats take recordings`,
      });
      continue;
    }
    for (const problem of takeProblems(take)) {
      diagnostics.push({
        code: "invalid-take",
        entry,
        source: cue.source,
        message: `The take for "${beat}" ${problem}`,
      });
    }
  }
  if (diagnostics.length > 0) return { ok: false, diagnostics };

  const dialogue = cues.filter((cue): cue is DialogueCue => cue.type === "dialogue");
  return {
    ok: true,
    takes: dialogue.flatMap((cue) => {
      const take = chosen.get(cue.beat);
      return take ? [{ cue, take }] : [];
    }),
    missing: dialogue.flatMap((cue) =>
      chosen.has(cue.beat) ? [] : [{ cue, reason: "No take chosen in the recording manifest" }],
    ),
  };
}

/** One line per diagnostic, for the console and rehearsal UI. */
export function formatRecordingDiagnostic({ entry, source, message }: RecordingDiagnostic) {
  return `${entry}: ${message}${source ? ` (${source.file}:${source.line})` : ""}`;
}

/** A frame count as SMPTE-style non-drop timecode, HH:MM:SS:FF, at the timeline rate. */
export function timecode(frame: Frame, fps = TIMELINE_FPS) {
  const whole = Math.max(0, Math.round(frame));
  const ff = whole % fps;
  const seconds = Math.floor(whole / fps);
  const pad = (n: number) => String(n).padStart(2, "0");
  return `${pad(Math.floor(seconds / 3600))}:${pad(Math.floor(seconds / 60) % 60)}:${pad(seconds % 60)}:${pad(ff)}`;
}

/** One row of the dialogue handoff to Resolve. */
export interface HandoffRow {
  readonly beat: string;
  readonly speaker: string;
  readonly offscreen: boolean;
  /** Where the line sits on the scene timeline, in frames and timecode. */
  readonly recordIn: Frame;
  readonly recordOut: Frame;
  readonly recordInTimecode: string;
  readonly recordOutTimecode: string;
  /** The chosen take and its source points, or none when the line is still unrecorded. */
  readonly asset: string;
  readonly sourceIn: string;
  readonly sourceOut: string;
  readonly screenplay: string;
  readonly text: string;
}

/**
 * The dialogue cue sheet handed to Resolve: every line in timeline order, with its authored
 * record range and the take chosen for it. Picture and audio line up on record-in; Resolve
 * does the final trim and mix.
 */
export function dialogueHandoff(binding: Extract<RecordingBinding, { ok: true }>): HandoffRow[] {
  const entries = [
    ...binding.takes.map(({ cue, take }) => ({ cue, take: take as TakeBinding | undefined })),
    ...binding.missing.map(({ cue }) => ({ cue, take: undefined })),
  ].sort((a, b) => a.cue.start - b.cue.start);
  return entries.map(({ cue, take }) => ({
    beat: cue.beat,
    speaker: cue.speaker,
    offscreen: cue.offscreen,
    recordIn: cue.start,
    recordOut: cue.end,
    recordInTimecode: timecode(cue.start),
    recordOutTimecode: timecode(cue.end),
    asset: take?.asset ?? "",
    sourceIn: take ? take.in.toFixed(3) : "",
    sourceOut: take ? take.out.toFixed(3) : "",
    screenplay: `${cue.source.file}:${cue.source.line}`,
    text: cue.text,
  }));
}

const handoffColumns: readonly (keyof HandoffRow)[] = [
  "beat",
  "speaker",
  "offscreen",
  "recordIn",
  "recordOut",
  "recordInTimecode",
  "recordOutTimecode",
  "asset",
  "sourceIn",
  "sourceOut",
  "screenplay",
  "text",
];

/** The handoff as CSV, for a spreadsheet or Resolve's marker import notes. */
export function handoffCsv(rows: readonly HandoffRow[]) {
  const cell = (value: unknown) => {
    const text = String(value);
    return /[",\n]/.test(text) ? `"${text.replaceAll('"', '""')}"` : text;
  };
  return [
    handoffColumns.join(","),
    ...rows.map((row) => handoffColumns.map((key) => cell(row[key])).join(",")),
  ].join("\n");
}
