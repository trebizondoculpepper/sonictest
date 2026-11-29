import { objectDefinitions } from "../objects";
import { actorCapabilities } from "../objects/actors";
import { castFromDefinitions } from "../objects/cast";
import { devTwoBlocking } from "../scenes/dev-two.blocking";
import { greenHillDay } from "../sets/green-hill-day";
import { ObjectInstance, TraitRegistry, type ObjectDefinition } from "../traits/host";
import { compileRehearsal } from "./compile";
import { RehearsalSession } from "./session";
import { registerRehearsalTraits, showDiagnostics, type RehearsalContext } from "./traits";

/** Dev Two as data: per-actor move controls, the shared stage and the clock. */
export const devTwoRoom: ObjectDefinition = {
  id: "dev-two",
  label: "Dev Two",
  traits: [
    {
      trait: "move-controls",
      settings: {
        container: "#moves",
        moves: [
          { move: "bringOn", label: "Bring On" },
          { move: "sendOffLeft", label: "Send Off Left" },
          { move: "sendOffRight", label: "Send Off Right" },
        ],
      },
    },
    { trait: "shot-stage", settings: { viewport: "#viewport", unitsPerPixel: 2.45 / 48 } },
    { trait: "timeline-clock", settings: { maxStepSeconds: 0.1 } },
  ],
};

/** Compile every actor's moves first; a failure shows diagnostics and never rehearses. */
export function mountDevTwo(root: HTMLElement) {
  const result = compileRehearsal(
    devTwoBlocking,
    greenHillDay,
    castFromDefinitions(objectDefinitions),
    actorCapabilities(objectDefinitions),
  );
  if (!result.ok) {
    showDiagnostics(root, result.diagnostics);
    return () => {};
  }
  const session = new RehearsalSession(result.moves, devTwoBlocking.camera);
  const traits = registerRehearsalTraits(new TraitRegistry<RehearsalContext>());
  const room = new ObjectInstance(devTwoRoom, traits, { root, session, set: greenHillDay });
  return () => room.dispose();
}
