import type { Frame } from "../blocking/types";

/**
 * A one-shot burst of particles from a cue point, configured per effect. Every particle's
 * trajectory is fixed by the settings and its index, so a burst evaluated at any frame gives the
 * same result however the playhead got there.
 */
export interface BurstSettings {
  /** How many particles. */
  readonly count: number;
  /** The fan the particles fly out in, in degrees, centred straight up. 360 is a full ring. */
  readonly spreadDegrees: number;
  /** Starting speed, in sprite pixels per frame. Each particle varies it by up to ±`speedJitter`. */
  readonly speed: number;
  readonly speedJitter: number;
  /** Downward pull, in pixels per frame per frame. */
  readonly gravity: number;
  /** Frames the burst shows; from this frame on, every particle is hidden. */
  readonly duration: Frame;
}

/** One particle's offset from the cue point, in pixels with y up. */
export interface Particle {
  readonly x: number;
  readonly y: number;
}

/** A fixed per-particle number in [0, 1), so jitter never depends on time or history. */
function jitter(index: number) {
  const value = Math.sin((index + 1) * 12.9898) * 43758.5453;
  return value - Math.floor(value);
}

/** Where each particle is `frame` frames after the burst; none before it starts or once it ends. */
export function burstAt(settings: BurstSettings, frame: Frame): Particle[] {
  if (frame < 0 || frame >= settings.duration) return [];
  const spread = (settings.spreadDegrees * Math.PI) / 180;
  return Array.from({ length: settings.count }, (_, index) => {
    // Even steps across a fan centred straight up; a full ring starts straight up and doesn't
    // repeat its first direction.
    const ring = settings.spreadDegrees >= 360;
    const steps = ring ? settings.count : Math.max(1, settings.count - 1);
    const angle = Math.PI / 2 - (ring ? 0 : spread / 2) + (spread * index) / steps;
    const speed = settings.speed * (1 + settings.speedJitter * (2 * jitter(index) - 1));
    return {
      x: Math.cos(angle) * speed * frame,
      y: Math.sin(angle) * speed * frame - (settings.gravity * frame * frame) / 2,
    };
  });
}
