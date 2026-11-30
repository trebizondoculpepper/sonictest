import { BURST } from "../traits/particle-burst";
import { SCATTER } from "../traits/scatter";
import type { SceneBlocking } from "../blocking/types";
import { resolveMark, type MarkPosition } from "../sets/marks";
import type { SetDefinition } from "../sets/types";
import type { Frame } from "../blocking/types";
import type {
  Cue,
  CueSource,
  DialogueCue,
  EscapeCue,
  FreezeCue,
  GestureCue,
  MoveCue,
  HoldCue,
  BurstCue,
  DeductCue,
  FaceCue,
  ScatterCue,
} from "./cues";
import { positionAt, type MotionBehaviours } from "./evaluate";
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
  /** Names of the capabilities the actor's traits offer, such as "escape-movement". */
  readonly capabilities: ReadonlySet<string>;
  /** The prop the actor's Releases trait drops, such as "ring", when it has one. */
  readonly releases?: string;
  /** The hit effect the actor's Impact trait shows when struck, and where. */
  readonly impact?: { readonly effect: string; readonly above: number };
}

export interface CompileInput {
  readonly screenplay: ParsedScreenplay;
  readonly blocking: SceneBlocking;
  readonly blockingFile: string;
  readonly set: SetDefinition;
  readonly actors: ReadonlyMap<string, ActorCapabilities>;
  /** Actor capabilities that drive motion (such as escape paths), for resolving positions. */
  readonly behaviours?: ReadonlyMap<string, MotionBehaviours>;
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
  placement: (value) =>
    value === "subtitle" || value === "above" ? undefined : 'must be "subtitle" or "above"',
  count: (value) =>
    Number.isInteger(value) && (value as number) > 0 ? undefined : "must be a whole number ≥ 1",
};

/** Timing rules beyond field types, by step name. */
const timingChecks: Record<string, (entry: Entry) => string | undefined> = {
  entrance: (entry) => moveTiming(entry),
  exit: (entry) => moveTiming(entry),
  dialogue: (entry) => holdTiming(entry),
  gesture: (entry) => holdTiming(entry),
  hold: (entry) =>
    holdTiming(entry) ??
    (entry.behindFrom === undefined ||
    ((entry.behindFrom as number) >= (entry.start as number) &&
      (entry.behindFrom as number) < (entry.start as number) + (entry.hold as number))
      ? undefined
      : "behindFrom must fall within the hold"),
};

