import { describe, expect, it, vi } from "vitest";

// A checkout without the supplied Mario sheet: Mario is a script-only cast member.
vi.mock("../sprites/mario-sheet", () => ({ marioSheetUrl: undefined }));

describe("Scene One's finale without the Mario sheet", () => {
  it("still compiles for rehearsal, captioning Mario's hits and fall", async () => {
    const { compileSceneOne } = await import("./scene-one");
    const { result } = compileSceneOne();
    if (!result.ok) throw new Error(result.diagnostics.map(({ message }) => message).join("\n"));
    for (const beat of ["mario-struck", "mario-hurt", "mario-falls", "mario-stays-down"]) {
      expect(result.cues.find((cue) => cue.beat === beat)).toMatchObject({
        type: "placeholder",
        kind: "pending",
      });
    }
  });
});
