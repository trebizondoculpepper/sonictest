# Machinima architecture

This project stages a scripted comedy sketch with 2D sprites in a Three.js world. Three.js produces the shots. DaVinci Resolve is where the final cut, voiceover, and mix happen. These principles guide changes to the prototype.

## Automatic Codex code review

**Architectural conformance is the primary review criterion.** For every code change, trace the changed behavior to the applicable principles in this file. Report concrete violations introduced or extended by the diff even if the feature works and checks pass.

- **Behavior ownership.** Flag behavior selected by object identity, object kind, or mode, including identity-keyed tables and conditional attachment of traits. Object definitions declare their configured traits. Controllers cue those capabilities. The entry point wires the system together.
- **Dev modes follow the same rule.** Dev One and its preview objects compose traits. Pickers, action selection, and playback controls bring their own behavior and configuration as reusable traits. The action chooser discovers the selected object's capabilities. Preview playback uses the same frame evaluator as Performance Mode.
- **Frame evaluation and dependency boundaries.** Flag authored motion or effects whose result depends on browser time, playback history, or preview-only logic. Script handlers compile directions into typed cues. Technical services apply requests through narrow interfaces, and the browser-based Three.js renderer draws the evaluated state.
- **Actionable findings.** Cite the relevant principle and changed line, explain the concrete effect, and suggest where the behavior should live. If a change intentionally revises an architectural principle, require the proposed decision to be documented explicitly for maintainer review. Assess correctness and regressions as part of the same review.

## Golden rule

**No special cases. No if/else chains.** Dispatch behavior through configured traits or registered handlers. Object IDs are for references and lookup. Branching on names, IDs, kinds, or scene labels to select behavior violates this rule, including through identity-keyed side tables. When a shot needs a new behavior, define a reusable trait or handler and configure it on the object that needs it. Ordinary guards for invalid input or missing resources are allowed.

An object's own definition declares its traits and configuration. Modes, shots, and the entry point select and instantiate definitions. Controllers can cue an object's declared capabilities through their interfaces, such as asking Sonic to walk to a mark. Keep rules that attach or replace an object's behavior out of modes, controllers, and the entry point.

## Compose behavior from traits

- Scenes, actors, props, scenery planes, and camera rigs are data with configured traits. Trait definitions own behavior. Keep settings plain and serializable, and give each attachment its own settings and runtime state.
- Treat object IDs as opaque handles for authoring, references, and lookup. Generic code invokes attached traits and registered cue handlers. A shot can target Eggman by ID. A cue handler applies the same behavior to any actor with the required capability.
- Use a small typed trait host. Mount attachments in declared order, evaluate active traits from the scene clock, and dispose in reverse attachment order. Traits own the cleanup of their subscriptions and resources.
- Keep the entry point focused on wiring. Services own narrow technical capabilities such as loading assets, rendering planes, and applying camera transforms. Controller traits decide when and how to use those capabilities. Keep cue evaluation independent of Three.js and DOM objects where practical.
- Keep the runtime proportional to the sketch. Add facilities such as scene stacks or event queues when a shot requires them.

## Props, actors, and camera rigs

- A prop is a scene object that supplies scenery or autonomous behavior. The waterfall composes Sprite Plane for its appearance and Falling Water for its looping motion. Falling Water samples the shot frame, with scroll regions and speed configured per instance.
- An actor is a scene object with behavior that stage directions can cue. The sketch’s cast includes Sonic, Doctor Eggman, and a police officer. Actors share traits for walking, turning, and gestures where their capabilities overlap. Each actor supplies its own sprite frames and settings. Prop and actor roles are expressed through composition.
- A camera rig is a dedicated scriptable scene object. Its controller evaluates position, aim, and lens settings on the shot timeline. A shot can activate a named rig or framing with a cut on an exact frame.

## Stage dialogue with gestures

- Use a reusable Gesture trait with named poses and animation loops configured from each actor's sprite sheet. Sonic's Mod.Gen mini-sheet supplies full-body poses for dialogue performance.
- Dialogue cues can sequence gestures at authored frames. Hold an idle pose through the setup, switch to a gesture on a stressed word, then return to idle for the reaction. Use a scratch read to set the beats and adjust them when the voiceover is recorded.
- Evaluate gesture timing from the shot frame so scrubbing, preview, and export agree.

