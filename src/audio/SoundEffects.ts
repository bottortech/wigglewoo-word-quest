// =============================================
// SoundEffects.ts — Letter, word & phrase audio manager
// WiggleWoo's Word Quest
// =============================================
// Plays voice-over audio on game events. Files are
// served as static assets from /assets/audio/ and
// loaded lazily via HTMLAudioElement (no preloading).
// One HTMLAudioElement per channel so rapid taps
// interrupt instantly instead of stacking.
// =============================================

const AUDIO_BASE = "/assets/audio";

// ---- Phrase URL pools ----
const phraseUrl = (slug: string) => `${AUDIO_BASE}/phrases/${slug}.m4a`;

const SUCCESS_PHRASES = [
  phraseUrl("great-job"),
  phraseUrl("amazing"),
  phraseUrl("fantastic"),
  phraseUrl("nice-work"),
  phraseUrl("high-five"),
  phraseUrl("thats-the-right-word"),
  phraseUrl("hooray"),
  phraseUrl("you-did-it"),
  phraseUrl("way-to-go"),
  phraseUrl("youre-a-reading-scientist"),
  phraseUrl("youre-a-word-star"),
  phraseUrl("you-nailed-it"),
];

const ENCOURAGEMENT_PHRASES = [
  phraseUrl("keep-going"),
  phraseUrl("lets-build-a-word"),
];

const PROMPT_PHRASES = [
  phraseUrl("drag-a-letter"),
  phraseUrl("lets-build-a-word"),
];

const TAP_CARD_PHRASES = [phraseUrl("tap-a-card")];

const PROGRESSION_PHRASES = [
  phraseUrl("ready-for-the-next-word"),
  phraseUrl("lets-level-up"),
  phraseUrl("lets-try-another-one"),
];

const MATCH_PHRASES = [phraseUrl("its-a-match")];
const EXPLORE_PHRASES = [phraseUrl("lets-explore")];
const RETRY_PHRASES = [phraseUrl("try-it-again")];
const NEW_CHALLENGE_PHRASE = phraseUrl("time-for-a-new-challenge");

// Round 5 silent-spot pickup — one clip each, no pool needed.
const ONBOARDING_TAP_C_PHRASE = phraseUrl("onboarding-tap-c");
const ONBOARDING_TAP_A_PHRASE = phraseUrl("onboarding-tap-a");
const ONBOARDING_TAP_T_PHRASE = phraseUrl("onboarding-tap-t");
const WTT_CHOOSE_PIECE_PHRASE = phraseUrl("wtt-choose-piece");
const DAILY_CAP_REACHED_PHRASE = phraseUrl("daily-cap-reached");
const TRACE_THE_LETTER_PHRASE = phraseUrl("trace-the-letter");
const WARDROBE_INTRO_PHRASE = phraseUrl("wardrobe-intro");
const WARDROBE_LOCKED_PHRASE = phraseUrl("wardrobe-locked");

// ---- Channels: one Audio element per channel for instant interrupt ----
let letterAudio: HTMLAudioElement | null = null;
let phraseAudio: HTMLAudioElement | null = null;
let wordAudio: HTMLAudioElement | null = null;
let eventAudio: HTMLAudioElement | null = null;

type Channel = "letter" | "phrase" | "word" | "event";

function getChannel(which: Channel): HTMLAudioElement {
  switch (which) {
    case "letter":
      if (!letterAudio) letterAudio = new Audio();
      return letterAudio;
    case "phrase":
      if (!phraseAudio) phraseAudio = new Audio();
      return phraseAudio;
    case "word":
      if (!wordAudio) wordAudio = new Audio();
      return wordAudio;
    case "event":
      if (!eventAudio) eventAudio = new Audio();
      return eventAudio;
  }
}

