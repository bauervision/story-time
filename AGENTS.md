# Story Time — Project Instructions

Follow the central Bauervision standards in `C:\Bauer\Bauervision-Standards\AGENTS.md` and its referenced documents (`ENGINEERING.md`, `WORKFLOW.md`, `LPI-REPORT.md`, `OPERATOR.md`, `REGISTRY.md`, `applications.json`).

## Local Application Details

- **Application ID**: `story-time`
- **Registered Port Block**: `5800`–`5807` (`dev`: `5801`, `agentTest`: `5802`, Firebase Emulators: Auth `5803`, Firestore `5804`, Hub `5805`, Logging `5806`, Websocket `5807`)
- **Package Manager**: `pnpm` (`pnpm@11.10.0`)
- **Required Pre-Push Gate**: `pnpm verify` (ESLint, `tsc --noEmit`, Prettier check, Next.js production build)
- **Persistence & Cloud Sync**:
  - Local-first (`localStorage` + versioned JSON export/import) via `src/lib/storage.ts`.
  - Firebase Auth (Google + Email/Password) & Firestore real-time cloud sync with IndexedDB offline persistence (`src/lib/firebase/*`), targeting shared project `prototypes-19dff`.
  - **Namespace Isolation**: All Firestore data lives strictly under `storyTimeUsers/{uid}/stories/{storyId}` and `storyTimeUsers/{uid}/meta/preferences`. **Never** overwrite live `prototypes-19dff` Firestore rules from `firestore.rules` directly — always merge the `storyTimeUsers` rule block into the shared project rules.
- **PWA**:
  - Manifest at `src/app/manifest.ts` (`/manifest.webmanifest`, `Cache-Control: no-cache`), service worker at `public/sw.js` (`Cache-Control: no-store`), icons under `public/icons/`.
  - Service worker caches static shell/icons only and strictly excludes `/api/*` and Firebase Auth/Firestore traffic.
- **AI Character Check**: Server-only Next.js Route Handler at `src/app/api/character-check/route.ts` using `GEMINI_API_KEY` from ignored `.env.local`. Never expose API keys to browser bundles.
- **UI Conventions**:
  - Full-viewport desktop studio layout (`h-[100dvh] overflow-hidden`), zero page-level desktop scrolling; mobile-first responsive shell with bottom navigation bar, Outline/Diagram toggle, and full-screen Node Writer sheet.
  - Shared `Modal` component (`src/components/ui/Modal.tsx`) for dialogs; never use native browser alerts/confirms/prompts.
  - Inline two-step `Cancel` / `Confirm` controls (`src/components/ui/InlineConfirm.tsx`) for all destructive actions.
