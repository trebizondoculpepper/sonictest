import { captionController, type CaptionContext } from "../captions/controller";
import { Projector } from "../captions/projector";
import { commandButtons, keyboardCommands } from "../controls/commands";
import { retroCaptionStyle } from "../dev-three/room";
import { actorBehaviours } from "../objects/actors";
import { PerformanceSession } from "../performance/session";
import {
  shotStage,
  timelineClock,
  timelineReadout,
  timelineScrubber,
  type PerformanceContext,
} from "../performance/traits";
import { formatDiagnostic } from "../screenplay/compile";
import { greenHillDay } from "../sets/green-hill-day";
import { ObjectInstance, TraitRegistry, type ObjectDefinition } from "../traits/host";
import { sceneOne } from "./scene-one";
import { compileRehearsalScene, type RehearsalScene } from "./rehearsal-scene";
import { rehearsalReport, type ReportContext } from "../report/trait";
import { panelToggle } from "../controls/panel-toggle";
import { ringCounter } from "../hud/ring-counter";
import { recordingUrl } from "../recordings/assets";
import { WebAudioOutput } from "../recordings/audio-output";
import { recordingAvailability } from "../recordings/availability";
import { dialogueAudio, type DialogueAudioContext } from "../recordings/dialogue-audio";
import { bindRecordings, formatRecordingDiagnostic } from "../recordings/manifest";

/**
 * Dev Four (also "Rehearsal") as data: Scene One on the fixed wide shot, with the narration bar
 * and above-actor captions from Dev Three's caption controller, and the playback controls.
 */
export const devFourRoom: ObjectDefinition = {
  id: "dev-four",
  label: "Dev Four",
  traits: [
    {
      trait: "rehearsal-report",
      settings: {
        panel: "#report-panel",
        recordings: "#report-recordings",
        summary: "#report-summary",
      },
    },
    { trait: "panel-toggle", settings: { button: "#report-toggle", panel: "#report" } },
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
    { trait: "dialogue-audio", settings: { driftSeconds: 0.1 } },
    { trait: "ring-counter", settings: { layer: "#hud-rings", actor: "sonic", label: "RINGS" } },
    { trait: "timeline-clock", settings: { maxStepSeconds: 0.1 } },
  ],
};

type DevFourContext = PerformanceContext & CaptionContext & ReportContext & DialogueAudioContext;

/** Dev Four: Scene One's rehearsal. */
export const mountDevFour = (root: HTMLElement) => mountRehearsalRoom(root, sceneOne);

/**
 * A rehearsal room for a scene: compile it for rehearsal and play it with captions, recorded
 * takes and the rehearsal report. Errors (not gaps) show diagnostics and never play.
 */
export function mountRehearsalRoom(root: HTMLElement, scene: RehearsalScene) {
  const heading = root.querySelector("h1");
  if (heading) heading.textContent = scene.title;
  const { result, openings } = compileRehearsalScene(scene);
  const binding = result.ok
    ? bindRecordings(result.cues, scene.recordings, scene.recordingsFile)
    : undefined;
  if (!result.ok || !binding?.ok) {
    const lines = result.ok
      ? binding && !binding.ok
        ? binding.diagnostics.map(formatRecordingDiagnostic)
        : []
      : result.diagnostics.map(formatDiagnostic);
    for (const line of lines) console.error(line);
    const panel = root.querySelector<HTMLElement>("#diagnostics")!;
    panel.hidden = false;
    panel.textContent = lines.join("\n");
    root.querySelector<HTMLElement>(".shot")!.hidden = true;
    return () => {};
  }
  const ownedActors = actorBehaviours(scene.cast);
  const session = new PerformanceSession(
    result.cues,
    openings,
    scene.blocking.camera,
    ownedActors.behaviours,
  );
  const traits = new TraitRegistry<DevFourContext>()
    .register(rehearsalReport)
    .register(panelToggle)
    .register(shotStage)
    .register(captionController)
    .register(commandButtons)
    .register(keyboardCommands)
    .register(timelineScrubber)
    .register(timelineReadout)
    .register(timelineClock)
    .register(dialogueAudio)
    .register(ringCounter);
  const audio = new WebAudioOutput(recordingUrl);
  const recordings = recordingAvailability(binding, audio);
  const room = new ObjectInstance(devFourRoom, traits, {
    root,
    session,
    set: greenHillDay,
    projector: new Projector(),
    notes: result.notes ?? [],
    recordings,
    takes: binding.takes,
    audio,
  });
  session.seek(0);
  return () => {
    room.dispose();
    ownedActors.dispose();
    recordings.dispose();
    audio.dispose();
  };
}