function play(channel: Channel, src: string, volume: number): void {
  if (!src) return;
  const audio = getChannel(channel);
  audio.pause();
  audio.currentTime = 0;
  audio.src = src;
  audio.volume = volume;
  audio.play().catch(() => {});
  const slug = clipSlug(src);
  channelClip.set(channel, slug);
  clipListeners.forEach((listener) => listener(slug, audio));
}

// ---- Read-along support: lets on-screen text follow the clip being spoken ----

const channelClip = new Map<Channel, string>();
const clipListeners = new Set<(slug: string, audio: HTMLAudioElement) => void>();

/** "/assets/audio/events/onboard-intro.m4a" -> "onboard-intro" */
function clipSlug(src: string): string {
  return (src.split("/").pop() ?? "").replace(/\.[a-z0-9]+$/i, "");
}

/**
 * Reports playback position (seconds) whenever the clip `slug` is playing on
 * the phrase or event channel, and null when it stops. Also picks up a clip
 * that was already playing. Returns an unsubscribe function.
 */
export function watchClip(slug: string, onTime: (seconds: number | null) => void): () => void {
  let frame = 0;
  const follow = (audio: HTMLAudioElement) => {
    cancelAnimationFrame(frame);
    const src = audio.src;
    let started = false;
    const tick = () => {
      // Paused before it has started just means play() is still loading;
      // paused afterwards means it was stopped.
      if (audio.src !== src || audio.ended || audio.error || (started && audio.paused)) {
        onTime(null);
        return;
      }
      if (!audio.paused) {
        started = true;
        onTime(audio.currentTime);
      }
      frame = requestAnimationFrame(tick);
    };
    tick();
  };
  const listener = (started: string, audio: HTMLAudioElement) => {
    if (started === slug) follow(audio);
  };
  clipListeners.add(listener);
  for (const channel of ["phrase", "event"] as const) {
    const audio = channel === "phrase" ? phraseAudio : eventAudio;
    if (audio && !audio.paused && !audio.ended && channelClip.get(channel) === slug) follow(audio);
  }
  return () => {
    clipListeners.delete(listener);
    cancelAnimationFrame(frame);
  };
}

let lastPhraseSrc = "";

function pickPhrase(pool: string[]): string {
  if (!pool.length) return "";
  if (pool.length === 1) return pool[0];
  let choice: string;
  do {
    choice = pool[Math.floor(Math.random() * pool.length)];
  } while (choice === lastPhraseSrc);
  lastPhraseSrc = choice;
  return choice;
}

// =============================================
// Public API
// =============================================

// Letters that have a recording in the new "Alphabet Phonemes A-Z" folder.
// Everything else falls back to the original "new phonetics" recordings.
// Add "c" here once the VO artist delivers that file.
const NEW_PHONEME_SET = new Set("abdefghijklmnopqrstuvwxyz".split(""));

export function playLetterSound(letter: string): void {
  const key = letter.toLowerCase();
  if (!/^[a-z]$/.test(key)) return;
  const audio = getChannel("letter");
  audio.pause();
  audio.currentTime = 0;
  audio.src = NEW_PHONEME_SET.has(key)
    ? `${AUDIO_BASE}/Alphabet%20Phonemes%20A-Z/Phoneme%20-%20${key.toUpperCase()}_1.wav`
    : `${AUDIO_BASE}/new%20phonetics/${key.toUpperCase()}%20Phoneme_1.wav`;
  audio.volume = 0.3;
  audio.playbackRate = document.documentElement.classList.contains("slow-phoneme") ? 0.7 : 1.0;
  audio.play().catch(() => {});
}

/** Pronounce a full word. Silent fallback if the VO file is missing. */
export function playWordSound(word: string): void {
  const key = word.toLowerCase().trim();
  if (!key) return;
  play("word", `${AUDIO_BASE}/words/${key}.m4a`, 0.5);
}

export function playSuccessPhrase(): void {
  play("phrase", pickPhrase(SUCCESS_PHRASES), 0.35);
}

