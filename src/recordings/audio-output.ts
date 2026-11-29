/** A take sounding now. */
export interface Voice {
  /** Seconds into the file being heard now. */
  position(): number;
  stop(): void;
}

export type TakeStatus =
  | { readonly state: "loading" }
  | { readonly state: "ready" }
  | { readonly state: "unavailable"; readonly reason: string };

/**
 * The narrow audio capability a dialogue controller uses: load files, and play part of one.
 * It knows nothing about cues, frames or actors.
 */
export interface AudioOutput {
  /** Start fetching and decoding a file. Resolves with its status once known. */
  load(asset: string): Promise<TakeStatus>;
  status(asset: string): TakeStatus;
  /** Play a loaded file from `offset` to `out` seconds. Undefined when it isn't ready. */
  start(asset: string, offset: number, out: number): Voice | undefined;
  /** Let audio sound; browsers allow this only during a user gesture. */
  resume(): void;
  dispose(): void;
}

/** Web Audio playback of decoded files, resolved to URLs by `resolve`. */
export class WebAudioOutput implements AudioOutput {
  readonly #context = new AudioContext();
  readonly #buffers = new Map<string, Promise<TakeStatus>>();
  readonly #decoded = new Map<string, AudioBuffer>();
  readonly #statuses = new Map<string, TakeStatus>();
  readonly #voices = new Set<AudioBufferSourceNode>();

  constructor(readonly resolve: (asset: string) => string | undefined) {}

  load(asset: string) {
    const existing = this.#buffers.get(asset);
    if (existing) return existing;
    this.#statuses.set(asset, { state: "loading" });
    const loading = this.#fetch(asset).then((status) => {
      this.#statuses.set(asset, status);
      return status;
    });
    this.#buffers.set(asset, loading);
    return loading;
  }

  status(asset: string): TakeStatus {
    return this.#statuses.get(asset) ?? { state: "unavailable", reason: "Not loaded by this room" };
  }

  start(asset: string, offset: number, out: number): Voice | undefined {
    const buffer = this.#decoded.get(asset);
    if (!buffer || offset >= out) return undefined;
    const source = this.#context.createBufferSource();
    source.buffer = buffer;
    source.connect(this.#context.destination);
    const startedAt = this.#context.currentTime;
    source.start(0, offset, out - offset);
    this.#voices.add(source);
    source.addEventListener("ended", () => this.#voices.delete(source));
    return {
      position: () => offset + (this.#context.currentTime - startedAt),
      stop: () => {
        this.#voices.delete(source);
        source.stop();
        source.disconnect();
      },
    };
  }

  resume() {
    if (this.#context.state === "suspended") void this.#context.resume();
  }

  dispose() {
    for (const source of this.#voices) {
      source.stop();
      source.disconnect();
    }
    this.#voices.clear();
    void this.#context.close();
  }

  async #fetch(asset: string): Promise<TakeStatus> {
    const url = this.resolve(asset);
    if (!url) return { state: "unavailable", reason: "Recording file not found in this build" };
    try {
      const response = await fetch(url);
      if (!response.ok) return { state: "unavailable", reason: `HTTP ${response.status}` };
      this.#decoded.set(asset, await this.#context.decodeAudioData(await response.arrayBuffer()));
      return { state: "ready" };
    } catch (error) {
      return { state: "unavailable", reason: `Could not decode: ${String(error)}` };
    }
  }
}
