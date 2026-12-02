// =============================================
// PotionGameScreen.tsx — Potion Lab (primary gameplay)
// WiggleWoo's Word Quest
// =============================================
// Full lesson-step machine identical to GameScreen:
//   lesson-intro → (trace-prep →) (say-cue →) build → celebrate
//   → mastery-unlock → parent-prompt → navigate
//
// The ONLY difference from GameScreen is the "build" step:
//   instead of flat letter tiles the child taps potion bottles
//   that rise, pour, and fill a central beaker.
//
// Pure CSS animations only (see potion-game.css).
// =============================================

import React, { useState, useMemo, useCallback, useEffect, useLayoutEffect, useRef } from "react";
import type { Quest, CvcWord, LetterTile } from "../game/types";
import { buildLetterBank } from "../game/state";
import { getCelebrationTypeForWord } from "../game/triggers";
import WordImage from "../components/WordImage";
import CelebrationOverlay from "../components/CelebrationOverlay";
import LessonObjectiveCard from "../components/LessonObjectiveCard";
import MasteryBadgeUnlock from "../components/MasteryBadgeUnlock";
import SayItOutLoudCue from "../components/SayItOutLoudCue";
import ParentPrompt from "../components/ParentPrompt";
import TraceMoment from "../components/handwriting/TraceMoment";
import { LETTER_PATHS } from "../components/handwriting/letterPaths";
import {
  playLetterSound,
  playWordSound,
  playEvent,
  playSuccessPhrase,
  waitForLetterDone,
  waitForWordDone,
} from "../audio/SoundEffects";
import {
  recordCorrectPlacement,
  recordNodeComplete,
  recordTimeSpent,
} from "../game/analytics";
import { recordWordCompletion } from "../game/learningAnalytics";
import { recordTraceEvent } from "../game/traceAnalytics";
import type { LetterPosition } from "../game/traceAnalytics";
import { questIdToVowelId } from "../game/wordData";
import {
  saveNodeRating,
  type WordRating,
  isLessonStart,
  isMasteryCheckWord,
  isTracePrepWord,
  getLessonIndex,
  getTraceLetterForWord,
  recordLessonMastery,
} from "../game/progression";
import { getParentPrompt } from "../game/parentPrompts";
import { getActiveSkinAssets } from "../game/skins";
import gear1 from "../assets/gear1.png";
import gear2 from "../assets/gear2.png";
import gear3 from "../assets/gear3.png";
import machine1 from "../assets/machine1.png";
import machine2 from "../assets/machine2.png";
import gaugeImg from "../assets/guage.png";
import needleImg from "../assets/needle_guage_pin.png";
import pipe1 from "../assets/pipe1.png";
import pipe2 from "../assets/pipe2.png";
import "../styles/game.css";
import "../styles/potion-game.css";

// =============================================
// Session streak (persists across remounts)
// =============================================
let sessionStreak = 0;

// =============================================
// Bottle colour palette
// =============================================
const BOTTLE_COLORS = [
  "#7C3AED",
  "#0EA5E9",
  "#16A34A",
  "#EA580C",
  "#DB2777",
  "#0891B2",
];

function assignBottleColors(tiles: LetterTile[]): Map<string, string> {
  const palette = [...BOTTLE_COLORS];
  for (let i = palette.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [palette[i], palette[j]] = [palette[j], palette[i]];
  }
  const map = new Map<string, string>();
  tiles.forEach((t, i) => map.set(t.id, palette[i % palette.length]));
  return map;
}

function levelClass(filled: number, total: number): string {
  if (filled === 0) return "l0";
  if (filled >= total) return "full";
  const ratio = filled / total;
  if (ratio <= 0.34) return "l1";
  if (ratio <= 0.67) return "l2";
  return "l3";
}

function getFocusLabel(questTitle: string): string {
  const colon = questTitle.lastIndexOf(":");
  return colon >= 0 ? questTitle.slice(colon + 1).trim() : questTitle;
}

// =============================================
// Types — full step machine matching GameScreen
// =============================================
type GameStep =
  | "lesson-intro"
  | "trace-prep"
  | "say-cue"
  | "build"
  | "celebrate"
  | "mastery-unlock"
  | "parent-prompt";

type ProfState = "idle" | "excited" | "wrong" | "celebrate";

/** Drives the onboarding tutorial through the real Potion Game instead of a
 *  separate fake UI. When set: the screen opens directly on the "build"
 *  step (skips lesson-intro/say-cue/trace-prep), the normal completion
 *  chain (mastery-unlock/parent-prompt/onNavigate) is replaced by a single
 *  `onComplete` call, and — critically — every call that writes real
 *  progress/analytics (recordCorrectPlacement, recordNodeComplete,
 *  saveNodeRating, recordWordCompletion, recordLessonMastery, recordTimeSpent,
 *  the module-level sessionStreak) is skipped. Nothing about normal gameplay
 *  changes when this prop is absent. */
export interface PotionGameTutorialMode {
  /** Fires once a slot is correctly filled (after the pour animation
   *  finishes and the tile is removed from the bottle row), so a tutorial
   *  overlay knows which letter to highlight next. */
  onSlotFilled: (slotIndex: number) => void;
  /** Fires once the real celebration for the tutorial word finishes,
   *  instead of the normal mastery/parent-prompt/navigate chain. */
  onComplete: () => void;
}

interface PotionGameScreenProps {
  quest: Quest;
  currentWordIndex: number;
  onNavigate: (target: "next-word" | "quest-map" | "quest-summary") => void;
  onGoHome?: () => void;
  tutorialMode?: PotionGameTutorialMode;
}

