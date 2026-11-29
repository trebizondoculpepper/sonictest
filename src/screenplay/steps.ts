import { GESTURE } from "../traits/gesture";
import type { CastMember, DiagnosticCode, StepDefinition } from "./types";

/** Escape text for use inside a regular expression. */
const escape = (text: string) => text.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");

interface CompiledStep {
  readonly definition: StepDefinition;
  readonly regex: RegExp;
}

export type StepMatch =
  | { readonly ok: true; readonly step: StepDefinition; readonly actor: string }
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
    const body = definition.pattern
      .split("{actor}")
      .map((part) => escape(part).replace(/\s+/g, "\\s+"))
      .join("(?<actor>.+?)");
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
      return found?.groups ? [{ definition, name: found.groups.actor }] : [];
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
    const [{ definition, name }] = candidates;
    const actor = cast.resolve(name);
    if (!actor) {
      return {
        ok: false,
        code: "unknown-actor",
        message: `Unknown actor "${name}" in "[${direction}]".`,
      };
    }
    return { ok: true, step: definition, actor };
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
  pattern: "{actor} holds",
  requires: "hold",
  meaning: "Pick up another actor and carry it at the hand anchor until the hold ends.",
  blocking: { start: "frame", hold: "frame", target: "actor" },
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
    .register(turn)
    .register(gesture)
    .register(escapeStep);
}
