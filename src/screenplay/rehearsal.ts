import type { CueBlocking, Frame, SceneBlocking } from "../blocking/types";
import { compileScene, type CompileInput, type CompileResult } from "./compile";
import type { Cue, DialogueCue, FreezeCue, MoveCue, PlaceholderCue, PlaceholderKind } from "./cues";
import type { ParsedBeat } from "./types";

type Entry = Readonly<Record<string, unknown>>;

/** The frames a cue occupies, by cue type. */
const spans: Record<Cue["type"], (cue: Cue) => readonly [Frame, Frame]> = {
  dialogue: (cue) => [(cue as DialogueCue).start, (cue as DialogueCue).end],
  freeze: (cue) => [(cue as FreezeCue).at, (cue as FreezeCue).at + 1],
  entrance: (cue) => [(cue as MoveCue).start, (cue as MoveCue).arrive],
  exit: (cue) => [(cue as MoveCue).start, (cue as MoveCue).arrive],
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

/**
 * Best-effort compile for rehearsal. Wired cues compile exactly as in the strict compiler.
 * Three things become timed placeholders instead of errors, keeping their authored frames so
 * nothing later moves: a beat whose blocking is marked pending (including a direction no step
 * matches yet), and a cue whose animation cycle the actor lacks. A cue that names a stand-in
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
  ): PlaceholderCue => ({
    type: "placeholder",
    kind,
    source: { file: lines, line, text },
    beat: id,
    ...(actor === undefined ? {} : { actor }),
    start,
    end,
    description,
  });

  // Directions no step matches yet, which blocking marks as pending.
  const unmatched = new Map(
    screenplay.diagnostics.filter(({ beat }) => beat !== undefined).map((d) => [d.beat!, d]),
  );

  for (const [id, entry] of Object.entries(entries)) {
    const beat = beats.get(id);
    const pending = Object.hasOwn(entry, "pending");
    if (pending && (beat || unmatched.has(id))) {
      const line = beat?.line ?? unmatched.get(id)!.line;
      placeholders.push(
        placeholder(
          "pending",
          id,
          line,
          beat?.source ?? "",
          beat?.actor,
          authoredSpan(entry),
          String(entry.pending),
        ),
      );
      continue;
    }
    const cycle = entry.cycle;
    const capabilities = beat ? input.actors.get(beat.actor) : undefined;
    if (beat && capabilities && typeof cycle === "string" && !capabilities.cycles.has(cycle)) {
      placeholders.push(
        placeholder(
          "missing-animation",
          id,
          beat.line,
          beat.source,
          beat.actor,
          authoredSpan(entry),
          `${beat.actor} has no "${cycle}" animation yet (${beat.step.name})`,
        ),
      );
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
        ({ beat }) => beat === undefined || !handled.has(beat),
      ),
    },
    blocking: { ...blocking, beats: kept } as SceneBlocking,
    blockingFile,
  });
  if (!result.ok) return result;

  for (const cue of result.cues) {
    const standIn = entries[cue.beat]?.standIn;
    if (typeof standIn !== "string") continue;
    const beat = beats.get(cue.beat)!;
    placeholders.push(
      placeholder("stand-in", cue.beat, beat.line, beat.source, beat.actor, cueSpan(cue), standIn),
    );
  }

  const order = (cue: Cue) => cue.source.line;
  const cues = [...result.cues, ...placeholders].sort((a, b) => order(a) - order(b));
  const notes = placeholders.sort((a, b) => a.source.line - b.source.line);
  return { ok: true, cues, notes };
}
