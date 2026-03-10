---
phase: 03-full-ui-ux
plan: 01
subsystem: UI navigation and layout
tags: [tabbar, routing, dark-mode, mobile, layout]
dependency_graph:
  requires: []
  provides: [TabBar component, mobile card layout shell, optional peerId route]
  affects: [SenderPage, ReceiverPage, App routing]
tech_stack:
  added: []
  patterns: [clsx conditional classes, react-router useLocation for active tab detection, vi.hoisted() for mock navigate fn]
key_files:
  created:
    - src/components/shared/TabBar.tsx
    - src/components/shared/TabBar.test.tsx
    - src/pages/SenderPage.test.tsx
  modified:
    - src/App.tsx
    - src/pages/SenderPage.tsx
    - src/pages/ReceiverPage.tsx
    - src/components/sender/QRDisplay.tsx
    - src/components/sender/QRDisplay.test.tsx
    - src/App.test.tsx
decisions:
  - "TabBar uses vi.hoisted() for mockNavigate — vi.mock factory is hoisted before variable declarations"
  - "fireEvent.click used instead of userEvent.setup() in TabBar tests — avoids clipboard Cannot redefine property conflict"
  - "QRDisplay size changed from 300px to 240px — fits 375px with 32px padding (375-32=343>240)"
  - "TabBar hidden during active transfer states — prevents navigation away mid-transfer"
metrics:
  duration_seconds: 241
  completed_date: "2026-03-10"
  tasks_completed: 2
  files_changed: 9
---

# Phase 3 Plan 01: Tab Navigation and Card Layout Summary

**One-liner:** Send/Receive TabBar with react-router navigation, dark card layout shell (950/900/800), and 240px QR for 375px mobile safety.

## What Was Built

### TabBar Component
- `src/components/shared/TabBar.tsx`: Send/Receive toggle using `useLocation` and `useNavigate`. Active tab detects from `location.pathname === '/'`. Uses `role="tablist"` / `role="tab"` with `aria-selected`, `clsx` for conditional `bg-indigo-600` / `text-gray-400` classes, 44px touch targets.
- Shown only in idle/scanner states. Hidden during active transfers to prevent mid-transfer navigation.

### Page Restructuring
- Both pages now use identical layout shell: `min-h-screen bg-gray-950 ... justify-start pt-8 pb-8` with `w-full max-w-sm` inner container.
- App title "Drop" (`text-xl font-bold`) replaces per-page headings.
- Card sections wrapped in `bg-gray-900 rounded-xl p-4` for surface hierarchy.
- Elevated items within cards use `bg-gray-800 rounded-lg p-3`.

### Route and QR Fixes
- `App.tsx`: `/receive/:peerId?` optional param — TabBar "Receive" can navigate to `/receive` without peerId to show scanner.
- `QRDisplay.tsx`: Size reduced from 300px to 240px, wrapped in `w-full flex justify-center` for consistent centering.

## Test Results

- 16 test files, 135 tests — all passing.
- New tests: 8 TabBar tests (aria roles, navigation, active state), 3 SenderPage tests (conditional rendering by state).

## Deviations from Plan

### Auto-fixed Issues

**1. [Rule 1 - Bug] Used vi.hoisted() for mockNavigate in TabBar tests**
- **Found during:** Task 1 GREEN phase
- **Issue:** `Cannot access 'mockNavigate' before initialization` — vi.mock factory is hoisted before variable declarations
- **Fix:** Wrapped `mockNavigate` in `vi.hoisted()` per established project pattern
- **Files modified:** src/components/shared/TabBar.test.tsx

**2. [Rule 1 - Bug] Replaced userEvent.setup() with fireEvent in TabBar click tests**
- **Found during:** Task 1 GREEN phase
- **Issue:** `Cannot redefine property: clipboard` — userEvent.setup() conflicts with jsdom clipboard mock
- **Fix:** Used fireEvent.click() for tab click tests
- **Files modified:** src/components/shared/TabBar.test.tsx

**3. [Rule 1 - Bug] Extra closing div in QRDisplay.tsx after edit**
- **Found during:** Task 2 execution
- **Issue:** Malformed JSX with extra `</div>` caused esbuild transform error
- **Fix:** Removed extraneous closing tag
- **Files modified:** src/components/sender/QRDisplay.tsx

**4. [Rule 1 - Bug] Updated App.test.tsx and QRDisplay.test.tsx to match new structure**
- **Found during:** Task 2 verification
- **Issue:** Pre-existing tests for "Send Files"/"Receive Files" text and size=300 failed after restructuring
- **Fix:** Updated assertions to match new "Drop" title and size=240
- **Files modified:** src/App.test.tsx, src/components/sender/QRDisplay.test.tsx

**5. [Rule 1 - Bug] Fixed SenderPage.test.tsx type errors**
- **Found during:** tsc -b check
- **Issue:** Unused `mockPeerState` variable and missing `acceptTransfer`/`declineTransfer` in mock return
- **Fix:** Removed unused variable, added missing mock properties
- **Files modified:** src/pages/SenderPage.test.tsx

## Pre-existing Issues (Out of Scope)

- `src/components/receiver/ReceiveProgress.test.tsx(1,32): error TS6133: 'vi' is declared but its value is never read`
- `src/setupTests.ts`: `global` name not found — pre-existed before this plan

## Self-Check: PASSED

Files exist:
- src/components/shared/TabBar.tsx: FOUND
- src/components/shared/TabBar.test.tsx: FOUND
- src/pages/SenderPage.test.tsx: FOUND

Commits exist:
- 66ca83c: feat(03-01): create TabBar component with tests and SenderPage test scaffold
- a0efcb1: feat(03-01): restructure pages with TabBar, card layout, dark hierarchy, mobile sizing
