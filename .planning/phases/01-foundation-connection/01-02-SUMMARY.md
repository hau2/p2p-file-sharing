---
phase: 01-foundation-connection
plan: 02
subsystem: connection
tags: [peerjs, state-machine, react-hooks, tdd, tailwindcss, vitest, webrtc]

# Dependency graph
requires:
  - "src/types/transfer.ts — ConnectionState and ConnectionAction discriminated unions"
  - "src/lib/peer.ts — PEER_CONFIG and buildShareUrl"
  - "Vitest jsdom test infrastructure from Plan 01"
provides:
  - "connectionReducer pure function for all ConnectionState transitions"
  - "usePeer hook managing PeerJS Peer lifecycle, events, and 5-minute expiration"
  - "ConnectionStatus component rendering correct text/indicator for all 5 states"
  - "ErrorBanner component with conditional retry button"
affects:
  - 01-03
  - 02-qr-connection
  - 02-file-transfer

# Tech tracking
tech-stack:
  added: []
  patterns:
    - "TDD red-green cycle: failing tests committed first, then implementation"
    - "vi.hoisted() for mock classes that must be available at vi.mock() hoist time"
    - "useRef flag (shouldCreatePeer) to distinguish initial mount from retry — avoids effect dependency on state"
    - "Separate useEffect for expiration timer watching state.status — keeps PeerJS lifecycle and timer concerns isolated"

key-files:
  created:
    - "src/store/connectionReducer.ts — pure reducer for ConnectionState transitions"
    - "src/hooks/usePeer.ts — PeerJS lifecycle hook with retry and 5-min expiration"
    - "src/components/shared/ConnectionStatus.tsx — status indicator for all 5 connection states"
    - "src/components/shared/ErrorBanner.tsx — error message with conditional retry button"
    - "src/store/connectionReducer.test.ts — 19 tests covering all state transitions"
    - "src/hooks/usePeer.test.ts — 13 tests covering hook lifecycle with mocked PeerJS"
    - "src/lib/peer.test.ts — 3 tests for buildShareUrl"
  modified: []

key-decisions:
  - "Used vi.hoisted() for MockPeer and MockDataConnection class definitions — vi.mock() factory is hoisted to top of file before class declarations, so classes defined outside vi.hoisted() are inaccessible at hoist time"
  - "shouldCreatePeer useRef flag pattern for retry — avoids adding 'state' to the Peer creation effect dependencies which would recreate Peer on every state change"
  - "Separate useEffect for 5-min expiration timer watching state.status — cleaner separation of PeerJS lifecycle from timer concerns"

# Metrics
duration: 3min
completed: 2026-03-10
---

# Phase 1 Plan 02: Connection State Machine Summary

**Pure connectionReducer state machine, usePeer hook with full PeerJS lifecycle management, and ConnectionStatus/ErrorBanner presentational components — all with passing TDD tests**

## Performance

- **Duration:** 3 min
- **Started:** 2026-03-10T12:54:34Z
- **Completed:** 2026-03-10T12:57:22Z
- **Tasks:** 2
- **Files created:** 7

## Accomplishments

- connectionReducer implements all 5 state transitions (idle, awaiting_peer, connected, expired, error) as a pure function
- usePeer hook creates/destroys PeerJS Peer instances, handles all PeerJS events, implements 5-minute expiration, and supports retry() for fresh Peer creation
- ConnectionStatus component renders correct text and colored dot indicator for all 5 connection states
- ErrorBanner renders error message in red-tinted container with conditional "Try Again" button (44px touch target)
- 32 tests passing (19 reducer + 13 hook + 3 buildShareUrl)
- TypeScript compiles cleanly across entire project

## Task Commits

Each task was committed atomically:

1. **Task 1 (RED): failing tests for connectionReducer, usePeer, buildShareUrl** - `6f4df36` (test)
2. **Task 1 (GREEN): implement connectionReducer and usePeer hook** - `05ccb4a` (feat)
3. **Task 2: ConnectionStatus and ErrorBanner UI components** - `31810f4` (feat)

## Files Created

- `src/store/connectionReducer.ts` — pure reducer for ConnectionState transitions (default: return state for unknown actions)
- `src/hooks/usePeer.ts` — PeerJS Peer lifecycle hook with open/connection/error/disconnected events, 5-min expiry, retry()
- `src/components/shared/ConnectionStatus.tsx` — status dot + text for idle/awaiting_peer/connected/expired/error
- `src/components/shared/ErrorBanner.tsx` — red error container, conditional retry button with min 44px touch target
- `src/store/connectionReducer.test.ts` — 19 tests: all state transitions and unknown action guard
- `src/hooks/usePeer.test.ts` — 13 tests: hook lifecycle with mocked PeerJS using vi.hoisted()
- `src/lib/peer.test.ts` — 3 tests: buildShareUrl URL construction

## Decisions Made

- Used `vi.hoisted()` for mock class definitions — Vitest hoists `vi.mock()` factory to top of file before class declarations execute; classes must be defined inside `vi.hoisted()` to be accessible at hoist time
- Used `shouldCreatePeer` ref flag for retry pattern — setting flag true before RESET dispatch causes the Peer creation effect to re-run on next render without needing `state` as a dependency (which would trigger re-creation on every state change)
- Separate `useEffect` for 5-minute expiration timer watching `state.status` — keeps PeerJS creation lifecycle clean and timer logic isolated

## Deviations from Plan

### Auto-fixed Issues

**1. [Rule 1 - Bug] Fixed vi.mock hoisting issue in usePeer.test.ts**
- **Found during:** Task 1 RED phase, first test run
- **Issue:** `vi.mock('peerjs', () => ({ Peer: MockPeer }))` — `vi.mock` factories are hoisted by Vitest to the top of the file before `MockPeer` class is defined, causing "Cannot access 'MockPeer' before initialization" ReferenceError
- **Fix:** Wrapped `MockPeer` and `MockDataConnection` class definitions in `vi.hoisted()` so they are available when the hoisted mock factory runs
- **Files modified:** `src/hooks/usePeer.test.ts`
- **Verification:** All 13 usePeer tests pass

**2. [Rule 1 - Bug] Fixed peer.test.ts URL assertion to use dynamic origin**
- **Found during:** Task 1 RED phase verification
- **Issue:** Test asserted `http://localhost/#/receive/abc123` but jsdom uses port 3000 (origin is `http://localhost:3000`), causing assertion to fail with wrong port
- **Fix:** Changed assertion to use `${window.location.origin}/#/receive/abc123` which works regardless of jsdom's configured port
- **Files modified:** `src/lib/peer.test.ts`
- **Verification:** All 3 peer.test.ts tests pass

---

**Total deviations:** 2 auto-fixed (both Rule 1 - Bug, found during TDD RED phase)
**Impact on plan:** No scope creep. Both fixes were in test files, correcting test assumptions about the jsdom environment and Vitest internals.

## Next Phase Readiness

- connectionReducer and usePeer are ready for Plan 03 to wire into SenderPage and ReceiverPage
- ConnectionStatus and ErrorBanner are ready for direct import into page components
- All types flow correctly from src/types/transfer.ts through the hook and components
- No blockers — Phase 1 Plan 03 can proceed immediately

## Self-Check: PASSED
