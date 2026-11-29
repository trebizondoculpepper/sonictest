import { captionController, type CaptionContext } from "../captions/controller";
import { Projector } from "../captions/projector";
import { commandButtons, keyboardCommands } from "../controls/commands";
import { PerformanceSession } from "../performance/session";
import {
  shotStage,
  timelineClock,
  timelineReadout,
  timelineScrubber,
  type PerformanceContext,
} from "../performance/traits";
import { greenHillDay } from "../sets/green-hill-day";
import { ObjectInstance, TraitRegistry, type ObjectDefinition } from "../traits/host";
import { captionFixture, captionFixtureOpenings } from "./fixture";

/** The retro caption look, shared with Dev Four. */
export const retroCaptionStyle = {
  fontFamily: '"Press Start 2P", monospace',
  fontSize: "clamp(9px, 1.6vw, 14px)",
  color: "#ffffff",
  shadow: "2px 2px 0 #000000",
};

/** Dev Three as data: the stage, then captions over it, and the playback controls. */
export const devThreeRoom: ObjectDefinition = {
  id: "dev-three",
  label: "Dev Three",
  traits: [
    { trait: "shot-stage", settings: { viewport: "#viewport", unitsPerPixel: 2.45 / 48 } },
    {
      trait: "caption-controller",
      settings: { layer: "#caption-layer", style: retroCaptionStyle },
    },
    {
      trait: "command-buttons",
      settings: {
        buttons: [
          { selector: "#shot-play", command: "toggle-play" },
          { selector: "#shot-restart", command: "restart" },
          { selector: "#shot-previous", command: "previous-frame" },
          { selector: "#shot-next", command: "next-frame" },
        ],
      },
    },
    {
      trait: "keyboard-commands",
      settings: {
        keys: { " ": "toggle-play", r: "restart", ",": "previous-frame", ".": "next-frame" },
      },
    },
    { trait: "timeline-scrubber", settings: { input: "#shot-frame" } },
    { trait: "timeline-readout", settings: { counter: "#shot-counter", playButton: "#shot-play" } },
    { trait: "timeline-clock", settings: { maxStepSeconds: 0.1 } },
  ],
};

type DevThreeContext = PerformanceContext & CaptionContext;

export function mountDevThree(root: HTMLElement) {
  const session = new PerformanceSession(captionFixture, captionFixtureOpenings, "wide");
  const traits = new TraitRegistry<DevThreeContext>()
    .register(shotStage)
    .register(captionController)
    .register(commandButtons)
    .register(keyboardCommands)
    .register(timelineScrubber)
    .register(timelineReadout)
    .register(timelineClock);
  const room = new ObjectInstance(devThreeRoom, traits, {
    root,
    session,
    set: greenHillDay,
    projector: new Projector(),
  });
  session.seek(0);
  return () => room.dispose();
}
