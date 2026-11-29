# Dev One sprite demo room

Dev One is a developer mode for auditioning the actors and props used in the performance. Select an object, discover its configured actions, and play them in a simple preview scene. The room uses the same object definitions and traits as Performance Mode.

## Draft tickets

### 1. Define object capabilities and preview actions

Specify the smallest object and trait contract needed to list and invoke a preview action. An object definition supplies its traits and settings. Those traits expose the actions they support, their display labels, and the inputs needed for an audition. The host treats object identity as a reference.

**Acceptance:** Two object definitions using the same trait can expose different named actions through configuration. The shared host can list and invoke them without checking either object's identity. Disposing an instance cleans up its traits.

### 2. Catalogue Sonic's first preview actions

Identify the frame ranges and anchors in the existing Sonic sheet for idle, walk, run, and spinning ball. Record timing, loop behavior, facing, and any unsupported action. Keep visual differences in asset and object configuration. Use the same animation capability for matching actions on other actors.

**Acceptance:** Idle, walk, run, and spin each have a reviewed frame list and playback settings. The four animations can be sampled by frame. Feet stay aligned in standing and locomotion frames.

**Depends on:** Ticket 1 for the configuration contract. Frame inspection can start independently.

### 3. Add the Dev One room and controls

Provide an object picker, an action picker, and keyboard navigation for both. Use a simple fixed stage with framing that shows the sprite and its motion. Selecting an object creates a fresh instance. Selecting an action starts its preview from the beginning. The room invokes the selected object's published actions.

**Acceptance:** A reviewer can open Dev One, choose Sonic, and preview all four actions using either the menu or keys. Changing objects clears the old preview. The same room can show an object with a different action list.

**Depends on:** Tickets 1 and 2.

### 4. Prove reuse with a second actor and a prop

Use Doctor Eggman to exercise an overlapping action such as idle or walk. Add an animated prop with a different action list. Once the police officer's usable frames are identified, add the officer through the same authoring path.

**Acceptance:** All three object roles can be selected in the existing room. Available actions come from configuration and traits. Adding the actor and prop requires no behavior changes in the room or scene controller.

**Depends on:** Ticket 3.

## Scope

The first demo covers selecting objects and auditioning their actions. Performance playback, script compilation, voiceover sync, and 4K export can be specified independently.
