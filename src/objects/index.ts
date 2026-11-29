import { hasBadCopPack } from "../sprites/bad-cop-pack";
import type { ObjectDefinition } from "../traits/host";
import { badCop } from "./bad-cop";
import { buzzBomber, caterkiller, motobug } from "./badniks";
import { badniksSheetUrl } from "../sprites/badniks-sheet";
import { animalsSheetUrl } from "../sprites/animals-sheet";
import { marioSheetUrl } from "../sprites/mario-sheet";
import { mario } from "./mario";
import { ring } from "./ring";
import { signpost } from "./signpost";
import { impactStars } from "./effects";
import { commonObjectsUrl, paperMarioExtrasUrl } from "../sprites/assets";
import { bird, chicken, mouseStandIn, penguin, rabbit, seal, squirrel } from "./animals";
import { robotnik } from "./robotnik";
import { sonic } from "./sonic";
import { waterfall } from "./waterfall";

/** Objects built from committed assets, available in every build. */
export const publicObjectDefinitions: readonly ObjectDefinition[] = [sonic, robotnik, waterfall];

/** Objects built from supplied assets; listed only when the asset is present. */
const suppliedObjectDefinitions: readonly ObjectDefinition[] = [
  ...(badniksSheetUrl ? [motobug, buzzBomber, caterkiller] : []),
  ...(animalsSheetUrl ? [rabbit, squirrel, mouseStandIn, bird, chicken, penguin, seal] : []),
  ...(marioSheetUrl ? [mario] : []),
  ...(paperMarioExtrasUrl ? [impactStars] : []),
  ...(commonObjectsUrl ? [ring, signpost] : []),
];

/** Scene objects, including cast members whose supplied artwork may be unavailable. */
export const objectDefinitions: readonly ObjectDefinition[] = [
  ...publicObjectDefinitions,
  badCop,
  ...suppliedObjectDefinitions,
];

/** One Dev One catalogue entry: an object, and whether this checkout has its artwork. */
interface CatalogueEntry {
  readonly definition: ObjectDefinition;
  readonly available: boolean;
}

/**
 * Dev One's audition catalogue, in picker order. It lists real artwork only: the police officer
 * appears as Bad Cop when the supplied pack is present and is omitted otherwise.
 */
export function auditionCatalogue(entries: readonly CatalogueEntry[]): ObjectDefinition[] {
  return entries.filter(({ available }) => available).map(({ definition }) => definition);
}

export const devOneCatalogue: readonly ObjectDefinition[] = auditionCatalogue([
  { definition: sonic, available: true },
  { definition: robotnik, available: true },
  { definition: badCop, available: hasBadCopPack },
  { definition: waterfall, available: true },
  { definition: motobug, available: Boolean(badniksSheetUrl) },
  { definition: buzzBomber, available: Boolean(badniksSheetUrl) },
  { definition: caterkiller, available: Boolean(badniksSheetUrl) },
  ...[rabbit, squirrel, mouseStandIn, bird, chicken, penguin, seal].map((definition) => ({
    definition,
    available: Boolean(animalsSheetUrl),
  })),
  { definition: mario, available: Boolean(marioSheetUrl) },
  { definition: impactStars, available: Boolean(paperMarioExtrasUrl) },
  { definition: ring, available: Boolean(commonObjectsUrl) },
  { definition: signpost, available: Boolean(commonObjectsUrl) },
]);
