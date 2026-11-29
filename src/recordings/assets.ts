/**
 * Where recordings are served from. Human takes live in the git-ignored local-assets/ folder
 * until publication is approved, so public builds don't have them; the synthetic test takes in
 * src/recordings/test-takes/ are committed. An asset reference is a path under either root.
 */
const roots: readonly [string, Record<string, string>][] = [
  [
    "/local-assets/",
    import.meta.glob<string>("/local-assets/recordings/**/*.{wav,mp3,ogg,m4a,aac,flac}", {
      eager: true,
      query: "?url",
      import: "default",
    }),
  ],
  [
    "/src/recordings/",
    import.meta.glob<string>("/src/recordings/test-takes/*.wav", {
      eager: true,
      query: "?url",
      import: "default",
    }),
  ],
];

const urls = new Map(
  roots.flatMap(([root, files]) =>
    Object.entries(files).map(([path, url]) => [path.slice(root.length), url] as const),
  ),
);

/** The URL of a recording, or undefined when this build doesn't have it. */
export function recordingUrl(asset: string): string | undefined {
  return urls.get(asset);
}
