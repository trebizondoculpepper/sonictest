// Rectangles in the assembled valley texture. The foam at the base stays still.
export const falls = [
  { left: 208, top: 84, width: 96, height: 68 },
  { left: 688, top: 84, width: 48, height: 68 },
  { left: 848, top: 68, width: 64, height: 84 },
];

export const pixelsPerStep = 2;
export const stepsPerSecond = 12;

/**
 * Write one step of falling water into `frame`: the alternating columns scroll down by
 * `step * pixelsPerStep`, and the fixed one-pixel gaps between them stay still.
 */
export function scrollFalls(
  source: { readonly data: Uint8ClampedArray },
  frame: { readonly data: Uint8ClampedArray },
  width: number,
  height: number,
  step: number,
) {
  const shift = (step * pixelsPerStep) % height;
  for (let y = 0; y < height; y++) {
    const sourceRow = (y + height - shift) % height;
    for (let x = 0; x < width; x += 2) {
      const from = (sourceRow * width + x) * 4;
      const to = (y * width + x) * 4;
      frame.data[to] = source.data[from];
      frame.data[to + 1] = source.data[from + 1];
      frame.data[to + 2] = source.data[from + 2];
    }
  }
}

export function animateWaterfalls(context: CanvasRenderingContext2D) {
  const regions = falls.map(({ left, top, width, height }) => {
    const source = context.getImageData(left, top, width, height);
    const frame = context.createImageData(width, height);
    frame.data.set(source.data);
    return { left, top, width, height, source, frame };
  });

  let previousStep = 0;
  return (seconds: number) => {
    const step = Math.floor(seconds * stepsPerSecond);
    if (step === previousStep) return false;
    previousStep = step;

    for (const { left, top, width, height, source, frame } of regions) {
      scrollFalls(source, frame, width, height, step);
      context.putImageData(frame, left, top);
    }
    return true;
  };
}
