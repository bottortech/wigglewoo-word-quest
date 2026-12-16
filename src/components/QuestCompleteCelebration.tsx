// =============================================
// QuestCompleteCelebration.tsx — V1 quest-complete moment
// WiggleWoo's Word Quest
// =============================================
// Fires once when the player completes all 5 CVC vowel quests.
// Replaces the (parked) BlendingPowerUnlock for v1: instead of
// promoting a next tier, it celebrates mastery of the v1 content
// and points the player toward the Discovery Rooms.
//
// Tier 4 "Grand finale" of the golden celebration kit: the biggest
// burst in the game, the five trophies the kid earned lined up, and
// short, picture-first text a pre-reader can follow.
// =============================================

import ReadAlongText from "./ReadAlongText";
import { useState, useEffect, useMemo } from "react";
import wigglewooHero from "../assets/wiggle_woo_hero_stance.png";
import trophyImg from "../assets/trophy.png";
import { playEvent } from "../audio/SoundEffects";
import { RayBurst, Sparkles, StarConfetti, celebrationMascot } from "./celebration/CelebrationKit";
import "./QuestCompleteCelebration.css";

const TROPHY_COUNT = 5;

interface QuestCompleteCelebrationProps {
  onDismiss: () => void;
}

const QuestCompleteCelebration: React.FC<QuestCompleteCelebrationProps> = ({ onDismiss }) => {
  const [visible, setVisible] = useState(true);
  const mascot = useMemo(() => celebrationMascot(wigglewooHero), []);

  // CVC tier complete VO — fires once on mount alongside the visual celebration.
  useEffect(() => {
    playEvent("v1-quest-complete");
  }, []);

  // Auto-dismiss after a longer beat than the standard unlock cards
  // (4.5s vs 2.5s) so the kid has time to actually read the message.
  // Tap-to-skip still works.
  useEffect(() => {
    const timer = setTimeout(() => {
      setVisible(false);
      setTimeout(onDismiss, 400);
    }, 4500);
    return () => clearTimeout(timer);
  }, [onDismiss]);

  const handleTap = () => {
    setVisible(false);
    setTimeout(onDismiss, 400);
  };

  return (
    <div
      className={`quest-finale ${visible ? "" : "quest-finale--fading"}`}
      onClick={handleTap}
      role="dialog"
      aria-label="Quest Complete"
    >
      <RayBurst strength="full" y="46%" />
      <Sparkles count={20} seed={53} top={4} height={70} />
      <StarConfetti count={56} seed={59} />

      <div className="quest-finale__stack">
        <h2 className="quest-finale__title"><ReadAlongText clip="v1-quest-complete" text="Quest Complete!" /></h2>
        <p className="quest-finale__subtitle">You finished all 5 quests!</p>

        <div className="quest-finale__hero">
          <img src={mascot.src} alt="" className="quest-finale__mascot" draggable={false} />
        </div>

        <div className="quest-finale__trophies" aria-hidden="true">
          {Array.from({ length: TROPHY_COUNT }, (_, i) => (
            <img
              key={i}
              src={trophyImg}
              alt=""
              className="quest-finale__trophy"
              style={{ animationDelay: `${0.5 + i * 0.15}s` }}
              draggable={false}
            />
          ))}
        </div>

        <p className="quest-finale__hint"><ReadAlongText clip="v1-quest-complete" text="Tap an island to explore a Discovery Room!" /></p>
      </div>
    </div>
  );
};

export default QuestCompleteCelebration;
