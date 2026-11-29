import type { Cast, StepRegistry } from "./steps";
import type { Diagnostic, ParsedBeat, ParsedScreenplay, ScreenplayInstruction } from "./types";

const ID = /\s*\{#([^}\s]+)\}\s*$/;
const DIRECTION = /^\[(.+)\]$/;
const SPEAKER = /^\*\*(.+?)\*\*$/;
const OFFSCREEN = /\s*\(O\.S\.\)\s*$/i;

/** True for a heading or shot line: context that never executes and ends a paragraph. */
function isHeading(trimmed: string) {
  return trimmed.startsWith("#") || /^Shot:/i.test(trimmed);
}

/**
 * True for a line that ends a dialogue paragraph: a blank line, a heading, a bracketed
 * direction, or a bold speaker header (with or without an ID).
 */
function endsParagraph(source: string) {
  const trimmed = source.trim();
  const body = trimmed.replace(ID, "").trim();
  return trimmed === "" || isHeading(trimmed) || DIRECTION.test(body) || SPEAKER.test(body);
}

/**
 * Parse a formal screenplay (doc/screenplay-format.md). Bracketed directions and bold speaker
 * headers are executable beats; every other non-blank, non-heading line is prose. Parsing
 * reports every problem with its line instead of stopping at the first.
 */
export function parseScreenplay(
  text: string,
  file: string,
  steps: StepRegistry,
  cast: Cast,
): ParsedScreenplay {
  const lines = text.split(/\r?\n/);
  const beats: ParsedBeat[] = [];
  const prose: { line: number; text: string }[] = [];
  const diagnostics: Diagnostic[] = [];
  const seen = new Map<string, number>();
  const report = (line: number, message: string) => diagnostics.push({ file, line, message });

  for (let index = 0; index < lines.length; index += 1) {
    const source = lines[index];
    const line = index + 1;
    const trimmed = source.trim();
    if (trimmed === "" || isHeading(trimmed)) continue;

    const idMatch = ID.exec(trimmed);
    const body = idMatch ? trimmed.slice(0, idMatch.index).trim() : trimmed;
    const direction = DIRECTION.exec(body);
    const speaker = SPEAKER.exec(body);
    if (!direction && !speaker) {
      prose.push({ line, text: source });
      continue;
    }

    const id = idMatch?.[1];
    if (!id) {
      report(line, `Executable beat "${body}" has no {#id}.`);
      continue;
    }
    const previous = seen.get(id);
    if (previous !== undefined) {
      report(line, `Beat ID "${id}" is already used on line ${previous}.`);
      continue;
    }
    seen.set(id, line);

    if (direction) {
      const match = steps.match(direction[1], cast);
      if (match.ok) {
        const { step, actor, references } = match;
        beats.push({ id, line, source, step, actor, references });
      } else
        diagnostics.push({
          file,
          line,
          message: match.message,
          beat: id,
          code: match.code,
          source,
        });
      continue;
    }

    const name = speaker![1];
    const offscreen = OFFSCREEN.test(name);
    const speakerName = name.replace(OFFSCREEN, "");
    const actor = cast.resolve(speakerName);
    // The dialogue is the next paragraph: consecutive lines up to a blank line, heading,
    // direction or speaker header, joined with "\n" exactly as written.
    let next = index + 1;
    while (next < lines.length && lines[next].trim() === "") next += 1;
    const paragraph: string[] = [];
    let end = next;
    while (end < lines.length && !endsParagraph(lines[end])) {
      paragraph.push(lines[end]);
      end += 1;
    }
    if (!actor) report(line, `Unknown speaker "${speakerName}".`);
    if (paragraph.length === 0) report(line, `Speaker "${speakerName}" has no line of dialogue.`);
    if (actor && paragraph.length > 0) {
      beats.push({
        id,
        line,
        source,
        step: steps.dialogue,
        actor,
        references: {},
        dialogue: { speaker: speakerName, text: paragraph.join("\n"), offscreen },
      });
    }
    // Consume the paragraph either way, so dialogue is never misread as prose.
    if (paragraph.length > 0) index = end - 1;
  }

  const instructions = beats.map(
    ({ id, line, source, step, actor, references, dialogue }): ScreenplayInstruction => ({
      beat: id,
      kind: step.name,
      actor,
      references,
      source: { file, line, text: source },
      ...(dialogue ? { dialogue } : {}),
    }),
  );
  return { file, beats, instructions, prose, diagnostics };
}
