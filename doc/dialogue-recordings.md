# Dialogue recordings and the Resolve handoff

Human dialogue takes are bound to screenplay beats by a **recording manifest**, one per scene,
such as [`src/scenes/scene-one.recordings.ts`](../src/scenes/scene-one.recordings.ts).

```ts
export const sceneOneRecordings: RecordingManifest = {
  takes: {
    "officer-calls": {
      asset: "recordings/officer-calls-2.wav",
      in: 1.25,
      out: 3.75,
      note: "take 2",
    },
  },
};
```

- **Keys are dialogue beat IDs** from the screenplay (`{#officer-calls}`). Visible and offscreen
  speakers bind the same way.
- **`asset`** is `recordings/<file>` for a human take, a private demo asset staged from `local-assets/recordings/` (see [private-assets.md](private-assets.md)), or `test-takes/…` for the synthetic test takes committed in `src/recordings/test-takes/` (regenerate them with `node scripts/make-test-takes.mjs`). Human recordings stay out of
  the repository until their publication is approved; only the references are committed.
- **`in` and `out`** are seconds into the recording file. They pick the part of the file to use and
  never change the scene's timing.
- **Timing stays in the blocking.** A line's start and end frames on the 24 fps timeline come from
  the blocking file. Choosing another take, or a take of a different length, never moves that
  beat or any later one.
- **Every entry is optional.** A dialogue beat with no take is _missing_, not an error: rehearsal
  shows its caption for the authored range.

`bindRecordings(cues, manifest, file)` checks a manifest against the compiled cues. It reports,
by manifest entry and screenplay line:

| Code           | Meaning                                                                                       |
| -------------- | --------------------------------------------------------------------------------------------- |
| `unknown-beat` | The key isn't a beat in the scene.                                                            |
| `not-dialogue` | The beat exists but isn't a line of dialogue, such as a freeze or an entrance.                |
| `invalid-take` | The asset path is empty, the in point is negative, or the out point isn't after the in point. |

## Handoff to Resolve

`dialogueHandoff(binding)` lists every line of dialogue in timeline order, and `handoffCsv(rows)`
writes it as CSV with these columns:

| Column                                  | Meaning                                                                                        |
| --------------------------------------- | ---------------------------------------------------------------------------------------------- |
| `beat`, `speaker`, `offscreen`          | The screenplay beat and who says it.                                                           |
| `recordIn`, `recordOut`                 | The line's authored frame range on the scene timeline, at 24 fps.                              |
| `recordInTimecode`, `recordOutTimecode` | The same range as non-drop `HH:MM:SS:FF` timecode from 00:00:00:00 at the scene's first frame. |
| `asset`, `sourceIn`, `sourceOut`        | The chosen take and its in and out points in seconds. Blank when the line is unrecorded.       |
| `screenplay`, `text`                    | The screenplay file and line, and the words, verbatim.                                         |

To line picture and audio up in Resolve:

1. Import the take's exported frames as a 24 fps image sequence, starting the timeline at
   00:00:00:00 (or offset every timecode by the timeline's start).
2. For each row with a take, set the clip's source in and out to `sourceIn` and `sourceOut`, and
   place it on a dialogue track at `recordInTimecode`.
3. A take longer than its record range runs past `recordOutTimecode`. Trim or retime it in Resolve.
   The authored range is where the caption showed in rehearsal.

Final trimming, level and mix stay in Resolve.

## Playback in the browser

The **Dialogue Audio** trait plays bound takes in sync with the playhead. After every playhead
change it asks `voicesAt(takes, frame, playing)` which takes should sound and from which source
offset, then starts, stops or restarts Web Audio voices to match, keeping at most one per beat.
Pausing or seeking while paused is silent; resuming or seeking into a line starts it at the offset
for that frame. A take stops at its out point or its cue's last frame, whichever comes first.
Audio unlocks on the first play press, since browsers need a user gesture.

A take whose file is missing or won't decode is listed by the trait's `dialogue-audio`
capability (`unavailable()`), and the scene plays on without it. The performance room
(`?room=performance`) plays the inspection fixture's two test takes.

## Rehearsing with missing takes

Dev Four (`?room=dev4`) binds `src/scenes/scene-one.recordings.ts` to Scene One. Every line shows
its caption for its authored range. A line with a playable take also plays it; a line without one
plays no dialogue audio, and the scene carries on to the next beat on schedule.

The rehearsal report's **Missing recordings** section lists every line without a playable take,
in timeline order, with its beat ID, speaker, frame range, screenplay line and reason: no take in
the manifest, or a take whose file this build doesn't have or can't decode. Adding a take to the
manifest removes its entry and leaves the line's frame range unchanged.
