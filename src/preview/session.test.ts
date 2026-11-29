import { describe, expect, it } from "vitest";
import { sonic } from "../objects/sonic";
import { animationClips } from "../traits/animation-clips";
import { TraitRegistry, type ObjectDefinition } from "../traits/host";
import { PreviewSession } from "./session";

const prop: ObjectDefinition = {
  id: "prop",
  label: "Prop",
  traits: [{ trait: "animation-clips", settings: { clips: [{ name: "flow", label: "Flow" }] } }],
};

function session() {
  return new PreviewSession([sonic, prop], new TraitRegistry().register(animationClips()));
}

describe("preview session", () => {
  it("starts the selected object's first action from the beginning", () => {
    const preview = session();
    preview.selectObject(0);
    expect(preview.action).toBe("idle");
    expect(preview.playhead?.tick).toBe(0);
  });

  it("lists each object's own actions and clears the preview when the object changes", () => {
    const preview = session();
    preview.selectObject(0);
    preview.run("next-action");
    expect(preview.action).toBe("walk");
    preview.run("next-object");
    expect(preview.actions().map(({ name }) => name)).toEqual(["flow"]);
    expect(preview.playhead).toBeUndefined();
    expect(preview.sheet).toBeUndefined();
  });

  it("restarts at frame one when switching actions", () => {
    const preview = session();
    preview.selectObject(0);
    preview.run("next-action");
    preview.advance(0.25);
    preview.run("next-action");
    expect(preview.action).toBe("run");
    expect(preview.playhead?.tick).toBe(0);
  });

  it("wraps object and action navigation and notifies listeners", () => {
    const preview = session();
    let changes = 0;
    preview.onChange(() => (changes += 1));
    preview.selectObject(0);
    preview.run("previous-action");
    expect(preview.action).toBe("stopped");
    preview.run("previous-object");
    expect(preview.objectIndex).toBe(1);
    expect(changes).toBeGreaterThan(0);
  });

  it("rejects unknown commands", () => {
    expect(() => session().run("teleport")).toThrow(/Unknown preview command/);
  });
});
