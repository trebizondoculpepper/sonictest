import type { SceneBlocking } from "../blocking/types";
import { TIMELINE_FPS } from "../blocking/types";
import type { RehearsalBlocking } from "../scenes/dev-two.blocking";
import type { SetDefinition } from "../sets/types";
import {
  compileScene,
  type ActorCapabilities,
  type CompileDiagnostic,
} from "../screenplay/compile";
import type { MoveCue } from "../screenplay/cues";
import { parseScreenplay } from "../screenplay/parse";
import { Cast, defaultSteps } from "../screenplay/steps";
import type { CastMember } from "../screenplay/types";

/** An actor's three rehearsable moves, compiled once and replayed at any frame. */
export interface ActorMoves {
  readonly label: string;
  readonly bringOn: MoveCue;
  readonly sendOffLeft: MoveCue;
  readonly sendOffRight: MoveCue;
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
): RehearsalCompile {
  const cast = new Cast(members);
  const diagnostics: CompileDiagnostic[] = [];
  const moves = new Map<string, ActorMoves>();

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
    ) => {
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
          opening: { [entry.actor]: opening },
          beats: { [id]: beat },
        },
        blockingFile: BLOCKING_FILE,
        set,
        actors,
      });
      if (!result.ok) diagnostics.push(...result.diagnostics);
      return result.ok ? (result.cues[0] as MoveCue) : undefined;
    };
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
      moves.set(entry.actor, { label: name, bringOn, sendOffLeft, sendOffRight });
    }
  }
  return diagnostics.length > 0 ? { ok: false, diagnostics } : { ok: true, moves };
}
