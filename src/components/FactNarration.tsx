// =============================================
// FactNarration.tsx — Fact audio narration player
// WiggleWoo's Word Quest
// =============================================
// Plays the pre-recorded narration for a discovery fact and lights up each
// word as it's spoken. Supports play, stop, replay, and autoplay on open.
// =============================================

import { useState, useEffect, useRef, useCallback, useMemo } from "react";
import { loadSettings } from "../game/settings";
import { playNarration } from "../audio/narrationPlayer";
import { evenTimings, splitWords, wordIndexAt, type WordTiming } from "../audio/readAlong";
import { FACT_TIMINGS } from "../audio/voTimings";
import { HighlightedWords } from "./ReadAlongText";

interface FactNarrationProps {
  factId: string;
  text: string;
  audioSrc?: string;
  /** The fact's title, which the recordings speak before `text`. Only used
   *  to estimate pacing when a recording has no measured word timings. */
  titleText?: string;
  autoPlay?: boolean;
  /** Fires once the fact is finished: narration ended, or (when narration is
   *  off or can't play) after enough time to read the text. */
  onEnded?: () => void;
}

/** After the narration audio finishes, wait this many ms before firing
 *  `onEnded` so the kid has time to actually read the fact text. The window
 *  scales with text length but never drops below the floor. */
const READ_DWELL_MS_PER_CHAR = 50;
const READ_DWELL_FLOOR_MS = 2000;
function computeDwellMs(text: string): number {
  return Math.max(READ_DWELL_FLOOR_MS, text.length * READ_DWELL_MS_PER_CHAR);
}

const FactNarration: React.FC<FactNarrationProps> = ({ factId, text, audioSrc, titleText, autoPlay = false, onEnded }) => {
  const [settings] = useState(loadSettings);
  const [playing, setPlaying] = useState(false);
  const [activeWordIndex, setActiveWordIndex] = useState(-1);
  const dwellTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const stopAudioRef = useRef<(() => void) | null>(null);
  const wordCount = useMemo(() => splitWords(text).length, [text]);
  const canNarrate = settings.factNarration && !!audioSrc;

  const onEndedRef = useRef(onEnded);
  useEffect(() => { onEndedRef.current = onEnded; }, [onEnded]);

  const finishAfter = useCallback((ms: number) => {
    if (dwellTimerRef.current) clearTimeout(dwellTimerRef.current);
    dwellTimerRef.current = setTimeout(() => {
      dwellTimerRef.current = null;
      onEndedRef.current?.();
    }, ms);
  }, []);

  const stop = useCallback(() => {
    stopAudioRef.current?.();
    stopAudioRef.current = null;
    if (dwellTimerRef.current) {
      clearTimeout(dwellTimerRef.current);
      dwellTimerRef.current = null;
    }
    setActiveWordIndex(-1);
    setPlaying(false);
  }, []);

  const play = useCallback(() => {
    if (!audioSrc) return;
    if (dwellTimerRef.current) {
      clearTimeout(dwellTimerRef.current);
      dwellTimerRef.current = null;
    }
    const startedAt = Date.now();
    const measured = FACT_TIMINGS[factId];
    let timings: readonly WordTiming[] = measured?.length === wordCount ? measured : [];
    const reset = () => {
      stopAudioRef.current = null;
      setPlaying(false);
      setActiveWordIndex(-1);
    };
    setPlaying(true);
    stopAudioRef.current = playNarration(audioSrc, {
      rate: settings.slowPhoneme ? 0.75 : 1,
      onStart: (duration) => {
        if (timings.length || !isFinite(duration)) return;
        const titleWords = titleText ? splitWords(titleText).length : 0;
        timings = evenTimings(wordCount, (duration * titleWords) / (titleWords + wordCount), duration);
      },
      onTime: (time) => setActiveWordIndex(wordIndexAt(timings, time)),
      onEnded: () => {
        reset();
        // Dwell is measured from when audio started, so long narrations
        // don't double-pay.
        finishAfter(Math.max(0, computeDwellMs(text) - (Date.now() - startedAt)));
      },
      // Never strand the kid on a fact whose audio won't play.
      onError: () => {
        reset();
        finishAfter(computeDwellMs(text));
      },
      onInterrupted: reset,
    });
  }, [audioSrc, factId, text, titleText, wordCount, settings.slowPhoneme, finishAfter]);

  // Stopping early still leads on to the question.
  const handleStopTap = useCallback(() => {
    stop();
    finishAfter(READ_DWELL_FLOOR_MS);
  }, [stop, finishAfter]);

  // On open: narrate, or with narration off just allow time to read. The
  // question (and so finishing the room) waits on onEnded either way.
  useEffect(() => {
    if (!canNarrate) {
      finishAfter(computeDwellMs(text));
    } else if (autoPlay) {
      const timer = setTimeout(play, 300);
      return () => {
        clearTimeout(timer);
        stop();
      };
    }
    return stop;
    // Mount only: the parent remounts this per fact.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  return (
    <>
      <p className="fact-panel__item-fact">
        <HighlightedWords text={text} activeIndex={activeWordIndex} />
      </p>
      {canNarrate && (
        <button
          className="fact-narration-btn"
          onClick={playing ? handleStopTap : play}
          aria-label={playing ? "Stop narration" : "Play narration"}
        >
          {playing ? "⏹" : "🔊"}
        </button>
      )}
    </>
  );
};

export default FactNarration;
