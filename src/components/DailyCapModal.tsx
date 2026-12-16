// =============================================
// DailyCapModal.tsx — Daily fact cap reached message
// WiggleWoo's Word Quest
// =============================================

import ReadAlongText from "./ReadAlongText";
import { useEffect } from "react";
import { playDailyCapReachedPhrase } from "../audio/SoundEffects";
import "../styles/choice-modal.css";

interface DailyCapModalProps {
  onClose: () => void;
}

const DailyCapModal: React.FC<DailyCapModalProps> = ({ onClose }) => {
  useEffect(() => {
    playDailyCapReachedPhrase();
  }, []);

  return (
  <div className="choice-modal-backdrop" onClick={onClose}>
    <div className="choice-modal choice-modal--cap" onClick={(e) => e.stopPropagation()}>
      <div className="choice-modal__emoji">🌟</div>
      <h3 className="choice-modal__title"><ReadAlongText clip="daily-cap-reached" text="Great Exploring!" /></h3>
      <p className="choice-modal__cap-msg">
        <ReadAlongText clip="daily-cap-reached" text="You found some facts today!" /><br />
        <ReadAlongText clip="daily-cap-reached" text="Come back tomorrow for more!" />
      </p>
      <button className="choice-modal__close-btn" onClick={onClose}>
        OK!
      </button>
    </div>
  </div>
  );
};

export default DailyCapModal;
