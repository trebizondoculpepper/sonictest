import { resolveMark } from "../sets/marks";
import type { OpeningPose } from "../performance/evaluate";
import type { Move } from "./session";
import { SECOND_MARK } from "../traits/second-mark";
import type { SceneBlocking } from "../blocking/types";
import { TIMELINE_FPS } from "../blocking/types";
import type { RehearsalBlocking } from "../scenes/dev-two.blocking";
import type { SetDefinition } from "../sets/types";
import {
  compileScene,
  type ActorCapabilities,
  type CompileDiagnostic,
} from "../screenplay/compile";
import type { Cue, ScatterCue } from "../screenplay/cues";
import type { ActorBehaviours } from "../performance/evaluate";
import { parseScreenplay } from "../screenplay/parse";
import { Cast, defaultSteps } from "../screenplay/steps";
import type { CastMember } from "../screenplay/types";

/** An actor's rehearsable moves by name, compiled once and replayed at any frame. */
export interface ActorMoves {
  readonly label: string;
  /** The spot the actor holds while on stage or moving; one actor per spot. */
  readonly mark: string;
  readonly moves: ReadonlyMap<string, Move>;
  /** Where a prop placed by blocking starts; actors without one start offstage. */
  readonly opening?: OpeningPose;
  /** The controller phase the actor starts in, when it isn't the room's usual one. */
  readonly phase?: string;
  /** Control labels the actor's own traits give its moves, overriding the room's. */
  readonly labels?: ReadonlyMap<string, string>;
}

export type RehearsalCompile =
  | { readonly ok: true; readonly moves: ReadonlyMap<string, ActorMoves> }
  | { readonly ok: false; readonly diagnostics: readonly CompileDiagnostic[] };

const BLOCKING_FILE = "src/scenes/dev-two.blocking.ts";

/**
 * Compile every actor's entrance and both exits through the shared parser and blocking
 * compiler, as one-beat scenes. Any invalid mark, cycle or actor fails before rehearsal.
 */
