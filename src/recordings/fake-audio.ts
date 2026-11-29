import type { AudioOutput, TakeStatus, Voice } from "./audio-output";

/** Test audio with a clock the test moves; records every voice it starts. For tests only. */
export class FakeAudio implements AudioOutput {
  now = 0;
  resumed = 0;
  readonly started: { asset: string; offset: number; out: number; stopped: boolean }[] = [];
  constructor(readonly statuses: Record<string, TakeStatus> = {}) {}
  load(asset: string) {
    return Promise.resolve(this.status(asset));
  }
  status(asset: string): TakeStatus {
    return this.statuses[asset] ?? { state: "ready", duration: 60 };
  }
  start(asset: string, offset: number, out: number): Voice | undefined {
    if (this.status(asset).state !== "ready") return undefined;
    const record = { asset, offset, out, stopped: false };
    this.started.push(record);
    const startedAt = this.now;
    return {
      position: () => offset + (this.now - startedAt),
      stop: () => (record.stopped = true),
    };
  }
  resume() {
    this.resumed += 1;
  }
  dispose() {}
  sounding() {
    return this.started.filter(({ stopped }) => !stopped);
  }
}
