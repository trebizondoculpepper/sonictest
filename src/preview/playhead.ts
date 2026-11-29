import { type Clip, clipTicks, sampleClip, TICKS_PER_SECOND } from "../animation/clip";

/** A preview-only loop setting: the clip's own, or forced to one pass or to looping. */
export type LoopOverride = "configured" | "once" | "loop";

const nextOverride: Record<LoopOverride, LoopOverride> = {
  configured: "once",
  once: "loop",
  loop: "configured",
};

/**
 * The preview playhead. It only moves a tick counter and preview settings; every displayed
 * frame comes from sampleClip, the same evaluator Performance Mode uses.
 */
export class Playhead {
  tick = 0;
  playing = true;
  override: LoopOverride = "configured";

  constructor(private clip: Clip) {}

  /** Start a different clip from its first frame. The loop override returns to configured. */
  load(clip: Clip) {
    this.clip = clip;
    this.override = "configured";
    this.restart();
  }

  /** The clip as previewed: its configured loop setting, unless overridden. */
  get effectiveClip(): Clip {
    return this.override === "configured"
      ? this.clip
      : { ...this.clip, loop: this.override === "loop" };
  }

  sample() {
    return sampleClip(this.effectiveClip, this.tick, TICKS_PER_SECOND);
  }

  /** Advance by elapsed seconds while playing. A one-shot pauses on its last frame. */
  advance(seconds: number) {
    if (!this.playing) return;
    this.tick += seconds * TICKS_PER_SECOND;
    const clip = this.effectiveClip;
    const total = clipTicks(clip);
    if (clip.loop) {
      this.tick %= total;
    } else if (this.tick >= total - 1) {
      this.tick = total - 1;
      this.playing = false;
    }
  }

  togglePlay() {
    const clip = this.effectiveClip;
    if (!this.playing && !clip.loop && this.tick >= clipTicks(clip) - 1) this.tick = 0;
    this.playing = !this.playing;
  }

  restart() {
    this.tick = 0;
    this.playing = true;
  }

  /** Move to the start of the next or previous sprite frame and pause. Loops wrap; one-shots clamp. */
  step(direction: 1 | -1) {
    this.playing = false;
    const { frames } = this.clip;
    const current = this.sample().index;
    let target = current + direction;
    if (this.effectiveClip.loop) target = (target + frames.length) % frames.length;
    else target = Math.min(Math.max(target, 0), frames.length - 1);
    this.tick = frames.slice(0, target).reduce((sum, frame) => sum + frame.ticks, 0);
  }

  cycleOverride() {
    this.override = nextOverride[this.override];
  }
}
