import type { SceneBlocking } from "../blocking/types";
import { resolveMark, type MarkPosition } from "../sets/marks";
import type { SetDefinition } from "../sets/types";
import type { Cue, CueSource, MoveCue } from "./cues";
import { positionAt } from "./evaluate";
import type { FieldType, ParsedBeat, ParsedScreenplay } from "./types";

/** A compile problem, located in the screenplay and, when relevant, the blocking entry. */
export interface CompileDiagnostic {
  readonly file: string;
  readonly line: number;
  readonly message: string;
  /** The blocking module and beat ID, such as src/scenes/x.blocking.ts#officer-enters. */
  readonly blocking?: string;
}

/** What the compiler needs to know about an actor: the animation cycles it publishes. */
export interface ActorCapabilities {
  readonly cycles: ReadonlySet<string>;
}

export interface CompileInput {
  readonly screenplay: ParsedScreenplay;
  readonly blocking: SceneBlocking;
  readonly blockingFile: string;
  readonly set: SetDefinition;
  readonly actors: ReadonlyMap<string, ActorCapabilities>;
}

export type CompileResult =
  | { readonly ok: true; readonly cues: readonly Cue[] }
  | { readonly ok: false; readonly diagnostics: readonly CompileDiagnostic[] };

type Entry = Readonly<Record<string, unknown>>;

/** Field checks by schema type. Each returns a problem, or undefined when the value is valid. */
const fieldChecks: Record<
  FieldType,
  (
    value: unknown,
    context: { actor: string; input: CompileInput; set: SetDefinition },
  ) => string | undefined
> = {
  frame: (value) =>
    Number.isInteger(value) && (value as number) >= 0
      ? undefined
      : "must be a whole frame number ≥ 0",
  mark: (value, { set }) =>
    typeof value !== "string"
      ? "must be a mark name"
      : Object.hasOwn(set.marks, value)
        ? undefined
        : `names unknown mark "${value}"`,
  cycle: (value, { actor, input }) =>
    typeof value !== "string"
      ? "must be a cycle name"
      : input.actors.get(actor)?.cycles.has(value)
        ? undefined
        : `names cycle "${value}", which ${actor} does not have`,
  facing: (value) =>
    value === "left" || value === "right" ? undefined : 'must be "left" or "right"',
};

/** Timing rules beyond field types, by step name. */
const timingChecks: Record<string, (entry: Entry) => string | undefined> = {
  entrance: (entry) => moveTiming(entry),
  exit: (entry) => moveTiming(entry),
  dialogue: (entry) => ((entry.hold as number) > 0 ? undefined : "hold must be at least 1 frame"),
};

function moveTiming(entry: Entry) {
  return (entry.arrive as number) > (entry.start as number)
    ? undefined
    : "arrive must be after start";
}

/**
 * Join parsed beats to blocking by beat ID, validate everything, and emit typed cues. Any
 * problem fails the whole compile; nothing is guessed or substituted.
 */
export function compileScene(input: CompileInput): CompileResult {
  const { screenplay, blocking, blockingFile } = input;
  const set: SetDefinition = { ...input.set, marks: { ...input.set.marks, ...blocking.marks } };
  const diagnostics: CompileDiagnostic[] = [...screenplay.diagnostics];
  const where = (beat: ParsedBeat) => ({
    file: screenplay.file,
    line: beat.line,
    blocking: `${blockingFile}#${beat.id}`,
  });

  // Opening positions name known actors, marks and cycles.
  const positions = new Map<string, { mark: string; position: MarkPosition } | undefined>();
  for (const [actor, opening] of Object.entries(blocking.opening)) {
    const at = { file: screenplay.file, line: 1, blocking: `${blockingFile}#opening.${actor}` };
    if (!input.actors.has(actor)) {
      diagnostics.push({ ...at, message: `Opening names unknown actor "${actor}".` });
      continue;
    }
    if (opening === "offstage") {
      positions.set(actor, undefined);
      continue;
    }
    for (const [field, type] of [
      ["mark", "mark"],
      ["cycle", "cycle"],
      ["facing", "facing"],
    ] as const) {
      const problem = fieldChecks[type](opening[field], { actor, input, set });
      if (problem)
        diagnostics.push({ ...at, message: `Opening ${field} for ${actor} ${problem}.` });
    }
    if (Object.hasOwn(set.marks, opening.mark)) {
      positions.set(actor, { mark: opening.mark, position: resolveMark(set, opening.mark) });
    }
  }

  const beatIds = new Set(screenplay.beats.map(({ id }) => id));
  for (const id of Object.keys(blocking.beats)) {
    if (!beatIds.has(id)) {
      diagnostics.push({
        file: screenplay.file,
        line: 1,
        blocking: `${blockingFile}#${id}`,
        message: `Blocking for "${id}" matches no beat in the screenplay.`,
      });
    }
  }

  const cues: Cue[] = [];
  for (const beat of screenplay.beats) {
    const at = where(beat);
    const entry = Object.hasOwn(blocking.beats, beat.id)
      ? (blocking.beats[beat.id] as unknown as Entry)
      : undefined;
    if (!entry) {
      diagnostics.push({
        ...at,
        message: `Beat "${beat.id}" has no blocking.`,
        blocking: undefined,
      });
      continue;
    }
    if (!input.actors.has(beat.actor)) {
      diagnostics.push({
        ...at,
        message: `Beat "${beat.id}" names unknown actor "${beat.actor}".`,
      });
      continue;
    }

    const problems: string[] = [];
    const schema = beat.step.blocking;
    const known = new Set(Object.keys(schema).map((field) => field.replace(/\?$/, "")));
    for (const [field, type] of Object.entries(schema)) {
      const optional = field.endsWith("?");
      const name = field.replace(/\?$/, "");
      if (!Object.hasOwn(entry, name)) {
        if (!optional) problems.push(`is missing ${name} (${type})`);
        continue;
      }
      const problem = fieldChecks[type](entry[name], { actor: beat.actor, input, set });
      if (problem) problems.push(`${name} ${problem}`);
    }
    for (const field of Object.keys(entry)) {
      if (!known.has(field)) problems.push(`has unexpected field ${field}`);
    }
    if (problems.length === 0) {
      const timing = timingChecks[beat.step.name]?.(entry);
      if (timing) problems.push(timing);
    }
    if (problems.length > 0) {
      for (const problem of problems) {
        diagnostics.push({
          ...at,
          message: `Blocking for "${beat.id}" (${beat.step.name}) ${problem}.`,
        });
      }
      continue;
    }

    const source: CueSource = { file: screenplay.file, line: beat.line, text: beat.source };
    const cue = cueBuilders[beat.step.name]?.({ beat, entry, set, positions, cues, source });
    if (typeof cue === "string") diagnostics.push({ ...at, message: cue });
    else if (cue) cues.push(cue);
    else diagnostics.push({ ...at, message: `No cue builder for step "${beat.step.name}".` });
  }

  const resolved = resolveExitOrigins(
    cues,
    positions,
    set,
    diagnostics,
    screenplay.file,
    blockingFile,
  );
  return diagnostics.length > 0 ? { ok: false, diagnostics } : { ok: true, cues: resolved };
}

