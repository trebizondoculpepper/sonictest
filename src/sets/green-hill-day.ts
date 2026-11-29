import type { SetDefinition } from "./types";

/** Green Hill Zone, day: the hillside stage. */
export const greenHillDay: SetDefinition = {
  id: "green-hill-day",
  label: "Green Hill Zone — Day",
  planes: [
    {
      name: "Sky and distant mountains",
      builder: "landscape-band",
      depth: -36,
      top: 27,
      x: 0,
      unitsPerPixel: 0.27,
    },
    {
      name: "Cliffs, waterfalls and water",
      builder: "waterfall-valley",
      depth: -12,
      top: 10,
      x: -17,
      unitsPerPixel: 0.12,
    },
    {
      name: "Tiled walking path",
      builder: "tiled-ledge",
      depth: 0,
      top: -2,
      x: 0,
      unitsPerPixel: 0.065,
    },
  ],
  // Today's starting view: truck 0, dolly 18, orbit 0, at 16:9.
  referenceCamera: { aspect: 16 / 9, fov: 40, truck: 0, dolly: 18, orbit: 0, height: 0.7 },
  walkingLine: { y: -2, z: 0.08 },
  // Stage Left and Stage Right sit off the frame edges. With the widest current sprites (about
  // 2 world units) both leave the actor fully out of shot, so they stay at −10% and 110%.
  marks: { "stage-left": -10, "stage-right": 110, inspection: 50 },
};
