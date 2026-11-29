import { defineConfig } from "vite-plus";
import { version } from "./package.json";
import { buildVersion, gitIn } from "./scripts/versioning.ts";

/**
 * Private demo assets (#99): development, tests and the private build (`--mode private`) read
 * the staged files in src/assets/private/; a public build gets an empty set, so they never
 * reach GitHub Pages.
 */
function privateAssets() {
  let source = "/src/assets/no-private-files.ts";
  return {
    name: "private-assets",
    configResolved(config: { command: string; mode: string; root: string }) {
      const included =
        config.command === "serve" || config.mode === "private" || config.mode === "test";
      source = `${config.root}/src/assets/${included ? "private-files.ts" : "no-private-files.ts"}`;
    },
    resolveId(id: string) {
      return id === "virtual:private-assets" ? source : undefined;
    },
  };
}

/** The build's version (#8), derived from the commits since the last release tag. */
const appVersion = buildVersion(version, gitIn(import.meta.dirname));

export default defineConfig({
  base: "./",
  define: { __APP_VERSION__: JSON.stringify(appVersion) },
  plugins: [privateAssets()],
  fmt: { ignorePatterns: ["RULES.md"] },
  lint: { options: { typeAware: true, typeCheck: true } },
});
