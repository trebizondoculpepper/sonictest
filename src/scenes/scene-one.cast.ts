import { objectDefinitions } from "../objects";
import type { ObjectDefinition } from "../traits/host";

/** A character the script names but this checkout has no artwork or behaviour for. */
const scriptOnly = (id: string, label: string, names: readonly string[]): ObjectDefinition => ({
  id,
  label,
  traits: [{ trait: "screenplay-names", settings: { names } }],
});

/**
 * Everyone Scene One names. Each character uses its full object definition when this checkout
 * has one that declares screenplay names; otherwise a script-only stand-in that can speak and
 * appear in placeholders but has no artwork. Local-only artwork never enters Git or Pages.
 */
const characters: readonly ObjectDefinition[] = [
  scriptOnly("sonic", "Sonic", ["Sonic"]),
  scriptOnly("police-officer", "Police officer", ["Police Officer", "Officer"]),
  scriptOnly("robotnik", "Robotnik", ["Robotnik", "Dr. Robotnik", "Eggman"]),
  scriptOnly("rabbit", "Rabbit", ["Rabbit", "Pocky"]),
  scriptOnly("squirrel", "Squirrel", ["Squirrel", "Ricky"]),
  scriptOnly("mouse", "Mouse", ["Mouse"]),
  scriptOnly("motobug", "Motobug", ["Motobug", "Badnik"]),
  scriptOnly("mario", "Mario", ["Mario"]),
];

const declaresNames = (definition: ObjectDefinition) =>
  definition.traits.some(({ trait }) => trait === "screenplay-names");

export const sceneOneCast: readonly ObjectDefinition[] = characters.map(
  (character) =>
    objectDefinitions.find(
      (definition) => definition.id === character.id && declaresNames(definition),
    ) ?? character,
);
