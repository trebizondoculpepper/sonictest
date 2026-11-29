// A small typed trait host. Object definitions are plain data that list their traits and
// settings. The host mounts each attachment in declared order, publishes the preview actions
// those traits expose, invokes actions by name, and disposes attachments in reverse order.
// It never inspects an object's ID to decide behavior; the ID is only a reference.

/** A value an audition can pass to an action. */
export type ActionInputValue = number | boolean | string;

/** Describes one input that an action accepts during an audition. */
export interface ActionInput {
  readonly name: string;
  readonly label: string;
  readonly default: ActionInputValue;
}

/** A preview action that a mounted trait publishes. */
export interface PreviewAction {
  readonly name: string;
  readonly label: string;
  readonly inputs: readonly ActionInput[];
}

/** The behavior of one mounted attachment. Every member is optional. */
export interface TraitAttachment {
  actions?(): readonly PreviewAction[];
  invoke?(action: string, inputs: Readonly<Record<string, ActionInputValue>>): void;
  /** Named interfaces this attachment offers to rooms and controllers, such as a clip player. */
  capabilities?: Readonly<Record<string, unknown>>;
  dispose?(): void;
}

/**
 * A reusable trait definition. Each mount gets its own settings and runtime state. The context
 * carries the technical services a host offers its traits, such as a room's DOM root.
 */
export interface TraitDefinition<Settings, Context = unknown> {
  readonly type: string;
  mount(settings: Settings, context: Context): TraitAttachment;
}

/** One attachment in an object definition: a trait type plus plain, serializable settings. */
export interface TraitConfig {
  readonly trait: string;
  readonly settings: unknown;
}

/** A scene object, prop, or actor, as plain data. */
export interface ObjectDefinition {
  readonly id: string;
  readonly label: string;
  readonly traits: readonly TraitConfig[];
}

/** Trait definitions available to the host, keyed by type. */
export class TraitRegistry<Context = unknown> {
  readonly #definitions = new Map<string, TraitDefinition<unknown, Context>>();

  register<Settings>(definition: TraitDefinition<Settings, Context>) {
    if (this.#definitions.has(definition.type)) {
      throw new Error(`Trait "${definition.type}" is already registered.`);
    }
    this.#definitions.set(definition.type, definition as TraitDefinition<unknown, Context>);
    return this;
  }

  resolve(type: string) {
    const definition = this.#definitions.get(type);
    if (!definition) throw new Error(`Unknown trait "${type}".`);
    return definition;
  }
}

/** A mounted object: its attachments and the actions they publish. */
export class ObjectInstance<Context = unknown> {
  readonly #attachments: TraitAttachment[] = [];
  #disposed = false;

  constructor(
    readonly definition: ObjectDefinition,
    registry: TraitRegistry<Context>,
    context: Context = undefined as Context,
  ) {
    try {
      for (const { trait, settings } of definition.traits) {
        // Settings are plain data; each attachment gets its own copy to own and mutate.
        this.#attachments.push(registry.resolve(trait).mount(structuredClone(settings), context));
      }
      this.#owners();
    } catch (error) {
      this.dispose();
      throw error;
    }
  }

  /** The preview actions published by this object's traits, in attachment order. */
  actions(): PreviewAction[] {
    return [...this.#owners().values()].flatMap(({ action }) => action);
  }

  /** Invoke a published action, filling unspecified inputs with their defaults. */
  invoke(name: string, inputs: Readonly<Record<string, ActionInputValue>> = {}) {
    if (this.#disposed) throw new Error(`"${this.definition.id}" has been disposed.`);
    const owner = this.#owners().get(name);
    if (!owner) throw new Error(`"${this.definition.id}" has no action "${name}".`);
    const values: Record<string, ActionInputValue> = {};
    for (const input of owner.action.inputs)
      values[input.name] = inputs[input.name] ?? input.default;
    owner.attachment.invoke?.(name, values);
  }

  /**
   * The first attachment's implementation of a named capability, or undefined when no trait
   * on this object offers it. Callers choose behavior by capability, never by object ID.
   */
  capability<T>(name: string): T | undefined {
    for (const attachment of this.#attachments) {
      const found = attachment.capabilities?.[name];
      if (found !== undefined) return found as T;
    }
    return undefined;
  }

  /** The names of every capability this object's traits offer. */
  capabilityNames(): Set<string> {
    return new Set(
      this.#attachments.flatMap((attachment) => Object.keys(attachment.capabilities ?? {})),
    );
  }

  /** Every attachment's implementation of a named capability, in attachment order. */
  capabilities<T>(name: string): T[] {
    return this.#attachments.flatMap((attachment) => {
      const found = attachment.capabilities?.[name];
      return found === undefined ? [] : [found as T];
    });
  }

  /** Dispose attachments in reverse attachment order. Safe to call more than once. */
  dispose() {
    if (this.#disposed) return;
    this.#disposed = true;
    const errors: unknown[] = [];
    for (const attachment of this.#attachments.reverse()) {
      try {
        attachment.dispose?.();
      } catch (error) {
        errors.push(error);
      }
    }
    this.#attachments.length = 0;
    if (errors.length > 0) {
      throw new AggregateError(errors, `Disposing "${this.definition.id}" failed.`);
    }
  }

  get disposed() {
    return this.#disposed;
  }

  #owners() {
    const owners = new Map<string, { action: PreviewAction; attachment: TraitAttachment }>();
    for (const attachment of this.#attachments) {
      for (const action of attachment.actions?.() ?? []) {
        if (owners.has(action.name)) {
          throw new Error(`"${this.definition.id}" publishes action "${action.name}" twice.`);
        }
        owners.set(action.name, { action, attachment });
      }
    }
    return owners;
  }
}
