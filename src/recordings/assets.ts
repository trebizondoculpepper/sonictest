import { privateAssetFolder } from "../assets/private";

/**
 * Where recordings are served from. Human takes are private demo asset "recordings", staged from
 * the local intake (see doc/private-assets.md) until publication is approved, so public builds
 * don't have them; the synthetic test takes in src/recordings/test-takes/ are committed. An asset
 * reference is `recordings/<file>` for a human take or `test-takes/<file>` for a test take.
 */
const testTakes = import.meta.glob<string>("/src/recordings/test-takes/*.wav", {
  eager: true,
  query: "?url",
  import: "default",
});

const urls = new Map<string, string>([
  ...Object.entries(privateAssetFolder("recordings")).map(
    ([name, url]) => [`recordings/${name}`, url] as const,
  ),
  ...Object.entries(testTakes).map(
    ([path, url]) => [path.slice("/src/recordings/".length), url] as const,
  ),
]);

/** The URL of a recording, or undefined when this build doesn't have it. */
export function recordingUrl(asset: string): string | undefined {
  return urls.get(asset);
}
