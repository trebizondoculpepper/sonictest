import { defineConfig } from "vite-plus";
import { version } from "./package.json";
import { buildVersion, gitIn } from "./scripts/versioning.ts";

/** The build's version (#8), derived from the commits since the last release tag. */
const appVersion = buildVersion(version, gitIn(import.meta.dirname));

export default defineConfig({
  base: "./",
  define: { __APP_VERSION__: JSON.stringify(appVersion) },
  fmt: { ignorePatterns: ["RULES.md"] },
  lint: { options: { typeAware: true, typeCheck: true } },
});
