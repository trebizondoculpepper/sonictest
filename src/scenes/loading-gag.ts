import screenplayText from "../../doc/scripts/loading-gag.md?raw";
import type { RehearsalScene } from "../dev-four/rehearsal-scene";
import { objectDefinitions } from "../objects";
import { loadingGagBlocking } from "./loading-gag.blocking";

const cast = ["robotnik", "caterkiller", "seal", "sonic"].flatMap((id) =>
  objectDefinitions.filter((definition) => definition.id === id),
);

/** The loading gag, rehearsed on its own with Dev Four's controller. No takes are chosen yet. */
export const loadingGag: RehearsalScene = {
  title: "Dev Five — the loading gag",
  screenplayText,
  blocking: loadingGagBlocking,
  blockingFile: "src/scenes/loading-gag.blocking.ts",
  cast,
  recordings: { takes: {} },
  recordingsFile: "src/scenes/loading-gag.ts",
};
