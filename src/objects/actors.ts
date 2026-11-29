import type { ActorCapabilities } from "../screenplay/compile";
import { ObjectInstance, type ObjectDefinition } from "../traits/host";
import { objectTraitRegistry } from "./traits";
import type { ActorBehaviours } from "../performance/evaluate";
import { ESCAPE_ANIMATION, type EscapeAnimator } from "../traits/escape-animation";
import { ESCAPE_MOVEMENT, type EscapeTrajectory } from "../traits/escape-movement";

/** Each definition's animation cycles (the actions its traits publish) and capability names. */
export function actorCapabilities(
  definitions: readonly ObjectDefinition[],
): Map<string, ActorCapabilities> {
  const registry = objectTraitRegistry();
  return new Map(
    definitions.map((definition) => {
      const instance = new ObjectInstance(definition, registry);
      const cycles = new Set(instance.actions().map(({ name }) => name));
      const capabilities = instance.capabilityNames();
      instance.dispose();
      return [definition.id, { cycles, capabilities }];
    }),
  );
}

/** What each definition's traits contribute to scene evaluation, by capability. */
export function actorBehaviours(
  definitions: readonly ObjectDefinition[],
): Map<string, ActorBehaviours> {
  const registry = objectTraitRegistry();
  return new Map(
    definitions.map((definition) => {
      const instance = new ObjectInstance(definition, registry);
      return [
        definition.id,
        {
          escape: instance.capability<EscapeTrajectory>(ESCAPE_MOVEMENT),
          escapePose: instance.capability<EscapeAnimator>(ESCAPE_ANIMATION),
        },
      ];
    }),
  );
}
