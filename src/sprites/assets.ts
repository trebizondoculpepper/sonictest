import robotnikSheet from "../assets/dr-eggman-classic-expanded.png";
import modgenSonic from "../assets/modgen-sonic.png";
import type { Pixels } from "./isolate";
import { badCopStrip, hasBadCopPack } from "./bad-cop-pack";
import { animalsSheetUrl } from "./animals-sheet";
import { badniksSheetUrl } from "./badniks-sheet";
import { marioSheetUrl } from "./mario-sheet";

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

/** Sprite sheets by the asset key that object settings use. */
export const sheetSources: ReadonlyMap<string, () => Promise<Pixels>> = new Map([
  ["modgen-sonic", image(modgenSonic)],
  ["robotnik-classic", image(robotnikSheet)],
  ...(hasBadCopPack ? [["bad-cop", badCopStrip] as const] : []),
  ...(badniksSheetUrl ? [["badniks", image(badniksSheetUrl)] as const] : []),
  ...(animalsSheetUrl ? [["animals", image(animalsSheetUrl)] as const] : []),
  ...(marioSheetUrl ? [["mario", image(marioSheetUrl)] as const] : []),
]);
