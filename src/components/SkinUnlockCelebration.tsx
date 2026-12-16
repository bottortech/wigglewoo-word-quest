// =============================================
// SkinUnlockCelebration.tsx — Full-screen skin
// unlock reveal with confetti + bounce animation
// WiggleWoo's Word Quest
// =============================================

import ReadAlongText from "./ReadAlongText";
import React, { useState, useEffect } from "react";
import { SKIN_REGISTRY, setActiveSkin } from "../game/skins";
import { playEvent } from "../audio/SoundEffects";
import defaultHero from "../assets/wiggle_woo_hero_stance.png";
import { RayBurst, Sparkles, StarConfetti } from "./celebration/CelebrationKit";
import "../styles/skin-unlock.css";

interface SkinUnlockCelebrationProps {
  skinId: string;
  onTryItOn: () => void;
  onSaveLater: () => void;
}

const SkinUnlockCelebration: React.FC<SkinUnlockCelebrationProps> = ({
  skinId,
  onTryItOn,
  onSaveLater,
}) => {
  const [showButtons, setShowButtons] = useState(false);
  const [showConfetti, setShowConfetti] = useState(true);

  const skin = SKIN_REGISTRY.find((s) => s.skinId === skinId);
  const skinImg = skin?.heroImgPath ?? defaultHero;
  const skinLabel = skin?.label ?? "New Outfit";

  useEffect(() => {
    playEvent("discover-skin-unlocked");
    const btnTimer = setTimeout(() => setShowButtons(true), 1200);
    const confettiTimer = setTimeout(() => setShowConfetti(false), 3000);
    return () => {
      clearTimeout(btnTimer);
      clearTimeout(confettiTimer);
    };
  }, []);

  const handleTryItOn = () => {
    setActiveSkin(skinId);
    onTryItOn();
  };

  return (
    <div className="skin-unlock">
      {/* Tier 3 "Burst" from the shared golden celebration kit */}
      <RayBurst strength="full" y="40%" />
      <Sparkles count={16} seed={61} />
      <StarConfetti count={44} seed={67} fading={!showConfetti} />

      {/* Centered content stack */}
      <div className="skin-unlock__stack">
        {/* Character */}
        <div className="skin-unlock__character">
          <img
            src={skinImg}
            alt={skinLabel}
            className="skin-unlock__character-img"
            draggable={false}
          />
        </div>

        {/* Title */}
        <h1 className="skin-unlock__title"><ReadAlongText clip="discover-skin-unlocked" text="New Outfit Unlocked!" /></h1>

        {/* Skin name */}
        <p className="skin-unlock__skin-name">{skinLabel}</p>

        {/* Buttons */}
        {showButtons && (
          <div className="skin-unlock__buttons">
            <button className="skin-unlock__btn skin-unlock__btn--primary" onClick={handleTryItOn}>
              Try It On!
            </button>
            <button className="skin-unlock__btn skin-unlock__btn--secondary" onClick={onSaveLater}>
              Save for Later
            </button>
          </div>
        )}
      </div>
    </div>
  );
};

export default SkinUnlockCelebration;