// =============================================
// Component
// =============================================
const PotionGameScreen: React.FC<PotionGameScreenProps> = ({
  quest,
  currentWordIndex,
  onNavigate,
  onGoHome,
  tutorialMode,
}) => {
  const currentWord: CvcWord = quest.words[currentWordIndex];
  const wordLength = currentWord.letters.length;

  // The "Professor" persona standing in the lab (pg-professor below) is
  // this screen's WiggleWoo — always shows the kid's equipped wardrobe
  // skin (Classic included), so it stays consistent with the Quest Map
  // and Trophy Room. There's no separate per-skin "celebrate" pose (only
  // the bundled Classic character has one), so the celebrate moment reuses
  // the same image with the existing bounce animation instead of a
  // distinct cheering pose — an accepted trade-off.
  const skinAssets = useMemo(() => getActiveSkinAssets(), []);

  const letterBank: LetterTile[] = useMemo(
    () => buildLetterBank(currentWord, quest.patternType),
    [currentWord, quest.patternType],
  );

  const bottleColors = useMemo(
    () => assignBottleColors(letterBank),
    [letterBank],
  );

  // ---- Lesson step logic (mirrors GameScreen exactly) ----
  const isMasteryWord   = isMasteryCheckWord(currentWordIndex);
  const showLessonIntro = isLessonStart(currentWordIndex);
  const lessonIndex     = getLessonIndex(currentWordIndex);

  // Ordered sequence of letters to trace: first → vowel → last consonant.
  // Filters out any letter that lacks a path (graceful degradation).
  const traceSequence = useMemo<string[]>(() => {
    const { letters } = currentWord;
    if (letters.length === 0) return [];
    const positions = [
      letters[0],
      letters[Math.floor((letters.length - 1) / 2)],
      letters[letters.length - 1],
    ];
    return positions
      .map(l => (l ?? "").toLowerCase())
      .filter(l => l.length === 1 && !!LETTER_PATHS[l]);
  }, [currentWord]);

  const [step, setStep] = useState<GameStep>(() => {
    if (tutorialMode) return "build";
    if (showLessonIntro) return "lesson-intro";
    if (isTracePrepWord(currentWordIndex)) {
      const candidate = getTraceLetterForWord(lessonIndex, currentWord.letters);
      if (candidate && LETTER_PATHS[candidate]) return "trace-prep";
    }
    return "build";
  });

  // ---- Build step state ----
  const [filledSlots, setFilledSlots] = useState<(string | null)[]>(() =>
    Array(wordLength).fill(null),
  );
  const [usedTileIds,   setUsedTileIds]   = useState<Set<string>>(new Set());
  const [liquidLevel,   setLiquidLevel]   = useState(0);
  const [pouringTileId, setPouringTileId] = useState<string | null>(null);
  const [pourSide,     setPourSide]     = useState<"left" | "right">("left");
  const [isPracticeTrace, setIsPracticeTrace] = useState(false);
  const [traceSeqIndex,   setTraceSeqIndex]   = useState(0);
  const [hasTraceStar,    setHasTraceStar]    = useState(false);

  // Refs for trace analytics — no re-render needed
  const letterStartTimeRef   = useRef<number>(Date.now());
  const wordAttemptCountsRef = useRef<Record<string, number>>({});

  const [wrongTileId,   setWrongTileId]   = useState<string | null>(null);
  const [lockedOut,     setLockedOut]     = useState(false);
  const [audioActive,   setAudioActive]   = useState(false);
  const [incorrectCount, setIncorrectCount] = useState(0);
  const [slotAttempts,   setSlotAttempts]   = useState(0);

  // ---- WiggleWoo professor state ----
  const [profState,       setProfState]       = useState<ProfState>("idle");
  const [wordRevealPhase, setWordRevealPhase] = useState<0 | 1 | 2>(0);

  const profTimeoutRef      = useRef<ReturnType<typeof setTimeout>>(undefined);
  const audioTimeoutRef     = useRef<ReturnType<typeof setTimeout>>(undefined);
  const sayCueTimerRef      = useRef<ReturnType<typeof setTimeout>>(undefined);
  const audioStartTimerRef  = useRef<ReturnType<typeof setTimeout>>(undefined);
  const nodeStartTime       = useRef(Date.now());

  // Reset star when word changes
  useEffect(() => { setHasTraceStar(false); }, [currentWord.word]);
  // Stamp start time whenever a new letter is shown in the trace sequence
  useEffect(() => {
    if (step === "trace-prep") letterStartTimeRef.current = Date.now();
  }, [step, traceSeqIndex]);

  // Derived
  const nextEmptySlot = useMemo(
    () => filledSlots.findIndex((s) => s === null),
    [filledSlots],
  );

  const availableTiles = useMemo(
    () => letterBank.filter((t) => !usedTileIds.has(t.id)),
    [letterBank, usedTileIds],
  );

  const isBeakerFull = liquidLevel >= wordLength;

  // ---- Analytics: time spent ----
  useEffect(() => {
    nodeStartTime.current = Date.now();
    return () => {
      if (tutorialMode) return;
      recordTimeSpent(
        quest.id,
        quest.patternType,
        currentWordIndex,
        Date.now() - nodeStartTime.current,
      );
    };
  }, [quest.id, quest.patternType, currentWordIndex, tutorialMode]);

  // ---- Play target word + say-cue chain (mirrors GameScreen) ----
  const hasPlayedPrompt = useRef(false);
  useEffect(() => {
    if (hasPlayedPrompt.current) return;
    if (step === "lesson-intro" || step === "trace-prep") return;
    if (step !== "build" && step !== "say-cue") return;
    hasPlayedPrompt.current = true;
    audioStartTimerRef.current = setTimeout(() => {
      playWordSound(currentWord.word);
      setAudioActive(true);
      if (audioTimeoutRef.current) clearTimeout(audioTimeoutRef.current);
      audioTimeoutRef.current = setTimeout(() => setAudioActive(false), 1200);
      if (isLessonStart(currentWordIndex) && !isMasteryWord && !tutorialMode) {
        sayCueTimerRef.current = setTimeout(() => setStep("say-cue"), 1400);
      }
    }, 800);
  }, [step, isMasteryWord, currentWord.word, currentWordIndex, tutorialMode]);

  // ---- Cleanup timers on unmount ----
  useEffect(
    () => () => {
      if (audioTimeoutRef.current)    clearTimeout(audioTimeoutRef.current);
      if (profTimeoutRef.current)     clearTimeout(profTimeoutRef.current);
      if (sayCueTimerRef.current)     clearTimeout(sayCueTimerRef.current);
      if (audioStartTimerRef.current) clearTimeout(audioStartTimerRef.current);
    },
    [],
  );

  // ---- Celebration audio + analytics ----
  useEffect(() => {
    if (step !== "celebrate") return;

    // Tutorial mode is never "the last word of a quest" — it's a single
    // practice word with no quest behind it — so it always gets the
    // regular success phrase, never the quest-complete VO.
    const isLast = !tutorialMode && currentWordIndex === quest.words.length - 1;
    waitForLetterDone().then(() => {
      playWordSound(currentWord.word);
      waitForWordDone().then(() => {
        if (isLast) playEvent("celebrate-quest-complete");
        else playSuccessPhrase();
      });
    });

    // Everything below writes real progress/analytics — none of it applies
    // to a tutorial run, which isn't a real quest word.
    if (tutorialMode) return;

    const elapsed = Date.now() - nodeStartTime.current;
    recordWordCompletion(
      currentWord.word,
      quest.id,
      questIdToVowelId(quest.id),
      incorrectCount,
      elapsed,
    );
    const rating: WordRating =
      incorrectCount === 0 ? "perfect" : incorrectCount <= 2 ? "clean" : "assisted";
    saveNodeRating(quest.id, currentWordIndex, rating);

    if (isMasteryWord) {
      recordLessonMastery(quest.id, getLessonIndex(currentWordIndex));
    }
    sessionStreak = rating === "perfect" ? sessionStreak + 1 : 0;
    recordNodeComplete(quest.id, quest.patternType, currentWordIndex);
  }, [step]); // eslint-disable-line react-hooks/exhaustive-deps

  // ---- Speaker replay ----
  const handleSpeakerTap = useCallback(() => {
    playWordSound(currentWord.word);
    setAudioActive(true);
    if (audioTimeoutRef.current) clearTimeout(audioTimeoutRef.current);
    audioTimeoutRef.current = setTimeout(() => setAudioActive(false), 1200);
  }, [currentWord.word]);

  // ---- Professor helper ----
  const triggerProf = useCallback((state: ProfState, resetMs?: number) => {
    if (profTimeoutRef.current) clearTimeout(profTimeoutRef.current);
    setProfState(state);
    if (resetMs !== undefined) {
      profTimeoutRef.current = setTimeout(() => setProfState("idle"), resetMs);
    }
  }, []);

  // ---- Tap handler ----
  const handleTileTap = useCallback(
    (tile: LetterTile, bottleIdx: number, totalBottles: number) => {
      if (step !== "build" || lockedOut || pouringTileId !== null) return;
      if (nextEmptySlot === -1) return;

      // Pour toward the beaker: left-side bottles tilt right, right-side bottles tilt left
      const midpoint = (totalBottles - 1) / 2;
      setPourSide(bottleIdx < midpoint ? "right" : "left");

      playLetterSound(tile.letter);

      const isCorrect =
        tile.letter.toLowerCase() ===
        currentWord.letters[nextEmptySlot].toLowerCase();

      if (isCorrect) {
        const slotToFill = nextEmptySlot;
        const newSlots = filledSlots.map((s, i) =>
          i === slotToFill ? tile.letter : s,
        );

        setPouringTileId(tile.id);
        setLockedOut(true);
        setSlotAttempts(0);
        triggerProf("excited", 1400);

        setTimeout(() => setLiquidLevel((lv) => lv + 1), 500);

        setTimeout(() => {
          setFilledSlots(newSlots);
          setUsedTileIds((prev) => new Set(prev).add(tile.id));
          setPouringTileId(null);
          setLockedOut(false);
          if (tutorialMode) {
            tutorialMode.onSlotFilled(slotToFill);
          } else {
            recordCorrectPlacement(
              quest.id,
              quest.patternType,
              currentWordIndex,
              currentWord.word,
            );
          }

          if (newSlots.every((s) => s !== null)) {
            triggerProf("celebrate");
            setTimeout(() => setWordRevealPhase(1), 200);
            setTimeout(() => setWordRevealPhase(2), 750);
            setTimeout(() => setStep("celebrate"), 1250);
          }
        }, 1100);
      } else {
        setWrongTileId(tile.id);
        setLockedOut(true);
        setIncorrectCount((c) => c + 1);
        const nextAttempts = slotAttempts + 1;
        setSlotAttempts(nextAttempts);
        // Escalating feedback: gentle → almost → hint
        if (nextAttempts === 1)      playEvent("wrong-gentle");
        else if (nextAttempts === 2) playEvent("wrong-almost");
        else                         playEvent("wrong-hint");
        triggerProf("wrong", 700);
        setTimeout(() => setWrongTileId(null), 600);
        setTimeout(() => setLockedOut(false), 820);
      }
    },
    [
      step,
      lockedOut,
      pouringTileId,
      nextEmptySlot,
      filledSlots,
      slotAttempts,
      currentWord,
      quest.id,
      quest.patternType,
      currentWordIndex,
      triggerProf,
      tutorialMode,
    ],
  );

  // ---- Navigation / step handlers (mirrors GameScreen) ----
  const navigateAfterWord = useCallback(() => {
    const celebType = getCelebrationTypeForWord(currentWordIndex, quest.words.length);
    onNavigate(celebType === "quest-complete" ? "quest-summary" : "quest-map");
  }, [currentWordIndex, onNavigate, quest.words.length]);

  const handleCelebrationComplete = useCallback(() => {
    if (tutorialMode) {
      // Back to "build" so the overlay-zone condition below stops rendering
      // CelebrationOverlay (a full-screen, opaque overlay that otherwise
      // never unmounts itself) — this reveals the completed lab scene
      // (filled beaker, word reveal) underneath, exactly where the
      // tutorial's own "Let's Go!" button gets drawn on top.
      setStep("build");
      tutorialMode.onComplete();
      return;
    }
    if (isMasteryWord) {
      setStep("mastery-unlock");
      return;
    }
    navigateAfterWord();
  }, [tutorialMode, isMasteryWord, navigateAfterWord]);

  const handleMasteryUnlockComplete = useCallback(() => {
    setStep("parent-prompt");
  }, []);

  const handleParentPromptDismiss = useCallback(() => {
    navigateAfterWord();
  }, [navigateAfterWord]);

  const handleLessonIntroComplete = useCallback(() => {
    if (isTracePrepWord(currentWordIndex) && traceSequence.length > 0) {
      setIsPracticeTrace(false); // mandatory — no back button
      setTraceSeqIndex(0);
      setStep("trace-prep");
    } else {
      setStep("build");
    }
  }, [currentWordIndex, traceSequence.length]);

  // Shared helper — records one letter trace event to analytics.
  const recordLetterEvent = useCallback((seqIdx: number, completed: boolean, hintUsed: boolean) => {
    const letter = traceSequence[seqIdx];
    if (!letter) return;
    const pos: LetterPosition =
      seqIdx === 0 ? "first" :
      seqIdx === traceSequence.length - 1 ? "last" :
      "vowel";
    const wordKey = currentWord.word;
    const attemptNum = (wordAttemptCountsRef.current[wordKey] ?? 0);
    recordTraceEvent({
      childId:              null,
      timestamp:            letterStartTimeRef.current,
      lessonIndex,
      difficultyLevel:      lessonIndex,
      questId:              quest.id,
      word:                 currentWord.word,
      letter,
      letterPosition:       pos,
      sessionAttemptNumber: attemptNum,
      completed,
      completionPct:        completed ? 100 : 0,
      timeSpentMs:          Date.now() - letterStartTimeRef.current,
      hintUsed,
      device:               navigator.platform || "unknown",
    });
  }, [traceSequence, currentWord.word, lessonIndex, quest.id]);

  // Exit the entire trace sequence (back button or onSkip from TraceMoment).
  const handleTracePrepComplete = useCallback(() => {
    recordLetterEvent(traceSeqIndex, false, true);
    setIsPracticeTrace(false);
    setTraceSeqIndex(0);
    setStep("build");
  }, [recordLetterEvent, traceSeqIndex]);

  // Advance to the next letter; award star + exit when all done.
  const handleTraceStepComplete = useCallback(() => {
    recordLetterEvent(traceSeqIndex, true, false);
    const next = traceSeqIndex + 1;
    if (next < traceSequence.length) {
      setTraceSeqIndex(next);
    } else {
      setHasTraceStar(true);
      setIsPracticeTrace(false);
      setTraceSeqIndex(0);
      setStep("build");
    }
  }, [recordLetterEvent, traceSeqIndex, traceSequence.length]);

  const handlePracticeBoardClick = useCallback(() => {
    // The voluntary trace detour would derail the guided tutorial sequence.
    if (tutorialMode) return;
    if (step !== "build" || traceSequence.length === 0) return;
    const wordKey = currentWord.word;
    wordAttemptCountsRef.current[wordKey] = (wordAttemptCountsRef.current[wordKey] ?? 0) + 1;
    setIsPracticeTrace(true); // voluntary — show back button
    setTraceSeqIndex(0);
    setStep("trace-prep");
  }, [tutorialMode, step, traceSequence.length, currentWord.word]);

  const handleSayCueDismiss = useCallback(() => {
    setStep("build");
  }, []);

  // ---- Derived values for rendering ----
  const liqClass = levelClass(liquidLevel, wordLength);

  const bubbles = useMemo(() => {
    const count = Math.max(4, liquidLevel * 5);
    return Array.from({ length: count }, (_, i) => ({
      x: `${6 + ((i * 19 + liquidLevel * 13) % 82)}%`,
      delay: `${((i * 0.31 + liquidLevel * 0.07) % 2.2).toFixed(2)}s`,
      dur: `${(0.9 + (i % 6) * 0.28).toFixed(2)}s`,
      size: 3 + (i % 4) * 2.5,
      color: isBeakerFull
        ? `rgba(255, ${190 + (i % 3) * 20}, ${60 + (i % 4) * 30}, 0.7)`
        : `rgba(255, 255, 255, ${0.35 + (i % 3) * 0.15})`,
    }));
  }, [liquidLevel, isBeakerFull]);

  const profSrc = skinAssets.heroImg;

  // ── Canvas scale: width-fit the fixed 1366×1024 design canvas, exactly as
  //    original — this is what's actually installed on the Galaxy tablets,
  //    which are ~16:10, not 4:3, so a width/height-min "contain" formula
  //    (tried earlier) measurably changes their layout even though it's a
  //    no-op on the exact-4:3 iPad Pro. Width-fit stays the tablet baseline.
  //    Only on true phone-landscape (isCompact, below) do we switch to
  //    contain-fit, so the canvas — top bar included — doesn't overflow
  //    vertically and get cropped on very short viewports.
  const sceneRef = useRef<HTMLDivElement>(null);
  useLayoutEffect(() => {
    const DESIGN_W = 1366;
    const DESIGN_H = 1024;
    const update = () => {
      const compact = window.matchMedia("(max-height: 500px)").matches;
      const s = compact
        ? Math.min(window.innerWidth / DESIGN_W, window.innerHeight / DESIGN_H)
        : window.innerWidth / DESIGN_W;
      sceneRef.current?.style.setProperty("--potion-scale", s.toFixed(4));
    };
    update();
    const ro = new ResizeObserver(update);
    ro.observe(document.documentElement);
    return () => ro.disconnect();
  }, []);

  // ── Compact (phone-landscape) breakpoint — JS mirror of the CSS
  //    `@media (max-height: 500px)` query used throughout potion-game.css.
  //    Room decorations (Professor, logo, shelves, books, loose potions,
  //    tracing board) render in a different part of the tree depending on
  //    this: nested inside the scaled canvas on Galaxy tablets and other
  //    non-compact devices — exactly the original, unmodified structure —
  //    or as siblings of the canvas against the unscaled .pg-bg-fill room
  //    on phones, where the canvas is narrower than the viewport and the
  //    painted chalkboard, so anything confined to it can't reach the
  //    wall/floor around it. The picture card, slots, cauldron, and bottle
  //    row are NOT gated — they always stay nested inside the board, on
  //    every breakpoint, unchanged from the original.
  const [isCompact, setIsCompact] = useState(
    () => typeof window !== "undefined" && window.matchMedia("(max-height: 500px)").matches,
  );
  useEffect(() => {
    const mq = window.matchMedia("(max-height: 500px)");
    const update = () => setIsCompact(mq.matches);
    update();
    mq.addEventListener("change", update);
    return () => mq.removeEventListener("change", update);
  }, []);

  // ── Blue Gameplay Chalkboard overlay content (celebrate / lesson-intro /
  //    say-cue / mastery-unlock / parent-prompt) — computed once so both
  //    possible mount points below (tablet: nested in the canvas, unchanged;
  //    phone: a sibling of the canvas, see isCompact further down) render
  //    the exact same children instead of duplicating this step-switch. */
  const overlayZoneChildren =
    (step === "celebrate" ||
      step === "lesson-intro" ||
      step === "say-cue" ||
      step === "mastery-unlock" ||
      step === "parent-prompt") && (
      <>
        {step === "celebrate" && (
          <CelebrationOverlay
            type={tutorialMode ? "level-complete" : getCelebrationTypeForWord(currentWordIndex, quest.words.length)}
            onComplete={handleCelebrationComplete}
            wordsComplete={currentWordIndex + 1}
            totalWords={quest.words.length}
            word={currentWord.word}
            rating={
              incorrectCount === 0
                ? "perfect"
                : incorrectCount <= 2
                ? "clean"
                : "assisted"
            }
          />
        )}
        {step === "lesson-intro" && (
          <LessonObjectiveCard
            lessonIndex={getLessonIndex(currentWordIndex)}
            questTitle={quest.title}
            exampleWord={currentWord}
            onContinue={handleLessonIntroComplete}
          />
        )}
        {step === "say-cue" && (
          <SayItOutLoudCue
            word={currentWord.word}
            onDismiss={handleSayCueDismiss}
          />
        )}
        {step === "mastery-unlock" && (
          <MasteryBadgeUnlock
            lessonIndex={getLessonIndex(currentWordIndex)}
            focusLabel={getFocusLabel(quest.title)}
            onContinue={handleMasteryUnlockComplete}
          />
        )}
        {step === "parent-prompt" && (
          <ParentPrompt
            prompt={getParentPrompt(
              questIdToVowelId(quest.id),
              getLessonIndex(currentWordIndex),
            )}
            onDismiss={handleParentPromptDismiss}
          />
        )}
      </>
    );

  // ── Green Teaching Chalkboard content (TraceMoment + its voluntary-
  //    practice back button) — computed once so both possible mount
  //    points below render identical children. Tablet nests this INSIDE
  //    the scaled 1366×1024 canvas (unchanged, original structure).
  //    Phone instead renders it as a sibling of the canvas (isCompact,
  //    further down) so the dimmed vignette and chalkboard panel can
  //    fill the real device viewport edge-to-edge instead of being
  //    boxed into the canvas's own letterboxed, fixed-aspect-ratio
  //    bounds — the same "siblings of the canvas" pattern already used
  //    for overlayZoneChildren and the room-decoration props below. */
  const chalkboardChildren = step === "trace-prep" && traceSequence.length > 0 && (
    <>
      <TraceMoment
        key={`${currentWord.word}-${traceSeqIndex}`}
        letter={traceSequence[traceSeqIndex] ?? traceSequence[0]}
        caption={`for ${currentWord.word.toUpperCase()}`}
        onComplete={handleTraceStepComplete}
        onSkip={handleTracePrepComplete}
      />
      {isPracticeTrace && (
        <button
          className="pg-trace-back-btn"
          onClick={handleTracePrepComplete}
          aria-label="Go back to game"
        >
          ✕
        </button>
      )}
    </>
  );

  // =============================================
  // JSX
  // =============================================
  return (
    <div className="pg-bg-fill">
    <div ref={sceneRef} className="machine-world machine-world--potion">
      <div className="map-window">
        <div className="game-shell-panel" />

        <div className="game-screen" style={{ touchAction: "none", zIndex: 2 }}>
          <div className="machine-viewport">
            <div className="pg-shell">

              {/* ── Top bar ── */}
              <div className="pg-top-bar">
                {!tutorialMode && (
                  <div className="pg-progress">
                    ⭐ {currentWordIndex + 1} / {quest.words.length}
                  </div>
                )}
                {isMasteryWord && step === "build" && (
                  <div
                    className="mastery-marker"
                    role="status"
                    aria-label="Mastery check"
                    title="Mastery check — try it on your own!"
                  >
                    ★ Mastery Check
                  </div>
                )}
                <button
                  className={`pg-speaker-btn${audioActive ? " pg-speaker-btn--active" : ""}`}
                  onClick={handleSpeakerTap}
                  aria-label="Replay word audio"
                >
                  🔊
                </button>
              </div>

              {/* ── Build step (potion interaction) ── */}
              {(step === "build" || step === "say-cue") && (
                <>
                  {/* Image (left) + gameplay column (right) */}
                  <div className="pg-upper-row">
                    <div className="pg-image-wrap">
                      <WordImage
                        imageKey={currentWord.imageKey}
                        size={wordLength <= 3 ? 120 : 100}
                      />
                    </div>

                    <div className="pg-gameplay-col">
                      {/* Answer slots */}
                      <div className="pg-slots-row">
                        {currentWord.letters.map((_, i) => {
                          const filled = filledSlots[i];
                          const isNext = i === nextEmptySlot && !filled;
                          return (
                            <div
                              key={i}
                              className={[
                                "pg-slot",
                                filled ? "pg-slot--filled" : "",
                                isNext ? "pg-slot--active" : "",
                              ]
                                .filter(Boolean)
                                .join(" ")}
                            >
                              {filled && (
                                <span className="pg-slot__letter">
                                  {filled.toUpperCase()}
                                </span>
                              )}
                            </div>
                          );
                        })}
                      </div>

                      {/* Beaker zone */}
                      <div className="pg-beaker-zone">
                        <div className="pg-beaker-rim" />

                        {/* Pour stream — inside beaker-zone so left:50% always centers on the beaker */}
                        {pouringTileId && (
                          <div
                            className="pg-pour-drip"
                            style={{
                              ["--dc" as string]:
                                bottleColors.get(pouringTileId) ?? BOTTLE_COLORS[0],
                            }}
                          />
                        )}

                        <div
                          className={[
                            "pg-beaker",
                            isBeakerFull && wordRevealPhase === 0 ? "pg-beaker--complete" : "",
                            wordRevealPhase >= 1 ? "pg-beaker--transforming" : "",
                          ].filter(Boolean).join(" ")}
                        >
                          <div className="pg-beaker__highlight" />
                          <div className="pg-beaker__ticks" />

                          <div className={`pg-beaker__liquid pg-liquid--${liqClass}`}>
                            {bubbles.map((b, i) => (
                              <div
                                key={i}
                                className="pg-bubble"
                                style={{
                                  left: b.x,
                                  width: `${b.size}px`,
                                  height: `${b.size}px`,
                                  background: b.color,
                                  ["--del" as string]: b.delay,
                                  ["--dur" as string]: b.dur,
                                }}
                              />
                            ))}
                          </div>

                          {wordRevealPhase > 0 && (
                            <div
                              className={`pg-word-reveal${wordRevealPhase >= 2 ? " pg-word-reveal--visible" : ""}`}
                            >
                              <WordImage imageKey={currentWord.imageKey} size={62} />
                            </div>
                          )}

                          {isBeakerFull && (
                            <div className="pg-sparkle-ring">
                              {Array.from({ length: 8 }, (_, i) => (
                                <div
                                  key={i}
                                  className="pg-sparkle"
                                  style={{
                                    ["--sa" as string]: `${i * 45}deg`,
                                    ["--sd" as string]: `${(i * 0.09).toFixed(2)}s`,
                                  }}
                                />
                              ))}
                            </div>
                          )}
                        </div>
                        <div className="pg-beaker-stand" />
                      </div>

                      {/* Potion bottles */}
                      <div className="pg-bottles-row">
                        {availableTiles.map((tile, idx) => {
                          const color    = bottleColors.get(tile.id) ?? BOTTLE_COLORS[0];
                          const isPouring = pouringTileId === tile.id;
                          const isWrong   = wrongTileId   === tile.id;
                          const isCorrectForNext =
                            nextEmptySlot >= 0 &&
                            tile.letter.toLowerCase() ===
                              currentWord.letters[nextEmptySlot].toLowerCase();
                          const showSubtleHint = slotAttempts >= 3 && slotAttempts < 5 && isCorrectForNext;
                          const showStrongHint = slotAttempts >= 5 && isCorrectForNext;
                          return (
                            <button
                              key={tile.id}
                              className={[
                                "pg-bottle",
                                isPouring ? "pg-bottle--pouring" : "",
                                isWrong   ? "pg-bottle--wrong"   : "",
                                showSubtleHint ? "pg-bottle--subtle-hint" : "",
                                showStrongHint ? "pg-bottle--strong-hint" : "",
                              ]
                                .filter(Boolean)
                                .join(" ")}
                              style={{
                                ["--bc" as string]: color,
                                ["--bi" as string]: idx,
                                ...(isPouring
                                  ? { ["--pour-deg" as string]: pourSide === "right" ? "60deg" : "-60deg" }
                                  : {}),
                              }}
                              onClick={() => handleTileTap(tile, idx, availableTiles.length)}
                              aria-label={`Bottle ${tile.letter.toUpperCase()}`}
                              data-potion-letter={tile.letter.toLowerCase()}
                            >
                              <div className="pg-bottle__cork" />
                              <div className="pg-bottle__neck" />
                              <div className="pg-bottle__body">
                                <div className="pg-bottle__liquid" />
                                <div className="pg-bottle__bubble" />
                                <span className="pg-bottle__letter">
                                  {tile.letter.toUpperCase()}
                                </span>
                              </div>
                            </button>
                          );
                        })}
                      </div>
                    </div>
                  </div>

                  {/* WiggleWoo — shows the kid's equipped wardrobe skin.
                      Tablet only; the phone version renders as a sibling of
                      the canvas further down this return (isCompact). */}
                  {!isCompact && (
                    <div className={`pg-professor pg-professor--${profState}`}>
                      <img src={profSrc} alt="WiggleWoo" draggable={false} />
                    </div>
                  )}
                </>
              )}

            </div>
          </div>

        </div>
      </div>
      {/* end map-window */}

      {/* ── Blue Gameplay Chalkboard overlay zone (tablet) ──
          All modal / lesson screens render here, bounded to the Blue Gameplay Chalkboard.
          Each overlay component uses position:absolute;inset:0 and fills this div,
          which is sized and clipped to the Blue Gameplay Chalkboard inner bounds.
          On phone this same content renders instead as a sibling of the canvas,
          further down (isCompact) — see overlayZoneChildren above for why. */}
      {!isCompact && overlayZoneChildren && (
        <div className="pg-overlay-zone">{overlayZoneChildren}</div>
      )}

      {/* ── Green Teaching Chalkboard — TraceMoment renders on the expanded desk easel during trace-prep (tablet) ──
          On phone this same content renders instead as a sibling of the canvas,
          further down (isCompact) — see chalkboardChildren above for why. */}
      {!isCompact && chalkboardChildren}

      {/* ── Room decorations (tablet only) — original structure, nested
          inside the canvas exactly as before this fix. On phone these
          render instead as siblings of the canvas, further down
          (isCompact blocks), against the unscaled room. ── */}
      {!isCompact && (
        <>
          <div className="pg-bookshelf" aria-hidden="true">
            <img src="/assets/books-horizontally with shelf.png" alt="" className="pg-bookshelf__books" draggable={false} />
          </div>

          <img src="/assets/books-vertically.png" alt="" className="pg-books--vertical" draggable={false} />

          <img src="/assets/poison-bottles-w-shelf.png" alt="" className="pg-potion-shelf" draggable={false} aria-hidden={true} />

          <div
            className={`pg-green-chalkboard${step === "trace-prep" ? " pg-green-chalkboard--active" : ""}`}
            onClick={handlePracticeBoardClick}
            role={traceSequence.length > 0 && step === "build" && !tutorialMode ? "button" : undefined}
            aria-label={traceSequence.length > 0 && step === "build" && !tutorialMode ? "Practice tracing letters" : undefined}
            tabIndex={traceSequence.length > 0 && step === "build" && !tutorialMode ? 0 : -1}
          >
            <img
              src="/assets/green-chalk-board.png"
              alt=""
              className="pg-green-chalkboard__img"
              draggable={false}
            />
            {traceSequence.length > 0 && step !== "trace-prep" && !tutorialMode && (
              <span className="pg-green-chalkboard__cta" aria-hidden="true">
                Trace<br />the<br />letter
              </span>
            )}
            {hasTraceStar && (
              <span className="pg-green-chalkboard__star" aria-hidden="true">★</span>
            )}
          </div>

          <img src="/assets/dark-purple-potion.png"  alt="" className="pg-desk-potion pg-desk-potion--1" draggable={false} />
          <img src="/assets/golden-honey-potion.png" alt="" className="pg-desk-potion pg-desk-potion--2" draggable={false} />
          <img src="/assets/green-leaf-potion.png"   alt="" className="pg-desk-potion pg-desk-potion--3" draggable={false} />
          <img src="/assets/love-potion.png"         alt="" className="pg-desk-potion pg-desk-potion--4" draggable={false} />
          <img src="/assets/teal-potion.png"         alt="" className="pg-desk-potion pg-desk-potion--5" draggable={false} />
        </>
      )}

      {/* ── Outer machine decorations ── */}
      <img src={gear2} alt="" className="bg-gear bg-gear-1" draggable={false} />
      <img src={gear3} alt="" className="bg-gear bg-gear-2" draggable={false} />
      <img src={gear2} alt="" className="bg-gear bg-gear-3" draggable={false} />
      <img src={gear3} alt="" className="bg-gear bg-gear-4" draggable={false} />
      <img src={gear3} alt="" className="bg-gear bg-gear-5" draggable={false} />
      <img src={gear2} alt="" className="bg-gear bg-gear-6" draggable={false} />
      <img src={gear3} alt="" className="bg-gear bg-gear-7" draggable={false} />
      <img src={gear2} alt="" className="bg-gear bg-gear-8" draggable={false} />

      <img src={machine2} alt="" className="home-machine home-machine-left"  draggable={false} />
      <img src={gear1}    alt="" className="home-gear home-gear-left"         draggable={false} />
      <img src={pipe1}    alt="" className="home-pipe home-pipe-left"         draggable={false} />
      <img src={pipe2}    alt="" className="home-pipe home-pipe-bottom"       draggable={false} />

      <div className="home-machine-right-wrap">
        <img src={machine1}  alt="" className="home-machine home-machine-right" draggable={false} />
        <img src={gaugeImg}  alt="" className="home-gauge-face"                 draggable={false} />
        <div className="home-needle-wrap">
          <img src={needleImg} alt="" className="home-gauge-needle" draggable={false} />
        </div>
      </div>

      {!isCompact && (
        <img
          src="/assets/word-lab-logo.png"
          alt="WiggleWoo's Word Quest — Go Home"
          className="title-badge title-badge--clickable"
          draggable={false}
          onClick={onGoHome}
          role="button"
          tabIndex={0}
          onKeyDown={(e) => e.key === "Enter" && onGoHome?.()}
        />
      )}
    </div>

      {/* ── Room decorations (phone only) — siblings of the scaled canvas
          (not descendants), so they render against the unscaled
          .pg-bg-fill room instead of being clipped to the 1366×1024
          canvas edge, which on wide phone aspect ratios sits *inside* the
          painted chalkboard. Positions measured directly off the design
          reference: the board's painted frame sits at x≈13%/87% of the
          room width (reliable at any phone aspect ratio — the background
          is never cropped horizontally, only vertically) and its bottom
          frame clears by ≈86% of room height. ── */}
      {isCompact && (step === "build" || step === "say-cue") && (
        <div className={`pg-professor pg-professor--${profState}`}>
          <img src={profSrc} alt="WiggleWoo" draggable={false} />
        </div>
      )}
      {isCompact && (
        <img
          src="/assets/word-lab-logo.png"
          alt="WiggleWoo's Word Quest — Go Home"
          className="title-badge title-badge--clickable pg-room-logo"
          draggable={false}
          onClick={onGoHome}
          role="button"
          tabIndex={0}
          onKeyDown={(e) => e.key === "Enter" && onGoHome?.()}
        />
      )}
      {isCompact && (
        <>
          <div className="pg-bookshelf" aria-hidden="true">
            <img src="/assets/books-horizontally with shelf.png" alt="" className="pg-bookshelf__books" draggable={false} />
          </div>

          <img src="/assets/books-vertically.png" alt="" className="pg-books--vertical" draggable={false} />

          <img src="/assets/poison-bottles-w-shelf.png" alt="" className="pg-potion-shelf" draggable={false} aria-hidden={true} />

          <div
            className={`pg-green-chalkboard${step === "trace-prep" ? " pg-green-chalkboard--active" : ""}`}
            onClick={handlePracticeBoardClick}
            role={traceSequence.length > 0 && step === "build" && !tutorialMode ? "button" : undefined}
            aria-label={traceSequence.length > 0 && step === "build" && !tutorialMode ? "Practice tracing letters" : undefined}
            tabIndex={traceSequence.length > 0 && step === "build" && !tutorialMode ? 0 : -1}
          >
            <img
              src="/assets/green-chalk-board.png"
              alt=""
              className="pg-green-chalkboard__img"
              draggable={false}
            />
            {traceSequence.length > 0 && step !== "trace-prep" && !tutorialMode && (
              <span className="pg-green-chalkboard__cta" aria-hidden="true">
                Trace<br />the<br />letter
              </span>
            )}
            {hasTraceStar && (
              <span className="pg-green-chalkboard__star" aria-hidden="true">★</span>
            )}
          </div>

          <img src="/assets/dark-purple-potion.png"  alt="" className="pg-desk-potion pg-desk-potion--1" draggable={false} />
          <img src="/assets/golden-honey-potion.png" alt="" className="pg-desk-potion pg-desk-potion--2" draggable={false} />
          <img src="/assets/green-leaf-potion.png"   alt="" className="pg-desk-potion pg-desk-potion--3" draggable={false} />
          <img src="/assets/love-potion.png"         alt="" className="pg-desk-potion pg-desk-potion--4" draggable={false} />
          <img src="/assets/teal-potion.png"         alt="" className="pg-desk-potion pg-desk-potion--5" draggable={false} />
        </>
      )}

      {/* ── Blue Gameplay Chalkboard overlay zone (phone) — same content as
          the tablet version above (overlayZoneChildren), but as a sibling
          of the canvas so its position is real-viewport-relative instead
          of canvas-relative. Needed because the canvas is letterboxed
          (narrower than the viewport) in compact mode, which left this
          card too small and visibly off-center inside the real painted
          board — not full-chalkboard coverage — in every step that uses
          it (celebrate, lesson-intro, say-cue, mastery-unlock,
          parent-prompt), not just onboarding. Position is .pg-overlay-zone--phone
          below, measured directly off real gameplay screenshots at both
          the narrowest (667×375) and widest (932×430) tested phones. ── */}
      {isCompact && overlayZoneChildren && (
        <div className="pg-overlay-zone pg-overlay-zone--phone">{overlayZoneChildren}</div>
      )}

      {/* ── Green Teaching Chalkboard (phone) — same content as the tablet
          version above (chalkboardChildren), but as a sibling of the
          canvas instead of a descendant. The canvas is a fixed
          1366×1024 design surface, uniformly scaled down to fit the
          viewport (contain-fit) — on any phone, which is far wider than
          that 4:3 reference, this leaves it narrower than the real
          screen. Nested inside it, TraceMoment's dimmed vignette and
          chalkboard panel were confined to that narrower box too,
          looking like a smaller, square-ish scene with untouched blue
          room visible on both sides, instead of filling the real
          landscape viewport edge-to-edge. Rendered here instead,
          .trace-moment's own position:absolute;inset:0 (trace-moment.css)
          resolves against .pg-bg-fill — the true full-viewport layer —
          so the vignette and chalkboard panel scale to the real screen.
          The potion-game chalkboard styling (green slate, wooden frame,
          chalk text) still applies: the CSS rules target `.pg-bg-fill
          .trace-moment …`, which matches here exactly as it does nested
          inside the canvas above. ── */}
      {isCompact && chalkboardChildren}
    </div>
  );
};

export default PotionGameScreen;
