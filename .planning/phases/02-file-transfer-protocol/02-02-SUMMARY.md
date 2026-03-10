---
phase: 02-file-transfer-protocol
plan: 02
subsystem: hooks
tags: [peerjs, react-hooks, file-transfer, backpressure, tdd, useReducer]

# Dependency graph
requires:
  - phase: 02-file-transfer-protocol
    plan: 01
    provides: "TransferState types, transferReducer, fileChunkGenerator, assembleAndDownload"
  - phase: 01-foundation-connection
    provides: "usePeer hook, PeerJS DataConnection lifecycle"
provides:
  - "usePeer extended to expose active DataConnection ref"
  - "useFileTransfer hook orchestrating full send/receive protocol"
  - "Backpressure via bufferedAmountLowThreshold pattern"
  - "Rolling 1-second speed window for MB/s display"
  - "Multi-file sequential transfer with per-file progress reset"
affects: [03-ui-components, 04-polish]

# Tech tracking
tech-stack:
  added: []
  patterns:
    - "acceptResolverRef pattern: resolve a Promise from inside a useEffect data handler to synchronize sender/receiver protocol"
    - "selectedFilesRef pattern: mirror dispatch state into a ref immediately so async callbacks always read current value without stale closures"
    - "connRef.current returned as hook value: DataConnection exposed from usePeer without attaching data listeners inside usePeer"

key-files:
  created:
    - src/hooks/useFileTransfer.ts
    - src/hooks/useFileTransfer.test.ts
  modified:
    - src/hooks/usePeer.ts

key-decisions:
  - "acceptResolverRef stored inside useEffect onData handler — avoids race condition between sendFiles setting up the await and the accept message arriving"
  - "selectedFilesRef updated synchronously in selectFiles (not via useEffect on state) — ensures sendFiles always reads current files even before re-render"
  - "connection.off('data', onData) called in useEffect cleanup — prevents duplicate listeners on React StrictMode double-mount"
  - "waitForBufferDrain only called when dc exists — allows testing without a real RTCDataChannel"

patterns-established:
  - "Ref-based async coordination: use a ref to hold a Promise resolver that is fulfilled by an incoming data event handler"
  - "Sync ref mirror: immediately update a ref alongside dispatch so async callbacks avoid stale state closures"

requirements-completed: [XFER-03, XFER-05, XFER-06, XFER-07, XFER-08]

# Metrics
duration: 12min
completed: 2026-03-10
---

# Phase 2 Plan 02: Transfer Engine Summary

**useFileTransfer hook wiring PeerJS DataConnection with chunker, assembler, and transferReducer — backpressure (1MB/512KB), rolling speed, and multi-file sequential transfer**

## Performance

- **Duration:** ~12 min
- **Started:** 2026-03-10T20:46:00Z
- **Completed:** 2026-03-10T20:49:30Z
- **Tasks:** 2 (Task 1: usePeer extension, Task 2: useFileTransfer TDD)
- **Files modified:** 3

## Accomplishments

- Extended usePeer to expose `connection: DataConnection | null` via a `connRef` — all 13 existing usePeer tests still pass
- Built `useFileTransfer` hook with full sender/receiver protocol, backpressure, speed tracking, and multi-file support
- TDD cycle: 10 failing tests written first, then implementation made them all green
- 23 total tests pass across both hooks

## Task Commits

1. **Task 1: Extend usePeer to expose DataConnection** - `fd6d096` (feat)
2. **Task 2: TDD RED — failing useFileTransfer tests** - `1906c5a` (test)
3. **Task 2: TDD GREEN — implement useFileTransfer** - `3014234` (feat)

## Files Created/Modified

- `src/hooks/usePeer.ts` - Added `connRef`, `connection` in return, cleanup clears ref
- `src/hooks/useFileTransfer.ts` - Full transfer hook: sender, receiver, backpressure, speed, multi-file
- `src/hooks/useFileTransfer.test.ts` - 10 unit tests covering all behavior with mocked DataConnection

## Decisions Made

- **acceptResolverRef** stored inside `onData` handler: When `sendFiles` sends file-meta it awaits a promise whose resolver is stored in `acceptResolverRef.current`. When `onData` receives `{ type: 'accept' }` it calls the resolver. This avoids a race between setting up the await and the accept arriving.
- **selectedFilesRef** updated synchronously inside `selectFiles` (not via useEffect watching state): async `sendFiles` needs to read the current file list after `await`, by which time state from `useReducer` would be stale in the closure.
- **connection.off in cleanup**: Prevents double listener registration on React 19 StrictMode double-mount.

## Deviations from Plan

None — plan executed exactly as written.

## Issues Encountered

- First implementation attempt had `selectedFilesRef` declared after `sendFiles` useCallback (temporal ordering issue in initial draft). Resolved by moving all ref declarations before callbacks. Also simplified the sendFiles from a nested `Promise<void>` wrapper to a direct async function — made the accept-await flow work correctly in tests.

## Next Phase Readiness

- `useFileTransfer(connection)` is ready for UI components (Plan 03) to call
- `usePeer` exposes `connection` so the UI can pass it directly to `useFileTransfer`
- All transfer state (status, progress, perFileProgress, speedMBps, pendingMeta) is available for rendering

---
*Phase: 02-file-transfer-protocol*
*Completed: 2026-03-10*

## Self-Check: PASSED

- src/hooks/useFileTransfer.ts - FOUND
- src/hooks/useFileTransfer.test.ts - FOUND
- .planning/phases/02-file-transfer-protocol/02-02-SUMMARY.md - FOUND
- Commit fd6d096 (feat: usePeer extension) - FOUND
- Commit 1906c5a (test: RED phase) - FOUND
- Commit 3014234 (feat: GREEN phase implementation) - FOUND
