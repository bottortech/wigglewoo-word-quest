// =============================================
// ReadAlongText.tsx — text whose words light up as they're spoken
// WiggleWoo's Word Quest
// =============================================

import { useEffect, useState } from "react";
import { splitWords, wordIndexAt } from "../audio/readAlong";
import { CLIP_TIMINGS } from "../audio/voTimings";
import { watchClip } from "../audio/SoundEffects";
import "../styles/read-along.css";

/** Renders `text` with one word lit. Inline content only: drop it inside
 *  whatever heading, paragraph or button already holds the text. */
export const HighlightedWords: React.FC<{ text: string; activeIndex: number }> = ({ text, activeIndex }) => {
  const words = splitWords(text);
  return (
    <>
      {words.map((word, i) => (
        <span key={i}>
          <span className={i === activeIndex ? "read-along__word read-along__word--active" : "read-along__word"}>
            {word}
          </span>
          {i < words.length - 1 ? " " : ""}
        </span>
      ))}
    </>
  );
};

/** Follows a short prompt clip (a phrase or event slug). It only listens:
 *  whoever already plays the clip keeps doing so. */
const ReadAlongText: React.FC<{ clip: string; text: string }> = ({ clip, text }) => {
  const [activeIndex, setActiveIndex] = useState(-1);
  useEffect(() => {
    const timings = CLIP_TIMINGS[clip]?.[text];
    if (!timings) return;
    return watchClip(clip, (time) => setActiveIndex(time === null ? -1 : wordIndexAt(timings, time)));
  }, [clip, text]);
  return <HighlightedWords text={text} activeIndex={activeIndex} />;
};

export default ReadAlongText;
