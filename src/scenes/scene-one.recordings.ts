import type { RecordingManifest } from "../recordings/manifest";

/**
 * Takes chosen for Scene One's dialogue, keyed by screenplay beat ID. None are recorded yet, so
 * every line rehearses as a caption. Recording files stay in the git-ignored local-assets/
 * folder until their publication is approved; only these references are committed.
 */
export const sceneOneRecordings: RecordingManifest = {
  takes: {},
};
