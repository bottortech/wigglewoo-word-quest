// =============================================
// CelebrationOverlay.tsx — Word completion celebration
// WiggleWoo's Word Quest
// =============================================
// Auto-timed celebration: heading → word → WiggleWoo → progress
// Auto-advances after 2.8s. Tap anywhere to skip.
// =============================================

import React, { useEffect, useState, useMemo } from "react";
import "../styles/celebration.css";
import jumpingImg from "../assets/jumping pose.png";
import celebBg from "../assets/celebration_screen.png";
import gear1 from "../assets/gear1.png";
import { GoldStar, RayBurst, Sparkles, StarConfetti, celebrationMascot } from "./celebration/CelebrationKit";

export type CelebrationType = "level-complete" | "quest-complete";

type WordRating = "perfect" | "clean" | "assisted";

interface CelebrationOverlayProps {
  type: CelebrationType;
  onComplete: () => void;
  wordsComplete?: number;
  totalWords?: number;
  word?: string;
  rating?: WordRating;
}

const BANNER_TEXT: Record<CelebrationType, string> = {
  "level-complete": "WORD POWER ACTIVATED!",
  "quest-complete": "QUEST COMPLETE!",
};

const SUB_TEXT: Record<CelebrationType, string> = {
  "level-complete": "You spelled the word!",
  "quest-complete": "You finished all the words!",
};

const AUTO_ADVANCE_MS = 2800;

export const CelebrationOverlay: React.FC<CelebrationOverlayProps> = ({
  type,
  onComplete,
  wordsComplete = 1,
  totalWords = 16,
  word,
  rating = "perfect",
}) => {
  const isAssisted = rating === "assisted";
  const [showProgress, setShowProgress] = useState(false);
  const [confettiActive, setConfettiActive] = useState(!isAssisted); // no confetti for assisted
  const [fading, setFading] = useState(false);

  const isQuest = type === "quest-complete";
  // The Professor in whatever outfit the kid is wearing (classic = jump pose).
  const mascot = useMemo(() => celebrationMascot(jumpingImg), []);

  useEffect(() => {
    // Timeline
    const t1 = setTimeout(() => setShowProgress(true), 500);
    const t2 = setTimeout(() => setConfettiActive(false), 1200);
    const t3 = setTimeout(() => {
      setFading(true);
      setTimeout(onComplete, 300);
    }, AUTO_ADVANCE_MS);

    return () => {
      clearTimeout(t1);
      clearTimeout(t2);
      clearTimeout(t3);
    };
  }, [onComplete]);

  const handleTap = () => {
    if (fading) return;
    setFading(true);
    setTimeout(onComplete, 200);
  };

  return (
    <div
      className={`celeb ${fading ? "celeb--fading" : ""}`}
      onClick={handleTap}
      aria-hidden="true"
    >
      {/* Golden background */}
      <img className="celeb__bg" src={celebBg} alt="" draggable={false} />

      {/* Spinning gears */}
      <img className="celeb__gear celeb__gear--1" src={gear1} alt="" draggable={false} />
      <img className="celeb__gear celeb__gear--2" src={gear1} alt="" draggable={false} />
      <img className="celeb__gear celeb__gear--3" src={gear1} alt="" draggable={false} />
      <img className="celeb__gear celeb__gear--4" src={gear1} alt="" draggable={false} />

      {/* Golden light rays behind the word (Tier 1 soft; Tier 3 for a finished quest) */}
      {!isAssisted && <RayBurst strength={isQuest ? "full" : "soft"} y="42%" />}
      {!isAssisted && <Sparkles count={isQuest ? 16 : 10} seed={word ? word.length * 31 + 7 : 7} />}

      {/* Confetti: gold stars, ribbons and the word's own letters */}
      {!isAssisted && (
        <StarConfetti count={isQuest ? 48 : 30} letters={word ?? ""} seed={(word ?? "x").charCodeAt(0) + 3} fading={!confettiActive} />
      )}

      {/* Heading */}
      <div className={`celeb__headline ${type}`}>
        {isAssisted ? "NICE TRY!" : BANNER_TEXT[type]}
      </div>
      <div className="celeb__sub">{isAssisted ? "Keep practicing!" : SUB_TEXT[type]}</div>

      {/* THE WORD — main focus */}
      {word && (
        <div className="celeb__word" aria-label={word.toUpperCase()}>
          {word.toUpperCase().split("").map((ch, i) => (
            <span key={i} className="celeb__letter" style={{ animationDelay: `${0.2 + i * 0.16}s` }}>
              {ch}
            </span>
          ))}
        </div>
      )}

      {/* WiggleWoo — smaller, below the word */}
      <div className="celeb__character-zone celeb__character-zone--compact">
        <div className="celeb__shadow celeb__shadow--bouncing" />
        <img
          className={`celeb__ww celeb__ww--bounce ${mascot.isOutfit ? "celeb__ww--outfit" : ""}`}
          src={mascot.src}
          alt="WiggleWoo celebrating"
          draggable={false}
        />
      </div>

      {/* Progress — bottom of screen */}
      <div className="celeb__bottom">
        <div className={`celeb__progress ${showProgress ? "celeb__progress--visible" : ""}`}>
          <span className={`celeb__star-icon ${showProgress ? "celeb__star-icon--pop" : ""}`}><GoldStar /></span>
          <span className="celeb__progress-text">
            +1 Star &nbsp;•&nbsp; {wordsComplete}/{totalWords} Words
          </span>
        </div>
      </div>
    </div>
  );
};

export default CelebrationOverlay;
