import { describe, expect, it } from "vitest";
import { ObjectInstance, TraitRegistry } from "./host";
import { TUMBLE, tumble, type Tumbler } from "./tumble";

const mount = (settings: { clip: string; frames: number; turns: number }) =>
  new ObjectInstance(
    { id: "test", label: "Test", traits: [{ trait: "tumble", settings }] },
    new TraitRegistry<unknown>().register(tumble),
    undefined,
  ).capability<Tumbler>(TUMBLE)!;

describe("Tumble", () => {
  it("spins the configured turns over its frames, toward the facing, and only then", () => {
    const spin = mount({ clip: "freed", frames: 16, turns: 1 });
    expect(spin.clip).toBe("freed");
    expect(spin.sample(-1, "right")).toBeUndefined();
    expect(spin.sample(0, "right")).toBeCloseTo(0);
    expect(spin.sample(8, "right")).toBeCloseTo(-Math.PI);
    expect(spin.sample(8, "left")).toBeCloseTo(Math.PI);
    expect(spin.sample(16, "right")).toBeUndefined();
  });

  it("keeps each attachment's settings apart", () => {
    const one = mount({ clip: "freed", frames: 16, turns: 1 });
    const two = mount({ clip: "curl", frames: 8, turns: 2 });
    expect(one.sample(4, "left")).toBeCloseTo(Math.PI / 2);
    expect(two.sample(4, "left")).toBeCloseTo(2 * Math.PI);
    expect(two.clip).toBe("curl");
  });
});
