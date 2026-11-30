import { GESTURE } from "../traits/gesture";
import type { CastMember, DiagnosticCode, StepDefinition } from "./types";

/** Escape text for use inside a regular expression. */
const escape = (text: string) => text.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");

interface CompiledStep {
  readonly definition: StepDefinition;
  readonly regex: RegExp;
}

export type StepMatch =
  | {
      readonly ok: true;
      readonly step: StepDefinition;
      readonly actor: string;
      readonly references: Readonly<Record<string, string>>;
    }
  | { readonly ok: false; readonly message: string; readonly code: DiagnosticCode };

/**
 * Registered step definitions. A direction must match exactly one; the actor named in it is
 * resolved through the cast's declared names, so every actor shares the same definitions.
 */
export class StepRegistry {
  readonly #steps: CompiledStep[] = [];
  readonly #dialogue: StepDefinition;

  constructor(dialogue: StepDefinition) {
    this.#dialogue = dialogue;
  }

  register(definition: StepDefinition) {
    if (!definition.pattern.includes("{actor}")) {
      throw new Error(`Step "${definition.name}" needs an {actor} placeholder.`);
    }
    const placeholders = [...definition.pattern.matchAll(/\{(\w+)\}/g)].map(([, name]) => name);
    if (new Set(placeholders).size !== placeholders.length) {
      throw new Error(`Step "${definition.name}" repeats a placeholder.`);
    }
    // Each {name} placeholder becomes a named group; the rest is matched literally.
    const body = definition.pattern
      .split(/(\{\w+\})/)
      .map((part) => {
        const placeholder = /^\{(\w+)\}$/.exec(part);
        return placeholder ? `(?<${placeholder[1]}>.+?)` : escape(part).replace(/\s+/g, "\\s+");
      })
      .join("");
    this.#steps.push({ definition, regex: new RegExp(`^\\s*${body}\\s*\\.?\\s*$`, "i") });
    return this;
  }

  /** The step for a speaker header and its dialogue paragraph. */
  get dialogue() {
    return this.#dialogue;
  }

  match(direction: string, cast: Cast): StepMatch {
    const candidates = this.#steps.flatMap(({ definition, regex }) => {
      const found = regex.exec(direction);
      return found?.groups ? [{ definition, groups: found.groups }] : [];
    });
    if (candidates.length === 0) {
      return {
        ok: false,
        code: "unmatched",
        message: `No step definition matches "[${direction}]".`,
      };
    }
    // Ambiguity is decided by the patterns alone, so cast membership cannot hide a conflict.
    if (candidates.length > 1) {
      const steps = candidates.map(({ definition }) => definition.name).join(", ");
      return {
        ok: false,
        code: "ambiguous",
        message: `"[${direction}]" is ambiguous: it matches ${steps}.`,
      };
    }
    const [{ definition, groups }] = candidates;
    const resolved: Record<string, string> = {};
    for (const [placeholder, name] of Object.entries(groups)) {
      const id = cast.resolve(name);
      if (!id) {
        return {
          ok: false,
          code: "unknown-actor",
          message:
            placeholder === "actor"
              ? `Unknown actor "${name}" in "[${direction}]".`
              : `Unknown ${placeholder} "${name}" in "[${direction}]".`,
        };
      }
      resolved[placeholder] = id;
    }
    const { actor, ...references } = resolved;
    return { ok: true, step: definition, actor, references };
  }
}

/** Resolves screenplay names and aliases to actor IDs, ignoring case. */
export class Cast {
  readonly #byName = new Map<string, string>();

  constructor(members: readonly CastMember[]) {
    for (const { id, names } of members) {
      for (const name of names) {
        const key = Cast.#normalise(name);
        const existing = this.#byName.get(key);
        if (existing && existing !== id) {
          throw new Error(`The name "${name}" belongs to both "${existing}" and "${id}".`);
        }
        this.#byName.set(key, id);
      }
    }
  }

  resolve(name: string) {
    return this.#byName.get(Cast.#normalise(name));
  }

  static #normalise(name: string) {
    return name.trim().replace(/\s+/g, " ").toLowerCase();
  }
}

