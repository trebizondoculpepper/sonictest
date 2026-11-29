import { element } from "../controls/commands";
import type { RecordingAvailability } from "../recordings/availability";
import type { PlaceholderCue } from "../screenplay/cues";
import type { TraitDefinition } from "../traits/host";
import { gapColumns, recordingColumns, recordingRows, renderTable, reportRows } from "./report";

export interface ReportSettings {
  /** Where the scene's gaps are listed. */
  readonly panel: string;
  /** Where lines without a playable take are listed. */
  readonly recordings: string;
  /** The panel's summary line, which carries the counts. */
  readonly summary: string;
}

export interface ReportContext {
  readonly root: HTMLElement;
  /** The compiler's placeholder records for the scene. */
  readonly notes: readonly PlaceholderCue[];
  /** Which dialogue lines have no playable take. */
  readonly recordings: RecordingAvailability;
}

const count = (n: number, one: string, many: string) => `${n} ${n === 1 ? one : many}`;

/**
 * Rehearsal Report: lists the scene's gaps and its missing recordings, with counts in the
 * summary. The recordings section updates as takes finish loading or turn out unavailable.
 */
export const rehearsalReport: TraitDefinition<ReportSettings, ReportContext> = {
  type: "rehearsal-report",
  mount({ panel, recordings: recordingsPanel, summary }, { root, notes, recordings }) {
    const gaps = reportRows(notes);
    renderTable(
      element<HTMLElement>(root, panel),
      gapColumns,
      gaps,
      "No gaps: every beat in this scene is wired.",
    );
    const update = () => {
      const missing = recordingRows(recordings.missing());
      renderTable(
        element<HTMLElement>(root, recordingsPanel),
        recordingColumns,
        missing,
        "Every line has a playable take.",
      );
      element<HTMLElement>(root, summary).textContent =
        `Rehearsal report: ${count(gaps.length, "gap", "gaps")}, ` +
        `${count(missing.length, "missing recording", "missing recordings")}`;
    };
    update();
    return { dispose: recordings.onChange(update) };
  },
};