export function playEncouragementPhrase(): void {
  play("phrase", pickPhrase(ENCOURAGEMENT_PHRASES), 0.35);
}

export function playPromptPhrase(): void {
  play("phrase", pickPhrase(PROMPT_PHRASES), 0.35);
}

export function playProgressionPhrase(): void {
  play("phrase", pickPhrase(PROGRESSION_PHRASES), 0.35);
}

/** "Tap a card" — trophy room entry cue */
export function playTapCardPhrase(): void {
  play("phrase", pickPhrase(TAP_CARD_PHRASES), 0.35);
}

export function playMatchPhrase(): void {
  play("phrase", pickPhrase(MATCH_PHRASES), 0.35);
}

export function playExplorePhrase(): void {
  play("phrase", pickPhrase(EXPLORE_PHRASES), 0.35);
}

export function playRetryPhrase(): void {
  play("phrase", pickPhrase(RETRY_PHRASES), 0.35);
}

export function playNewChallengePhrase(): void {
  play("phrase", NEW_CHALLENGE_PHRASE, 0.35);
}

/** "Let's make CAT! Tap the C potion." — onboarding tutorial, step 1 */
export function playOnboardingTapCPhrase(): void {
  play("phrase", ONBOARDING_TAP_C_PHRASE, 0.35);
}

/** "Now tap the A potion." — onboarding tutorial, step 2 */
export function playOnboardingTapAPhrase(): void {
  play("phrase", ONBOARDING_TAP_A_PHRASE, 0.35);
}

/** "Last one — tap the T potion!" — onboarding tutorial, step 3 */
export function playOnboardingTapTPhrase(): void {
  play("phrase", ONBOARDING_TAP_T_PHRASE, 0.35);
}

/** "Choose your piece!" — Word-Tac-Toe's piece-select screen */
export function playWttChoosePiecePhrase(): void {
  play("phrase", WTT_CHOOSE_PIECE_PHRASE, 0.35);
}

/** Daily Discovery Room fact cap reached */
export function playDailyCapReachedPhrase(): void {
  play("phrase", DAILY_CAP_REACHED_PHRASE, 0.35);
}

/** "Trace the letter with your finger!" — first-visit trace overlay */
export function playTraceTheLetterPhrase(): void {
  play("phrase", TRACE_THE_LETTER_PHRASE, 0.35);
}

/** "Pick your favorite WiggleWoo look!" — Wardrobe opens */
export function playWardrobeIntroPhrase(): void {
  play("phrase", WARDROBE_INTRO_PHRASE, 0.35);
}

/** "Finish the Discovery Room to unlock this WiggleWoo!" — locked skin browsed */
export function playWardrobeLockedPhrase(): void {
  play("phrase", WARDROBE_LOCKED_PHRASE, 0.35);
}

// ---- Character equipped: sparkle chime + "Hooray!" ----
let chimeCtx: AudioContext | null = null;

/** Short rising three-note sparkle, synthesized (no audio file needed).
 *  Must be called from a tap handler so iOS lets the AudioContext start. */
