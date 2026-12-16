// =============================================
// TrophyRoomScreen.tsx — Invention Trophy Room Mini-Game
// Wigglewoo CVC Quest
// =============================================
// Flip & Match game with 3x2 grid (6 cards = 3 pairs)
// Words filtered by current quest vowel selection
// =============================================

import ReadAlongText from "../components/ReadAlongText";
import React, { useState, useEffect, useMemo, useCallback, useRef } from "react";
import { CVC_WORD_BANK } from "../game/wordData";
import { loadQuestProgress, loadTrophyProgress } from "../game/progression";
import type { VowelId, Quest, PatternType, TrophyTier } from "../game/types";
import { FIRST_HALF_WORDS, WORDS_PER_QUEST } from "../game/types";

import trophyRoomBg from "../assets/Invention_Trophy_Room.png";
import titleBar from "../assets/InventionRoom_Title.png";
import trophyImg from "../assets/trophy.png";
import continueQuestBtn from "../assets/cont_quest.png";
import GlassDisplayCase from "../components/GlassDisplayCase";
import { getActiveSkinAssets } from "../game/skins";

import { playTapCardPhrase, playMatchPhrase, playEvent, playWordSound } from "../audio/SoundEffects";
import { useFocusTrap } from "../hooks/useFocusTrap";
import "../styles/trophyroom.css";
import { GoldStar } from "../components/celebration/CelebrationKit";

interface TrophyRoomScreenProps {
  vowelId: VowelId;
  quest: Quest;
  onComplete: () => void;
  onExit: () => void;
  /** Which trophy phase: 1 = post-node-8 (half), 2 = post-node-16 (full) */
  phase?: 1 | 2;
  /** View-only mode — no card game, trophy in display case */
  viewOnly?: boolean;
}

interface Card {
  id: string;
  word: string;
  /** word = uppercase text, word-lower = lowercase text, image = picture */
  type: "word" | "word-lower" | "image";
  isFlipped: boolean;
  isMatched: boolean;
  rotation: number; // -4 to +4 degrees
}

// Shuffle array using Fisher-Yates
function shuffleArray<T>(array: T[]): T[] {
  const arr = [...array];
  for (let i = arr.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [arr[i], arr[j]] = [arr[j], arr[i]];
  }
  return arr;
}

// Get random rotation between -4 and +4 degrees
function getRandomRotation(): number {
  return Math.random() * 8 - 4;
}

// Number of pairs per pattern type
const PAIRS_PER_TIER: Record<PatternType, number> = {
  cvc: 3,
  cvcc: 4,
  "magic-e": 5,
  cvvc: 5,
  advanced: 6,
};

// Select random unique words from a provided pool of word strings.
// Falls back to the vowel-specific bank if the pool is too small.
function selectRandomWords(pool: string[], vowelId: VowelId, count: number): string[] {
  if (pool.length >= count) {
    return shuffleArray(pool).slice(0, count);
  }
  const fallback = (CVC_WORD_BANK[vowelId] || CVC_WORD_BANK.shortA).map(w => w.word);
  // Top up from the fallback bank without duplicates
  const seen = new Set(pool);
  const merged = [...pool];
  for (const w of shuffleArray(fallback)) {
    if (merged.length >= count) break;
    if (!seen.has(w)) {
      merged.push(w);
      seen.add(w);
    }
  }
  return shuffleArray(merged).slice(0, count);
}

// Create word-to-image card pairs: one "word" card + one "image" card per word
function createCardPairs(words: string[]): Card[] {
  const cards: Card[] = [];
  words.forEach((word, idx) => {
    cards.push({
      id: `${word}-word-${idx}`,
      word,
      type: "word",
      isFlipped: false,
      isMatched: false,
      rotation: getRandomRotation(),
    });
    cards.push({
      id: `${word}-img-${idx}`,
      word,
      type: "image",
      isFlipped: false,
      isMatched: false,
      rotation: getRandomRotation(),
    });
  });
  return shuffleArray(cards);
}

/**
 * Word-only pairs (no images): one UPPERCASE card + one lowercase card per
 * word. Used for CVCC where most words are decode-mode and don't ship with
 * images. Doubles as a literacy reinforcement — kids match a word against
 * its case variant, which is a meaningful early-reading skill.
 */
