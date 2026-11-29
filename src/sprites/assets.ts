import robotnikSheet from "../assets/dr-eggman-classic-expanded.png";
import modgenSonic from "../assets/modgen-sonic.png";
import type { Pixels } from "./isolate";
import { badCopStrip, hasBadCopPack } from "./bad-cop-pack";
import { animalsSheetUrl } from "./animals-sheet";
import { badniksSheetUrl } from "./badniks-sheet";
import { marioSheetUrl } from "./mario-sheet";
import { privateAssetUrl } from "../assets/private";

/** The Paper Mario Battle Extras & HUD sheet (private demo asset), for the impact stars. */
export const paperMarioExtrasUrl = privateAssetUrl("paper-mario-extras");

/** The Sonic 1 Common Objects sheet (private demo asset), for rings and other stage objects. */
export const commonObjectsUrl = privateAssetUrl("common-objects");

/** Decode an image file into pixels. */
async function imagePixels(url: string): Promise<Pixels> {
  const image = new Image();
  image.src = url;
  await image.decode();
  const canvas = document.createElement("canvas");
  canvas.width = image.width;
  canvas.height = image.height;
  const context = canvas.getContext("2d", { willReadFrequently: true })!;
  context.drawImage(image, 0, 0);
  return context.getImageData(0, 0, image.width, image.height);
}

const image = (url: string) => () => imagePixels(url);

/** Sheets committed with the game, available in every build. */
export const publicSheets: ReadonlyMap<string, () => Promise<Pixels>> = new Map([
  ["modgen-sonic", image(modgenSonic)],
  ["robotnik-classic", image(robotnikSheet)],
]);

/**
 * Sheets from the private demo assets (#99), keyed by the same asset IDs as
 * src/assets/private-assets.json; each is present only when staged in this build.
 */
export const privateSheets: ReadonlyMap<string, (() => Promise<Pixels>) | undefined> = new Map([
  ["bad-cop", hasBadCopPack ? badCopStrip : undefined],
  ["badniks", badniksSheetUrl ? image(badniksSheetUrl) : undefined],
  ["animals", animalsSheetUrl ? image(animalsSheetUrl) : undefined],
  ["mario", marioSheetUrl ? image(marioSheetUrl) : undefined],
  ["paper-mario-extras", paperMarioExtrasUrl ? image(paperMarioExtrasUrl) : undefined],
  ["common-objects", commonObjectsUrl ? image(commonObjectsUrl) : undefined],
]);

/** Sprite sheets by the asset key that object settings use, for the sheets this build has. */
export const sheetSources: ReadonlyMap<string, () => Promise<Pixels>> = new Map([
  ...publicSheets,
  ...[...privateSheets].flatMap(([id, load]) => (load ? [[id, load] as const] : [])),
]);
