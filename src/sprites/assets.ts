import robotnikSheet from "../assets/dr-eggman-classic-expanded.png";
import landscapeUrl from "../assets/green-hill/mountains-and-water.png";
import clifftopsUrl from "../assets/green-hill/clifftops.png";
import modgenSonic from "../assets/modgen-sonic.png";
import { fallingWaterStrip } from "./falling-water";
import type { Pixels } from "./isolate";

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

/** Sprite sheets by the asset key that object settings use: image files or generated strips. */
export const sheetSources: ReadonlyMap<string, () => Promise<Pixels>> = new Map([
  ["modgen-sonic", image(modgenSonic)],
  ["robotnik-classic", image(robotnikSheet)],
  [
    "green-hill-waterfall",
    async () => fallingWaterStrip(await imagePixels(landscapeUrl), await imagePixels(clifftopsUrl)),
  ],
]);
