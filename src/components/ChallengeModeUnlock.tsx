// =============================================
// ChallengeModeUnlock.tsx — Unlock celebration overlay
// WiggleWoo's Word Quest
// =============================================
// Shown once when a player completes all image-mode words
// for a quest and unlocks Challenge Mode (decode-only).
// Auto-dismisses after 3.5s or tap to skip.
// Uses the same full animated reward-screen look as "New Outfit Unlocked!"
// (SkinUnlockCelebration) — golden burst, sparkles, confetti, the kid's
// current WiggleWoo bouncing in, big gold title — so every dedicated
// unlock screen in the game is one consistent family.
// =============================================

import ReadAlongText from "./ReadAlongText";
import { useState, useEffect } from "react";
import { playEvent } from "../audio/SoundEffects";
import { RayBurst, Sparkles, StarConfetti, celebrationMascot } from "./celebration/CelebrationKit";
import heroImg from "../assets/wiggle_woo_hero_stance.png";
import "../styles/skin-unlock.css";

interface ChallengeModeUnlockProps {
  questTitle: string;
  onDismiss: () => void;
}

const ChallengeModeUnlock: React.FC<ChallengeModeUnlockProps> = ({ questTitle, onDismiss }) => {
  const [visible, setVisible] = useState(true);

  // Same recorded line as the tier-wide decode-unlock modal on the Quest
  // Map — this per-quest banner had never been wired to play it.
  useEffect(() => {
    playEvent("decode-unlock");
  }, []);

  // Auto-dismiss once the recorded line (3.3s) has finished
  useEffect(() => {
    const timer = setTimeout(() => {
      setVisible(false);
      setTimeout(onDismiss, 300); // wait for fade-out
    }, 3500);
    return () => clearTimeout(timer);
  }, [onDismiss]);

  const handleTap = () => {
    setVisible(false);
    setTimeout(onDismiss, 300);
  };

  const [mascot] = useState(() => celebrationMascot(heroImg));

  return (
    <div
      className={`skin-unlock challenge-unlock${visible ? "" : " skin-unlock--fading"}`}
      onClick={handleTap}
      role="dialog"
      aria-label="Challenge Mode Unlocked"
    >
      <RayBurst strength="full" y="40%" />
      <Sparkles count={16} seed={83} />
      <StarConfetti count={44} seed={89} />

      <div className="skin-unlock__stack">
        <div className="skin-unlock__character">
          <img src={mascot.src} alt="" className="skin-unlock__character-img" draggable={false} />
        </div>
        <h1 className="skin-unlock__title"><ReadAlongText clip="decode-unlock" text="Challenge Mode Unlocked!" /></h1>
        <p className="skin-unlock__skin-name"><ReadAlongText clip="decode-unlock" text="Build words without pictures!" /></p>
        <p className="skin-unlock__skin-name">{questTitle}</p>
      </div>
    </div>
  );
};

export default ChallengeModeUnlock;
