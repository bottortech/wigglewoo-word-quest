// =============================================
// staffTools.ts — features that need an adult running the event
// =============================================
// The hidden demo corners (reset / guided tour) and "Play with a Friend"
// (needs a laptop running tools/event-relay) belong on our own event
// tablets, not in the App Store build: at home the reset corner could wipe a
// child's progress, and Play with a Friend would be a dead end.
//
// Always on for kiosk and event builds. For the full game on our own
// tablets, build with VITE_STAFF_TOOLS=true. Xcode Cloud runs a plain
// `npm run build`, so the App Store app never has them.

import { IS_EVENT_BUILD } from "./eventMode";
import { IS_KIOSK_BUILD } from "./kioskMode";

export const HAS_STAFF_TOOLS =
  IS_EVENT_BUILD || IS_KIOSK_BUILD || import.meta.env.VITE_STAFF_TOOLS === "true";
