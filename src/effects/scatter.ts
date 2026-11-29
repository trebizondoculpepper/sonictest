import { TICKS_PER_SECOND } from "../animation/clip";
import { TIMELINE_FPS, type Frame } from "../blocking/types";

/**
 * A burst of identical props released from one point: they fan out to both sides, arc, bounce on
 * the floor and despawn when their lifetime ends. Configured per prop; every value is plain data.
 */
export interface ScatterSettings {
  readonly count: number;
  /** Launch speed in world units per frame; each prop varies it by up to ±`speedJitter`. */
  readonly speed: number;
  readonly speedJitter: number;
  /** Launch angles above the horizontal, in degrees, spread across each side's props. */
  readonly minAngle: number;
  readonly maxAngle: number;
  /** Downward pull, in world units per frame per frame. */
  readonly gravity: number;
  /** How much upward speed a bounce keeps, 0 to 1. */
  readonly restitution: number;
  /** Frames from release until every prop is hidden. */
  readonly lifetime: Frame;
  /** The prop's clips: one looping while in flight, one played once to despawn. */
  readonly flightCycle: string;
  readonly despawnCycle: string;
  /** Frames the despawn clip takes; it starts that long before the lifetime ends. */
  readonly despawnFrames: Frame;
}

/** One scattered prop at a frame: its offset from the release point (y up) and its pose. */
export interface ScatteredProp {
  readonly x: number;
  readonly y: number;
  readonly cycle: string;
  readonly tick: number;
}

/** A fixed per-prop number in [0, 1), so the burst never depends on time or history. */
function jitter(index: number) {
  const value = Math.sin((index + 1) * 78.233) * 43758.5453;
  return value - Math.floor(value);
}

const ticks = (frames: number) => (frames * TICKS_PER_SECOND) / TIMELINE_FPS;

/**
 * Every prop `frame` frames after release, or none before release and once the lifetime ends.
 * Each prop's path is stepped frame by frame from release, so any frame gives the same result
 * however the playhead reached it.
 */
export function scatterAt(settings: ScatterSettings, frame: Frame): ScatteredProp[] {
  if (frame < 0 || frame >= settings.lifetime) return [];
  const steps = Math.floor(frame);
  const despawnAt = settings.lifetime - settings.despawnFrames;
  const perSide = Math.ceil(settings.count / 2);
  return Array.from({ length: settings.count }, (_, index) => {
    const side = index % 2 === 0 ? -1 : 1;
    const rank = Math.floor(index / 2) / Math.max(1, perSide - 1);
    const degrees = settings.minAngle + (settings.maxAngle - settings.minAngle) * rank;
    const radians = (degrees * Math.PI) / 180;
    const speed = settings.speed * (1 + settings.speedJitter * (2 * jitter(index) - 1));
    const vx = side * Math.cos(radians) * speed;
    let vy = Math.sin(radians) * speed;
    let y = 0;
    for (let step = 0; step < steps; step++) {
      vy -= settings.gravity;
      y += vy;
      if (y < 0) {
        y = -y * settings.restitution;
        vy = -vy * settings.restitution;
      }
    }
    const despawning = steps >= despawnAt;
    return {
      // Adding 0 turns -0 into 0, so a prop at the release point compares equal however it faces.
      x: vx * steps + 0,
      y,
      cycle: despawning ? settings.despawnCycle : settings.flightCycle,
      tick: despawning ? ticks(steps - despawnAt) : ticks(steps),
    };
  });
}
