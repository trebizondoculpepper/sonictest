import { element } from "../controls/commands";
import type { PlaceholderCue } from "../screenplay/cues";
import type { TraitDefinition } from "../traits/host";
import { renderReport, reportRows } from "./report";

export interface ReportContext {
  readonly root: HTMLElement;
  /** The compiler's placeholder records for the scene. */
  readonly notes: readonly PlaceholderCue[];
}

/** Rehearsal Report: lists the scene's gaps in a panel, with a count in its summary. */
export const rehearsalReport: TraitDefinition<{ panel: string; summary: string }, ReportContext> = {
  type: "rehearsal-report",
  mount({ panel, summary }, { root, notes }) {
    const rows = reportRows(notes);
    element<HTMLElement>(root, summary).textContent =
      rows.length === 0 ? "Rehearsal report: no gaps" : `Rehearsal report: ${rows.length} gaps`;
    renderReport(element<HTMLElement>(root, panel), rows);
    return {};
  },
};
