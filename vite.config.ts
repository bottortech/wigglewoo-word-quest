import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'
import { execSync } from 'node:child_process'

// Bake the exact commit that was actually checked out into the bundle at
// build time — this runs on whatever machine runs `npm run build` (Xcode
// Cloud's CI machine included), so it's the one ground-truth way to answer
// "is this fix actually in the build I'm holding?" without trusting that a
// commit was pushed, that CI picked it up, or that TestFlight finished
// processing the right upload. Shown in-app via Learning Insights (For
// Parents) — see src/screens/LearningInsightsScreen.tsx.
function getGitInfo() {
  try {
    const hash = execSync('git rev-parse --short HEAD').toString().trim();
    const date = execSync('git log -1 --format=%cd --date=format:%Y-%m-%d').toString().trim();
    return { hash, date };
  } catch {
    return { hash: 'unknown', date: 'unknown' };
  }
}
const git = getGitInfo();

// https://vite.dev/config/
export default defineConfig({
  plugins: [react()],
  // Target Chrome 80 (below the Chrome 81 WebView on the Galaxy Tab A 8.4
  // 2020 test device) so esbuild transpiles syntax like `??=` that older
  // WebViews can't parse, instead of shipping it as-is.
  build: {
    target: 'chrome80',
  },
  define: {
    __GIT_COMMIT__: JSON.stringify(git.hash),
    __BUILD_DATE__: JSON.stringify(git.date),
  },
})
