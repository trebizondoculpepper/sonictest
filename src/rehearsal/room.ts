import { objectDefinitions } from "../objects";
import { actorBehaviours, actorCapabilities } from "../objects/actors";
import { castFromDefinitions } from "../objects/cast";
import { devTwoBlocking } from "../scenes/dev-two.blocking";
import { greenHillDay } from "../sets/green-hill-day";
import { ObjectInstance, TraitRegistry, type ObjectDefinition } from "../traits/host";
import { compileRehearsal } from "./compile";
import { CommandBoard, RehearsalStage } from "./session";
import { registerRehearsalTraits, showDiagnostics, type RehearsalContext } from "./traits";

/** Dev Two as data: per-actor move controls, the shared stage and the clock. */
export const devTwoRoom: ObjectDefinition = {
  id: "dev-two",
  label: "Dev Two",
  traits: [
    // The rehearsal policy: an actor holds their spot from Bring On until their exit ends.
    {
      trait: "stage-occupancy",
      settings: {
        initial: "offstage",
        holding: [
          "entering",
          "onstage",
          "exiting",
          "escaping",
          "walking",
          "at-second-mark",
          "placed",
          "acting",
        ],
        rules: [
          { move: "bringOn", from: ["offstage"], during: "entering", after: "onstage" },
          {
            move: "sendOffLeft",
            from: ["onstage", "at-second-mark"],
            during: "exiting",
            after: "offstage",
          },
          {
            move: "sendOffRight",
            from: ["onstage", "at-second-mark"],
            during: "exiting",
            after: "offstage",
          },
          { move: "toSecondMark", from: ["onstage"], during: "walking", after: "at-second-mark" },
          { move: "toFirstMark", from: ["at-second-mark"], during: "walking", after: "onstage" },
          // A placed prop plays its In-Place Action.
          { move: "act", from: ["placed"], during: "acting", after: "placed" },
          { move: "escapeLeft", from: ["offstage"], during: "escaping", after: "offstage" },
          { move: "escapeRight", from: ["offstage"], during: "escaping", after: "offstage" },
        ],
      },
    },
    // Actors that can release a prop (Sonic's rings) get a Release control while on stage.
    { trait: "release-control", settings: { move: "release" } },
    {
      trait: "move-controls",
      settings: {
        container: "#moves",
        moves: [
          { move: "bringOn", label: "Bring On" },
          { move: "sendOffLeft", label: "Send Off Left" },
          { move: "sendOffRight", label: "Send Off Right" },
          { move: "toSecondMark", label: "To Second Mark" },
          { move: "toFirstMark", label: "Back to Mark" },
          // Labelled by the prop's own trait where it gives one.
          { move: "act", label: "Play Action" },
          { move: "escapeLeft", label: "Escape Left" },
          { move: "escapeRight", label: "Escape Right" },
          { move: "release", label: "Release Rings" },
        ],
      },
    },
    { trait: "shot-stage", settings: { viewport: "#viewport", unitsPerPixel: 2.45 / 48 } },
    { trait: "timeline-clock", settings: { maxStepSeconds: 0.1 } },
  ],
};

/** Compile every actor's moves first; a failure shows diagnostics and never rehearses. */
export function mountDevTwo(root: HTMLElement) {
  const owned = actorBehaviours(objectDefinitions);
  const { behaviours } = owned;
  const result = compileRehearsal(
    devTwoBlocking,
    greenHillDay,
    castFromDefinitions(objectDefinitions),
    actorCapabilities(objectDefinitions),
    behaviours,
  );
  if (!result.ok) {
    showDiagnostics(root, result.diagnostics);
    owned.dispose();
    return () => {};
  }
  const session = new RehearsalStage(result.moves, devTwoBlocking.camera, behaviours);
  const traits = registerRehearsalTraits(new TraitRegistry<RehearsalContext>());
  const room = new ObjectInstance(devTwoRoom, traits, {
    root,
    session,
    board: new CommandBoard(),
    set: greenHillDay,
  });
  return () => {
    room.dispose();
    owned.dispose();
  };
}
