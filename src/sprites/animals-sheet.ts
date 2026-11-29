/**
 * The original Mega Drive Sonic the Hedgehog "Animal Friends" sheet
 * (https://www.spriters-resource.com/sega_genesis/sonicth1/asset/121650/; credit Sonic Team and
 * SEGA). It is read from the git-ignored local-assets folder when present, and public builds
 * don't have it.
 */
const files = import.meta.glob<string>("/local-assets/animals/*Animals*.png", {
  eager: true,
  query: "?url",
  import: "default",
});

/** The sheet's URL, when this checkout has it. */
export const animalsSheetUrl: string | undefined = Object.values(files)[0];
