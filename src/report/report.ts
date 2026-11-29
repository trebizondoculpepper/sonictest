import { TIMELINE_FPS } from "../blocking/types";
import type { PlaceholderCue } from "../screenplay/cues";

/** One gap in a rehearsal report: a pending action, missing animation or asset, or stand-in. */
export interface ReportRow {
  readonly beat: string;
  readonly kind: string;
  readonly frames: string;
  readonly actor: string;
  readonly reference: string;
  readonly source: string;
  readonly description: string;
}

const kindLabels: Record<PlaceholderCue["kind"], string> = {
  pending: "Pending action",
  "missing-animation": "Missing animation",
  "stand-in": "Stand-in",
};

const seconds = (frame: number) => (frame / TIMELINE_FPS).toFixed(1);

/**
 * Report rows from the compiler's placeholder records, in screenplay order. The same records
 * drive the room's captions, so the two always agree, and every gap is listed whether or not
 * the playhead ever reaches it.
 */
export function reportRows(notes: readonly PlaceholderCue[]): ReportRow[] {
  return [...notes]
    .sort((a, b) => a.source.line - b.source.line || a.start - b.start)
    .map((note) => ({
      beat: note.beat,
      kind: kindLabels[note.kind],
      frames: `${note.start}–${note.end} (${seconds(note.start)}–${seconds(note.end)} s)`,
      actor: note.actor ?? "—",
      reference: `${note.source.file}:${note.source.line}`,
      source: note.source.text,
      description: note.description,
    }));
}

const columns: readonly [keyof ReportRow, string][] = [
  ["beat", "Beat"],
  ["kind", "Gap"],
  ["frames", "Frames"],
  ["actor", "Actor"],
  ["reference", "Screenplay"],
  ["description", "What is missing"],
];

/** Render the report as an HTML table. Every value is set as text, never as HTML. */
export function renderReport(container: HTMLElement, rows: readonly ReportRow[]) {
  if (rows.length === 0) {
    const empty = document.createElement("p");
    empty.className = "report-empty";
    empty.textContent = "No gaps: every beat in this scene is wired.";
    container.replaceChildren(empty);
    return;
  }
  const table = document.createElement("table");
  table.className = "rehearsal-report";
  const head = table.createTHead().insertRow();
  for (const [, label] of columns) {
    const th = document.createElement("th");
    th.scope = "col";
    th.textContent = label;
    head.append(th);
  }
  const body = table.createTBody();
  for (const row of rows) {
    const tr = body.insertRow();
    for (const [key] of columns) {
      const td = tr.insertCell();
      td.textContent = row[key];
      if (key === "reference" && row.source) td.title = row.source;
    }
  }
  container.replaceChildren(table);
}
