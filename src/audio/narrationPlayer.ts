// =============================================
// narrationPlayer.ts — shared long-form narration player
// WiggleWoo's Word Quest
// =============================================
// One HTMLAudioElement for every narrated passage (Discovery Room facts and
// their comprehension questions). iOS only "primes" Audio elements that were
// touched by a user gesture, so sharing one element keeps later autoplays
// working. Only one passage plays at a time: starting a new one interrupts
// the previous owner, so a fact replay and a question can never overlap.
// =============================================

interface NarrationHandlers {
  rate?: number;
  /** Called every animation frame while playing, with position in seconds
   *  (recording time, so it stays correct at slowed playback rates). */
  onTime?: (seconds: number) => void;
  onStart?: (durationSec: number) => void;
  onEnded?: () => void;
  /** The file is missing/broken, or the browser refused to play it. */
  onError?: () => void;
  /** Another passage took over the player. */
  onInterrupted?: () => void;
}

const NARRATION_VOLUME = 0.8;

let el: HTMLAudioElement | null = null;
let current: { token: number; handlers: NarrationHandlers } | null = null;
let nextToken = 1;
let frame = 0;

/** Plays `src`. Returns a stop function that only ever stops this passage. */
export function playNarration(src: string, handlers: NarrationHandlers): () => void {
  if (!el) el = new Audio();
  const audio = el;
  const previous = current;
  const token = nextToken++;
  current = { token, handlers };
  cancelAnimationFrame(frame);
  audio.onended = null;
  audio.onerror = null;
  audio.pause();
  previous?.handlers.onInterrupted?.();

  const isMine = () => current?.token === token;
  const finish = (callback?: () => void) => {
    if (!isMine()) return;
    cancelAnimationFrame(frame);
    current = null;
    audio.onended = null;
    audio.onerror = null;
    callback?.();
  };

  audio.src = src;
  audio.volume = NARRATION_VOLUME;
  audio.playbackRate = handlers.rate ?? 1;
  audio.onended = () => finish(handlers.onEnded);
  audio.onerror = () => finish(handlers.onError);
  audio.play().then(() => {
    if (!isMine()) return;
    handlers.onStart?.(audio.duration);
    const tick = () => {
      if (!isMine()) return;
      handlers.onTime?.(audio.currentTime);
      frame = requestAnimationFrame(tick);
    };
    tick();
  }).catch(() => finish(handlers.onError));

  return () => finish(() => audio.pause());
}
