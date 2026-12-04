// =============================================
// GlassDisplayCase.tsx — Glass Museum Display Case
// Wigglewoo CVC Quest
// =============================================
// Premium museum-style glass case for trophy display.
// Used in TrophyRoom. Does NOT replace the QuestMap TrophyShowcase.
// =============================================

import React from "react";
import trophyImg from "../assets/trophy.png";
import silhouetteImg from "../assets/silhouette-trophy.png";
import type { PatternType, TrophyTier } from "../game/types";
import "../styles/trophy-showcase.css";

// Pattern type to champion label (user-facing tier names)
const CHAMPION_LABELS: Record<PatternType, string> = {
  cvc: "Sound Builders",
  cvcc: "Blending Power",
  "magic-e": "Magic E",
  cvvc: "Vowel Teams",
  advanced: "Advanced Reading",
};

interface GlassDisplayCaseProps {
  /** Trophy tier — "none" = no trophies yet, "half" = first of two won, "full" = both won */
  tier: TrophyTier;
  patternType: PatternType;
  size?: "small" | "medium" | "large";
  className?: string;
}

const GlassDisplayCase: React.FC<GlassDisplayCaseProps> = ({
  tier,
  patternType,
  size = "medium",
  className = "",
}) => {
  const label = CHAMPION_LABELS[patternType] || "CVC";

  return (
    <div className={`glass-display glass-display--${size} glass-display--tier-${tier} ${className}`}>
      <div className="glass-display__spotlight" />
      <div className="glass-display__case">
        <div className="glass-display__reflection glass-display__reflection--left" />
        <div className="glass-display__reflection glass-display__reflection--right" />
        <div className="glass-display__trophy-wrap">
          {/* Two trophies per quest: one won after word 8 (tier "half"),
              the second after word 16 (tier "full"). Empty slots show the
              silhouette so kids can see there's another one to win. */}
          <div className="glass-display__pair">
            {[0, 1].map((slot) => {
              const earned = tier === "full" || (tier === "half" && slot === 0);
              return (
                <img
                  key={slot}
                  src={earned ? trophyImg : silhouetteImg}
                  alt={earned ? "Earned trophy" : "Trophy to win"}
                  className={`glass-display__pair-img glass-display__pair-img--${slot === 0 ? "left" : "right"} ${
                    earned ? "glass-display__pair-img--earned" : "glass-display__pair-img--empty"
                  }`}
                  draggable={false}
                />
              );
            })}
          </div>
        </div>
        <div className="glass-display__inner-glow" />
      </div>
      <div className="glass-display__base">
        <div className="glass-display__base-top" />
        <div className="glass-display__badge">
          <span className="glass-display__badge-text">{label} Quest</span>
          <span className="glass-display__badge-subtitle">Champion</span>
        </div>
        <div className="glass-display__base-bottom" />
      </div>
    </div>
  );
};

export default GlassDisplayCase;