type Positions = Map<string, { mark: string; position: MarkPosition } | undefined>;

interface BuildContext {
  readonly beat: ParsedBeat;
  readonly entry: Entry;
  readonly set: SetDefinition;
  /** Opening positions. */
  readonly positions: Positions;
  /** Cues emitted so far, for evaluating where actors are. */
  readonly cues: readonly Cue[];
  readonly source: CueSource;
}
type CueBuilder = (context: BuildContext) => Cue | string;

/** Cue builders by step name. Each runs after its blocking has passed validation. */
const cueBuilders: Record<string, CueBuilder> = {
  dialogue: ({ beat, entry, source }) => ({
    type: "dialogue",
    source,
    beat: beat.id,
    actor: beat.actor,
    start: entry.start as number,
    end: (entry.start as number) + (entry.hold as number),
    text: beat.dialogue!.text,
    offscreen: beat.dialogue!.offscreen,
  }),
  freeze: ({ beat, entry, source }) => ({
    type: "freeze",
    source,
    beat: beat.id,
    actor: beat.actor,
    at: entry.at as number,
  }),
  entrance: ({ beat, entry, set, source }) => ({
    type: "entrance",
    source,
    beat: beat.id,
    actor: beat.actor,
    start: entry.start as number,
    arrive: entry.arrive as number,
    fromMark: entry.from as string,
    toMark: entry.to as string,
    from: resolveMark(set, entry.from as string),
    to: resolveMark(set, entry.to as string),
    cycle: entry.cycle as string,
    ...(entry.arrivalFacing ? { arrivalFacing: entry.arrivalFacing as "left" | "right" } : {}),
  }),
  // An exit's origin depends on every earlier cue by time, so it is resolved after all cues
  // are built (see resolveExitOrigins).
  exit: ({ beat, entry, set, source }) => ({
    type: "exit",
    source,
    beat: beat.id,
    actor: beat.actor,
    start: entry.start as number,
    arrive: entry.arrive as number,
    fromMark: undefined,
    toMark: entry.to as string,
    from: undefined,
    to: resolveMark(set, entry.to as string),
    cycle: entry.cycle as string,
  }),
};

/**
 * Give each exit the position the actor is actually at when it starts, in timeline order, so
 * retiming beats (even against screenplay order) never makes an actor jump.
 */
function resolveExitOrigins(
  cues: readonly Cue[],
  positions: Positions,
  set: SetDefinition,
  diagnostics: CompileDiagnostic[],
  file: string,
  blockingFile: string,
): Cue[] {
  const result = [...cues];
  const exits = result
    .map((cue, index) => ({ cue, index }))
    .filter((item): item is { cue: MoveCue; index: number } => item.cue.type === "exit")
    .sort((a, b) => a.cue.start - b.cue.start);
  for (const { cue, index } of exits) {
    const others = result.filter((_, i) => i !== index);
    const from = positionAt(others, cue.actor, cue.start, positions.get(cue.actor)?.position);
    if (!from) {
      diagnostics.push({
        file,
        line: cue.source.line,
        blocking: `${blockingFile}#${cue.beat}`,
        message: `Beat "${cue.beat}": ${cue.actor} cannot exit while offstage.`,
      });
      continue;
    }
    const fromMark = Object.keys(set.marks).find((mark) => {
      const position = resolveMark(set, mark);
      return position.x === from.x && position.y === from.y && position.z === from.z;
    });
    result[index] = { ...cue, from, fromMark };
  }
  return result;
}

/** One line per diagnostic, for the console and rehearsal UI. */
export function formatDiagnostic({ file, line, message, blocking }: CompileDiagnostic) {
  return `${file}:${line}: ${message}${blocking ? ` [${blocking}]` : ""}`;
}
