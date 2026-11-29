import { hasBadCopPack } from "../sprites/bad-cop-pack";
import type { ObjectDefinition } from "../traits/host";
import { badCop } from "./bad-cop";
import { buzzBomber, motobug } from "./badniks";
import { badniksSheetUrl } from "../sprites/badniks-sheet";
import { animalsSheetUrl } from "../sprites/animals-sheet";
import { bird, chicken, mouseStandIn, penguin, rabbit, seal, squirrel } from "./animals";
import { policeOfficer } from "./police-officer";
import { robotnik } from "./robotnik";
import { sonic } from "./sonic";
import { waterfall } from "./waterfall";

/** Objects built from committed assets, available in every build. */
export const publicObjectDefinitions: readonly ObjectDefinition[] = [
  sonic,
  robotnik,
  policeOfficer,
  waterfall,
];

/** Objects whose assets are local-only; listed only when the asset is present. */
const localObjectDefinitions: readonly ObjectDefinition[] = [
  ...(hasBadCopPack ? [badCop] : []),
  ...(badniksSheetUrl ? [motobug, buzzBomber] : []),
  ...(animalsSheetUrl ? [rabbit, squirrel, mouseStandIn, bird, chicken, penguin, seal] : []),
];

/** Every object the preview rooms can audition, in picker order. */
export const objectDefinitions: readonly ObjectDefinition[] = [
  ...publicObjectDefinitions,
  ...localObjectDefinitions,
];
