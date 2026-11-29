import type { Pixels } from "./isolate";

/**
 * The River City Girls "Bad Cop" sprite pack (ripped by Random Talking Bush; © WayForward,
 * Arc System Works, Technos, Conatus Creative Inc.). It is not cleared for public use, so it is
 * never committed: it is read from the git-ignored local-assets folder when present, and public
 * builds simply don't have it.
 */
const files = import.meta.glob<string>(
  "/local-assets/bad-cop/River City Girls/Bad Cop/RCG_{Idle,Walk,Run,Attack_BatonSmack}_*.png",
  { eager: true, query: "?url", import: "default" },
);

/** Each frame is its own 128 × 128 image with the cop's feet on row 126. */
export const BAD_COP_FRAME = 128;
export const BAD_COP_GROUND = 126;

/** The pack's groups, each as its frame URLs in file order. */
export const badCopGroups: ReadonlyMap<string, readonly string[]> = new Map(
  ["Idle", "Walk", "Run", "Attack_BatonSmack"].map((group) => [
    group,
    Object.keys(files)
      .filter((path) => path.includes(`/RCG_${group}_`))
      .sort()
      .map((path) => files[path]),
  ]),
);

/** True when this checkout has the pack. */
export const hasBadCopPack = [...badCopGroups.values()].every((urls) => urls.length > 0);

/** Every frame in group order, laid side by side as one strip sheet. */
export async function badCopStrip(): Promise<Pixels> {
  const urls = [...badCopGroups.values()].flat();
  const images = await Promise.all(
    urls.map(async (url) => {
      const image = new Image();
      image.src = url;
      await image.decode();
      return image;
    }),
  );
  const canvas = document.createElement("canvas");
  canvas.width = BAD_COP_FRAME * images.length;
  canvas.height = BAD_COP_FRAME;
  const context = canvas.getContext("2d", { willReadFrequently: true })!;
  images.forEach((image, index) => context.drawImage(image, index * BAD_COP_FRAME, 0));
  return context.getImageData(0, 0, canvas.width, canvas.height);
}
