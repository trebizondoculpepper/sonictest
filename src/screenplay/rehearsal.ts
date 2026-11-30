import type { CueBlocking, Frame, SceneBlocking } from "../blocking/types";
import {
  compileScene,
  type CompileDiagnostic,
  type CompileInput,
  type CompileResult,
} from "./compile";
import type {
  Cue,
  DialogueCue,
  EscapeCue,
  FreezeCue,
  GestureCue,
  MoveCue,
  PlaceholderCue,
  PlaceholderKind,
  ScatterCue,
  HoldCue,
  BurstCue,
  DeductCue,
  FaceCue,
} from "./cues";
import type { ParsedBeat } from "./types";

type Entry = Readonly<Record<string, unknown>>;

/** The frames a cue occupies, by cue type. */
const spans: Record<Cue["type"], (cue: Cue) => readonly [Frame, Frame]> = {
  dialogue: (cue) => [(cue as DialogueCue).start, (cue as DialogueCue).end],
  gesture: (cue) => [(cue as GestureCue).start, (cue as GestureCue).end],
  freeze: (cue) => [(cue as FreezeCue).at, (cue as FreezeCue).at + 1],
  hold: (cue) => [(cue as HoldCue).start, (cue as HoldCue).end],
  deduct: (cue) => [(cue as DeductCue).at, (cue as DeductCue).at + 1],
  face: (cue) => [(cue as FaceCue).at, (cue as FaceCue).at + 1],
  entrance: (cue) => [(cue as MoveCue).start, (cue as MoveCue).arrive],
  exit: (cue) => [(cue as MoveCue).start, (cue as MoveCue).arrive],
  escape: (cue) => [(cue as EscapeCue).start, (cue as EscapeCue).start + 1],
  scatter: (cue) => [(cue as ScatterCue).start, (cue as ScatterCue).start + 1],
  burst: (cue) => [(cue as BurstCue).start, (cue as BurstCue).start + 1],
  placeholder: (cue) => [(cue as PlaceholderCue).start, (cue as PlaceholderCue).end],
};

export const cueSpan = (cue: Cue) => spans[cue.type](cue);

/** The authored frames of a blocking entry, whatever its shape: start/at to arrive/hold/end. */
function authoredSpan(entry: Entry): readonly [Frame, Frame] {
  const start = (entry.start ?? entry.at) as number;
  const end = (entry.end ??
    entry.arrive ??
    (entry.hold === undefined ? start + 1 : start + (entry.hold as number))) as number;
  return [start, end];
}

