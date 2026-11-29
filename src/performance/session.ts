import { TIMELINE_FPS, type Frame } from "../blocking/types";
import type { Cue } from "../screenplay/cues";
import {
  evaluateScene,
  sceneLength,
  type ActorBehaviours,
  type OpeningPose,
  type SceneState,
} from "./evaluate";

/**
 * A shot's playhead over compiled cues. It holds no DOM or Three.js objects. Browser time only
 * moves the playhead; every frame shown comes from evaluateScene.
 */
export class PerformanceSession {
  #frame = 0;
  #playing = false;
  #seeks = 0;
  readonly #listeners = new Set<() => void>();
  readonly length: Frame;

  readonly commands: ReadonlyMap<string, () => void> = new Map([
    ["toggle-play", () => this.#togglePlay()],
    ["restart", () => this.seek(0)],
    ["previous-frame", () => this.#step(-1)],
    ["next-frame", () => this.#step(1)],
  ]);

  constructor(
    readonly cues: readonly Cue[],
    readonly openings: ReadonlyMap<string, OpeningPose>,
    /** The camera rig the shot selects, by ID. */
    readonly camera: string,
    /** What actors' traits contribute to evaluation, such as escape paths. */
    readonly behaviours: ReadonlyMap<string, ActorBehaviours> = new Map(),
  ) {
    this.length = sceneLength(cues, behaviours);
  }

  /** The whole frame shown. */
  get frame(): Frame {
    return Math.floor(this.#frame);
  }
  get playing() {
    return this.#playing;
  }
  /** How many times the playhead has jumped (seek, restart, step), as opposed to advancing. */
  get seeks() {
    return this.#seeks;
  }

  state(): SceneState {
    return evaluateScene(this.cues, this.openings, this.frame, this.behaviours);
  }

  seek(frame: Frame) {
    this.#frame = Math.min(Math.max(0, Math.floor(frame)), this.length);
    this.#seeks += 1;
    this.#notify();
  }

  run(command: string) {
    const handler = this.commands.get(command);
    if (!handler) throw new Error(`Unknown performance command "${command}".`);
    handler();
    this.#notify();
  }

  /** Advance by elapsed seconds while playing; stop on the last frame. */
  advance(seconds: number) {
    if (!this.#playing) return;
    this.#frame = Math.min(this.length, this.#frame + seconds * TIMELINE_FPS);
    if (this.#frame >= this.length) this.#playing = false;
    this.#notify();
  }

  onChange(listener: () => void) {
    this.#listeners.add(listener);
    return () => this.#listeners.delete(listener);
  }

  #togglePlay() {
    if (!this.#playing && this.frame >= this.length) this.#frame = 0;
    this.#playing = !this.#playing;
  }

  #step(direction: 1 | -1) {
    this.#playing = false;
    this.seek(this.frame + direction);
  }

  #notify() {
    for (const listener of this.#listeners) listener();
  }
}
