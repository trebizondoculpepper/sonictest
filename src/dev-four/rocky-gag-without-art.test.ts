import { describe, expect, it, vi } from "vitest";

// A checkout without the supplied animals sheet: Rocky is a script-only cast member.
vi.mock("../sprites/animals-sheet", () => ({ animalsSheetUrl: undefined }));

describe("Scene One without the animals sheet", () => {
  it("still compiles for rehearsal, captioning Rocky's escape instead of failing", async () => {
    const { compileSceneOne } = await import("./scene-one");
    const { result } = compileSceneOne();
    if (!result.ok) throw new Error(result.diagnostics.map(({ message }) => message).join("\n"));
    expect(result.cues.find(({ beat }) => beat === "rocky-wriggles-free")).toMatchObject({
      type: "placeholder",
      kind: "pending",
    });
  });
});