function createWordOnlyPairs(words: string[]): Card[] {
  const cards: Card[] = [];
  words.forEach((word, idx) => {
    cards.push({
      id: `${word}-upper-${idx}`,
      word,
      type: "word",
      isFlipped: false,
      isMatched: false,
      rotation: getRandomRotation(),
    });
    cards.push({
      id: `${word}-lower-${idx}`,
      word,
      type: "word-lower",
      isFlipped: false,
      isMatched: false,
      rotation: getRandomRotation(),
    });
  });
  return shuffleArray(cards);
}

// Pattern type to display label (user-facing tier names)
const PATTERN_LABELS: Record<PatternType, string> = {
  cvc: "Sound Builders",
  cvcc: "Blending Power",
  "magic-e": "Magic E",
  cvvc: "Vowel Teams",
  advanced: "Advanced Reading",
};

// Vowel ID to display name
const VOWEL_LABELS: Record<VowelId, string> = {
  shortA: "Short A",
  shortE: "Short E",
  shortI: "Short I",
  shortO: "Short O",
  shortU: "Short U",
};

const TrophyRoomScreen: React.FC<TrophyRoomScreenProps> = ({
  vowelId,
  quest,
  onComplete,
  onExit: onExitProp,
  phase = 1,
  viewOnly = false,
}) => {
  // Leave the room at most once. The exit kicks off App-level celebrations
  // that play on top of this (still-mounted) screen; without this guard the
  // 5s auto-redirect below re-arms whenever App hands us a new onExit and
  // fires a second exit mid-celebration (doubled "You Earned It!").
  const exitedRef = useRef(false);
  const onExit = useCallback(() => {
    if (exitedRef.current) return;
    exitedRef.current = true;
    onExitProp();
  }, [onExitProp]);
  // Initialize cards — pair count scales with tier; words scoped to phase
  const pairCount = PAIRS_PER_TIER[quest.patternType] || 3;
  const phaseWordPool = useMemo(() => {
    const start = phase === 2 ? FIRST_HALF_WORDS : 0;
    const end = phase === 2 ? WORDS_PER_QUEST : FIRST_HALF_WORDS;
    return quest.words.slice(start, end).map(w => w.word);
  }, [quest.words, phase]);

  const initialCards = useMemo(() => {
    const words = selectRandomWords(phaseWordPool, vowelId, pairCount);
    // CVCC ships with image-mode words only for the early slots; the trophy
    // match pulls from the full bank, so word-pair (uppercase vs lowercase)
    // matching avoids broken-image cards and adds case-recognition practice.
    if (quest.patternType === "cvcc") {
      return createWordOnlyPairs(words);
    }
    return createCardPairs(words);
  }, [phaseWordPool, vowelId, pairCount, quest.patternType]);

  // Active skin's helper asset — swaps in the themed WiggleWoo when
  // the kid has unlocked + equipped a discovery-room outfit. Falls
  // back to the default helper PNG when no themed skin is active.
  const skinAssets = useMemo(() => getActiveSkinAssets(), []);

  const [cards, setCards] = useState<Card[]>(initialCards);
  const [flippedIds, setFlippedIds] = useState<string[]>([]);
  const [isChecking, setIsChecking] = useState(false);
  const [matchCount, setMatchCount] = useState(0);
  const [showCelebration, setShowCelebration] = useState(false);
  const [showArchive, setShowArchive] = useState(false);
  const [trophyFlying, setTrophyFlying] = useState(false);
  const [trophyLanded, setTrophyLanded] = useState(viewOnly); // start landed if view-only
  const [showReturnBtn, setShowReturnBtn] = useState(false);

  // Get mastered words from quest progress
  const masteredWords = useMemo(() => {
    const progress = loadQuestProgress(quest.id);
    const completedCount = progress.currentWordIndex;
    return [...new Set(quest.words.slice(0, completedCount).map(w => w.word))];
  }, [quest]);

  // Entry VO. Phase 1 plays the standard "Tap a card!" prompt; phase 2 (the
  // final-trophy moment after node 16) plays a milestone-specific intro so
  // the second visit doesn't feel identical to the first.
  // The phase-2 file lands at /assets/audio/events/trophy-phase2-intro.m4a
  // — until then playEvent fails silently and the room is silent on entry.
  useEffect(() => {
    if (viewOnly) return;
    const t = setTimeout(() => {
      if (phase === 2) playEvent("trophy-phase2-intro");
      else playTapCardPhrase();
    }, 500);
    return () => clearTimeout(t);
  }, [viewOnly, phase]);

  const patternLabel = PATTERN_LABELS[quest.patternType] || "CVC";
  const vowelLabel = VOWEL_LABELS[vowelId] || "Short A";

  // Tier shown in the display case:
  // - In active play, mirror the saved tier; once the trophy lands, bump
  //   to the tier this phase awards (half for phase 1, full for phase 2).
  // - In view-only mode, show whatever tier the player currently has.
  const savedTier: TrophyTier = useMemo(() => loadTrophyProgress(quest.id).tier, [quest.id]);
  const awardedTier: TrophyTier = phase === 2 ? "full" : "half";
  const displayTier: TrophyTier = viewOnly
    ? savedTier
    : trophyLanded
      ? awardedTier
      : savedTier;

  // Check for win condition
  useEffect(() => {
    if (matchCount === pairCount && !showCelebration) {
      // All pairs matched!
      playEvent("trophy-all-matched");
      setTimeout(() => {
        setShowCelebration(true);
      }, 400);
    }
  }, [matchCount, showCelebration]);

  // After celebration, start trophy fly animation (not in view-only).
  // Gaps between event VOs were tight — each new playEvent on the `event`
  // audio channel kills the previous one mid-playback. Spacing them out so
  // each line gets enough time to actually finish before the next fires.
  useEffect(() => {
    if (showCelebration && !viewOnly) {
      // Hold long enough for "trophy-all-matched" (~2.5s) to play out before
      // launching the fly cue.
      const flyTimer = setTimeout(() => {
        setTrophyFlying(true);
        playEvent("trophy-flying");
      }, 2700);
      // Hold long enough for "trophy-flying" (~2.2s) to play out before the
      // trophy lands and "trophy-return" plays.
      const landTimer = setTimeout(() => {
        setTrophyFlying(false);
        setTrophyLanded(true);
        setShowReturnBtn(true);
        playEvent("trophy-return");
        onComplete(); // mark trophy room complete in progression
      }, 5000); // 2.7s pre-fly + 2.3s flight
      return () => {
        clearTimeout(flyTimer);
        clearTimeout(landTimer);
      };
    }
  }, [showCelebration, viewOnly, onComplete]);

  // Auto-redirect 5 seconds after return button appears
  useEffect(() => {
    if (showReturnBtn) {
      const autoRedirect = setTimeout(() => {
        onExit();
      }, 5000);
      return () => clearTimeout(autoRedirect);
    }
  }, [showReturnBtn, onExit]);

  // Handle card flip
  const handleCardClick = useCallback((cardId: string) => {
    if (isChecking) return;
    
    const card = cards.find(c => c.id === cardId);
    if (!card || card.isFlipped || card.isMatched) return;
    
    // Flip the card + speak its word
    setCards(prev => prev.map(c =>
      c.id === cardId ? { ...c, isFlipped: true } : c
    ));
    playWordSound(card.word);

    const newFlippedIds = [...flippedIds, cardId];
    setFlippedIds(newFlippedIds);

    // Check for match when 2 cards are flipped
    if (newFlippedIds.length === 2) {
      setIsChecking(true);

      const [firstId, secondId] = newFlippedIds;
      const firstCard = cards.find(c => c.id === firstId)!;
      const secondCard = cards.find(c => c.id === secondId)!;

      if (firstCard.word === secondCard.word) {
        // Match found! Skip the per-pair "It's a match!" phrase on the
        // FINAL pair so it doesn't overlap with `trophy-all-matched`
        // (different audio channel, would layer audibly).
        const isFinalPair = matchCount + 1 >= pairCount;
        if (!isFinalPair) playMatchPhrase();
        setTimeout(() => {
          setCards(prev => prev.map(c =>
            c.id === firstId || c.id === secondId
              ? { ...c, isMatched: true }
              : c
          ));
          setMatchCount(prev => prev + 1);
          setFlippedIds([]);
          setIsChecking(false);
        }, 600);
      } else {
        // No match - flip back after delay
        setTimeout(() => {
          setCards(prev => prev.map(c => 
            c.id === firstId || c.id === secondId
              ? { ...c, isFlipped: false }
              : c
          ));
          setFlippedIds([]);
          setIsChecking(false);
        }, 1000);
      }
    }
  }, [cards, flippedIds, isChecking]);

  return (
    <div
      className="trophy-room"
      style={{ backgroundImage: `url(${trophyRoomBg})` }}
    >
      {/* Sparkle particles */}
      <div className="trophy-room__sparkles">
        {[...Array(12)].map((_, i) => (
          <span 
            key={i} 
            className="sparkle" 
            style={{
              left: `${10 + Math.random() * 80}%`,
              top: `${5 + Math.random() * 40}%`,
              animationDelay: `${Math.random() * 3}s`,
            }}
          />
        ))}
      </div>

      {/* Title bar */}
      <div className="trophy-room__title-area">
        <img 
          src={titleBar} 
          alt="Invention Trophy Room" 
          className="trophy-room__title-img"
          draggable={false}
        />
      </div>

      {/* Word Archive Plaque — Left Wall */}
      <button
        className="word-archive-plaque"
        onClick={() => setShowArchive(true)}
        aria-label="Open Word Archive"
      >
        <span className="plaque__bolt plaque__bolt--tl" />
        <span className="plaque__bolt plaque__bolt--tr" />
        <span className="plaque__bolt plaque__bolt--bl" />
        <span className="plaque__bolt plaque__bolt--br" />
        <span className="plaque__title">{patternLabel} Word Archive</span>
        <span className="plaque__subtitle">Tap to View Learned Words</span>
      </button>

      {/* Trophy Showcase Display Case — Right Wall */}
      <div className="trophy-showcase-wall">
        <GlassDisplayCase tier={displayTier} patternType={quest.patternType} size="medium" />
      </div>

      {/* Stage wrapper — trophy + cards move together */}
      <div className="trophy-room__stage">
        {/* Trophy with floating animation — hidden once landed in case */}
        {!trophyLanded && (
        <div className={`trophy-room__trophy-area ${showCelebration ? 'trophy-room__trophy-area--celebrating' : ''} ${trophyFlying ? 'trophy-room__trophy-area--flying' : ''}`}>
          <img 
            src={trophyImg} 
            alt="Trophy" 
            className="trophy-room__trophy-img"
            draggable={false}
          />
        </div>
        )}

        {/* Card grid (3x2) + WiggleWoo side by side — hidden in view-only */}
        {!viewOnly && (
        <div className="trophy-room__cards-row">
          <div className={`trophy-room__card-grid trophy-room__card-grid--pairs-${pairCount}`}>
          {cards.map((card) => (
            <button
              key={card.id}
              className={`flip-card ${card.isFlipped ? 'flip-card--flipped' : ''} ${card.isMatched ? 'flip-card--matched' : ''}`}
              style={{ transform: `rotate(${card.rotation}deg)`, background: "none", border: "none", padding: 0 }}
              onClick={() => handleCardClick(card.id)}
              aria-label={card.isMatched ? `${card.word} — matched` : card.isFlipped ? `Card showing ${card.word}` : "Face-down card — click to flip"}
              disabled={card.isMatched}
            >
              <div className="flip-card__inner">
                <div className="flip-card__front">
                  <span className="flip-card__icon">⚙️</span>
                </div>
                <div className="flip-card__back">
                  {card.type === "word" ? (
                    <span className="flip-card__word">{card.word.toUpperCase()}</span>
                  ) : card.type === "word-lower" ? (
                    <span className="flip-card__word flip-card__word--lower">{card.word.toLowerCase()}</span>
                  ) : (
                    <img
                      className="flip-card__image"
                      src={`/assets/words/${card.word}.png`}
                      alt={card.word}
                      draggable={false}
                      onError={(e) => {
                        // Fallback to word text if image missing
                        (e.target as HTMLImageElement).style.display = "none";
                        const parent = (e.target as HTMLImageElement).parentElement;
                        if (parent) {
                          const span = document.createElement("span");
                          span.className = "flip-card__word";
                          span.textContent = card.word.toUpperCase();
                          parent.appendChild(span);
                        }
                      }}
                    />
                  )}
                </div>
              </div>
              {card.isMatched && (
                <div className="flip-card__sparkle-burst">
                  {[...Array(6)].map((_, i) => (
                    <span key={i} className="mini-sparkle" />
                  ))}
                </div>
              )}
            </button>
          ))}
          </div>

          {/* WiggleWoo standing next to cards */}
          <div className="trophy-room__wigglewoo">
            <img
              src={skinAssets.helperImg}
              alt="WiggleWoo"
              className="trophy-room__wigglewoo-img"
              draggable={false}
            />
          </div>
        </div>
        )}

      {/* Continue / Return button */}
      <div className="trophy-room__continue-wrap">
        {viewOnly ? (
          <button 
            className="trophy-room__continue-btn"
            onClick={onExit}
            aria-label="Return to Map"
          >
            <img src={continueQuestBtn} alt="Return to Map" draggable={false} />
          </button>
        ) : showReturnBtn ? (
          <button 
            className="trophy-room__continue-btn trophy-room__continue-btn--fade-in"
            onClick={onExit}
            aria-label="Return to Map"
          >
            <img src={continueQuestBtn} alt="Return to Map" draggable={false} />
          </button>
        ) : !showCelebration ? (
          <button 
            className="trophy-room__continue-btn"
            onClick={onExit}
            aria-label="Continue Quest"
          >
            <img src={continueQuestBtn} alt="Continue Quest" draggable={false} />
          </button>
        ) : null}
      </div>
      </div>{/* End stage wrapper */}

      {/* Celebration overlay */}
      {showCelebration && (
        <div className="trophy-room__celebration">
          <div className="trophy-room__celebration-content">
            <div className="trophy-room__starburst" />
            <h2 className="trophy-room__celebration-text">
              <GoldStar /> <ReadAlongText clip="trophy-all-matched" text="You Found Them All!" /> <GoldStar />
            </h2>
          </div>
        </div>
      )}

      {/* Word Archive Modal */}
      {showArchive && (
        <ArchiveModal onClose={() => setShowArchive(false)} vowelLabel={vowelLabel} masteredWords={masteredWords} />
      )}
    </div>
  );
};

