import type { ObjectDefinition } from "../traits/host";

/**
 * The hillside's first waterfall as a prop: cut from the valley plane, with Falling Water
 * configured on the prop itself (regions are relative to the crop).
 */
export const waterfall: ObjectDefinition = {
  id: "waterfall",
  label: "Waterfall",
  traits: [
    {
      trait: "falling-water",
      settings: {
        source: {
          builder: "waterfall-valley",
          crop: { left: 208, top: 84, width: 96, height: 80 },
        },
        regions: [{ left: 0, top: 0, width: 96, height: 68 }],
        pixelsPerStep: 2,
        stepsPerSecond: 12,
      },
    },
  ],
};