/** The first step definitions: entrance, exit, freeze, and dialogue. */
export const entrance: StepDefinition = {
  name: "entrance",
  pattern: "{actor} enters",
  meaning: "Walk the actor on from one mark to another.",
  blocking: {
    from: "mark",
    to: "mark",
    start: "frame",
    arrive: "frame",
    cycle: "cycle",
    "arrivalFacing?": "facing",
  },
};

/** Walk an actor already on stage from one mark to another; it builds the same move as an entrance. */
export const walk: StepDefinition = {
  name: "entrance",
  pattern: "{actor} walks",
  meaning: "Walk the actor, already on stage, from one mark to another.",
  blocking: entrance.blocking,
};

export const exit: StepDefinition = {
  name: "exit",
  pattern: "{actor} exits",
  meaning: "Walk the actor off from their current mark.",
  blocking: { to: "mark", start: "frame", arrive: "frame", cycle: "cycle" },
};

export const freeze: StepDefinition = {
  name: "freeze",
  pattern: "{actor} freezes",
  meaning: "Hold the actor's evaluated pose and position until a later cue changes it.",
  blocking: { at: "frame" },
};

export const dialogue: StepDefinition = {
  name: "dialogue",
  pattern: "{actor}",
  meaning: "Caption a line of dialogue for the speaker.",
  blocking: { start: "frame", hold: "frame", "placement?": "placement" },
};

export const gesture: StepDefinition = {
  name: "gesture",
  pattern: "{actor} gestures",
  requires: GESTURE,
  meaning: "Play the actor's configured animation for a timed interval.",
  blocking: { start: "frame", hold: "frame", cycle: "cycle" },
};

export const holdStep: StepDefinition = {
  name: "hold",
  pattern: "{actor} holds {target}",
  requires: "hold",
  meaning: "Pick up the target and carry it at the actor's hand anchor until the hold ends.",
  blocking: { start: "frame", hold: "frame", "behindFrom?": "frame" },
};

export const pay: StepDefinition = {
  name: "deduct",
  pattern: "{actor} pays",
  requires: "ring-balance",
  meaning: "Take rings from the actor's balance at a frame.",
  blocking: { at: "frame", amount: "count" },
};

export const release: StepDefinition = {
  // Named for the cue it builds, as the other steps are.
  name: "scatter",
  pattern: "{actor} releases",
  requires: "releases",
  meaning:
    "Release a burst of the prop the actor's Releases trait names (such as rings) from wherever the actor is at a frame.",
  blocking: { at: "frame" },
};

/**
 * The actor tries to load one actor into another, such as Robotnik loading Rocky into the
 * Caterkiller: the first multi-object direction. Its instruction names both; a cue handler joins
 * it to blocking in #154, so until then its blocking is marked pending.
 */
export const load: StepDefinition = {
  name: "load",
  pattern: "{actor} loads {target} into {container}",
  meaning: "The actor tries to load one actor (the target) into another (the container).",
  blocking: { start: "frame", end: "frame" },
};

export const struck: StepDefinition = {
  // Named for the cue it builds, as the other steps are.
  name: "burst",
  pattern: "{actor} is struck",
  requires: "impact",
  meaning: "Burst the actor's Impact effect (such as stars) above where they stand at a frame.",
  blocking: { at: "frame" },
};

export const turn: StepDefinition = {
  // Named for the cue it builds, as the other steps are.
  name: "face",
  pattern: "{actor} turns",
  requires: "turn",
  meaning: "Turn the actor, where they stand, to face a mark (such as where a voice comes from).",
  blocking: { at: "frame", toward: "mark" },
};

export const escapeStep: StepDefinition = {
  name: "escape",
  pattern: "{actor} escapes",
  meaning: "Release an animal at a mark; its Escape Movement trait carries it to the exit mark.",
  blocking: { release: "mark", exit: "mark", start: "frame" },
  requires: "escape-movement",
};

/** A registry with the first step definitions. */
export function defaultSteps() {
  return new StepRegistry(dialogue)
    .register(entrance)
    .register(walk)
    .register(exit)
    .register(freeze)
    .register(holdStep)
    .register(pay)
    .register(release)
    .register(struck)
    .register(load)
    .register(turn)
    .register(gesture)
    .register(escapeStep);
}
