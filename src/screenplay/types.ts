/** A problem in a screenplay, located by file and line. */
export interface Diagnostic {
  readonly file: string;
  readonly line: number;
  readonly message: string;
  /** The beat ID the problem belongs to, when the line has one. */
  readonly beat?: string;
  /** What kind of problem, for callers that treat some kinds differently. */
  readonly code?: DiagnosticCode;
  /** The source line, exactly as written. */
  readonly source?: string;
}

/** Kinds of parse problem: no step matches, two match, or the actor is unknown. */
export type DiagnosticCode = "unmatched" | "ambiguous" | "unknown-actor";

/** An actor the screenplay can name: its ID and every name or alias it answers to. */
export interface CastMember {
  readonly id: string;
  readonly names: readonly string[];
}

/** The type of one blocking field, checked by the compiler (#13). */
export type FieldType = "frame" | "mark" | "cycle" | "facing" | "placement" | "count" | "actor";

/** The blocking a step needs: field name to type. Optional fields end with "?". */
export type BlockingSchema = Readonly<Record<string, FieldType>>;

/**
 * A Lettuce-style step definition. `pattern` is plain text with an `{actor}` placeholder,
 * matched case-insensitively against a bracketed direction, with an optional full stop.
 */
export interface StepDefinition {
  readonly name: string;
  readonly pattern: string;
  /** What the cue means, for people reading compiler output. */
  readonly meaning: string;
  readonly blocking: BlockingSchema;
  /** A capability the actor's traits must offer for this step, such as "escape-movement". */
  readonly requires?: string;
}

/** One executable beat after parsing. */
export interface ParsedBeat {
  readonly id: string;
  readonly line: number;
  /** The source line, exactly as written. */
  readonly source: string;
  /** The step definition this beat matched. */
  readonly step: StepDefinition;
  /** The actor ID the beat names, resolved through the cast. */
  readonly actor: string;
  /** For dialogue: the speaker as written, the spoken text verbatim, and whether offscreen. */
  readonly dialogue?: {
    readonly speaker: string;
    readonly text: string;
    readonly offscreen: boolean;
  };
}

export interface ParsedScreenplay {
  readonly file: string;
  readonly beats: readonly ParsedBeat[];
  /** Unbracketed description, kept as source text and never executed. */
  readonly prose: readonly { readonly line: number; readonly text: string }[];
  readonly diagnostics: readonly Diagnostic[];
}
