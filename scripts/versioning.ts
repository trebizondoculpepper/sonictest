/**
 * The build version (#8), using the same formula as Poker Blocks' scripts/versioning.ts. A
 * release is a `vX.Y.Z` tag. Every other build derives its patch: the last release tag plus the
 * first-parent commits since it, so it rises with every commit on main and never repeats. Before
 * the first tag, `package.json`'s version is the base, counted from the commit that last changed
 * it. When the history needed for the count is missing (no git, or a shallow clone), the version
 * gets a `-dev` suffix instead.
 */
import { execFileSync } from "node:child_process";

const pattern = /^(\d+)\.(\d+)\.(\d+)(-[0-9A-Za-z.-]+)?$/;

/** A version's numbers, or an error if it is not one. */
export function versionParts(version: string) {
  const match = pattern.exec(version);
  if (!match) throw new Error(`Invalid package version: ${version}`);
  return { major: Number(match[1]), minor: Number(match[2]), patch: Number(match[3]) };
}

/** The version `commits` commits past a release at `version`: its patch moved on. */
export function derivedVersion(version: string, commits: number): string {
  const { major, minor, patch } = versionParts(version);
  return commits <= 0 ? version : `${major}.${minor}.${patch + commits}`;
}

export type Git = (...args: string[]) => string;

/** git in `root`, its output trimmed; throws if git fails. */
export const gitIn =
  (root: string): Git =>
  (...args) =>
    execFileSync("git", args, {
      cwd: root,
      encoding: "utf8",
      stdio: ["ignore", "pipe", "pipe"],
    }).trim();

/**
 * The first-parent commits since `package.json`'s version last changed, or null when history
 * can't tell (no git, or a shallow clone).
 */
export function commitsSinceVersionChange(git: Git): number | null {
  try {
    if (git("rev-parse", "--is-shallow-repository") === "true") return null;
    const base = git(
      "log",
      "-1",
      "--first-parent",
      "--diff-merges=first-parent",
      "--no-patch",
      "--format=%H",
      "-G",
      '"version": ',
      "--",
      "package.json",
    );
    if (!base) return null;
    return Number(git("rev-list", "--count", "--first-parent", `${base}..HEAD`));
  } catch {
    return null;
  }
}

/** The last release tag on this checkout's first-parent history, or null when there is none. */
export function lastReleaseTag(git: Git): string | null {
  try {
    return (
      git(
        "describe",
        "--tags",
        "--first-parent",
        "--abbrev=0",
        "--match",
        "v[0-9]*.[0-9]*.[0-9]*",
      ) || null
    );
  } catch {
    return null;
  }
}

/** The first-parent commits since the last release tag, or null when history can't tell. */
export function commitsSinceRelease(git: Git, tag: string): number | null {
  try {
    if (git("rev-parse", "--is-shallow-repository") === "true") return null;
    return Number(git("rev-list", "--count", "--first-parent", `${tag}..HEAD`));
  } catch {
    return null;
  }
}

/**
 * This checkout's build version: the last release tag's, moved on by the commits since; or,
 * before any tag, `version` (package.json's) moved on by the commits since it last changed.
 */
export function buildVersion(version: string, git: Git): string {
  const tag = lastReleaseTag(git);
  if (tag) {
    const since = commitsSinceRelease(git, tag);
    return since === null ? `${tag.slice(1)}-dev` : derivedVersion(tag.slice(1), since);
  }
  const commits = commitsSinceVersionChange(git);
  return commits === null ? `${version}-dev` : derivedVersion(version, commits);
}
