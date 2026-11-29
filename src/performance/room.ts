import { greenHillDay } from "../sets/green-hill-day";
import { formatDiagnostic } from "../screenplay/compile";
import { ObjectInstance, TraitRegistry, type ObjectDefinition } from "../traits/host";
import { inspectionBlocking } from "../scenes/inspection.blocking";
import { compileInspection } from "./inspection";
import { objectDefinitions } from "../objects";
import { actorBehaviours } from "../objects/actors";
import { PerformanceSession } from "./session";
import { registerPerformanceTraits, type PerformanceContext } from "./traits";
import { recordingUrl } from "../recordings/assets";
import { WebAudioOutput } from "../recordings/audio-output";
import {
  DIALOGUE_AUDIO,
  dialogueAudio,
  type DialogueAudio,
  type DialogueAudioContext,
} from "../recordings/dialogue-audio";
import { bindRecordings, formatRecordingDiagnostic } from "../recordings/manifest";
import { inspectionRecordings } from "../scenes/inspection.recordings";

/** The performance room as data: the controls and views it composes. */
export const performanceRoom: ObjectDefinition = {
  id: "performance",
  label: "Performance",
  traits: [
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
    { trait: "caption-overlay", settings: { element: "#captions" } },
    { trait: "shot-stage", settings: { viewport: "#viewport", unitsPerPixel: 2.45 / 48 } },
    { trait: "dialogue-audio", settings: { driftSeconds: 0.1 } },
    { trait: "timeline-clock", settings: { maxStepSeconds: 0.1 } },
  ],
};

/**
 * Wire the performance room: compile the shot, then mount the room's own definition. A shot
 * that fails to compile shows its diagnostics instead and never plays.
 */
export function mountPerformance(root: HTMLElement) {
  const { result, openings } = compileInspection();
  const recordings = result.ok
    ? bindRecordings(result.cues, inspectionRecordings, "src/scenes/inspection.recordings.ts")
    : undefined;
  if (!result.ok || !recordings?.ok) {
    const lines = result.ok
      ? recordings && !recordings.ok
        ? recordings.diagnostics.map(formatRecordingDiagnostic)
        : []
      : result.diagnostics.map(formatDiagnostic);
    for (const line of lines) console.error(line);
    const panel = root.querySelector<HTMLElement>("#diagnostics")!;
    panel.hidden = false;
    // Show the diagnostics in place of the shot.
    root.querySelector<HTMLElement>(".shot")!.hidden = true;
    panel.textContent = lines.join("\n");
    return () => {};
  }
  const owned = actorBehaviours(objectDefinitions);
  const session = new PerformanceSession(
    result.cues,
    openings,
    inspectionBlocking.camera,
    owned.behaviours,
  );
  const traits = registerPerformanceTraits(
    new TraitRegistry<PerformanceContext & DialogueAudioContext>(),
  ).register(dialogueAudio);
  const audio = new WebAudioOutput(recordingUrl);
  const room = new ObjectInstance(performanceRoom, traits, {
    root,
    session,
    set: greenHillDay,
    takes: recordings.takes,
    audio,
  });
  // Takes that can't play are listed under the shot; the scene plays on without them.
  const panel = root.querySelector<HTMLElement>("#diagnostics")!;
  const dialogue = room.capability<DialogueAudio>(DIALOGUE_AUDIO)!;
  const showUnavailable = () => {
    const lines = dialogue
      .unavailable()
      .map(({ beat, asset, reason }) => `Recording for ${beat} (${asset}) unavailable: ${reason}`);
    panel.hidden = lines.length === 0;
    panel.textContent = lines.join("\n");
  };
  showUnavailable();
  const stopShowing = dialogue.onChange(showUnavailable);
  session.seek(0);
  return () => {
    stopShowing();
    room.dispose();
    audio.dispose();
    owned.dispose();
  };
}
