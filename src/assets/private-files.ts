/**
 * The staged private demo assets (#99), by path. Only development, tests and the private build
 * (`--mode private`) use this module; public builds get src/assets/no-private-files.ts instead,
 * so staged files never reach GitHub Pages. See vite.config.ts.
 */
const files: Record<string, string> = import.meta.glob(
  "/src/assets/private/**/*.{png,wav,mp3,ogg,m4a,aac,flac}",
  { eager: true, query: "?url", import: "default" },
);
export default files;
