import type { RecordingManifest } from "../recordings/manifest";

/**
 * Takes chosen for Scene One's dialogue, keyed by screenplay beat ID. Lines without a take
 * rehearse as captions. Human recordings are private demo assets (doc/private-assets.md): taken in
 * through local-assets/recordings/ and staged as recordings/<file>; only these references are
 * committed. The officer's call uses
 * the synthetic test take until a human take replaces it.
 */
export const sceneOneRecordings: RecordingManifest = {
  takes: {
    "officer-calls": { asset: "test-takes/officer-calls.wav", in: 0.5, out: 2, note: "test take" },
  },
};
