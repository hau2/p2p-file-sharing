---
phase: 01-foundation-connection
plan: 03
subsystem: ui
tags: [react, qrcode, qr-scanner, peerjs, tdd, tailwindcss, vitest, react-router]

# Dependency graph
requires:
  - "src/hooks/usePeer.ts — usePeer hook from Plan 02"
  - "src/components/shared/ConnectionStatus.tsx — status component from Plan 02"
  - "src/components/shared/ErrorBanner.tsx — error component from Plan 02"
  - "src/lib/peer.ts — buildShareUrl utility from Plan 01"
  - "src/types/transfer.ts — ConnectionState from Plan 01"
provides:
  - "QRDisplay component rendering 300px SVG QR code with copy-link button"
  - "QRScanner component using @yudiel/react-qr-scanner with HTTPS guard"
  - "SenderPage wiring usePeer('sender') to QRDisplay and ConnectionStatus for all 5 states"
  - "ReceiverPage wiring usePeer('receiver', peerId) from URL params and QRScanner fallback"
  - "Complete end-to-end Phase 1 connection flow verified on real device"
affects:
  - 02-file-transfer
  - 02-qr-connection

# Tech tracking
tech-stack:
  added: []
  patterns:
    - "TDD red-green cycle: failing tests committed first, then implementation"
    - "React StrictMode double-mount guard via hasInitialized useRef in usePeer"
    - "QR scanner HTTPS guard: check location.protocol before rendering camera component"
    - "Copy-link with 2-second visual feedback using useState + setTimeout"

key-files:
  created:
    - "src/components/sender/QRDisplay.tsx — QRCodeSVG 300px + copy-link button with Copied! feedback"
    - "src/components/receiver/QRScanner.tsx — @yudiel/react-qr-scanner with HTTPS guard and peerId extraction"
    - "src/components/sender/QRDisplay.test.tsx — tests for QR rendering and copy-link"
    - "src/pages/ReceiverPage.test.tsx — tests for ReceiverPage with mocked usePeer"
    - "src/App.test.tsx — hash routing integration tests"
  modified:
    - "src/pages/SenderPage.tsx — wired to usePeer('sender'), QRDisplay, ConnectionStatus, ErrorBanner"
    - "src/pages/ReceiverPage.tsx — wired to usePeer('receiver', peerId), QRScanner fallback"
    - "src/hooks/usePeer.ts — added hasInitialized ref guard for React StrictMode double-mount"

key-decisions:
  - "React StrictMode double-mount guard: hasInitialized useRef in usePeer prevents second effect mount from creating a duplicate PeerJS Peer instance"

patterns-established:
  - "QR HTTPS guard: render error message instead of scanner when protocol is not https: and host is not localhost"
  - "Copy-link feedback: useState(false) + setTimeout 2000ms to reset 'Copied!' label back to 'Copy Link'"

requirements-completed: [CONN-02, CONN-03, CONN-04, CONN-06]

# Metrics
duration: ~15min
completed: 2026-03-10
---

# Phase 1 Plan 03: QR Connection UI Summary

**QRDisplay (300px SVG + copy-link), QRScanner (camera with HTTPS guard), SenderPage and ReceiverPage wired end-to-end — human-verified two-device connection flow complete**

## Performance

- **Duration:** ~15 min
- **Started:** 2026-03-10T13:00:00Z
- **Completed:** 2026-03-10T13:15:00Z
- **Tasks:** 2 (1 TDD auto, 1 human-verify checkpoint)
- **Files modified:** 8

## Accomplishments

- QRDisplay renders QRCodeSVG at 300px with level="M" and includeMargin, copy-link button copies share URL with "Copied!" feedback for 2 seconds
- QRScanner uses @yudiel/react-qr-scanner with facingMode 'environment', extracts peerId from scanned URL, and shows an error message instead of the camera if the page is not served over HTTPS (localhost excepted)
- SenderPage wired to usePeer('sender') — renders state-appropriate UI for all 5 states (idle loading, awaiting_peer QR, connected success, expired retry, error banner)
- ReceiverPage wired to usePeer('receiver', peerId) via useParams — shows QRScanner if no peerId in URL, ConnectionStatus + ErrorBanner otherwise
- All tests pass; human verification confirmed two-device connection flow works end-to-end

