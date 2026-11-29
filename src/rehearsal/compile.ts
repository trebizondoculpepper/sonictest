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
import { resolveMark } from "../sets/marks";
import type { ActorBehaviours } from "../performance/evaluate";
import { parseScreenplay } from "../screenplay/parse";
import { Cast, defaultSteps } from "../screenplay/steps";
import type { CastMember } from "../screenplay/types";

/** An actor's rehearsable moves by name, compiled once and replayed at any frame. */
export interface ActorMoves {
  readonly label: string;
  /** The clip the actor holds while standing; "idle" unless blocking says otherwise. */
  readonly rest?: string;
  /** The spot the actor holds while on stage or moving; one actor per spot. */
  readonly mark: string;
  readonly moves: ReadonlyMap<string, Cue>;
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
      // Local-only artwork may be missing from this checkout; any other unknown actor is an error.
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
      cycle: entry.restCycle ?? "idle",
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
    if (bringOn && sendOffLeft && sendOffRight) {
      moves.set(entry.actor, {
        label: name,
        mark: entry.mark,
        ...(entry.restCycle ? { rest: entry.restCycle } : {}),
        moves: new Map([
          ["bringOn", bringOn],
          ["sendOffLeft", sendOffLeft],
          ["sendOffRight", sendOffRight],
        ]),
      });
    }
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

  // Scatters: discovered from each prop's traits. A prop that declares Scatter gets a Release
  // move that bursts it from the configured emitter, at the emitter's spot until the stage
  // places it wherever the emitter actually is.
  const emitter = blocking.actors.find(({ actor }) => actor === blocking.scatterEmitter);
  for (const [prop, { scatter }] of behaviours) {
    if (!scatter) continue;
    if (!emitter) {
      diagnostics.push({
        file: `${BLOCKING_FILE}#scatterEmitter`,
        line: 1,
        message: `The scatter emitter "${blocking.scatterEmitter}" has no blocking entry.`,
      });
      break;
    }
    const release: ScatterCue = {
      type: "scatter",
      source: { file: BLOCKING_FILE, line: 1, text: `Release ${prop}` },
      beat: `release-${prop}`,
      actor: prop,
      emitter: emitter.actor,
      start: 0,
      release: resolveMark(set, emitter.mark),
    };
    moves.set(prop, {
      label: members.find(({ id }) => id === prop)?.names[0] ?? prop,
      // Its own spot, so a burst never blocks anyone's moves.
      mark: `scatter:${prop}`,
      moves: new Map([["release", release]]),
    });
  }

  return diagnostics.length > 0 ? { ok: false, diagnostics } : { ok: true, moves };
}
