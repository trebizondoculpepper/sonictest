import type { SceneBlocking } from "../blocking/types";
import { TIMELINE_FPS } from "../blocking/types";
import type { RehearsalBlocking } from "../scenes/dev-two.blocking";
import type { SetDefinition } from "../sets/types";
import {
  compileScene,
  type ActorCapabilities,
  type CompileDiagnostic,
} from "../screenplay/compile";
import type { Cue } from "../screenplay/cues";
import type { ActorBehaviours } from "../performance/evaluate";
import { parseScreenplay } from "../screenplay/parse";
import { Cast, defaultSteps } from "../screenplay/steps";
import type { CastMember } from "../screenplay/types";

/** An actor's rehearsable moves by name, compiled once and replayed at any frame. */
export interface ActorMoves {
  readonly label: string;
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
      diagnostics.push({ file, line: 1, message: `Unknown actor "${entry.actor}".` });
      continue;
    }
    const scene = (
      direction: string,
      id: string,
      opening: SceneBlocking["opening"][string],
      beat: SceneBlocking["beats"][string],
    ) => compileOne(entry.actor, name, file, direction, id, opening, beat);
    const walk = { start: 0, arrive: entry.walkFrames, cycle: entry.cycle };
    const onstage = { mark: blocking.onstage, cycle: "idle", facing: "right" as const };
    const bringOn = scene("enters", "on", "offstage", {
      ...walk,
      from: entry.entrance,
      to: blocking.onstage,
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
        moves: new Map([
          ["bringOn", bringOn],
          ["sendOffLeft", sendOffLeft],
          ["sendOffRight", sendOffRight],
        ]),
      });
    }
  }

  // Escapes, for animals this checkout has. Each compiles through the escape step, which
  // requires Escape Movement, and its Escape Animation poses must be clips the animal has.
  for (const { actor, release } of blocking.escapes ?? []) {
    const name = members.find(({ id }) => id === actor)?.names[0];
    if (!name) continue;
    const file = `${BLOCKING_FILE}#escapes.${actor}`;
    const clips = behaviours.get(actor)?.escapePose?.clips ?? [];
    const missing = clips.filter((clip) => !actors.get(actor)?.cycles.has(clip));
    if (!behaviours.get(actor)?.escapePose || missing.length > 0) {
      diagnostics.push({
        file,
        line: 1,
        message: behaviours.get(actor)?.escapePose
          ? `${actor}'s Escape Animation names clips it does not have: ${missing.join(", ")}.`
          : `${actor} has no Escape Animation.`,
      });
      continue;
    }
    const escape = (id: string, exit: string) =>
      compileOne(actor, name, file, "escapes", id, "offstage", { release, exit, start: 0 });
    const left = escape("escape-left", blocking.exits.left);
    const right = escape("escape-right", blocking.exits.right);
    if (left && right) {
      moves.set(actor, {
        label: name,
        moves: new Map([
          ["escapeLeft", left],
          ["escapeRight", right],
        ]),
      });
    }
  }
  return diagnostics.length > 0 ? { ok: false, diagnostics } : { ok: true, moves };
}
