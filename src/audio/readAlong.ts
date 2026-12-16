// =============================================
// readAlong.ts — word timing helpers for read-along highlighting
// WiggleWoo's Word Quest
// =============================================

/** [start, end] in seconds for one on-screen word, or null when the
 *  recording never says that word. */
export type WordTiming = readonly [number, number] | null;

export function splitWords(text: string): string[] {
  return text.split(/\s+/).filter(Boolean);
}

/** How long a word stays lit after it's spoken, to bridge natural gaps. */
const HOLD_SEC = 0.35;

/** Index of the word being spoken at `time`, or -1. */
export function wordIndexAt(timings: readonly WordTiming[], time: number): number {
  let active = -1;
  for (let i = 0; i < timings.length; i++) {
    const t = timings[i];
    if (t && t[0] <= time) active = i;
  }
  if (active === -1) return -1;
  return time <= timings[active]![1] + HOLD_SEC ? active : -1;
}

/** Even pacing, for a recording that has no measured timings. */
export function evenTimings(count: number, startSec: number, endSec: number): WordTiming[] {
  const step = (endSec - startSec) / Math.max(1, count);
  return Array.from({ length: count }, (_, i) => [startSec + i * step, startSec + (i + 1) * step] as const);
}