function playSparkleChime(): void {
  try {
    const Ctx = window.AudioContext ?? (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
    if (!Ctx) return;
    chimeCtx ??= new Ctx();
    const ctx = chimeCtx;
    if (ctx.state === "suspended") void ctx.resume();
    const t0 = ctx.currentTime + 0.02;
    [1046.5, 1318.5, 1568.0, 2093.0].forEach((freq, i) => {
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = "triangle";
      osc.frequency.value = freq;
      const start = t0 + i * 0.09;
      gain.gain.setValueAtTime(0.0001, start);
      gain.gain.exponentialRampToValueAtTime(0.09, start + 0.015);
      gain.gain.exponentialRampToValueAtTime(0.0001, start + 0.45);
      osc.connect(gain).connect(ctx.destination);
      osc.start(start);
      osc.stop(start + 0.5);
    });
  } catch {
    // Audio is a nicety here — never let it break equipping.
  }
}

/** Celebration sound for "Use This Character!" — chime, then "Hooray!". */
export function playCharacterEquipped(): void {
  playSparkleChime();
  play("phrase", phraseUrl("hooray"), 0.35);
}

// =============================================
// Event VOs — specific moment narrations
// Slugs map 1:1 to files in /assets/audio/events/
// =============================================

export type EventSlug =
  // Celebrate
  | "celebrate-perfect" | "celebrate-assisted"
  | "celebrate-quest-complete" | "celebrate-word-power"
  // Milestone celebration (MilestoneCelebration.tsx) — trophy earned / new
  // Discovery Room unlocked / next vowel quest unlocked. Not played for the
  // "activity"/"room" tiers, which are embedded inside screens that already
  // manage their own audio.
  | "celebrate-milestone-trophy" | "celebrate-milestone-unlock"
  | "celebrate-milestone-trophy-half" // halfway (phase 1, after word 8) trophy — its own line, not the full-trophy one
  | "celebrate-milestone-quest-unlock"
  // Wrong / feedback
  | "wrong-gentle" | "wrong-almost" | "wrong-hint"
  // Placement test
  | "placement-intro" | "placement-prompt"
  | "placement-reassure" | "placement-complete" | "placement-skip"
  // Onboarding
  | "onboard-intro" | "onboard-tap-gear" | "onboard-first-complete"
  // Trophy room
  | "trophy-flying" | "trophy-all-matched" | "trophy-return"
  | "trophy-phase2-intro"          // NEW — phase 2 entry ("One more challenge — let's earn the full trophy!")
  // Decode (Challenge Mode)
  | "decode-unlock" | "decode-complete"
  // Discovery rooms
  | "discover-welcome" | "discover-fact-reaction"
  | "discover-skin-unlocked" | "discover-complete"
  | "discover-exit-bridge"         // plays as the room fades out ("Nice exploring! Let's keep going.")
  | "welcome-intro"                // first-ever discovery room visit ("Welcome to the Discovery Room!")
  | "welcome-volcano" | "welcome-castle" | "welcome-coastal"
  | "welcome-geartown" | "welcome-greenhouse" // per-room thematic welcome (replaces generic discover-welcome)
  | "tap-to-listen"                // first-discovery hotspot interaction hint
  // Mini-games
  | "mini-vowel-builder" | "mini-word-sort"
  | "mini-correct" | "mini-complete"
  // Cross-match (Quick Review) — drag-line word→picture mini-game
  | "cross-match-intro"            // "Drag the word to its picture!"
  | "cross-match-complete"         // "Great matching!"
  // Word-Tac-Toe mini-game
  | "word-tac-toe-intro"           // "Let's play Word Tac Toe!"
  | "word-tac-toe-win"             // child gets three in a row
  | "word-tac-toe-lose"            // WiggleWoo (CPU) gets three in a row — gentle, no penalty tone
  | "word-tac-toe-tie"             // board fills with no winner
  // Quest completion
  | "v1-quest-complete";           // CVC tier (all 5 vowel quests) complete

const ADDITIONAL_LINES = new Set<EventSlug>([
  "cross-match-complete", "cross-match-intro",
  "discover-exit-bridge", "tap-to-listen",
  "trophy-phase2-intro", "v1-quest-complete",
  "welcome-castle", "welcome-coastal", "welcome-geartown",
  "welcome-greenhouse", "welcome-intro", "welcome-volcano",
  "word-tac-toe-intro", "word-tac-toe-win", "word-tac-toe-lose", "word-tac-toe-tie",
]);

/**
 * Lines that are scripted but not recorded yet (VO pickup 2026-09). Until
 * the real file lands, play an existing phrase that fits instead of
 * silence. The real recording is always tried first, so dropping the file
 * into the folder is all it takes to switch over.
 */
const EVENT_FALLBACK_PHRASE: Partial<Record<EventSlug, string>> = {
  "celebrate-milestone-trophy": "amazing",
  "celebrate-milestone-trophy-half": "amazing",
  "celebrate-milestone-unlock": "lets-explore",
  "celebrate-milestone-quest-unlock": "time-for-a-new-challenge",
  "word-tac-toe-win": "you-did-it",
  "word-tac-toe-lose": "try-it-again",
  "word-tac-toe-tie": "great-job",
};

export function playEvent(slug: EventSlug): void {
  const src = ADDITIONAL_LINES.has(slug)
    ? `${AUDIO_BASE}/WiggleWooAdditionalLines/${slug}.wav`
    : `${AUDIO_BASE}/events/${slug}.m4a`;
  play("event", src, 0.4);
  const fallback = EVENT_FALLBACK_PHRASE[slug];
  if (fallback && eventAudio) {
    const audio = eventAudio;
    const file = src.split("/").pop() ?? "";
    const cleanup = () => {
      audio.removeEventListener("error", onError);
      audio.removeEventListener("canplay", cleanup);
    };
    const onError = () => {
      cleanup();
      // Only if this event's file is still the one loaded (nothing newer played).
      if (decodeURIComponent(audio.src).endsWith(file)) play("event", phraseUrl(fallback), 0.4);
    };
    audio.addEventListener("error", onError);
    audio.addEventListener("canplay", cleanup);
  }
}

const ROOM_WELCOME_SLUG: Record<string, EventSlug> = {
  "valcano": "welcome-volcano",
  "castle-island": "welcome-castle",
  "small-coastal-village": "welcome-coastal",
  "industrial-tech-city": "welcome-geartown",
  "glass-dome": "welcome-greenhouse",
};

/**
 * Plays the per-room welcome VO. Falls back to the generic discover-welcome
 * line if the environment id isn't in the room map.
 */
export function playRoomWelcome(envId: string): void {
  playEvent(ROOM_WELCOME_SLUG[envId] ?? "discover-welcome");
}

export function stopAllSfx(): void {
  if (letterAudio) { letterAudio.pause(); letterAudio.currentTime = 0; }
  if (phraseAudio) { phraseAudio.pause(); phraseAudio.currentTime = 0; }
  if (wordAudio)   { wordAudio.pause();   wordAudio.currentTime = 0; }
  if (eventAudio)  { eventAudio.pause();  eventAudio.currentTime = 0; }
}

/**
 * Resolves when the letter channel finishes playing (or immediately
 * if idle). Use this before playing a word/phrase so the final
 * phoneme isn't cut off by the next VO.
 */
export function waitForLetterDone(): Promise<void> {
  return waitForChannelDone(letterAudio, 1500);
}

/**
 * Resolves when the word channel finishes playing (or immediately if
 * idle). Use this before playing an event/phrase so the word VO doesn't
 * overlap the celebration ("cat" + "great job!" sounded layered).
 */
export function waitForWordDone(): Promise<void> {
  return waitForChannelDone(wordAudio, 2500);
}

/** Resolves when the event channel finishes (or immediately if idle). */
export function waitForEventDone(): Promise<void> {
  return waitForChannelDone(eventAudio, 5000);
}

function waitForChannelDone(audio: HTMLAudioElement | null, fallbackMs: number): Promise<void> {
  if (!audio || audio.paused || audio.ended || !audio.src) {
    return Promise.resolve();
  }
  return new Promise<void>((resolve) => {
    let settled = false;
    const done = () => {
      if (settled) return;
      settled = true;
      audio.removeEventListener("ended", done);
      audio.removeEventListener("pause", done);
      resolve();
    };
    audio.addEventListener("ended", done, { once: true });
    audio.addEventListener("pause", done, { once: true });
    setTimeout(done, fallbackMs);
  });
}
