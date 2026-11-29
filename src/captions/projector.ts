import type { Project, ScreenPoint } from "./layout";

/**
 * A shared service: the stage publishes how to find an actor's caption anchor on screen, and
 * caption controllers ask it. Without a stage, nothing projects and captions use subtitles.
 */
export class Projector {
  #project: Project = () => undefined;
  readonly #listeners = new Set<() => void>();

  /** Called by the stage after each draw, since anchors can move without a playhead change. */
  moved() {
    for (const listener of this.#listeners) listener();
  }

  onMove(listener: () => void) {
    this.#listeners.add(listener);
    return () => this.#listeners.delete(listener);
  }

  provide(project: Project) {
    this.#project = project;
    return () => {
      this.#project = () => undefined;
    };
  }

  project(actor: string): ScreenPoint | undefined {
    return this.#project(actor);
  }
}
