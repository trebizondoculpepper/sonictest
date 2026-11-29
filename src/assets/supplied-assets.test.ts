import {
  existsSync,
  mkdirSync,
  mkdtempSync,
  readdirSync,
  readFileSync,
  rmSync,
  statSync,
  writeFileSync,
} from "node:fs";
import { tmpdir } from "node:os";
import { join, relative } from "node:path";
import { describe, expect, it } from "vitest";
import {
  fileView,
  intakeReferences,
  manifestProblems,
  promote,
  type FileView,
  type SuppliedManifest,
} from "../../scripts/supplied-assets";
import * as animals from "../objects/animals";
import * as badCop from "../objects/bad-cop";
import * as badniks from "../objects/badniks";
import * as effects from "../objects/effects";
import * as mario from "../objects/mario";
import * as ring from "../objects/ring";
import * as robotnik from "../objects/robotnik";
import * as signpost from "../objects/signpost";
import * as sonic from "../objects/sonic";
import * as waterfall from "../objects/waterfall";
import { suppliedSheets, publicSheets } from "../sprites/assets";
import manifest from "./supplied-assets.json";

const root = join(import.meta.dirname, "../..");

/** A file system of the given files and folders, for fixtures. */
function files(entries: Record<string, readonly string[] | true>): FileView {
  return {
    exists: (path) => path in entries,
    isDirectory: (path) => Array.isArray(entries[path]),
    list: (path) => (Array.isArray(entries[path]) ? (entries[path] as string[]) : []),
  };
}

const fixture = (assets: SuppliedManifest["assets"]): SuppliedManifest => ({
  directory: "src/assets/supplied",
  assets,
});
const asset = (id: string, file: string, extra = {}) => ({
  id,
  file,
  source: `local-assets/${file}`,
  credit: "credit",
  usedBy: "test",
  ...extra,
});

describe("supplied asset checks", () => {
  it("passes a promoted file and folder inside the asset directory", () => {
    const placed = files({ "src/assets/supplied/a.png": true, "src/assets/supplied/b": ["1.png"] });
    expect(manifestProblems(fixture([asset("a", "a.png"), asset("b", "b")]), placed)).toEqual([]);
  });

  it("fails on a missing file or an empty folder, naming the asset and path", () => {
    const placed = files({ "src/assets/supplied/b": [] });
    expect(manifestProblems(fixture([asset("a", "a.png"), asset("b", "b")]), placed)).toEqual([
      'Asset "a" is not promoted: src/assets/supplied/a.png is missing.',
      'Asset "b" is not promoted: src/assets/supplied/b is empty.',
    ]);
  });

  it("allows an optional asset to be absent", () => {
    const optional = fixture([asset("takes", "recordings", { optional: true })]);
    expect(manifestProblems(optional, files({}))).toEqual([]);
  });

  it("rejects paths outside the asset directory or into the intake folder", () => {
    const problems = manifestProblems(
      fixture([asset("up", "../escape.png"), asset("intake", "../../../local-assets/x.png")]),
      files({}),
    );
    expect(problems).toEqual([
      'Asset "up" is placed at "../escape.png", outside src/assets/supplied/.',
      'Asset "intake" is placed at "../../../local-assets/x.png", outside src/assets/supplied/.',
    ]);
    expect(manifestProblems({ directory: "local-assets/staged", assets: [] }, files({}))).toEqual([
      'The asset directory "local-assets/staged" must be inside the repository and outside local-assets/.',
    ]);
  });

  it("rejects an asset ID the game uses but the manifest doesn't list", () => {
    expect(manifestProblems(fixture([]), files({}), ["ghost"])).toEqual([
      'Asset "ghost" is used by the game but not in the manifest.',
    ]);
  });

  it("finds direct imports and globs from the intake folder", () => {
    expect(
      intakeReferences([
        { path: "a.ts", text: 'const f = import.meta.glob("/local-assets/x/*.png");' },
        { path: "b.ts", text: 'import url from "../../local-assets/x.png";' },
        { path: "c.ts", text: "// Supplied packs arrive in local-assets/ for intake." },
      ]),
    ).toEqual([
      'a.ts:1: const f = import.meta.glob("/local-assets/x/*.png");',
      'b.ts:1: import url from "../../local-assets/x.png";',
    ]);
  });
});

