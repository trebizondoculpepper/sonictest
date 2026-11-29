import { objectDefinitions } from "../objects";
import { PreviewSession } from "../preview/session";
import { animationClips } from "../traits/animation-clips";
import { ObjectInstance, TraitRegistry, type ObjectDefinition } from "../traits/host";
import { registerRoomTraits, type RoomContext } from "./traits";

/** Dev One as data: the controls it composes and how each is configured. */
export const devOneRoom: ObjectDefinition = {
  id: "dev-one",
  label: "Character Test Room",
  traits: [
    { trait: "object-picker", settings: { select: "#object" } },
    { trait: "action-picker", settings: { select: "#action" } },
    {
      trait: "command-buttons",
      settings: {
        buttons: [
          { selector: "#play-pause", command: "toggle-play" },
          { selector: "#restart", command: "restart" },
          { selector: "#previous-frame", command: "previous-frame" },
          { selector: "#next-frame", command: "next-frame" },
          { selector: "#loop-mode", command: "cycle-loop" },
          { selector: '[data-shortcut="previous-object"]', command: "previous-object" },
          { selector: '[data-shortcut="next-object"]', command: "next-object" },
          { selector: '[data-shortcut="previous-action"]', command: "previous-action" },
          { selector: '[data-shortcut="next-action"]', command: "next-action" },
          { selector: '[data-shortcut="toggle-play"]', command: "toggle-play" },
          { selector: '[data-shortcut="restart"]', command: "restart" },
          { selector: '[data-shortcut="previous-frame"]', command: "previous-frame" },
          { selector: '[data-shortcut="next-frame"]', command: "next-frame" },
          { selector: '[data-shortcut="cycle-loop"]', command: "cycle-loop" },
        ],
      },
    },
    {
      trait: "keyboard-commands",
      settings: {
        keys: {
          ArrowUp: "previous-object",
          ArrowDown: "next-object",
          ArrowLeft: "previous-action",
          ArrowRight: "next-action",
          " ": "toggle-play",
          r: "restart",
          ",": "previous-frame",
          ".": "next-frame",
          l: "cycle-loop",
        },
      },
    },
    {
      trait: "playback-readout",
      settings: { counter: "#frame-counter", playButton: "#play-pause", loopButton: "#loop-mode" },
    },
    {
      trait: "sprite-stage",
      settings: {
        viewport: "#viewport",
        pixelScale: 3,
        groundFromBottom: 40,
        background: "#2b5d6e",
        groundColor: "#a9e986",
      },
    },
    { trait: "preview-clock", settings: { maxStepSeconds: 0.1 } },
  ],
};

/** Wire Dev One: services and registries in, then mount the room's own definition. */
export function mountDevOne(root: HTMLElement) {
  const objects = new TraitRegistry().register(animationClips());
  const session = new PreviewSession(objectDefinitions, objects);
  const traits = registerRoomTraits(new TraitRegistry<RoomContext>());
  const room = new ObjectInstance(devOneRoom, traits, { root, session });
  session.selectObject(0);
  return () => {
    room.dispose();
    session.dispose();
  };
}
