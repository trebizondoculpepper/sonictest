import screenplayText from "../../doc/scripts/scene-one.md?raw";
import { sceneOneBlocking } from "../scenes/scene-one.blocking";
import { sceneOneCast } from "../scenes/scene-one.cast";
import { sceneOneRecordings } from "../scenes/scene-one.recordings";
import { compileRehearsalScene, type RehearsalScene } from "./rehearsal-scene";

/** Scene One, as Dev Four rehearses it. */
export const sceneOne: RehearsalScene = {
  title: "Dev Four — Scene One rehearsal",
  screenplayText,
  blocking: sceneOneBlocking,
  blockingFile: "src/scenes/scene-one.blocking.ts",
  cast: sceneOneCast,
  recordings: sceneOneRecordings,
  recordingsFile: "src/scenes/scene-one.recordings.ts",
};

/** Scene One compiled for rehearsal. */
export const compileSceneOne = () => compileRehearsalScene(sceneOne);
