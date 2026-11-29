/** Staged private demo assets by path, or none in a public build (see vite.config.ts). */
declare module "virtual:private-assets" {
  const files: Record<string, string>;
  export default files;
}