/** What a direction says happens: the source line without its brackets and {#id}. */
function actionText(source: string) {
  const body = source.replace(/\{#[^}]*\}/, "").trim();
  return /^\[(.*)\]$/.exec(body)?.[1].trim() ?? body;
}

/**
 * The caption each kind of placeholder shows. A pending beat shows what the screenplay says
 * happens; the report gives the technical reason separately. Missing animations and stand-ins
 * show what is missing or standing in, since the action itself plays.
 */
const placeholderCaptions: Record<
  PlaceholderKind,
  (action: string, description: string) => string
> = {
  pending: (action) => action,
  "missing-animation": (_action, description) => description,
  "stand-in": (_action, description) => description,
};

/**
 * Best-effort compile for rehearsal. Wired cues compile exactly as in the strict compiler.
 * Two things become timed placeholders instead of errors, keeping their authored frames so
 * nothing later moves: a beat whose blocking is marked pending (including a direction no step
 * matches yet), and a cue whose animation cycle the actor lacks (which still plays with a cycle
 * the actor has, so its movement is kept; an actor with no animation at all, such as one whose
 * supplied artwork is absent, gets the placeholder alone). A cue that names a stand-in
 * plays and also gets a stand-in placeholder. Everything else (bad structure, contradictory
 * timing, unknown actors or marks) is still an error. Placeholders are cues, so the room and
 * the report read the same records.
 */
export function compileRehearsal(
  input: CompileInput,
): CompileResult & { notes?: readonly PlaceholderCue[] } {
  const { screenplay, blocking, blockingFile } = input;
  const beats = new Map<string, ParsedBeat>(screenplay.beats.map((beat) => [beat.id, beat]));
  const entries = blocking.beats as unknown as Readonly<Record<string, Entry>>;
  const placeholders: PlaceholderCue[] = [];
  const kept: Record<string, CueBlocking> = {};
  const lines = screenplay.file;

  const placeholder = (
    kind: PlaceholderKind,
    id: string,
    line: number,
    text: string,
    actor: string | undefined,
    [start, end]: readonly [Frame, Frame],
    description: string,
  ): PlaceholderCue => {
    const action = actionText(text);
    return {
      type: "placeholder",
      kind,
      source: { file: lines, line, text },
      beat: id,
      ...(actor === undefined ? {} : { actor }),
      start,
      end,
      action,
      description,
      caption: placeholderCaptions[kind](action, description),
    };
  };

  // Directions no step matches yet. Only these can be marked pending: unknown actors and
  // ambiguous matches stay errors.
  const unmatched = new Map(
    screenplay.diagnostics.filter(({ code }) => code === "unmatched").map((d) => [d.beat!, d]),
  );
  const pendingErrors: CompileDiagnostic[] = [];
  /** Cues compiled with a stand-in cycle so their other fields are still validated. */
  const missingCycles = new Map<string, string>();
  /** Cues of actors with no animation at all: validated, then shown only as placeholders. */
  const noArtwork = new Map<string, string>();

  for (const [id, entry] of Object.entries(entries)) {
    const beat = beats.get(id);
    const pending = Object.hasOwn(entry, "pending");
    if (pending && (beat || unmatched.has(id))) {
      const line = beat?.line ?? unmatched.get(id)!.line;
      const [start, end] = authoredSpan(entry);
      if (!Number.isInteger(start) || !Number.isInteger(end) || start < 0 || end <= start) {
        pendingErrors.push({
          file: lines,
          line,
          blocking: `${blockingFile}#${id}`,
          message: `Pending beat "${id}" needs whole frames with end after start.`,
        });
        continue;
      }
      placeholders.push(
        placeholder(
          "pending",
          id,
          line,
          beat?.source ?? unmatched.get(id)!.source ?? "",
          beat?.actor,
          [start, end],
          String(entry.pending),
        ),
      );
      continue;
    }
    const cycle = entry.cycle;
    const capabilities = beat ? input.actors.get(beat.actor) : undefined;
    const available = capabilities ? [...capabilities.cycles][0] : undefined;
    if (typeof cycle === "string" && beat && capabilities && available === undefined) {
      // The actor has no animation at all here, such as a cast member whose supplied
      // artwork is absent from this checkout. The cue still compiles, so its marks, timing
      // and capabilities are checked, then it is shown only as a placeholder over its frames.
      noArtwork.set(id, cycle);
      kept[id] = entry as unknown as CueBlocking;
      continue;
    }
    if (typeof cycle === "string" && available && !capabilities!.cycles.has(cycle)) {
      // Validate everything else about the cue with a cycle the actor has, then show the
      // missing animation as a placeholder over the cue's frames.
      missingCycles.set(id, cycle);
      kept[id] = { ...entry, cycle: available } as unknown as CueBlocking;
      continue;
    }
    kept[id] = entry as unknown as CueBlocking;
  }

  const handled = new Set(placeholders.map(({ beat }) => beat));
  const result = compileScene({
    ...input,
    screenplay: {
      ...screenplay,
      beats: screenplay.beats.filter(({ id }) => !handled.has(id)),
      diagnostics: screenplay.diagnostics.filter(
        ({ beat, code }) => code !== "unmatched" || beat === undefined || !handled.has(beat),
      ),
    },
    blocking: { ...blocking, beats: kept } as SceneBlocking,
    blockingFile,
    // An actor with no animation is lent the cycle its cue names, only so the rest validates.
    actors: new Map(
      [...input.actors].map(([actor, capabilities]) => {
        const lent = [...noArtwork]
          .filter(([id]) => beats.get(id)?.actor === actor)
          .map(([, cycle]) => cycle);
        return [
          actor,
          lent.length === 0
            ? capabilities
            : { ...capabilities, cycles: new Set([...capabilities.cycles, ...lent]) },
        ];
      }),
    ),
  });
  if (!result.ok || pendingErrors.length > 0) {
    return { ok: false, diagnostics: [...(result.ok ? [] : result.diagnostics), ...pendingErrors] };
  }

  const played: Cue[] = [];
  for (const cue of result.cues) {
    const beat = beats.get(cue.beat)!;
    const absent = noArtwork.get(cue.beat);
    if (absent !== undefined) {
      placeholders.push(
        placeholder(
          "missing-animation",
          cue.beat,
          beat.line,
          beat.source,
          beat.actor,
          cueSpan(cue),
          `${beat.actor} has no artwork in this checkout (${beat.step.name} with "${absent}" not shown)`,
        ),
      );
      continue;
    }
    // A cue with a missing animation still plays (with a cycle the actor has) so its movement
    // and everything resolved after it stay consistent; the placeholder says what is missing.
    played.push(cue);
    const missing = missingCycles.get(cue.beat);
    if (missing !== undefined) {
      placeholders.push(
        placeholder(
          "missing-animation",
          cue.beat,
          beat.line,
          beat.source,
          beat.actor,
          cueSpan(cue),
          `${beat.actor} has no "${missing}" animation yet (${beat.step.name}); shown with an available cycle`,
        ),
      );
    }
    const { standIn, standInHold } = entries[cue.beat] ?? {};
    if (typeof standIn !== "string") continue;
    const [start, end] = cueSpan(cue);
    const span = [start, typeof standInHold === "number" ? start + standInHold : end] as const;
    placeholders.push(
      placeholder("stand-in", cue.beat, beat.line, beat.source, beat.actor, span, standIn),
    );
  }

  const order = (cue: Cue) => cue.source.line;
  const cues = [...played, ...placeholders].sort((a, b) => order(a) - order(b));
  const notes = placeholders.sort((a, b) => a.source.line - b.source.line);
  return { ok: true, cues, notes };
}
