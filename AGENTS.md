# Story Time — Project Instructions

Follow the central Bauervision standards in `C:\Bauer\Bauervision-Standards\AGENTS.md` and its referenced documents (`ENGINEERING.md`, `WORKFLOW.md`, `LPI-REPORT.md`, `OPERATOR.md`, `REGISTRY.md`, `applications.json`).

## Local Application Details

- **Application ID**: `story-time`
- **Registered Port Block**: `5800`–`5807` (`dev`: `5801`, `agentTest`: `5802`, Firebase offsets `5803`–`5807` reserved)
- **Package Manager**: `pnpm` (`pnpm@11.10.0`)
- **Required Pre-Push Gate**: `pnpm verify` (ESLint, `tsc --noEmit`, Prettier check, Next.js production build)
- **Persistence**: Local-first (`localStorage` + versioned JSON export/import) via `src/lib/storage.ts`, designed for future Firestore adapter swap.
- **AI Character Check**: Server-only Next.js Route Handler at `src/app/api/character-check/route.ts` using `GEMINI_API_KEY` from ignored `.env.local`. Never expose API keys to browser bundles.
- **UI Conventions**:
  - Full-viewport desktop studio layout (`h-screen overflow-hidden`), zero page-level scrolling.
  - Shared `Modal` component (`src/components/ui/Modal.tsx`) for dialogs; never use native browser alerts/confirms/prompts.
  - Inline two-step `Cancel` / `Confirm` controls (`src/components/ui/InlineConfirm.tsx`) for all destructive actions.
