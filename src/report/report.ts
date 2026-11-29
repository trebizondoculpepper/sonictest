import { TIMELINE_FPS } from "../blocking/types";
import type { MissingRecording } from "../recordings/availability";
import type { PlaceholderCue } from "../screenplay/cues";

/** One gap in a rehearsal report: a pending action, missing animation or asset, or stand-in. */
export interface ReportRow {
  readonly beat: string;
  readonly kind: string;
  readonly frames: string;
  readonly actor: string;
  readonly reference: string;
  readonly source: string;
  readonly action: string;
  readonly description: string;
}

/** One line of dialogue with no playable take. */
export interface RecordingRow {
  readonly beat: string;
  readonly speaker: string;
  readonly frames: string;
  readonly reference: string;
  readonly source: string;
  readonly reason: string;
}

const kindLabels: Record<PlaceholderCue["kind"], string> = {
  pending: "Pending action",
  "missing-animation": "Missing animation",
  "stand-in": "Stand-in",
};

const seconds = (frame: number) => (frame / TIMELINE_FPS).toFixed(1);
const frames = (start: number, end: number) =>
  `${start}–${end} (${seconds(start)}–${seconds(end)} s)`;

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
      frames: frames(note.start, note.end),
      actor: note.actor ?? "—",
      reference: `${note.source.file}:${note.source.line}`,
      source: note.source.text,
      action: note.action,
      description: note.description,
    }));
}

/** Missing-recording rows, in timeline order, including lines the playhead hasn't reached. */
export function recordingRows(missing: readonly MissingRecording[]): RecordingRow[] {
  return [...missing]
    .sort((a, b) => a.start - b.start)
    .map(({ beat, speaker, start, end, source, reason }) => ({
      beat,
      speaker,
      frames: frames(start, end),
      reference: `${source.file}:${source.line}`,
      source: source.text,
      reason,
    }));
}

/** A table column: the row field it shows, and its heading. */
type Columns<Row> = readonly (readonly [keyof Row & string, string])[];

export const gapColumns: Columns<ReportRow> = [
  ["beat", "Beat"],
  ["kind", "Gap"],
  ["frames", "Frames"],
  ["actor", "Actor"],
  ["reference", "Screenplay"],
  ["action", "Action"],
  ["description", "What is missing"],
];

export const recordingColumns: Columns<RecordingRow> = [
  ["beat", "Beat"],
  ["speaker", "Speaker"],
  ["frames", "Frames"],
  ["reference", "Screenplay"],
  ["reason", "Reason"],
];

/**
 * Render rows as an HTML table, or the empty message when there are none. Every value is set as
 * text, never as HTML. A row's screenplay reference shows its source line on hover.
 */
export function renderTable<Row extends { readonly reference: string; readonly source: string }>(
  container: HTMLElement,
  columns: Columns<Row>,
  rows: readonly Row[],
  empty: string,
) {
  if (rows.length === 0) {
    const message = document.createElement("p");
    message.className = "report-empty";
    message.textContent = empty;
    container.replaceChildren(message);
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
      td.textContent = String(row[key]);
      if (key === "reference" && row.source) td.title = row.source;
    }
  }
  container.replaceChildren(table);
}
