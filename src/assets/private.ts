import files from "virtual:private-assets";
import manifest from "./private-assets.json";

/**
 * Private demo assets by asset ID (#99). Supplied packs are staged from the local-assets/ intake
 * into src/assets/private/ by `node scripts/private-assets.ts stage`; game code resolves them
 * here, never from the intake folder. A public build, or a checkout that hasn't staged them,
 * has none, and the rooms fall back as they do for any missing artwork.
 */
const root = `/${manifest.directory}/`;

function entry(id: string) {
  const asset = manifest.assets.find((candidate) => candidate.id === id);
  if (!asset) throw new Error(`Unknown private asset "${id}".`);
  return asset;
}

/** The URL of a single-file asset, when it is staged in this build. */
export function privateAssetUrl(id: string): string | undefined {
  return files[root + entry(id).file];
}

/** A folder asset's files as {relative path: URL}, sorted by path; empty when not staged. */
export function privateAssetFolder(id: string): Readonly<Record<string, string>> {
  const prefix = `${root}${entry(id).file}/`;
  return Object.fromEntries(
    Object.keys(files)
      .filter((path) => path.startsWith(prefix))
      .sort()
      .map((path) => [path.slice(prefix.length), files[path]]),
  );
}
