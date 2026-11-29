import manifest from "./supplied-assets.json";

/**
 * Supplied runtime assets by asset ID (#99). Each is promoted from the local-assets/ intake into
 * src/assets/supplied/ by `npm run promote:assets` and committed, so local rehearsals and GitHub
 * Pages resolve the same files through this registry. Game code never reads the intake folder.
 */
const files: Record<string, string> = import.meta.glob(
  "/src/assets/supplied/**/*.{png,wav,mp3,ogg,m4a,aac,flac}",
  { eager: true, query: "?url", import: "default" },
);

const root = `/${manifest.directory}/`;

function entry(id: string) {
  const asset = manifest.assets.find((candidate) => candidate.id === id);
  if (!asset) throw new Error(`Unknown supplied asset "${id}".`);
  return asset;
}

/** The URL of a single-file asset, when it has been promoted. */
export function suppliedAssetUrl(id: string): string | undefined {
  return files[root + entry(id).file];
}

/** A folder asset's files as {relative path: URL}, sorted by path; empty when not promoted. */
export function suppliedAssetFolder(id: string): Readonly<Record<string, string>> {
  const prefix = `${root}${entry(id).file}/`;
  return Object.fromEntries(
    Object.keys(files)
      .filter((path) => path.startsWith(prefix))
      .sort()
      .map((path) => [path.slice(prefix.length), files[path]]),
  );
}
