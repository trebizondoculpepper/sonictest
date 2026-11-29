/**
 * Private demo assets (#99). Supplied packs arrive in the git-ignored local-assets/ intake
 * folder. Before a room or cue uses one, its runtime copy is staged into the game's private
 * asset directory (src/assets/private/, also git-ignored), and game code resolves it by asset ID
 * from there. Public builds leave that directory out.
 *
 * Run `node scripts/private-assets.ts stage` to stage from the intake folder, and
 * `node scripts/private-assets.ts check` to verify every required asset is staged.
 */
import {
  copyFileSync,
  existsSync,
  mkdirSync,
  readdirSync,
  rmSync,
  statSync,
  writeFileSync,
} from "node:fs";
import { basename, dirname, isAbsolute, join, normalize, relative, sep } from "node:path";
import { fileURLToPath } from "node:url";

export interface PrivateAsset {
  /** The asset ID game code resolves. */
  readonly id: string;
  /** Where the staged copy lives, relative to the private directory: a file or a folder. */
  readonly file: string;
  /** The intake copy in local-assets/: a file, or a folder with `include`. */
  readonly source: string;
  /** For a folder: a regular expression the staged file names must match, in any subfolder. */
  readonly include?: string;
  /** Not every checkout has it yet, such as recordings before any take is chosen. */
  readonly optional?: boolean;
  readonly credit: string;
  readonly usedBy: string;
}

export interface PrivateManifest {
  /** The approved private asset directory, relative to the repository root. */
  readonly directory: string;
  readonly assets: readonly PrivateAsset[];
}

/** What a check needs from the file system, so fixtures can stand in for it. */
export interface FileView {
  exists(path: string): boolean;
  isDirectory(path: string): boolean;
  list(path: string): readonly string[];
}

export const INTAKE = "local-assets";

const inside = (root: string, path: string) => {
  const rel = relative(root, path);
  return rel !== "" && !rel.startsWith("..") && !isAbsolute(rel);
};

/**
 * Problems with the manifest and the staged files: an asset ID that's missing or repeated, a
 * staged path outside the approved directory or into the intake folder, and (unless optional)
 * a staged copy that doesn't exist or is an empty folder. Each names the asset ID and path.
 */
export function manifestProblems(
  manifest: PrivateManifest,
  files: FileView,
  required: readonly string[] = [],
): string[] {
  const problems: string[] = [];
  const directory = normalize(manifest.directory);
  if (
    directory.split(sep).includes(INTAKE) ||
    directory.startsWith("..") ||
    isAbsolute(directory)
  ) {
    problems.push(
      `The private directory "${manifest.directory}" must be inside the repository and outside ${INTAKE}/.`,
    );
  }
  const seen = new Set<string>();
  for (const asset of manifest.assets) {
    if (seen.has(asset.id)) problems.push(`Asset "${asset.id}" is listed twice.`);
    seen.add(asset.id);
    const staged = normalize(join(directory, asset.file));
    if (!inside(directory, staged) || staged.split(sep).includes(INTAKE)) {
      problems.push(
        `Asset "${asset.id}" stages to "${asset.file}", outside ${manifest.directory}/.`,
      );
      continue;
    }
    if (asset.optional) continue;
    if (!files.exists(staged)) {
      problems.push(`Asset "${asset.id}" is not staged: ${staged} is missing.`);
    } else if (files.isDirectory(staged) && files.list(staged).length === 0) {
      problems.push(`Asset "${asset.id}" is not staged: ${staged} is empty.`);
    }
  }
  for (const id of required) {
    if (!seen.has(id)) problems.push(`Asset "${id}" is used by the game but not in the manifest.`);
  }
  return problems;
}

/** Glob and import patterns that read the intake folder directly, bypassing the asset registry. */
const intakeImport = new RegExp(
  String.raw`(import\.meta\.glob[^(]*\(\s*\[?[^)]*|import[^;]*?from\s*|import\s*\(\s*|new URL\(\s*)["'\x60][^"'\x60]*${INTAKE}/`,
);

/** Source files that import or glob from the intake folder directly, with the offending line. */
export function intakeReferences(sources: readonly { path: string; text: string }[]): string[] {
  return sources.flatMap(({ path, text }) =>
    text
      .split("\n")
      .flatMap((line, index) =>
        intakeImport.test(line) ? [`${path}:${index + 1}: ${line.trim()}`] : [],
      ),
  );
}

/** The real file system, rooted at the repository. */
export function fileView(root: string): FileView {
  const at = (path: string) => join(root, path);
  return {
    exists: (path) => existsSync(at(path)),
    isDirectory: (path) => existsSync(at(path)) && statSync(at(path)).isDirectory(),
    list: (path) => readdirSync(at(path)),
  };
}

/** Every file under a folder, as paths relative to it, including subfolders. */
function filesUnder(folder: string, prefix = ""): string[] {
  return readdirSync(join(folder, prefix), { withFileTypes: true }).flatMap((entry) => {
    const path = join(prefix, entry.name);
    return entry.isDirectory() ? filesUnder(folder, path) : [path];
  });
}

/** Copy each asset's intake copy into the private directory, and write the credits beside them. */
export function stage(root: string, manifest: PrivateManifest): string[] {
  const missing: string[] = [];
  const directory = join(root, manifest.directory);
  mkdirSync(directory, { recursive: true });
  for (const asset of manifest.assets) {
    const source = join(root, asset.source);
    const target = join(directory, asset.file);
    if (!existsSync(source)) {
      if (!asset.optional) missing.push(`${asset.id}: ${asset.source}`);
      continue;
    }
    if (asset.include) {
      // Replace the staged folder, so files removed or renamed in the intake don't linger.
      rmSync(target, { recursive: true, force: true });
      const pattern = new RegExp(asset.include);
      for (const path of filesUnder(source).filter((path) => pattern.test(basename(path)))) {
        mkdirSync(dirname(join(target, path)), { recursive: true });
        copyFileSync(join(source, path), join(target, path));
      }
    } else {
      mkdirSync(dirname(target), { recursive: true });
      copyFileSync(source, target);
    }
  }
  writeFileSync(
    join(directory, "CREDITS.md"),
    [
      "# Private demo assets",
      "",
      "Staged from the local-assets/ intake by `node scripts/private-assets.ts stage`. Not for",
      "public distribution: legal owns clearance for any publication.",
      "",
      ...manifest.assets.map(
        ({ id, file, source, credit }) => `- **${id}** (${file}), from \`${source}\`: ${credit}`,
      ),
      "",
    ].join("\n"),
  );
  return missing;
}

const isMain = process.argv[1] && fileURLToPath(import.meta.url) === process.argv[1];
if (isMain) {
  const root = join(dirname(fileURLToPath(import.meta.url)), "..");
  const { default: manifest } = await import("../src/assets/private-assets.json", {
    with: { type: "json" },
  });
  const command = process.argv[2];
  if (command === "stage") {
    const missing = stage(root, manifest);
    for (const line of missing) console.error(`Missing intake copy for ${line}`);
    if (missing.length > 0) process.exit(1);
    console.log(`Staged private assets into ${manifest.directory}/.`);
  } else if (command === "check") {
    const problems = manifestProblems(manifest, fileView(root));
    for (const line of problems) console.error(line);
    if (problems.length > 0) process.exit(1);
    console.log("Every required private asset is staged.");
  } else {
    console.error("Usage: node scripts/private-assets.ts stage|check");
    process.exit(2);
  }
}
