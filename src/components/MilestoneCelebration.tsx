// =============================================
// MilestoneCelebration.tsx — reusable full-screen celebration
// WiggleWoo's Word Quest
// =============================================
// Shared celebration overlay for meaningful milestones (NOT per-answer —
// see CELEBRATION_TIERS in celebrationVariants.ts for how big/long each
// tier is). Picks a random visual variant per mount so the same milestone
// doesn't look identical every time. Auto-dismisses after its tier's
// duration; tapping skips ahead immediately either way.
//
// eventSlug is optional on purpose: screens that already manage their own
// celebration audio timing (Cross-Match, Word-Tac-Toe, Discovery Room fact
// narration) should omit it so this overlay doesn't step on that; App.tsx-
// level uses (Discovery Room unlock, trophy earned) pass one since nothing
// else is playing audio at that exact transition moment.
// =============================================

import { useState, useEffect, useRef } from "react";
import { playEvent, type EventSlug } from "../audio/SoundEffects";
import { CELEBRATION_TIERS, type CelebrationTier } from "../game/celebrationVariants";
import { Sparkles, StarConfetti } from "./celebration/CelebrationKit";
import "../styles/milestone-celebration.css";

interface MilestoneCelebrationProps {
  tier: CelebrationTier;
  onDone: () => void;
  eventSlug?: EventSlug;
}

const lastVariantIndexByTier: Partial<Record<CelebrationTier, number>> = {};

// Randomness lives in this module-level helper (not inline in the
// component body) so it only ever runs once, via useState's lazy
// initializer, rather than during every render pass.
function pickVariantIndex(tier: CelebrationTier, count: number): number {
  if (count <= 1) return 0;
  let idx = Math.floor(Math.random() * count);
  if (idx === lastVariantIndexByTier[tier]) {
    idx = (idx + 1) % count;
  }
  lastVariantIndexByTier[tier] = idx;
  return idx;
}

// Golden celebration kit tiers (see CelebrationKit.tsx):
//   activity / room            -> Tier 2 "Shine" (soft rays)
//   quest-unlock / unlock / trophy -> Tier 3 "Burst" (full rays)
const FULL_RAY_TIERS: ReadonlySet<CelebrationTier> = new Set(["quest-unlock", "unlock", "trophy"]);
// Confetti is capped so the biggest tiers stay smooth on older iPads.
const MAX_CONFETTI = 56;

const MilestoneCelebration: React.FC<MilestoneCelebrationProps> = ({ tier, onDone, eventSlug }) => {
  const config = CELEBRATION_TIERS[tier];
  const [visible, setVisible] = useState(true);
  const [variantIndex] = useState(() => pickVariantIndex(tier, config.variants.length));
  const variant = config.variants[variantIndex];
  const isFull = FULL_RAY_TIERS.has(tier);

  useEffect(() => {
    if (eventSlug) playEvent(eventSlug);
    // Only fire once on mount — a new mount (new milestone) is a new instance.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // Keep the latest onDone in a ref so the auto-dismiss timer (below) fires
  // exactly once at config.durationMs regardless of how many times the host
  // screen re-renders in the meantime (e.g. its own ambient animations).
  const onDoneRef = useRef(onDone);
  useEffect(() => {
    onDoneRef.current = onDone;
  }, [onDone]);

  const handleDismiss = () => {
    setVisible(false);
    setTimeout(() => onDoneRef.current(), 350);
  };

  useEffect(() => {
    const timer = setTimeout(handleDismiss, config.durationMs);
    return () => clearTimeout(timer);
  }, [config.durationMs]);

  // No dimmed backdrop, headline card, or pop-up mascot — the celebration
  // plays *on top of the live screen* as sparkles + confetti only, so the
  // gameplay stays visible. The headline is kept for screen readers only.
  // Timing, sound (eventSlug) and onDone behavior are unchanged, so every
  // caller's progression flow is exactly as before.
  return (
    <div
      className={`milestone-celebration milestone-celebration--${tier} ${visible ? "" : "milestone-celebration--fading"}`}
      onClick={handleDismiss}
      role="status"
      aria-label={variant.headline}
    >
      <Sparkles count={isFull ? 22 : 12} seed={41} />
      <StarConfetti count={Math.min(config.confettiCount, MAX_CONFETTI)} seed={43} />
    </div>
  );
};

export default MilestoneCelebration;
