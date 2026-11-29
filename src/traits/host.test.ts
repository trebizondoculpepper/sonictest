import { describe, expect, it } from "vitest";
import { animationClips, type ClipPlayback } from "./animation-clips";
import { ObjectInstance, TraitRegistry, type ObjectDefinition, type TraitDefinition } from "./host";

const sonic: ObjectDefinition = {
  id: "sonic",
  label: "Sonic",
  traits: [
    {
      trait: "animation-clips",
      settings: {
        clips: [
          { name: "idle", label: "Idle" },
          { name: "walk", label: "Walk" },
        ],
      },
    },
  ],
};

const waterfall: ObjectDefinition = {
  id: "waterfall",
  label: "Waterfall",
  traits: [{ trait: "animation-clips", settings: { clips: [{ name: "flow", label: "Flow" }] } }],
};

function recordingRegistry() {
  const playbacks: ClipPlayback[] = [];
  const registry = new TraitRegistry().register(animationClips((p) => playbacks.push(p)));
  return { registry, playbacks };
}

describe("trait host", () => {
  it("lets two objects with the same trait expose different actions through configuration", () => {
    const { registry } = recordingRegistry();
    const names = (definition: ObjectDefinition) =>
      new ObjectInstance(definition, registry).actions().map(({ name, label }) => [name, label]);

    expect(names(sonic)).toEqual([
      ["idle", "Idle"],
      ["walk", "Walk"],
    ]);
    expect(names(waterfall)).toEqual([["flow", "Flow"]]);
  });

  it("invokes actions generically, with input defaults, and keeps instances isolated", () => {
    const { registry, playbacks } = recordingRegistry();
    const first = new ObjectInstance(sonic, registry);
    const second = new ObjectInstance(sonic, registry);

    first.invoke("walk");
    second.invoke("idle", { startFrame: 3 });

    expect(playbacks).toEqual([
      { clip: "walk", startFrame: 0 },
      { clip: "idle", startFrame: 3 },
    ]);
  });

  it("disposes attachments in reverse order and refuses later invocations", () => {
    const events: string[] = [];
    const tracer = (type: string): TraitDefinition<null> => ({
      type,
      mount: () => {
        events.push(`mount ${type}`);
        return { dispose: () => events.push(`dispose ${type}`) };
      },
    });
    const registry = new TraitRegistry().register(tracer("a")).register(tracer("b"));
    const instance = new ObjectInstance(
      {
        id: "x",
        label: "X",
        traits: [
          { trait: "a", settings: null },
          { trait: "b", settings: null },
        ],
      },
      registry,
    );

    instance.dispose();
    instance.dispose();

    expect(events).toEqual(["mount a", "mount b", "dispose b", "dispose a"]);
    expect(() => instance.invoke("anything")).toThrow(/disposed/);
  });

  it("clears trait state on dispose", () => {
    const { registry, playbacks } = recordingRegistry();
    const instance = new ObjectInstance(sonic, registry);
    instance.invoke("walk");
    instance.dispose();
    expect(playbacks[0].clip).toBeUndefined();
  });

  it("reports unknown traits, unknown actions and duplicate action names", () => {
    const { registry } = recordingRegistry();
    expect(
      () =>
        new ObjectInstance(
          { id: "y", label: "Y", traits: [{ trait: "missing", settings: {} }] },
          registry,
        ),
    ).toThrow(/Unknown trait "missing"/);
    expect(() => new ObjectInstance(sonic, registry).invoke("run")).toThrow(/no action "run"/);
    expect(
      () =>
        new ObjectInstance(
          { id: "z", label: "Z", traits: [...sonic.traits, ...sonic.traits] },
          registry,
        ),
    ).toThrow(/publishes action "idle" twice/);
  });

  it("gives each attachment its own copy of the settings", () => {
    const seen: { clips: string[] }[] = [];
    const registry = new TraitRegistry().register<{ clips: string[] }>({
      type: "mutating",
      mount: (settings) => {
        seen.push(settings);
        settings.clips.push("changed");
        return {};
      },
    });
    const definition: ObjectDefinition = {
      id: "m",
      label: "M",
      traits: [{ trait: "mutating", settings: { clips: ["idle"] } }],
    };
    new ObjectInstance(definition, registry);
    new ObjectInstance(definition, registry);

    expect(seen.map(({ clips }) => clips)).toEqual([
      ["idle", "changed"],
      ["idle", "changed"],
    ]);
    expect(definition.traits[0].settings).toEqual({ clips: ["idle"] });
  });

  it("finishes disposing every attachment when one cleanup throws", () => {
    const events: string[] = [];
    const registry = new TraitRegistry()
      .register<null>({ type: "a", mount: () => ({ dispose: () => events.push("dispose a") }) })
      .register<null>({
        type: "b",
        mount: () => ({
          dispose: () => {
            throw new Error("b failed");
          },
        }),
      });
    const instance = new ObjectInstance(
      {
        id: "x",
        label: "X",
        traits: [
          { trait: "a", settings: null },
          { trait: "b", settings: null },
        ],
      },
      registry,
    );

    expect(() => instance.dispose()).toThrow(AggregateError);
    expect(events).toEqual(["dispose a"]);
    expect(instance.disposed).toBe(true);
  });
});

describe("capabilities", () => {
  it("finds a capability offered by any attached trait, and none for unknown names", () => {
    const registry = new TraitRegistry().register(animationClips());
    const instance = new ObjectInstance(sonic, registry);
    const player = instance.capability<{ active(): unknown }>("clip-player");
    expect(player).toBeDefined();
    expect(player!.active()).toBeUndefined();
    expect(instance.capability("teleport")).toBeUndefined();
  });
});

describe("all capabilities", () => {
  it("lists every attachment's capability in attachment order", () => {
    const offer = (type: string, value: number): TraitDefinition<null> => ({
      type,
      mount: () => ({ capabilities: { tick: value } }),
    });
    const registry = new TraitRegistry().register(offer("a", 1)).register(offer("b", 2));
    const instance = new ObjectInstance(
      {
        id: "x",
        label: "X",
        traits: [
          { trait: "a", settings: null },
          { trait: "b", settings: null },
        ],
      },
      registry,
    );
    expect(instance.capabilities<number>("tick")).toEqual([1, 2]);
    expect(instance.capabilities("none")).toEqual([]);
  });
});