## Task Commits

Each task was committed atomically:

1. **Task 1 (RED): failing tests for QRDisplay, ReceiverPage, and routing** - `190fbf8` (test)
2. **Task 1 (GREEN): implement QRDisplay, QRScanner, SenderPage, ReceiverPage** - `71d42dd` (feat)
3. **Bugfix: React StrictMode double-mount fix for usePeer** - `ffd269e` (fix)
4. **Task 2: human-verify checkpoint approved** — no code commit (checkpoint)

**Plan metadata:** TBD (docs commit)

## Files Created/Modified

- `src/components/sender/QRDisplay.tsx` — QRCodeSVG 300px SVG, copy-link with "Copied!" feedback, Tailwind 44px touch target
- `src/components/receiver/QRScanner.tsx` — @yudiel/react-qr-scanner, HTTPS guard, peerId URL parse, max-width 400px centered
- `src/pages/SenderPage.tsx` — usePeer('sender') wired to all 5 state-based render branches
- `src/pages/ReceiverPage.tsx` — useParams peerId, usePeer('receiver', peerId), QRScanner fallback via useNavigate
- `src/components/sender/QRDisplay.test.tsx` — QRCodeSVG mock, copy-link click, "Copied!" text
- `src/pages/ReceiverPage.test.tsx` — useParams mock returning peerId, usePeer mock, ConnectionStatus render
- `src/App.test.tsx` — createMemoryRouter routing tests for / and /receive/abc123
- `src/hooks/usePeer.ts` — added hasInitialized useRef guard to prevent StrictMode double-mount

## Decisions Made

- React StrictMode double-mount guard via `hasInitialized` `useRef` in `usePeer` — React 18+ StrictMode mounts effects twice in development; without a guard the second mount creates a second PeerJS Peer after the first is destroyed, causing "destroyed" state immediately on connection

## Deviations from Plan

### Auto-fixed Issues

**1. [Rule 1 - Bug] Fixed React StrictMode double-mount killing PeerJS connection in usePeer**
- **Found during:** Task 1 GREEN phase, post-implementation manual smoke test
- **Issue:** React StrictMode mounts every effect twice in development mode. The second mount created a new `Peer` instance after the first had already started listening, then the cleanup from the first mount destroyed the active peer — leaving the state stuck in an error or idle loop
- **Fix:** Added a `hasInitialized` `useRef` flag at the top of the `usePeer` hook. The Peer creation `useEffect` returns early if `hasInitialized.current` is already `true`, preventing the second StrictMode mount from creating a duplicate Peer
- **Files modified:** `src/hooks/usePeer.ts`
- **Verification:** QR code now appears correctly in development mode; connection flow works end-to-end on real device
- **Committed in:** `ffd269e` (fix(01-03))

---

**Total deviations:** 1 auto-fixed (Rule 1 - Bug, found during post-implementation smoke test)
**Impact on plan:** Fix was essential for the development experience and correct behavior under React 18 StrictMode. No scope creep.

## Issues Encountered

- React StrictMode double-mount caused PeerJS peer to self-destruct in dev mode — resolved with `hasInitialized` ref guard (see Deviations)

## User Setup Required

None - no external service configuration required.

## Next Phase Readiness

- Complete Phase 1 connection flow is working: QR display, QR scan, copy-link, connection status for both sender and receiver
- All Phase 1 requirements satisfied: CONN-02 (QR code), CONN-03 (300px SVG), CONN-04 (copy-link), CONN-06 (connection status)
- Phase 2 file transfer can import SenderPage and ReceiverPage and add file transfer UI after the "Connected" state branch
- Blocker to watch: @yudiel/react-qr-scanner iOS WebKit behavior on real devices is not fully verified — treat iOS QR scanning as a risk during Phase 2 testing

---
*Phase: 01-foundation-connection*
*Completed: 2026-03-10*

## Self-Check: PASSED