describe("promotion", () => {
  it("replaces a promoted folder from the intake, keeping subfolders and dropping removed files", () => {
    const dir = mkdtempSync(join(tmpdir(), "supplied-assets-"));
    try {
      const write = (path: string) => {
        mkdirSync(join(dir, path, ".."), { recursive: true });
        writeFileSync(join(dir, path), "x");
      };
      write("local-assets/takes/session-1/officer.wav");
      write("local-assets/takes/notes.txt");
      write("src/assets/supplied/takes/removed.wav");
      const takes = {
        ...asset("takes", "takes"),
        source: "local-assets/takes",
        include: "\\.wav$",
      };
      expect(promote(dir, fixture([takes]))).toEqual([]);
      expect(existsSync(join(dir, "src/assets/supplied/takes/session-1/officer.wav"))).toBe(true);
      expect(existsSync(join(dir, "src/assets/supplied/takes/removed.wav"))).toBe(false);
      expect(existsSync(join(dir, "src/assets/supplied/takes/notes.txt"))).toBe(false);
    } finally {
      rmSync(dir, { recursive: true, force: true });
    }
  });
});

/** Every source file the game or its build runs, excluding tests. */
function sources(dir: string): { path: string; text: string }[] {
  return readdirSync(join(root, dir)).flatMap((name) => {
    const path = join(dir, name);
    if (statSync(join(root, path)).isDirectory()) return name === "supplied" ? [] : sources(path);
    if (!/\.(ts|js|mjs|html)$/.test(name) || name.endsWith(".test.ts")) return [];
    return [{ path, text: readFileSync(join(root, path), "utf8") }];
  });
}

/** Every sheet setting (an object with a string `asset`) anywhere inside a value. */
function sheetAssets(value: unknown, depth = 0): string[] {
  if (depth > 6 || value === null || typeof value !== "object") return [];
  const { asset } = value as { asset?: unknown };
  if (typeof asset === "string") return [asset];
  return Object.values(value).flatMap((child) => sheetAssets(child, depth + 1));
}

/**
 * Every sheet asset ID the game's objects configure: in exported sheet settings, and in the
 * settings of each object definition's traits (some declare theirs only when the art is present).
 */
const sheetIds = () =>
  [animals, badCop, badniks, effects, mario, ring, robotnik, signpost, sonic, waterfall].flatMap(
    (module) => sheetAssets(Object.values(module)),
  );

describe("the game's runtime assets", () => {
  it("never read the intake folder directly", () => {
    const found = intakeReferences([
      ...sources("src"),
      ...sources("scripts"),
      { path: "vite.config.ts", text: readFileSync(join(root, "vite.config.ts"), "utf8") },
      { path: "index.html", text: readFileSync(join(root, "index.html"), "utf8") },
    ]);
    expect(found).toEqual([]);
  });

  it("resolve every sheet by an ID from the public sheets or the supplied manifest", () => {
    const ids = new Set(sheetIds());
    const suppliedIds = [...ids].filter((id) => !publicSheets.has(id));
    expect(suppliedIds.sort()).toEqual([...suppliedSheets.keys()].sort());
    expect(
      manifestProblems(manifest, fileView(root), suppliedIds).filter((p) =>
        p.includes("not in the manifest"),
      ),
    ).toEqual([]);
  });

  it("are all in the game asset directory, in every checkout", () => {
    expect(manifestProblems(manifest, fileView(root))).toEqual([]);
    expect(relative(root, join(root, manifest.directory))).toBe("src/assets/supplied");
  });
});