export function compileRehearsal(
  blocking: RehearsalBlocking,
  set: SetDefinition,
  members: readonly CastMember[],
  actors: ReadonlyMap<string, ActorCapabilities>,
  behaviours: ReadonlyMap<string, ActorBehaviours> = new Map(),
): RehearsalCompile {
  const cast = new Cast(members);
  const diagnostics: CompileDiagnostic[] = [];
  const moves = new Map<string, ActorMoves>();

  /** Compile one direction for an actor as a one-beat scene; undefined if it fails. */
  const compileOne = (
    actor: string,
    name: string,
    file: string,
    direction: string,
    id: string,
    opening: SceneBlocking["opening"][string],
    beat: SceneBlocking["beats"][string],
  ): Cue | undefined => {
    const screenplay = parseScreenplay(
      `[${name} ${direction}.] {#${id}}`,
      file,
      defaultSteps(),
      cast,
    );
    const result = compileScene({
      screenplay,
      blocking: {
        screenplay: file,
        set: blocking.set,
        camera: blocking.camera,
        fps: TIMELINE_FPS,
        ...(blocking.marks ? { marks: blocking.marks } : {}),
        opening: { [actor]: opening },
        beats: { [id]: beat },
      },
      blockingFile: BLOCKING_FILE,
      set,
      actors,
    });
    if (!result.ok) diagnostics.push(...result.diagnostics);
    return result.ok ? result.cues[0] : undefined;
  };

  for (const entry of blocking.actors) {
    const name = members.find(({ id }) => id === entry.actor)?.names[0];
    const file = `${BLOCKING_FILE}#${entry.actor}`;
    if (!name) {
      // Supplied artwork may be missing from this checkout; any other unknown actor is an error.
      if (!entry.localArt) {
        diagnostics.push({ file, line: 1, message: `Unknown actor "${entry.actor}".` });
      }
      continue;
    }
    const scene = (
      direction: string,
      id: string,
      opening: SceneBlocking["opening"][string],
      beat: SceneBlocking["beats"][string],
    ) => compileOne(entry.actor, name, file, direction, id, opening, beat);
    const walk = { start: 0, arrive: entry.walkFrames, cycle: entry.cycle };
    const onstage = {
      mark: entry.mark,
      cycle: behaviours.get(entry.actor)?.rest ?? "idle",
      facing: entry.arrivalFacing ?? ("right" as const),
    };
    const bringOn = scene("enters", "on", "offstage", {
      ...walk,
      from: entry.entrance,
      to: entry.mark,
      ...(entry.arrivalFacing ? { arrivalFacing: entry.arrivalFacing } : {}),
    });
    const sendOffLeft = scene("exits", "off-left", onstage, { ...walk, to: blocking.exits.left });
    const sendOffRight = scene("exits", "off-right", onstage, {
      ...walk,
      to: blocking.exits.right,
    });
    // A second mark: an actor whose Second Mark trait declares the capability walks there from
    // their spot, and back, with their own walk cycle. Blocking supplies the mark and timing.
    const second = entry.secondMark;
    if (second && !actors.get(entry.actor)?.capabilities.has(SECOND_MARK)) {
      diagnostics.push({
        file,
        line: 1,
        message: `${entry.actor} has a second mark in blocking but no Second Mark trait.`,
      });
      continue;
    }
    const stops = second
      ? {
          toSecondMark: scene("enters", "to-second-mark", onstage, {
            start: 0,
            arrive: second.walkFrames,
            cycle: entry.cycle,
            from: entry.mark,
            to: second.mark,
            ...(second.arrivalFacing ? { arrivalFacing: second.arrivalFacing } : {}),
          }),
          toFirstMark: scene(
            "enters",
            "to-first-mark",
            { ...onstage, mark: second.mark, facing: second.arrivalFacing ?? onstage.facing },
            {
              start: 0,
              arrive: second.walkFrames,
              cycle: entry.cycle,
              from: second.mark,
              to: entry.mark,
              ...(entry.arrivalFacing ? { arrivalFacing: entry.arrivalFacing } : {}),
            },
          ),
        }
      : {};
    const extra = Object.entries(stops);
    if (bringOn && sendOffLeft && sendOffRight && extra.every(([, cue]) => cue)) {
      moves.set(entry.actor, {
        label: name,
        mark: entry.mark,
        moves: new Map<string, Cue>([
          ["bringOn", bringOn],
          ["sendOffLeft", sendOffLeft],
          ["sendOffRight", sendOffRight],
          ...extra.map(([move, cue]) => [move, cue!] as const),
        ]),
      });
    }
  }

  // Props: placed on their mark from the start. A prop whose In-Place Action trait declares an
  // action gets an "act" move: the action plays as a gesture, with a freeze on its last frame so
  // the final pose holds. Blocking supplies the mark and how long the action lasts.
  const placedSet = { ...set, marks: { ...set.marks, ...blocking.marks } };
  for (const prop of blocking.props ?? []) {
    const name = members.find(({ id }) => id === prop.actor)?.names[0];
    const file = `${BLOCKING_FILE}#${prop.actor}`;
    if (!name) {
      // Supplied artwork may be missing from this checkout; any other unknown prop is an error.
      if (!prop.localArt) {
        diagnostics.push({ file, line: 1, message: `Unknown prop "${prop.actor}".` });
      }
      continue;
    }
    if (!Object.hasOwn(placedSet.marks, prop.mark)) {
      diagnostics.push({
        file,
        line: 1,
        message: `${prop.actor} names unknown mark "${prop.mark}".`,
      });
      continue;
    }
    if (!actors.get(prop.actor)?.cycles.has(prop.cycle)) {
      diagnostics.push({ file, line: 1, message: `${prop.actor} has no "${prop.cycle}" pose.` });
      continue;
    }
    const opening = {
      mark: prop.mark,
      cycle: prop.cycle,
      facing: prop.facing ?? ("right" as const),
    };
    const moveList: [string, Move][] = [];
    const labels = new Map<string, string>();
    const action = behaviours.get(prop.actor)?.inPlaceAction;
    if (action && prop.actionFrames === undefined) {
      diagnostics.push({
        file,
        line: 1,
        message: `${prop.actor} has an In-Place Action but no actionFrames in blocking.`,
      });
      continue;
    }
    if (!action && prop.actionFrames !== undefined) {
      diagnostics.push({
        file,
        line: 1,
        message: `${prop.actor} has actionFrames in blocking but no In-Place Action trait.`,
      });
      continue;
    }
    if (action && prop.actionFrames !== undefined) {
      const frames = prop.actionFrames;
      const play = compileOne(prop.actor, name, file, "gestures", "act-plays", opening, {
        start: 0,
        hold: frames,
        cycle: action.cycle,
      });
      const hold = compileOne(prop.actor, name, file, "freezes", "act-holds", opening, {
        at: frames - 1,
      });
      if (!play || !hold) continue;
      moveList.push(["act", [play, hold]]);
      labels.set("act", action.label);
    }
    moves.set(prop.actor, {
      label: name,
      mark: prop.mark,
      moves: new Map(moveList),
      labels,
      opening: {
        position: resolveMark(placedSet, prop.mark),
        cycle: opening.cycle,
        facing: opening.facing,
      },
      phase: "placed",
    });
  }

  // Escapes: discovered from each actor's traits. An actor offers them when it declares Escape
  // Movement and Escape Animation; blocking supplies only the release mark and the exits. The
  // poses' clips must be clips the actor has.
  for (const [actor, { escape, escapePose }] of behaviours) {
    const name = members.find(({ id }) => id === actor)?.names[0];
    if (!escape || !escapePose || !name) continue;
    const file = `${BLOCKING_FILE}#escapeRelease`;
    const missing = escapePose.clips.filter((clip) => !actors.get(actor)?.cycles.has(clip));
    if (missing.length > 0) {
      diagnostics.push({
        file,
        line: 1,
        message: `${actor}'s Escape Animation names clips it does not have: ${missing.join(", ")}.`,
      });
      continue;
    }
    const compileEscape = (id: string, exit: string) =>
      compileOne(actor, name, file, "escapes", id, "offstage", {
        release: blocking.escapeRelease,
        exit,
        start: 0,
      });
    const left = compileEscape("escape-left", blocking.exits.left);
    const right = compileEscape("escape-right", blocking.exits.right);
    if (!left || !right) continue;
    // Add to any moves the actor already has, rather than replacing them.
    const existing = moves.get(actor);
    moves.set(actor, {
      label: existing?.label ?? name,
      mark: existing?.mark ?? blocking.escapeRelease,
      moves: new Map([...(existing?.moves ?? []), ["escapeLeft", left], ["escapeRight", right]]),
    });
  }

  // Releases: discovered from each actor's traits. An actor that declares Releases, and whose
  // prop declares Scatter, gets a Release move in its own row. The burst starts wherever the actor
  // is when it's used; the prop is listed too, so the stage can draw its copies.
  // A snapshot of the actors, since props are added to `moves` as they're found.
  const emitters = Array.from(moves);
  for (const [actor, entry] of emitters) {
    const prop = behaviours.get(actor)?.releases?.prop;
    if (!prop || !behaviours.get(prop)?.scatter) continue;
    const release: ScatterCue = {
      type: "scatter",
      source: { file: BLOCKING_FILE, line: 1, text: `${actor} releases ${prop}` },
      beat: `${actor}-releases-${prop}`,
      actor: prop,
      emitter: actor,
      start: 0,
      // Replaced by the emitter's evaluated position when the release is played.
      release: { x: 0, y: 0, z: 0 },
    };
    moves.set(actor, { ...entry, moves: new Map([...entry.moves, ["release", release]]) });
    moves.set(prop, {
      label: members.find(({ id }) => id === prop)?.names[0] ?? prop,
      mark: `scatter:${prop}`,
      moves: new Map(),
    });
  }

  return diagnostics.length > 0 ? { ok: false, diagnostics } : { ok: true, moves };
}
