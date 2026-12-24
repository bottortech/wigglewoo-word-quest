// =============================================
// ParentGate.tsx — Kids Category parental gate
// =============================================
// Apple's Kids Category (Guideline 1.3) wants parent-only areas behind a gate
// that needs adult-level knowledge, not just a tap or a hold a child can copy.
// The gate asks a multiplication question written out in words (pre-readers
// can't read it, and K–1 kids don't multiply yet), answered on a number pad.
// A wrong answer swaps in a fresh question so guessing doesn't work.
import React, { useState, useCallback } from "react";

interface ParentGateProps {
  onPass: () => void;
  onCancel: () => void;
}

const NUMBER_WORDS = ["zero", "one", "two", "three", "four", "five", "six", "seven", "eight", "nine"];

interface GateQuestion {
  a: number;
  b: number;
}

// Factors 3–9, so every answer is two digits (12–81) and can't be hit by
// tapping a single key.
function newQuestion(prev?: GateQuestion): GateQuestion {
  for (;;) {
    const a = 3 + Math.floor(Math.random() * 7);
    const b = 3 + Math.floor(Math.random() * 7);
    if (a * b >= 12 && (!prev || prev.a !== a || prev.b !== b)) return { a, b };
  }
}

const MAX_DIGITS = 2;

const ParentGate: React.FC<ParentGateProps> = ({ onPass, onCancel }) => {
  const [question, setQuestion] = useState<GateQuestion>(() => newQuestion());
  const [entry, setEntry] = useState("");
  const [wrong, setWrong] = useState(false);

  const answer = question.a * question.b;

  const handleDigit = useCallback((d: number) => {
    if (entry.length >= MAX_DIGITS) return;
    const next = entry + String(d);
    if (next.length < MAX_DIGITS) {
      setWrong(false);
      setEntry(next);
      return;
    }
    if (Number(next) === answer) {
      onPass();
      return;
    }
    setWrong(true);
    setEntry("");
    setQuestion((q) => newQuestion(q));
  }, [entry, answer, onPass]);

  const handleClear = useCallback(() => {
    setEntry("");
    setWrong(false);
  }, []);

  return (
    <div className="parent-gate-overlay" onClick={onCancel}>
      <div
        className="parent-gate"
        role="dialog"
        aria-modal="true"
        aria-labelledby="parent-gate-title"
        onClick={(e) => e.stopPropagation()}
      >
        <h2 id="parent-gate-title" className="parent-gate__title">👋 For Parents & Teachers</h2>
        <p className="parent-gate__text">
          To continue, enter the answer:
          <br />
          <strong className="parent-gate__question">
            What is {NUMBER_WORDS[question.a]} times {NUMBER_WORDS[question.b]}?
          </strong>
        </p>

        <div className={`parent-gate__entry ${wrong ? "parent-gate__entry--wrong" : ""}`} aria-live="polite">
          {wrong ? "Not quite — try this one" : entry.padEnd(MAX_DIGITS, "_").split("").join(" ")}
        </div>

        <div className="parent-gate__keypad">
          {[1, 2, 3, 4, 5, 6, 7, 8, 9, 0].map((d) => (
            <button
              key={d}
              type="button"
              className="parent-gate__key"
              onClick={() => handleDigit(d)}
            >
              {d}
            </button>
          ))}
        </div>

        <div className="parent-gate__actions">
          <button type="button" className="parent-gate__cancel" onClick={onCancel}>
            ← Back
          </button>
          <button type="button" className="parent-gate__cancel" onClick={handleClear} disabled={!entry}>
            Clear
          </button>
        </div>
      </div>
    </div>
  );
};

export default ParentGate;
