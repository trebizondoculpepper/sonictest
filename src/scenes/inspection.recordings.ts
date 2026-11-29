import type { RecordingManifest } from "../recordings/manifest";

/**
 * Takes for the inspection fixture: the officer's offscreen call and his first onscreen line.
 * Until human takes are approved these are the synthetic test takes, beeps rising each quarter
 * second after a short silence, so a wrong in point or seek offset is easy to hear.
 */
export const inspectionRecordings: RecordingManifest = {
  takes: {
    "officer-calls": { asset: "test-takes/officer-calls.wav", in: 0.5, out: 2, note: "test take" },
    "officer-first-line": {
      asset: "test-takes/officer-first-line.wav",
      in: 0.25,
      out: 3.25,
      note: "test take",
    },
  },
};
