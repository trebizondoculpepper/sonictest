import fixture from "../../doc/scripts/inspection.fixture.md?raw";
import type { SceneBlocking } from "../blocking/types";
import { objectDefinitions } from "../objects";
import { actorCapabilities } from "../objects/actors";
import { castFromDefinitions } from "../objects/cast";
import { inspectionBlocking } from "../scenes/inspection.blocking";
import { greenHillDay } from "../sets/green-hill-day";
import { resolveMark } from "../sets/marks";
import type { SetDefinition } from "../sets/types";
import { compileScene, type CompileResult } from "../screenplay/compile";
import { parseScreenplay } from "../screenplay/parse";
import { Cast, defaultSteps } from "../screenplay/steps";
import type { OpeningPose } from "./evaluate";
import { cameraRigs } from "../cameras/rigs";

/** Compile a scene from its screenplay text and blocking against the shared cast and set. */
export function compileShot(
  text: string,
  blocking: SceneBlocking,
  blockingFile: string,
  set: SetDefinition,
) {
  const cast = new Cast(castFromDefinitions(objectDefinitions));
  const screenplay = parseScreenplay(text, blocking.screenplay, defaultSteps(), cast);
  const result: CompileResult = compileScene({
    screenplay,
    blocking,
    blockingFile,
    set,
    actors: actorCapabilities(objectDefinitions),
  });
  // Report an unknown camera rig like any other invalid reference, before playback.
  const checked: CompileResult =
    cameraRigs.some(({ id }) => id === blocking.camera) || !result.ok
      ? result
      : {
          ok: false,
          diagnostics: [
            {
              file: blocking.screenplay,
              line: 1,
              blocking: `${blockingFile}#camera`,
              message: `Unknown camera rig "${blocking.camera}".`,
            },
          ],
        };
  // Opening poses resolve marks, so only build them once the scene has compiled.
  return {
    result: checked,
    openings: checked.ok ? openingPoses(blocking, set, checked) : new Map<string, OpeningPose>(),
  };
}

/** Every actor the scene uses, with their frame-0 pose. Offstage actors rest in "idle". */
function openingPoses(blocking: SceneBlocking, set: SetDefinition, result: CompileResult) {
  const sceneSet = { ...set, marks: { ...set.marks, ...blocking.marks } };
  const openings = new Map<string, OpeningPose>();
  for (const [actor, opening] of Object.entries(blocking.opening)) {
    openings.set(
      actor,
      opening === "offstage"
        ? { position: undefined, cycle: "idle", facing: "right" }
        : {
            position: resolveMark(sceneSet, opening.mark),
            cycle: opening.cycle,
            facing: opening.facing,
          },
    );
  }
  for (const cue of result.ok ? result.cues : []) {
    if (cue.actor !== undefined && !openings.has(cue.actor)) {
      openings.set(cue.actor, { position: undefined, cycle: "idle", facing: "right" });
    }
  }
  return openings;
}

/** The officer's entrance, compiled from the committed fixture and blocking. */
export function compileInspection() {
  return compileShot(
    fixture,
    inspectionBlocking,
    "src/scenes/inspection.blocking.ts",
    greenHillDay,
  );
}
