/**
 * The original Mega Drive Sonic the Hedgehog Badniks sheet (The Spriters Resource; credit Sonic
 * Team and SEGA). It is read from the git-ignored local-assets folder when present, like the
 * other locally supplied packs, and public builds don't have it.
 */
const files = import.meta.glob<string>("/local-assets/badniks/*Badniks*.png", {
  eager: true,
  query: "?url",
  import: "default",
});

/** The sheet's URL, when this checkout has it. */
export const badniksSheetUrl: string | undefined = Object.values(files)[0];