/** Focus-trapped archive modal */
const ArchiveModal: React.FC<{
  onClose: () => void;
  vowelLabel: string;
  masteredWords: string[];
}> = ({ onClose, vowelLabel, masteredWords }) => {
  const trapRef = useFocusTrap<HTMLDivElement>();

  // Close on Escape
  React.useEffect(() => {
    const handleEscape = (e: KeyboardEvent) => {
      if (e.key === "Escape") onClose();
    };
    document.addEventListener("keydown", handleEscape);
    return () => document.removeEventListener("keydown", handleEscape);
  }, [onClose]);

  return (
    <div className="archive-modal-backdrop" onClick={onClose} role="dialog" aria-modal="true" aria-label="Word Archive">
      <div className="archive-modal" onClick={(e) => e.stopPropagation()} ref={trapRef}>
        <button
          className="archive-modal__close"
          onClick={onClose}
          aria-label="Close"
        >
          ✕
        </button>
        <h2 className="archive-modal__header">
          {vowelLabel} Word Collection
        </h2>
        <div className="archive-modal__count">
          {masteredWords.length} Words Mastered
        </div>
        <div className="archive-modal__grid">
          {masteredWords.length > 0 ? (
            masteredWords.map((word) => (
              <div key={word} className="archive-modal__word">
                <span className="archive-modal__word-text">{word.toUpperCase()}</span>
              </div>
            ))
          ) : (
            <div className="archive-modal__empty">
              Complete word challenges to fill your archive!
            </div>
          )}
        </div>
      </div>
    </div>
  );
};

export default TrophyRoomScreen;
