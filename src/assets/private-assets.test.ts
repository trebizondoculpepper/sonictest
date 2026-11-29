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
  stage,
  type FileView,
  type PrivateManifest,
} from "../../scripts/private-assets";
import * as animals from "../objects/animals";
import * as badCop from "../objects/bad-cop";
import * as badniks from "../objects/badniks";
import * as mario from "../objects/mario";
import * as ring from "../objects/ring";
import * as robotnik from "../objects/robotnik";
import * as sonic from "../objects/sonic";
import * as waterfall from "../objects/waterfall";
import { privateSheets, publicSheets } from "../sprites/assets";
import type { ObjectDefinition } from "../traits/host";
import manifest from "./private-assets.json";

const root = join(import.meta.dirname, "../..");

/** A file system of the given files and folders, for fixtures. */
function files(entries: Record<string, readonly string[] | true>): FileView {
  return {
    exists: (path) => path in entries,
    isDirectory: (path) => Array.isArray(entries[path]),
    list: (path) => (Array.isArray(entries[path]) ? (entries[path] as string[]) : []),
  };
}

const fixture = (assets: PrivateManifest["assets"]): PrivateManifest => ({
  directory: "src/assets/private",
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

describe("private asset checks", () => {
  it("passes a staged file and a staged folder inside the private directory", () => {
    const staged = files({ "src/assets/private/a.png": true, "src/assets/private/b": ["1.png"] });
    expect(manifestProblems(fixture([asset("a", "a.png"), asset("b", "b")]), staged)).toEqual([]);
  });

  it("fails on a missing staged file or an empty staged folder, naming the asset and path", () => {
    const staged = files({ "src/assets/private/b": [] });
    expect(manifestProblems(fixture([asset("a", "a.png"), asset("b", "b")]), staged)).toEqual([
      'Asset "a" is not staged: src/assets/private/a.png is missing.',
      'Asset "b" is not staged: src/assets/private/b is empty.',
    ]);
  });

  it("allows an optional asset to be absent", () => {
    const optional = fixture([asset("takes", "recordings", { optional: true })]);
    expect(manifestProblems(optional, files({}))).toEqual([]);
  });

  it("rejects paths outside the private directory or into the intake folder", () => {
    const problems = manifestProblems(
      fixture([asset("up", "../escape.png"), asset("intake", "../../../local-assets/x.png")]),
      files({}),
    );
    expect(problems).toEqual([
      'Asset "up" stages to "../escape.png", outside src/assets/private/.',
      'Asset "intake" stages to "../../../local-assets/x.png", outside src/assets/private/.',
    ]);
    expect(manifestProblems({ directory: "local-assets/staged", assets: [] }, files({}))).toEqual([
      'The private directory "local-assets/staged" must be inside the repository and outside local-assets/.',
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

describe("staging", () => {
  it("replaces a staged folder from the intake, keeping subfolders and dropping removed files", () => {
    const dir = mkdtempSync(join(tmpdir(), "private-assets-"));
    try {
      const write = (path: string) => {
        mkdirSync(join(dir, path, ".."), { recursive: true });
        writeFileSync(join(dir, path), "x");
      };
      write("local-assets/takes/session-1/officer.wav");
      write("local-assets/takes/notes.txt");
      write("src/assets/private/takes/removed.wav");
      const takes = {
        ...asset("takes", "takes"),
        source: "local-assets/takes",
        include: "\\.wav$",
      };
      expect(stage(dir, fixture([takes]))).toEqual([]);
      expect(existsSync(join(dir, "src/assets/private/takes/session-1/officer.wav"))).toBe(true);
      expect(existsSync(join(dir, "src/assets/private/takes/removed.wav"))).toBe(false);
      expect(existsSync(join(dir, "src/assets/private/takes/notes.txt"))).toBe(false);
    } finally {
      rmSync(dir, { recursive: true, force: true });
    }
  });
});

/** Every source file the game or its build runs, excluding tests. */
function sources(dir: string): { path: string; text: string }[] {
  return readdirSync(join(root, dir)).flatMap((name) => {
    const path = join(dir, name);
    if (statSync(join(root, path)).isDirectory()) return name === "private" ? [] : sources(path);
    if (!/\.(ts|js|mjs|html)$/.test(name) || name.endsWith(".test.ts")) return [];
    return [{ path, text: readFileSync(join(root, path), "utf8") }];
  });
}

/**
 * Every sheet asset ID the game's objects configure: each exported sheet setting, and each sheet
 * an object definition declares (some declare theirs only when the artwork is present).
 */
const sheetIds = () =>
  [animals, badCop, badniks, mario, ring, robotnik, sonic, waterfall]
    .flatMap((module) => Object.values(module) as unknown[])
    .flatMap((value) => {
      const sheet = value as { asset?: unknown };
      if (typeof sheet?.asset === "string") return [sheet.asset];
      const traits = (value as ObjectDefinition | undefined)?.traits ?? [];
      return traits.flatMap(({ settings }) => {
        const declared = (settings as { sheet?: { asset?: string } } | null)?.sheet;
        return declared?.asset ? [declared.asset] : [];
      });
    });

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

  it("resolve every sheet by an ID from the public sheets or the private manifest", () => {
    const ids = new Set(sheetIds());
    const privateIds = [...ids].filter((id) => !publicSheets.has(id));
    expect(privateIds.sort()).toEqual([...privateSheets.keys()].sort());
    expect(
      manifestProblems(manifest, fileView(root), privateIds).filter((p) =>
        p.includes("not in the manifest"),
      ),
    ).toEqual([]);
  });

  it("are all staged after private staging, when this checkout has staged them", () => {
    if (!existsSync(join(root, manifest.directory))) return;
    expect(manifestProblems(manifest, fileView(root))).toEqual([]);
    expect(relative(root, join(root, manifest.directory))).toBe("src/assets/private");
  });
});
