import { actorCapabilities } from "../objects/actors";
import { castFromDefinitions } from "../objects/cast";
import type { OpeningPose } from "../performance/evaluate";
import type { SceneBlocking } from "../blocking/types";
import type { RecordingManifest } from "../recordings/manifest";
import { greenHillDay } from "../sets/green-hill-day";
import { resolveMark } from "../sets/marks";
import { parseScreenplay } from "../screenplay/parse";
import { compileRehearsal } from "../screenplay/rehearsal";
import { Cast, defaultSteps } from "../screenplay/steps";
import type { ObjectDefinition } from "../traits/host";

/** A scene a rehearsal room plays: its screenplay, blocking, cast and chosen takes. */
export interface RehearsalScene {
  /** The room heading. */
  readonly title: string;
  readonly screenplayText: string;
  readonly blocking: SceneBlocking;
  readonly blockingFile: string;
  readonly cast: readonly ObjectDefinition[];
  readonly recordings: RecordingManifest;
  readonly recordingsFile: string;
}

/**
 * A scene compiled for rehearsal: supported cues, plus timed placeholders for every gap. The same
 * result feeds the room's captions and the rehearsal report.
 */
export function compileRehearsalScene(scene: RehearsalScene) {
  const { blocking, cast } = scene;
  const screenplay = parseScreenplay(
    scene.screenplayText,
    blocking.screenplay,
    defaultSteps(),
    new Cast(castFromDefinitions(cast)),
  );
  const result = compileRehearsal({
    screenplay,
    blocking,
    blockingFile: scene.blockingFile,
    set: greenHillDay,
    actors: actorCapabilities(cast),
  });
  const set = { ...greenHillDay, marks: { ...greenHillDay.marks, ...blocking.marks } };
  // Everyone in the cast starts offstage unless the blocking places them, resting in the clip
  // the blocking names for them (idle by default). Built only once the scene compiles, since it
  // resolves marks the compiler has checked.
  if (!result.ok) return { result, openings: new Map<string, OpeningPose>() };
  const openings = new Map<string, OpeningPose>(
    cast.map(({ id }) => {
      const opening = blocking.opening[id];
      return [
        id,
        opening && opening !== "offstage"
          ? {
              position: resolveMark(set, opening.mark),
              cycle: opening.cycle,
              facing: opening.facing,
            }
          : { position: undefined, cycle: blocking.rest?.[id] ?? "idle", facing: "right" as const },
      ];
    }),
  );
  return { result, openings };
}
