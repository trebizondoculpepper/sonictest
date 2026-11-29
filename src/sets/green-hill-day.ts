import type { SetDefinition } from "./types";

/** Green Hill Zone, day: the hillside stage. */
export const greenHillDay: SetDefinition = {
  id: "green-hill-day",
  label: "Green Hill Zone — Day",
  planes: [
    {
      name: "Sky and distant mountains",
      builder: "landscape-band",
      traits: [
        { trait: "sprite-plane", settings: { depth: -36, top: 27, x: 0, unitsPerPixel: 0.27 } },
      ],
    },
    {
      name: "Cliffs, waterfalls and water",
      builder: "waterfall-valley",
      traits: [
        { trait: "sprite-plane", settings: { depth: -12, top: 10, x: -17, unitsPerPixel: 0.12 } },
        {
          trait: "falling-water",
          // The three falls in the assembled valley texture. The foam at their base stays still.
          settings: {
            regions: [
              { left: 208, top: 84, width: 96, height: 68 },
              { left: 688, top: 84, width: 48, height: 68 },
              { left: 848, top: 68, width: 64, height: 84 },
            ],
            pixelsPerStep: 2,
            stepsPerSecond: 12,
          },
        },
      ],
    },
    {
      name: "Tiled walking path",
      builder: "tiled-ledge",
      traits: [
        { trait: "sprite-plane", settings: { depth: 0, top: -2, x: 0, unitsPerPixel: 0.065 } },
      ],
    },
  ],
  // Today's starting view: truck 0, dolly 18, orbit 0, at 16:9.
  referenceCamera: { aspect: 16 / 9, fov: 40, truck: 0, dolly: 18, orbit: 0, height: 0.7 },
  walkingLine: { y: -2, z: 0.08 },
  // Stage Left and Stage Right sit off the frame edges. With the widest current sprites (about
  // 2 world units) both leave the actor fully out of shot, so they stay at −10% and 110%.
  // Three spots in the rough centre of the frame give the cast default places to stand: Left
  // Spot, Centre (the absolute middle) and Right Spot, a sprite's width or so apart.
  marks: {
    "stage-left": -10,
    "stage-right": 110,
    "left-spot": 35,
    centre: 50,
    "right-spot": 65,
    // Just behind the Right Spot, for a cameo beside whoever stands there.
    "far-right-spot": 75,
  },
};
