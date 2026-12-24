// =============================================
// PrivacyPolicyPanel.tsx — in-app privacy policy (Parent Dashboard only)
// =============================================
// Shown inside the app rather than linked out: the native shell hands
// target="_blank" links to iOS, which can't open the app's own bundled pages,
// and keeping it in-app means it works offline with no link out of a Kids
// Category app. Keep the wording in step with https://wigglewoo.app/privacy.html
// and public/privacy.html.
import React from "react";

interface PrivacyPolicyPanelProps {
  onClose: () => void;
}

const PrivacyPolicyPanel: React.FC<PrivacyPolicyPanelProps> = ({ onClose }) => (
  <div className="privacy-panel-overlay" onClick={onClose}>
    <div
      className="privacy-panel"
      role="dialog"
      aria-modal="true"
      aria-labelledby="privacy-panel-title"
      onClick={(e) => e.stopPropagation()}
    >
      <div className="privacy-panel__header">
        <h2 id="privacy-panel-title" className="privacy-panel__title">Privacy Policy</h2>
        <button type="button" className="privacy-panel__done" onClick={onClose}>
          Done
        </button>
      </div>
      <div className="privacy-panel__body">
        <p className="privacy-panel__meta">Last updated: December 24, 2026</p>
        <p>
          This Privacy Policy explains how Bottor Technologies Inc ("we," "us," or "our") handles
          information in connection with WiggleWoo's Word Quest (the "App"), a phonics and
          early-reading game designed for children ages 4–8.
        </p>
        <p>
          <strong>The short version:</strong> WiggleWoo's Word Quest does not collect or transmit any
          personal information. All progress and settings are saved only on your own device. We don't
          use ads, third-party analytics, or trackers of any kind.
        </p>

        <h3>Information We Collect</h3>
        <p>
          We do not collect any personal information from users of the App, including children. The
          App does not require account creation, sign-in, or any entry of names, email addresses, or
          other identifying information to play. The App does not request access to the camera,
          microphone, location, or contacts.
        </p>

        <h3>How the App Stores Data</h3>
        <p>
          WiggleWoo's Word Quest runs entirely on your device and works without an internet
          connection. Game progress, settings, unlocked content, and the learning progress shown on
          this Parent Dashboard are saved using your device's local storage only. This information:
        </p>
        <ul>
          <li>Never leaves your device or gets sent to us or anyone else</li>
          <li>Is not linked to any identity, account, or profile</li>
          <li>
            Can be cleared at any time by deleting the App. "Reset Learning Data" on this dashboard
            clears the learning progress shown here.
          </li>
        </ul>

        <h3>Advertising and Analytics</h3>
        <p>
          The App contains no advertising, no third-party advertising networks, and no third-party
          analytics or tracking software development kits (SDKs).
        </p>

        <h3>In-App Purchases</h3>
        <p>
          The App is free to download and does not currently offer any in-app purchases. If that
          changes in a future update, this policy will be updated accordingly, and purchases will
          always go through Apple's App Store purchasing system.
        </p>

        <h3>Children's Privacy</h3>
        <p>
          WiggleWoo's Word Quest is designed for young children and built with children's privacy as
          a core requirement. Because the App collects no personal information from any user, there
          is no personal information collected from children. Screens intended for parents and
          caregivers, like this dashboard, are protected by a parental gate.
        </p>

        <h3>Third-Party Services</h3>
        <p>The App does not share information with third parties because it does not collect any information to share.</p>

        <h3>Changes to This Policy</h3>
        <p>
          If we make changes to this Privacy Policy, we will update the "Last updated" date above and
          post the revised policy at wigglewoo.app/privacy.html.
        </p>

        <h3>Contact Us</h3>
        <p>If you have questions about this Privacy Policy, please contact us at support@wigglewoo.app.</p>
      </div>
    </div>
  </div>
);

export default PrivacyPolicyPanel;
