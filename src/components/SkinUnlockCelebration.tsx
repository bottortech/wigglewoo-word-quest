// =============================================
// SkinUnlockCelebration.tsx — Full-screen skin
// unlock reveal with confetti + bounce animation
// WiggleWoo's Word Quest
// =============================================

import ReadAlongText from "./ReadAlongText";
import React, { useState, useEffect } from "react";
import { SKIN_REGISTRY, setActiveSkin } from "../game/skins";
import { playEvent, playCharacterEquipped } from "../audio/SoundEffects";
import defaultHero from "../assets/wiggle_woo_hero_stance.png";
import { RayBurst, Sparkles, StarConfetti } from "./celebration/CelebrationKit";
import "../styles/skin-unlock.css";
import "../styles/wardrobe.css"; // shared equip-celebration styles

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

  // "Try It On!" equips right away (the rest of the game picks it up at
  // once), then plays the same short equip celebration as the wardrobe's
  // "Use This Character!" — bounce + glow + sparkles + chime, with a
  // "Character Equipped!" message in place of the buttons — before closing.
  const [equipping, setEquipping] = useState(false);
  const handleTryItOn = () => {
    if (equipping) return;
    setActiveSkin(skinId);
    playCharacterEquipped();
    setEquipping(true);
    setTimeout(onTryItOn, 1500);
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
        <div className={`skin-unlock__character${equipping ? " wardrobe-carousel__img-wrap--equip" : ""}`}>
          {equipping && (
            <div className="wardrobe-equip-fx" aria-hidden="true">
              <Sparkles count={14} seed={71} top={0} height={90} />
            </div>
          )}
          <img
            src={skinImg}
            alt={skinLabel}
            className={`skin-unlock__character-img${equipping ? " wardrobe-carousel__img--equip" : ""}`}
            draggable={false}
          />
        </div>

        {/* Title */}
        <h1 className="skin-unlock__title"><ReadAlongText clip="discover-skin-unlocked" text="New Outfit Unlocked!" /></h1>

        {/* Skin name */}
        <p className="skin-unlock__skin-name">{skinLabel}</p>

        {/* Buttons */}
        {equipping ? (
          <div className="skin-unlock__buttons">
            <span className="wardrobe-carousel__equipped-msg" role="status">✨ Character Equipped! ✨</span>
          </div>
        ) : showButtons && (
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
