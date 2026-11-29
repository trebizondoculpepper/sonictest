import { describe, expect, it } from "vitest";
import { buildVersion, derivedVersion, type Git } from "./versioning";

/** A fake git answering by the first argument; a missing answer throws like a failing git. */
function fakeGit(answers: Record<string, string | (() => string)>): Git {
  return (command, ...rest) => {
    const key = command === "rev-list" ? `rev-list ${rest.at(-1)}` : command;
    const answer = answers[key];
    if (answer === undefined) throw new Error(`git ${command} failed`);
    return typeof answer === "function" ? answer() : answer;
  };
}

describe("build version", () => {
  it("moves the release tag's patch on by the first-parent commits since it", () => {
    const git = fakeGit({
      describe: "v1.2.3",
      "rev-parse": "false",
      "rev-list v1.2.3..HEAD": "4",
    });
    expect(buildVersion("0.1.0", git)).toBe("1.2.7");
  });

  it("is the tag itself on the tagged commit", () => {
    const git = fakeGit({ describe: "v1.2.3", "rev-parse": "false", "rev-list v1.2.3..HEAD": "0" });
    expect(buildVersion("0.1.0", git)).toBe("1.2.3");
  });

  it("counts from package.json's last version change before the first tag", () => {
    const git = fakeGit({ "rev-parse": "false", log: "abc123", "rev-list abc123..HEAD": "8" });
    expect(buildVersion("0.1.0", git)).toBe("0.1.8");
  });

  it("falls back to a -dev version when the history is shallow", () => {
    expect(buildVersion("0.1.0", fakeGit({ "rev-parse": "true" }))).toBe("0.1.0-dev");
    expect(buildVersion("0.1.0", fakeGit({ describe: "v2.0.0", "rev-parse": "true" }))).toBe(
      "2.0.0-dev",
    );
  });

  it("falls back to a -dev version without git", () => {
    expect(buildVersion("0.1.0", fakeGit({}))).toBe("0.1.0-dev");
  });

  it("gives the same version for the same commit and advances by one per commit", () => {
    expect(derivedVersion("0.1.0", 8)).toBe(derivedVersion("0.1.0", 8));
    expect(derivedVersion("0.1.0", 9)).toBe("0.1.9");
  });
});
