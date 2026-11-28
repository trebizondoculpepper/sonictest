// Rectangles in the assembled valley texture. The foam at the base stays still.
const falls = [
  { left: 208, top: 84, width: 96, height: 68 },
  { left: 688, top: 84, width: 48, height: 68 },
  { left: 848, top: 68, width: 64, height: 84 },
];

const pixelsPerStep = 2;
const stepsPerSecond = 12;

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
      const shift = (step * pixelsPerStep) % height;
      for (let y = 0; y < height; y++) {
        const sourceRow = (y + height - shift) % height;
        // Fixed one-pixel gaps create the vertical pattern. Only the alternating columns move.
        for (let x = 0; x < width; x += 2) {
          const from = (sourceRow * width + x) * 4;
          const to = (y * width + x) * 4;
          frame.data[to] = source.data[from];
          frame.data[to + 1] = source.data[from + 1];
          frame.data[to + 2] = source.data[from + 2];
        }
      }
      context.putImageData(frame, left, top);
    }
    return true;
  };
}
