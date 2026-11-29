# Screenplay and blocking formats

A scene is written twice. The **formal screenplay** says what happens, in readable Markdown, and gives every executable beat a stable ID. The **blocking** says where and when, as a typed TypeScript module keyed by those IDs. Frame numbers live only in blocking. Sets own the world-space positions of named marks.

The reference screenplay, [doc/scripts/sonic-the-hedgemony.md](scripts/sonic-the-hedgemony.md), stays as written. Formal excerpts such as [doc/scripts/inspection.fixture.md](scripts/inspection.fixture.md) restate its beats in this format, with the dialogue unchanged.

## Formal screenplay

A formal screenplay is a Markdown file under `doc/scripts/`.

- **Scene heading.** A level-1 heading with an ID, such as `# The inspection {#scene-inspection}`. A slug line such as `## EXT. GREEN HILL ZONE - DAY` and a `Shot: Wide` line set context and don't execute.
- **Directions.** A bracketed line followed by its ID, such as `[POLICE OFFICER enters.] {#officer-enters}`. Only bracketed directions execute. Each one must match exactly one registered step definition (#12). The first definitions are:
  - `[ACTOR enters.]`
  - `[ACTOR walks.]`: walks an actor already on stage between marks; same blocking as an entrance.
  - `[ACTOR exits.]`
  - `[ACTOR freezes.]`
  - `[ACTOR turns.]`: turns the actor where they stand to face a mark; blocking gives `at` and `toward`.
  - `[ACTOR holds TARGET.]`: the actor carries the target at its Hold trait's hand anchor; the screenplay names who is carried, and blocking gives `start` and `hold`, and optionally `behindFrom`, the frame from which the carried actor is drawn behind the carrier.
  - `[ACTOR releases.]`: drops a burst of a prop (such as rings) from wherever the actor is; blocking gives `at`. The actor's Releases trait names the prop, and the prop's Scatter trait flies the copies.
  - `[ACTOR loads TARGET into CONTAINER.]`: names two more cast members besides the actor. Any `{name}` placeholder in a step pattern after `{actor}` is a cast reference, resolved by name or alias and reported with its line when unknown.
- **Dialogue.** A bold speaker header followed by its ID, then one ordinary paragraph of dialogue, kept verbatim. A paragraph may wrap over several lines; it ends at a blank line, heading, direction or speaker header, and its lines are joined with a newline:

  ```markdown
  **POLICE OFFICER (O.S.)** {#officer-calls}

  Oi stop right there!
  ```

  `(O.S.)` after the speaker's name marks an offscreen speaker.

- **Prose.** Unbracketed lines, such as `Sonic freezes. A POLICE OFFICER approaches.`, are kept as source text and never executed.
- **Actor names.** These match actor names and declared aliases, ignoring case. `ROBOTNIK`, `Dr. Robotnik` and `Eggman` all mean the actor `robotnik`. `POLICE OFFICER` and `OFFICER` mean `police-officer`. A trailing full stop inside the brackets is optional.
- **IDs.** IDs are written by hand, are case-sensitive, and use `{#kebab-case}`. Keep an ID when the wording around it changes. Every direction and speaker header must have one, and no two beats in a scene may share one.

## Blocking

Blocking is a TypeScript module under `src/scenes/`, typed by `SceneBlocking` in `src/blocking/types.ts`.

- **Scene-level fields:** the set, the fixed wide camera, and the timeline frame rate, which is 24 fps for the timeline and the Resolve handoff.
- **Opening positions:** each actor's mark, cycle and facing at frame 0, or `offstage`.
- **Beats:** each beat ID's entry, with one shape per kind of cue.

| Cue      | Fields                                                             | Meaning                                                                                                                                          |
| -------- | ------------------------------------------------------------------ | ------------------------------------------------------------------------------------------------------------------------------------------------ |
| Dialogue | `start`, `hold`                                                    | Caption the line from `start` for `hold` frames. Even dialogue-only beats are timed.                                                             |
| Freeze   | `at`                                                               | Hold the actor's evaluated pose and position from `at` until a later cue changes it.                                                             |
| Entrance | `from`, `to`, `start`, `arrive`, `cycle`, optional `arrivalFacing` | Walk from mark `from` to mark `to`, leaving on `start` and arriving on `arrive`. The authored arrival wins: speed comes from distance over time. |
| Exit     | `to`, `start`, `arrive`, `cycle`                                   | Walk from the actor's current mark to `to`.                                                                                                      |

Cue entries carry no `kind` field. The step definition a direction matches declares which shape it needs, and the compiler (#13) validates the entry against that shape. Marks are names only here. The set (#18) resolves them to positions. Green Hill Day has `stage-left` and `stage-right` just off each edge of the frame, and three default spots in the rough middle: `left-spot` (35%), `centre` (50%) and `right-spot` (65%). A scene can add its own marks in its blocking's `marks`.

## Two actors, one entrance

The same `[ACTOR enters.]` definition covers different actors. Each actor's blocking supplies its own marks, timing and cycle. This excerpt, adapted from Robotnik's later entrance, sits beside the officer's:

```markdown
**ROBOTNIK (O.S.)** {#robotnik-calls}

Officer.

[ROBOTNIK enters.] {#robotnik-enters}
```

```ts
"officer-enters": { from: "stage-right", to: "centre", start: 24, arrive: 72, cycle: "walk", arrivalFacing: "left" },
"robotnik-enters": { from: "stage-right", to: "right-spot", start: 30, arrive: 102, cycle: "walk", arrivalFacing: "left" },
```

The officer walks in from the left in two seconds. Robotnik walks in from the right in three seconds and ends facing left. Both use the same step definition, and only the data differs.

## Who and when

The Markdown owns what happens and to whom; the TypeScript blocking owns when and where. Rocky's loading beat on Sonic's "Look!" in Scene One is the worked example, proved in `src/dev-four/script-driven.test.ts`:

- `[ROBOTNIK holds ROCKY.]` compiles to a hold whose target is Rocky. Change it to `[ROBOTNIK holds POCKY.]` and the same blocking carries Pocky instead; name someone outside the cast and the compiler reports the Markdown line.
- Change the hold's `start` in `src/scenes/scene-one.blocking.ts` and only its frames move.
- `[ROBOTNIK loads ROCKY into CATERKILLER.]` has no animation yet, so its blocking is pending. Rehearsal captions the Markdown action, and the rehearsal report gives the reason ("Needs a loading pose.") in its own column.
