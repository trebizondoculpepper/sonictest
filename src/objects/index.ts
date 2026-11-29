import type { ObjectDefinition } from "../traits/host";
import { policeOfficer } from "./police-officer";
import { robotnik } from "./robotnik";
import { sonic } from "./sonic";
import { waterfall } from "./waterfall";

/** Every object the preview rooms can audition, in picker order. */
export const objectDefinitions: readonly ObjectDefinition[] = [
  sonic,
  robotnik,
  policeOfficer,
  waterfall,
];