function holdTiming(entry: Entry) {
  return (entry.hold as number) > 0 ? undefined : "hold must be at least 1 frame";
}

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
    if (Object.hasOwn(entry, "pending")) {
      diagnostics.push({
        ...at,
        message: `Beat "${beat.id}" is pending: ${String(entry.pending)}.`,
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

    const required = beat.step.requires;
    if (required && !input.actors.get(beat.actor)!.capabilities.has(required)) {
      diagnostics.push({
        ...at,
        message: `Beat "${beat.id}" needs ${beat.actor} to have ${required}, which it does not declare.`,
      });
      continue;
    }
    // Everyone else the direction names must be in this scene's cast, with any capability the
    // step needs from them.
    const referenceProblems = Object.entries(beat.references).flatMap(([placeholder, id]) => {
      const member = input.actors.get(id);
      if (!member)
        return [`Beat "${beat.id}" names ${placeholder} "${id}", who isn't in the cast.`];
      const needs = beat.step.referenceRequires?.[placeholder];
      return needs && !member.capabilities.has(needs)
        ? [
            `Beat "${beat.id}" needs ${placeholder} ${id} to have ${needs}, which it does not declare.`,
          ]
        : [];
    });
    if (referenceProblems.length > 0) {
      for (const message of referenceProblems) diagnostics.push({ ...at, message });
      continue;
    }

    const problems: string[] = [];
    const schema = beat.step.blocking;
    // Any wired cue may name a stand-in; rehearsal reports it.
    const known = new Set([
      ...Object.keys(schema).map((field) => field.replace(/\?$/, "")),
      "standIn",
      "standInHold",
    ]);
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
    if (
      Object.hasOwn(entry, "standInHold") &&
      (typeof entry.standIn !== "string" ||
        !Number.isInteger(entry.standInHold) ||
        (entry.standInHold as number) <= 0)
    ) {
      problems.push("standInHold needs a standIn caption and a positive whole-frame duration");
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
    const handler = stepHandlers[beat.step.name];
    if (!handler) {
      diagnostics.push({ ...at, message: `No cue handler for step "${beat.step.name}".` });
      continue;
    }
    cues.push(handler.build({ beat, entry, set, source }));
  }

  return diagnostics.length > 0
    ? { ok: false, diagnostics }
    : resolveCues(cues, positions, set, blockingFile, input.actors, input.behaviours);
}

type Positions = Map<string, { mark: string; position: MarkPosition } | undefined>;

interface BuildContext {
  readonly beat: ParsedBeat;
  readonly entry: Entry;
  readonly set: SetDefinition;
  readonly source: CueSource;
}

interface ResolveContext {
  readonly set: SetDefinition;
  /** Where the cue's actor is at a frame, from every other cue (already resolved if earlier). */
  readonly positionAt: (frame: Frame) => MarkPosition | undefined;
  /** Every cast member's cycles and capabilities, such as which prop an actor releases. */
  readonly actors: ReadonlyMap<string, ActorCapabilities>;
}

/**
 * What a step does at compile time: build its cue from validated blocking, give the frame it
 * takes effect, and optionally resolve state that depends on other cues by time.
 */
interface StepHandler {
  readonly build: (context: BuildContext) => Cue;
  readonly frame: (cue: Cue) => Frame;
  readonly resolve?: (cue: Cue, context: ResolveContext) => Cue | string;
}

const moveFields = ({ beat, entry, set, source }: BuildContext) => ({
  source,
  beat: beat.id,
  actor: beat.actor,
  start: entry.start as number,
  arrive: entry.arrive as number,
  toMark: entry.to as string,
  to: resolveMark(set, entry.to as string),
  cycle: entry.cycle as string,
});

/** The mark at a position, if the position is exactly on one. */
function markAt(set: SetDefinition, position: MarkPosition) {
  return Object.keys(set.marks).find((mark) => {
    const at = resolveMark(set, mark);
    return at.x === position.x && at.y === position.y && at.z === position.z;
  });
}

/** Step handlers by step name. Each builds after its blocking has passed validation. */
const stepHandlers: Record<string, StepHandler> = {
  // The actor is struck: the hit effect their Impact trait names bursts above where they stand on
  // that frame. Until resolved, the cue is the struck actor's, so their position is looked up.
  burst: {
    build: ({ beat, entry, source }) => ({
      type: "burst",
      source,
      beat: beat.id,
      actor: beat.actor,
      target: beat.actor,
      start: entry.at as number,
      point: { x: 0, y: 0, z: 0 },
    }),
    frame: (cue) => (cue as BurstCue).start,
    resolve: (cue, { positionAt: at, actors }) => {
      const burst = cue as BurstCue;
      const impact = actors.get(burst.target)?.impact;
      if (!impact) return `Beat "${burst.beat}": ${burst.target}'s Impact trait names no effect.`;
      if (!actors.get(impact.effect)?.capabilities.has(BURST)) {
        return `Beat "${burst.beat}": ${burst.target}'s impact effect "${impact.effect}" isn't in the cast with a Particle Burst trait.`;
      }
      const here = at(burst.start);
      if (!here) return `Beat "${burst.beat}": ${burst.target} cannot be struck while offstage.`;
      // In front of the struck actor, so the burst draws over them.
      const point = { x: here.x, y: here.y + impact.above, z: here.z + 0.02 };
      return { ...burst, actor: impact.effect, point };
    },
  },
  // The actor releases a burst of the prop its own Releases trait names; the prop's Scatter trait
  // flies the copies. The burst starts wherever the actor is on its frame, which depends on the
  // actor's other cues. Until resolved, the cue is the emitter's, so its position is looked up.
  scatter: {
    build: ({ beat, entry, source }) => ({
      type: "scatter",
      source,
      beat: beat.id,
      actor: beat.actor,
      emitter: beat.actor,
      start: entry.at as number,
      release: { x: 0, y: 0, z: 0 },
    }),
    frame: (cue) => (cue as ScatterCue).start,
    resolve: (cue, { positionAt: at, actors }) => {
      const release = cue as ScatterCue;
      const prop = actors.get(release.emitter)?.releases;
      if (!prop)
        return `Beat "${release.beat}": ${release.emitter}'s Releases trait names no prop.`;
      if (!actors.get(prop)?.capabilities.has(SCATTER)) {
        return `Beat "${release.beat}": ${release.emitter} releases "${prop}", which isn't in the cast with a Scatter trait.`;
      }
      const from = at(release.start);
      if (!from) return `Beat "${release.beat}": ${release.emitter} cannot release while offstage.`;
      return { ...release, actor: prop, release: from };
    },
  },
  escape: {
    build: ({ beat, entry, set, source }) => ({
      type: "escape",
      source,
      beat: beat.id,
      actor: beat.actor,
      start: entry.start as number,
      releaseMark: entry.release as string,
      exitMark: entry.exit as string,
      release: resolveMark(set, entry.release as string),
      exit: resolveMark(set, entry.exit as string),
    }),
    frame: (cue) => (cue as EscapeCue).start,
  },
  dialogue: {
    build: ({ beat, entry, source }) => ({
      type: "dialogue",
      source,
      beat: beat.id,
      actor: beat.actor,
      start: entry.start as number,
      end: (entry.start as number) + (entry.hold as number),
      speaker: beat.dialogue!.speaker,
      text: beat.dialogue!.text,
      offscreen: beat.dialogue!.offscreen,
      ...(entry.placement ? { placement: entry.placement as "subtitle" | "above" } : {}),
    }),
    frame: (cue) => (cue as DialogueCue).start,
  },
  gesture: {
    build: ({ beat, entry, source }) => ({
      type: "gesture",
      source,
      beat: beat.id,
      actor: beat.actor,
      start: entry.start as Frame,
      end: (entry.start as Frame) + (entry.hold as Frame),
      cycle: entry.cycle as string,
    }),
    frame: (cue) => (cue as GestureCue).start,
  },
  hold: {
    build: ({ beat, entry, source }) => ({
      type: "hold",
      source,
      beat: beat.id,
      actor: beat.actor,
      // Who is carried is the screenplay's to say; blocking only times it.
      target: beat.references.target,
      start: entry.start as number,
      end: (entry.start as number) + (entry.hold as number),
      ...(entry.behindFrom === undefined ? {} : { behindFrom: entry.behindFrom as number }),
    }),
    frame: (cue) => (cue as HoldCue).start,
  },
  deduct: {
    build: ({ beat, entry, source }) => ({
      type: "deduct",
      source,
      beat: beat.id,
      actor: beat.actor,
      at: entry.at as number,
      amount: entry.amount as number,
    }),
    frame: (cue) => (cue as DeductCue).at,
  },
  face: {
    build: ({ beat, entry, set, source }) => ({
      type: "face",
      source,
      beat: beat.id,
      actor: beat.actor,
      at: entry.at as number,
      towardMark: entry.toward as string,
      toward: resolveMark(set, entry.toward as string),
      facing: "right",
    }),
    frame: (cue) => (cue as FaceCue).at,
    // Which way to face depends on where the actor is when they turn.
    resolve: (cue, { positionAt: at }) => {
      const face = cue as FaceCue;
      const here = at(face.at);
      if (!here) return `Beat "${face.beat}": ${face.actor} cannot turn while offstage.`;
      if (face.toward.x === here.x) return face;
      return { ...face, facing: face.toward.x < here.x ? "left" : "right" };
    },
  },
  freeze: {
    build: ({ beat, entry, source }) => ({
      type: "freeze",
      source,
      beat: beat.id,
      actor: beat.actor,
      at: entry.at as number,
    }),
    frame: (cue) => (cue as FreezeCue).at,
  },
  entrance: {
    build: (context) => ({
      type: "entrance",
      ...moveFields(context),
      fromMark: context.entry.from as string,
      from: resolveMark(context.set, context.entry.from as string),
      ...(context.entry.arrivalFacing
        ? { arrivalFacing: context.entry.arrivalFacing as "left" | "right" }
        : {}),
    }),
    frame: (cue) => (cue as MoveCue).start,
  },
  exit: {
    // An exit starts wherever the actor is when it begins, which depends on other cues.
    build: (context) => ({
      type: "exit",
      ...moveFields(context),
      fromMark: undefined,
      from: undefined,
    }),
    frame: (cue) => (cue as MoveCue).start,
    resolve: (cue, { set, positionAt: at }) => {
      const move = cue as MoveCue;
      const from = at(move.start);
      if (!from) return `Beat "${move.beat}": ${move.actor} cannot exit while offstage.`;
      return { ...move, from, fromMark: markAt(set, from) };
    },
  },
};

/**
 * Run each handler's resolve step in timeline order, so state that depends on earlier cues
 * (such as where an exit starts) follows the authored timing, not screenplay order.
 */
function resolveCues(
  cues: readonly Cue[],
  positions: Positions,
  set: SetDefinition,
  blockingFile: string,
  actors: ReadonlyMap<string, ActorCapabilities>,
  behaviours: ReadonlyMap<string, MotionBehaviours> = new Map(),
): CompileResult {
  const result = [...cues];
  const diagnostics: CompileDiagnostic[] = [];
  const order = result
    .map((cue, index) => ({ index, frame: stepHandlers[cue.type].frame(cue) }))
    .sort((a, b) => a.frame - b.frame);
  for (const { index } of order) {
    const cue = result[index];
    const resolve = stepHandlers[cue.type].resolve;
    if (!resolve || cue.actor === undefined) continue;
    const actor = cue.actor;
    const others = result.filter((_, i) => i !== index);
    const opening = positions.get(actor)?.position;
    // A carried actor is shown at its carrier's hand, which only scene evaluation knows, so a
    // cue that depends on where they stand can't take effect until they're set down.
    let carriedBy: HoldCue | undefined;
    const resolved = resolve(cue, {
      set,
      positionAt: (frame) => {
        carriedBy ??= heldAt(others, actor, frame);
        return positionAt(others, actor, frame, opening, behaviours.get(actor));
      },
      actors,
    });
    if (carriedBy) {
      diagnostics.push({
        file: cue.source.file,
        line: cue.source.line,
        blocking: `${blockingFile}#${cue.beat}`,
        message: `Beat "${cue.beat}": ${actor} is being held by ${carriedBy.actor} (beat "${carriedBy.beat}") then; end the hold first.`,
      });
    } else if (typeof resolved === "string") {
      diagnostics.push({
        file: cue.source.file,
        line: cue.source.line,
        blocking: `${blockingFile}#${cue.beat}`,
        message: resolved,
      });
    } else {
      result[index] = resolved;
    }
  }
  return diagnostics.length > 0 ? { ok: false, diagnostics } : { ok: true, cues: result };
}

/** The hold carrying an actor at a frame, if any. */
function heldAt(cues: readonly Cue[], actor: string, frame: Frame) {
  return cues.find(
    (cue): cue is HoldCue =>
      cue.type === "hold" && cue.target === actor && cue.start <= frame && frame < cue.end,
  );
}

/** One line per diagnostic, for the console and rehearsal UI. */
export function formatDiagnostic({ file, line, message, blocking }: CompileDiagnostic) {
  return `${file}:${line}: ${message}${blocking ? ` [${blocking}]` : ""}`;
}
