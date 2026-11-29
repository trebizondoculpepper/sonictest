/**
 * The Paper Mario (Nintendo 64) playable-character sheet for Mario (The Spriters Resource; ripped
 * by Random Talking Bush; credit Nintendo and Intelligent Systems). It is read from the
 * git-ignored local-assets folder when present, like the other locally supplied packs, and
 * public builds don't have it.
 */
const files = import.meta.glob<string>("/local-assets/mario/*Mario*.png", {
  eager: true,
  query: "?url",
  import: "default",
});

/** The sheet's URL, when this checkout has it. */
export const marioSheetUrl: string | undefined = Object.values(files)[0];
