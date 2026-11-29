import screenplayText from "../../doc/scripts/scene-one.md?raw";
import { actorCapabilities } from "../objects/actors";
import { castFromDefinitions } from "../objects/cast";
import type { OpeningPose } from "../performance/evaluate";
import { sceneOneBlocking } from "../scenes/scene-one.blocking";
import { sceneOneCast } from "../scenes/scene-one.cast";
import { greenHillDay } from "../sets/green-hill-day";
import { resolveMark } from "../sets/marks";
import { parseScreenplay } from "../screenplay/parse";
import { compileRehearsal } from "../screenplay/rehearsal";
import { Cast, defaultSteps } from "../screenplay/steps";

/**
 * Scene One compiled for rehearsal: supported cues, plus timed placeholders for every gap. The
 * same result feeds Dev Four's captions and the rehearsal report.
 */
export function compileSceneOne() {
  const screenplay = parseScreenplay(
    screenplayText,
    sceneOneBlocking.screenplay,
    defaultSteps(),
    new Cast(castFromDefinitions(sceneOneCast)),
  );
  const result = compileRehearsal({
    screenplay,
    blocking: sceneOneBlocking,
    blockingFile: "src/scenes/scene-one.blocking.ts",
    set: greenHillDay,
    actors: actorCapabilities(sceneOneCast),
  });
  const set = { ...greenHillDay, marks: { ...greenHillDay.marks, ...sceneOneBlocking.marks } };
  // Everyone in the cast starts offstage unless the blocking places them. Built only once the
  // scene compiles, since it resolves marks the compiler has checked.
  if (!result.ok) return { result, openings: new Map<string, OpeningPose>() };
  const openings = new Map<string, OpeningPose>(
    sceneOneCast.map(({ id }) => {
      const opening = sceneOneBlocking.opening[id];
      return [
        id,
        opening && opening !== "offstage"
          ? {
              position: resolveMark(set, opening.mark),
              cycle: opening.cycle,
              facing: opening.facing,
            }
          : { position: undefined, cycle: "idle", facing: "right" as const },
      ];
    }),
  );
  return { result, openings };
}
