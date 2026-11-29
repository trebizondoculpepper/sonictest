import type { Cast, StepRegistry } from "./steps";
import type { Diagnostic, ParsedBeat, ParsedScreenplay } from "./types";

const ID = /\s*\{#([^}\s]+)\}\s*$/;
const DIRECTION = /^\[(.+)\]$/;
const SPEAKER = /^\*\*(.+?)\*\*$/;
const OFFSCREEN = /\s*\(O\.S\.\)\s*$/i;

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
    if (trimmed === "" || trimmed.startsWith("#") || /^Shot:/i.test(trimmed)) continue;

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
      if (match.ok) beats.push({ id, line, source, step: match.step, actor: match.actor });
      else report(line, match.message);
      continue;
    }

    const name = speaker![1];
    const offscreen = OFFSCREEN.test(name);
    const speakerName = name.replace(OFFSCREEN, "");
    const actor = cast.resolve(speakerName);
    // The dialogue is the next non-blank paragraph line.
    let next = index + 1;
    while (next < lines.length && lines[next].trim() === "") next += 1;
    const spoken = lines[next];
    const isParagraph =
      spoken !== undefined &&
      !DIRECTION.exec(spoken.trim()) &&
      !SPEAKER.exec(spoken.trim().replace(ID, ""));
    if (!actor) report(line, `Unknown speaker "${speakerName}".`);
    if (!isParagraph) report(line, `Speaker "${speakerName}" has no line of dialogue.`);
    if (actor && isParagraph) {
      beats.push({
        id,
        line,
        source,
        step: steps.dialogue,
        actor,
        dialogue: { text: spoken, offscreen },
      });
      index = next;
    }
  }

  return { file, beats, prose, diagnostics };
}
