import type { ObjectDefinition } from "../traits/host";
import type { ParticleBurstSettings } from "../traits/particle-burst";

// Effects: props that play once at a cue point and clear.

/** A few small yellow stars bursting out from the impact point, then clearing. */
export const impactStarsSettings: ParticleBurstSettings = {
  // The small yellow star in the Battle Extras & HUD sheet's Menu & HUD panel.
  particle: {
    sheet: { asset: "paper-mario-extras", isolate: false },
    rect: { x: 22, y: 199, width: 8, height: 8 },
  },
  burst: { count: 6, spreadDegrees: 360, speed: 4, speedJitter: 0.25, gravity: 0.25, duration: 12 },
  box: { width: 112, height: 112 },
  // Clear of the floor in Dev One; a scene cue would set its own point.
  pointAbove: 40,
  action: { name: "burst", label: "Burst" },
};

/** Impact stars: a reusable one-shot hit effect, centred on its cue point. */
export const impactStars: ObjectDefinition = {
  id: "impact-stars",
  label: "Impact stars",
  traits: [
    { trait: "particle-burst", settings: impactStarsSettings },
    { trait: "screenplay-names", settings: { names: ["Impact stars", "Stars"] } },
  ],
};
