// =============================================
// CelebrationKit.tsx — shared building blocks for every celebration
// WiggleWoo's Word Quest
// =============================================
// One golden look for every reward moment, scaled by tier (see the
// celebration audit, Dec 2026):
//   Tier 1 Sparkle  — every word (CelebrationOverlay)
//   Tier 2 Shine    — lesson badge, room explored, mini-game finish
//   Tier 3 Burst    — trophy, new quest, new room, new outfit
//   Tier 4 Finale   — all five quests done
// Bigger tiers get more of the same parts (stronger rays, more confetti),
// never a different structure, so kids learn to read the moment.
//
// Everything here animates transform/opacity only (cheap on iPhone) and
// every random value is generated once per mount, never during render.
// =============================================

import { useId, useMemo } from "react";
import { DEFAULT_SKIN_ID, SKIN_REGISTRY, getActiveSkinId } from "../../game/skins";
import "../../styles/celebration-kit.css";

/** Deterministic PRNG so a mount's layout is stable across re-renders. */
function seeded(seed: number) {
  let s = seed % 2147483647;
  if (s <= 0) s += 2147483646;
  return () => (s = (s * 16807) % 2147483647) / 2147483647;
}

// ---------- Gold star (replaces the ⭐ emoji) ----------
export function GoldStar({ className = "", title }: { className?: string; title?: string }) {
  const id = useId().replace(/:/g, "");
  return (
    <svg className={`ck-star ${className}`} viewBox="0 0 24 24" role={title ? "img" : undefined} aria-label={title} aria-hidden={title ? undefined : true}>
      <defs>
        <linearGradient id={`g${id}`} x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor="#fff1a8" />
          <stop offset=".55" stopColor="#ffc93c" />
          <stop offset="1" stopColor="#e09200" />
        </linearGradient>
      </defs>
      <path
        d="M12 1.8l3 6.4 7 .8-5.2 4.8 1.4 6.9L12 17.2 5.8 20.7l1.4-6.9L2 9l7-.8z"
        fill={`url(#g${id})`}
        stroke="#c07a00"
        strokeWidth="1.2"
        strokeLinejoin="round"
      />
    </svg>
  );
}

// ---------- Rotating light rays + soft halo ----------
export type RayStrength = "soft" | "full";
export function RayBurst({ strength = "soft", y = "45%" }: { strength?: RayStrength; y?: string }) {
  return (
    <div className={`ck-rays-wrap ck-rays-wrap--${strength}`} style={{ ["--ck-ray-y" as string]: y }} aria-hidden="true">
      <div className="ck-rays" />
      <div className="ck-halo" />
    </div>
  );
}

// ---------- Twinkling sparkles ----------
export function Sparkles({ count = 12, seed = 7, top = 5, height = 55 }: { count?: number; seed?: number; top?: number; height?: number }) {
  const items = useMemo(() => {
    const r = seeded(seed);
    return Array.from({ length: count }, (_, i) => ({
      id: i,
      left: 6 + r() * 88,
      top: top + r() * height,
      delay: r() * 1.6,
      size: 0.7 + r() * 0.6,
    }));
  }, [count, seed, top, height]);
  return (
    <div className="ck-layer" aria-hidden="true">
      {items.map((s) => (
        <svg
          key={s.id}
          className="ck-spark"
          viewBox="0 0 24 24"
          style={{ left: `${s.left}%`, top: `${s.top}%`, animationDelay: `${s.delay}s`, ["--ck-s" as string]: s.size }}
        >
          <path d="M12 0C13 8 16 11 24 12 16 13 13 16 12 24 11 16 8 13 0 12 8 11 11 8 12 0Z" fill="#fff8d6" />
        </svg>
      ))}
    </div>
  );
}

// ---------- Confetti: stars, ribbons and (optionally) the word's letters ----------
const CONFETTI_COLORS = ["#ffc93c", "#3fb3a6", "#ff8a00", "#f48fb1", "#8bd36b", "#b794f4"];
export function StarConfetti({
  count = 30,
  letters = "",
  seed = 11,
  fading = false,
}: {
  count?: number;
  letters?: string;
  seed?: number;
  fading?: boolean;
}) {
  const pieces = useMemo(() => {
    const r = seeded(seed);
    const chars = letters.replace(/[^a-z]/gi, "");
    return Array.from({ length: count }, (_, i) => {
      const kind = chars && i % 3 === 2 ? "letter" : i % 2 === 0 ? "star" : "ribbon";
      return {
        id: i,
        kind,
        char: chars ? chars[i % chars.length] : "",
        color: CONFETTI_COLORS[i % CONFETTI_COLORS.length],
        left: r() * 100,
        delay: r() * 0.7,
        dur: 1.6 + r() * 1.3,
        spin: 180 + Math.round(r() * 360),
        size: 0.8 + r() * 0.5,
      };
    });
  }, [count, letters, seed]);
  return (
    <div className={`ck-layer ck-confetti ${fading ? "ck-confetti--fading" : ""}`} aria-hidden="true">
      {pieces.map((p) => (
        <div
          key={p.id}
          className={`ck-conf ck-conf--${p.kind}`}
          style={{
            left: `${p.left}%`,
            animationDelay: `${p.delay}s`,
            animationDuration: `${p.dur}s`,
            ["--ck-spin" as string]: `${p.spin}deg`,
            ["--ck-s" as string]: p.size,
            ["--ck-c" as string]: p.color,
          }}
        >
          {p.kind === "star" && <GoldStar />}
          {p.kind === "letter" && p.char}
        </div>
      ))}
    </div>
  );
}

// ---------- Gold medal with a letter (lesson badges) ----------
export function GoldMedal({ label, className = "" }: { label: string; className?: string }) {
  return (
    <div className={`ck-medal-wrap ${className}`} aria-hidden="true">
      <svg className="ck-medal-tails" viewBox="0 0 100 50">
        <path d="M20 0 L5 50 L20 42 L32 50 L44 0Z" fill="#e05a47" />
        <path d="M80 0 L95 50 L80 42 L68 50 L56 0Z" fill="#e05a47" />
        <path d="M20 0 L44 0 L32 50Z" fill="#b8392b" opacity=".5" />
        <path d="M56 0 L80 0 L68 50Z" fill="#b8392b" opacity=".5" />
      </svg>
      <div className="ck-medal">
        <span className="ck-medal__label">{label}</span>
      </div>
    </div>
  );
}

// ---------- Mascot: the Professor in whatever outfit the kid is wearing ----------
/**
 * Returns the active outfit's hero art, or `classicImg` when the kid is in
 * the default outfit (the classic character has dedicated celebrate poses;
 * outfits only have a hero pose).
 */
export function celebrationMascot(classicImg: string): { src: string; isOutfit: boolean } {
  const id = getActiveSkinId();
  if (id && id !== DEFAULT_SKIN_ID) {
    const def = SKIN_REGISTRY.find((s) => s.skinId === id);
    if (def?.heroImgPath) return { src: def.heroImgPath, isOutfit: true };
  }
  return { src: classicImg, isOutfit: false };
}
