import type { CastMember } from "../screenplay/types";
import { ObjectInstance, type ObjectDefinition } from "../traits/host";
import { SCREENPLAY_NAMES } from "../traits/screenplay-names";
import { objectTraitRegistry } from "./traits";

/** The cast among some object definitions: every object that declares screenplay names. */
export function castFromDefinitions(definitions: readonly ObjectDefinition[]): CastMember[] {
  const registry = objectTraitRegistry();
  return definitions.flatMap((definition) => {
    const instance = new ObjectInstance(definition, registry);
    const names = instance.capability<readonly string[]>(SCREENPLAY_NAMES);
    instance.dispose();
    return names ? [{ id: definition.id, names }] : [];
  });
}
