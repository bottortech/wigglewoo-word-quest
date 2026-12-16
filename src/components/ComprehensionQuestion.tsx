// =============================================
// ComprehensionQuestion.tsx — post-fact comprehension check
// WiggleWoo's Word Quest
// =============================================
// A small, playful multiple-choice card shown after a Discovery Room
// fact's narration finishes. The question and each answer are read aloud in
// the order they appear on screen, lighting up word by word. Never blocks
// progress — the fact panel can be closed at any time, and an answer can be
// tapped before the reading finishes.
// =============================================

import { useState, useCallback, useEffect, useMemo, useRef } from "react";
import type { ComprehensionQuestion as ComprehensionQuestionData } from "../game/exploreData";
import { loadSettings } from "../game/settings";
import { playNarration } from "../audio/narrationPlayer";
import { wordIndexAt } from "../audio/readAlong";
import { QUESTION_TIMINGS } from "../audio/voTimings";
import { playSuccessPhrase, playRetryPhrase, waitForEventDone } from "../audio/SoundEffects";
import { HighlightedWords } from "./ReadAlongText";

interface ComprehensionQuestionProps {
  /** The fact this question belongs to; also names its recordings. */
  factId: string;
  question: ComprehensionQuestionData;
  /** Fires once, the moment the correct answer is picked. */
  onCorrect?: () => void;
}

/** What's being read: the prompt, or a choice by its on-screen position. */
interface Reading {
  part: "prompt" | number;
  word: number;
}

const ComprehensionQuestion: React.FC<ComprehensionQuestionProps> = ({ factId, question, onCorrect }) => {
  const [settings] = useState(loadSettings);
  const [selected, setSelected] = useState<number | null>(null);
  const [solved, setSolved] = useState(false);
  const [reading, setReading] = useState<Reading | null>(null);
  const stopRef = useRef<(() => void) | null>(null);
  // An answer tapped before the first reading starts cancels that reading.
  const answeredRef = useRef(false);

  // Every authored question has correctIndex: 0 (the data always writes the
  // right answer first), so shuffle once per question. The last choice stays
  // last: it's recorded as "Or ...", which only sounds right at the end.
  const choices = useMemo(() => {
    const withFlag = question.choices.map((text, i) => ({ text, sourceIndex: i, isCorrect: i === question.correctIndex }));
    for (let i = withFlag.length - 2; i > 0; i--) {
      const j = Math.floor(Math.random() * (i + 1));
      [withFlag[i], withFlag[j]] = [withFlag[j], withFlag[i]];
    }
    return withFlag;
  }, [question]);

  const stopReading = useCallback(() => {
    stopRef.current?.();
    stopRef.current = null;
    setReading(null);
  }, []);

  // Reads the prompt, then each choice in on-screen order. Each part is its
  // own recording, so the voice always matches the shuffled buttons.
  const readAloud = useCallback(() => {
    const timings = QUESTION_TIMINGS[factId];
    if (!timings) return;
    const base = `/assets/audio/questions/${factId}`;
    const parts = [
      { part: "prompt" as const, src: `${base}/prompt.m4a`, words: timings.prompt },
      ...choices.map((choice, position) => ({
        part: position,
        src: `${base}/choice-${choice.sourceIndex + 1}.m4a`,
        words: timings.choices[choice.sourceIndex],
      })),
    ];
    const readPart = (i: number) => {
      if (i >= parts.length) {
        stopRef.current = null;
        setReading(null);
        return;
      }
      const { part, src, words } = parts[i];
      setReading({ part, word: -1 });
      stopRef.current = playNarration(src, {
        rate: settings.slowPhoneme ? 0.75 : 1,
        onTime: (time) => {
          const word = wordIndexAt(words, time);
          setReading((r) => (r?.part === part && r.word === word ? r : { part, word }));
        },
        onEnded: () => readPart(i + 1),
        onError: () => setReading(null),
        onInterrupted: () => setReading(null),
      });
    };
    readPart(0);
  }, [factId, choices, settings.slowPhoneme]);

  // Read it out on arrival, once the "nice discovery" reaction has finished.
  useEffect(() => {
    if (!settings.factNarration) return;
    let cancelled = false;
    const timer = setTimeout(() => {
      waitForEventDone().then(() => { if (!cancelled && !answeredRef.current) readAloud(); });
    }, 300);
    return () => {
      cancelled = true;
      clearTimeout(timer);
      stopReading();
    };
  }, [settings.factNarration, readAloud, stopReading]);

  const handleChoice = useCallback((idx: number) => {
    if (solved) return;
    answeredRef.current = true;
    stopReading();
    setSelected(idx);
    if (choices[idx].isCorrect) {
      setSolved(true);
      playSuccessPhrase();
      onCorrect?.();
    } else {
      playRetryPhrase();
      // Gentle "try again" — clear the miss after a beat so the wrong
      // choice flashes red, then the child can pick again freely.
      setTimeout(() => setSelected((s) => (s === idx ? null : s)), 700);
    }
  }, [solved, choices, onCorrect, stopReading]);

  return (
    <div className="comprehension-question">
      <div className="comprehension-question__header">
        <p className="comprehension-question__prompt">
          {solved ? "That's right! 🎉" : (
            <HighlightedWords text={question.prompt} activeIndex={reading?.part === "prompt" ? reading.word : -1} />
          )}
        </p>
        {settings.factNarration && !solved && (
          <button
            className="comprehension-question__listen"
            onClick={reading ? stopReading : readAloud}
            aria-label={reading ? "Stop reading the question" : "Hear the question again"}
          >
            {reading ? "⏹" : "🔊"}
          </button>
        )}
      </div>
      <div className="comprehension-question__choices">
        {choices.map(({ text: choice, isCorrect }, idx) => {
          const isSelected = selected === idx;
          const isReading = reading?.part === idx;
          const state = solved && isCorrect ? "correct" : isSelected && !isCorrect ? "wrong" : isReading ? "reading" : "";
          return (
            <button
              key={idx}
              className={["comprehension-question__choice", state && `comprehension-question__choice--${state}`]
                .filter(Boolean).join(" ")}
              style={{ animationDelay: `${idx * 0.3}s` }}
              onClick={() => handleChoice(idx)}
              disabled={solved}
            >
              <span className="comprehension-question__choice-text">
                <HighlightedWords text={choice} activeIndex={isReading ? reading.word : -1} />
              </span>
              {state === "correct" && <span className="comprehension-question__choice-icon" aria-hidden="true">✓</span>}
            </button>
          );
        })}
      </div>
    </div>
  );
};

export default ComprehensionQuestion;
