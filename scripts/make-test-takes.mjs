// Writes the synthetic test takes in src/recordings/test-takes/. They stand in for human
// recordings while timing the audio controller: each is a run of short beeps that rise in
// pitch every quarter second after a stretch of silence, so a wrong source offset is audible.
// Run: node scripts/make-test-takes.mjs
import { writeFileSync } from "node:fs";

const RATE = 11025;

function wav(samples) {
  const data = Buffer.alloc(samples.length);
  samples.forEach((s, i) => (data[i] = Math.round(128 + 127 * Math.max(-1, Math.min(1, s)))));
  const header = Buffer.alloc(44);
  header.write("RIFF", 0);
  header.writeUInt32LE(36 + data.length, 4);
  header.write("WAVEfmt ", 8);
  header.writeUInt32LE(16, 16);
  header.writeUInt16LE(1, 20); // PCM
  header.writeUInt16LE(1, 22); // mono
  header.writeUInt32LE(RATE, 24);
  header.writeUInt32LE(RATE, 28); // byte rate, 8-bit mono
  header.writeUInt16LE(1, 32);
  header.writeUInt16LE(8, 34);
  header.write("data", 36);
  header.writeUInt32LE(data.length, 40);
  return Buffer.concat([header, data]);
}

/** `lead` seconds of silence, then `beeps` beeps a quarter second apart, rising from `base` Hz. */
function take({ lead, beeps, base, tail = 0.5 }) {
  const length = Math.round((lead + beeps * 0.25 + tail) * RATE);
  return Array.from({ length }, (_, i) => {
    const t = i / RATE - lead;
    if (t < 0) return 0;
    const beep = Math.floor(t / 0.25);
    const within = t - beep * 0.25;
    if (beep >= beeps || within > 0.15) return 0;
    const envelope = Math.min(1, within / 0.01, (0.15 - within) / 0.01);
    return 0.5 * envelope * Math.sin(2 * Math.PI * base * 2 ** (beep / 12) * t);
  });
}

const takes = {
  // Officer (O.S.), "Oi stop right there!": 1.5 s of line after 0.5 s of silence.
  "officer-calls.wav": take({ lead: 0.5, beeps: 6, base: 330 }),
  // Officer's first onscreen line: 3 s of line after 0.25 s of silence.
  "officer-first-line.wav": take({ lead: 0.25, beeps: 12, base: 262 }),
};
for (const [name, samples] of Object.entries(takes)) {
  writeFileSync(new URL(`../src/recordings/test-takes/${name}`, import.meta.url), wav(samples));
}
