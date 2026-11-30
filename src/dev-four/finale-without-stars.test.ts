import { describe, expect, it, vi } from "vitest";

// A checkout with Mario but without the Paper Mario extras sheet the impact stars come from.
vi.mock("../sprites/assets", async (original) => ({
  ...(await original<typeof import("../sprites/assets")>()),
  paperMarioExtrasUrl: undefined,
}));

describe("Scene One's finale without the impact stars", () => {
  it("still compiles, captioning only the star bursts", async () => {
    const { compileSceneOne } = await import("./scene-one");
    const { result } = compileSceneOne();
    if (!result.ok) throw new Error(result.diagnostics.map(({ message }) => message).join("\n"));
    for (const beat of ["mario-struck", "mario-struck-again"]) {
      expect(result.cues.find((cue) => cue.beat === beat)).toMatchObject({ type: "placeholder" });
    }
    expect(result.cues.find((cue) => cue.beat === "mario-falls")).toMatchObject({
      type: "gesture",
    });
  });
});