## Compose sets from depth planes

- Each set declares the scenery planes its shots need, with explicit world-space depth, position, and scale. A scenery plane uses a texture assembled from sprite-sheet crops or tiles. Actors are separate sprites. Perspective produces parallax as the camera moves.
- The current set has a flat tiled walking ledge, a waterfall valley behind it, and a farther sky and mountain plane. The ledge gives the cast a clear stage.
- The proposed midground adds an original arrangement of loops, ramps, and terraces between the ledge and the valley. Leave transparent openings for the waterfall and check its visibility during truck and orbit moves.

## Script camera movement and framing

- A dolly moves the camera toward or away from the subject. A truck moves it sideways. An orbit moves it around a point. A zoom changes the lens or field of view. A pan rotates the camera and can shift its aim between characters or stage marks.
- Compose camera moves across position, aim, and lens tracks. A whip pan is a short pan with its own timing curve. A dolly pan combines a position move with a change of aim over the same frame range. Define these moves with reusable cues and settings.
- The script chooses framing, targets, and timing. The controller resolves targets through scene references and computes the pose for the requested frame. A cut changes the active framing instantly. Continuous moves have explicit frame ranges and easing.
- Use the same camera evaluation when previewing, scrubbing, and exporting. The same cue and frame produce the same framing, regardless of how the playhead reached that frame.

## Author shots and takes on a frame timeline

- A shot declares its set, cast, camera, duration, and frame-indexed cues. A take identifies a particular version of that shot for review or export. Express entrances, poses, holds, reactions, camera moves, and dialogue in frame data so they can be retimed without changing behavior code.
- Use one timeline evaluator for playback, scrubbing, and export. Given the same shot, assets, and frame, evaluate the same actor poses, effects, and camera. Browser time may advance the preview playhead. Authored tracks sample the selected frame, including the phases of ambient loops.
- Keep preview controls and export framing independent of the viewport. Preserve nearest-neighbor sampling for sprites and check angled camera moves for pixel shimmer at output resolution.

## Bind readable script directions to cues

- Import a plain-text English script. Scene and shot headings establish context, bracketed directions carry executable cues, and speaker lines carry free-form dialogue and a frame marker.
- Use Lettuce-style step definitions. A direction must match exactly one registered pattern. Typed handlers validate arguments, resolve references and required traits, and emit timeline cues. The scene controller evaluates the resulting cue data.
- Preserve the source line for each cue. Report unmatched or ambiguous directions, unknown references, invalid frames, and missing capabilities with file and line information before playback or export.
- Preserve dialogue verbatim. Dialogue markers can feed scratch reads and a cue sheet for Resolve. Keep timing explicit so revising a line leaves the rest of the shot's timing predictable.

```text
Scene: The inspection
Shot: Wide

[At frame 0, use the wide camera.]
[At frame 12, Eggman looks at Sonic.]
EGGMAN at frame 24: I have a permit for this.
```

The example shows proposed authoring syntax for the first compiler slice.

## Render for Resolve

- Render each take independently as numbered UHD PNG frames at 3840 × 2160. Use a consistent frame rate chosen for the Resolve timeline. Record the frame rate, color space, and frame range in an export manifest.
- Support configurable trim handles outside the intended cut. Keep dialogue cue frames and exported frame numbers traceable to the authored shot.
- Verify a short Resolve import before building out the sketch. Check framing, duration, color, and sprite motion during the camera move.

## First implementation slice

Compose the existing waterfall from a sprite-plane trait and an alternating-column scroll trait. Verify instance isolation and cleanup by mounting a second plane with different settings. Move the existing tracking shot onto the frame evaluator and compare a scrubbed frame with the same frame reached in playback. Use the shot to test both a text script with camera, gesture, and dialogue cues and a five-second UHD export into Resolve.

## References

- [Poker Blocks architecture](../poker_blocks/doc/game-architecture.md)
- [Lettuce step definitions](https://lettuce.readthedocs.io/en/latest/reference/features.html#step-definition)
- [Epic's cinematic render workflow](https://dev.epicgames.com/documentation/unreal-engine/movie-render-pipeline-in-unreal-engine)
- [DaVinci Resolve supported formats](https://documents.blackmagicdesign.com/SupportNotes/DaVinci_Resolve_21_Supported_Codec_List.pdf)
