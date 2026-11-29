import type { ActorCapabilities } from "../screenplay/compile";
import { ObjectInstance, type ObjectDefinition } from "../traits/host";
import { objectTraitRegistry } from "./traits";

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
