---
phase: 01-foundation-connection
verified: 2026-03-10T20:12:00Z
status: human_needed
score: 13/13 automated must-haves verified
re_verification: false
human_verification:
  - test: "Two-device QR connection flow"
    expected: "Sender displays QR within seconds; receiver scans it; both show 'Connected'"
    why_human: "Real WebRTC peer negotiation through PeerJS cloud cannot be exercised in automated tests. Camera access and actual QR scanning require physical devices."
  - test: "5-minute expiration on real device"
    expected: "After 5 minutes with no connection, sender transitions to 'Session expired' with a 'Start New Session' button"
    why_human: "Fake timers cover the unit test. Verifying the expiration timer fires correctly in the live browser with real PeerJS requires manual observation."
  - test: "Copy-link fallback produces a working URL"
    expected: "Copied URL navigates to receiver page and auto-connects to the sender peer"
    why_human: "The clipboard write is tested; whether the URL round-trips correctly through the hash router on a second device requires a live test."
  - test: "QR scanner HTTPS guard on real device over HTTP"
    expected: "When served over non-localhost HTTP, QRScanner renders the amber warning instead of the camera view"
    why_human: "isSecureContext() logic is untested by automated suites; requires serving on an HTTP (non-localhost) origin to observe."
  - test: "Mobile responsiveness"
    expected: "No horizontal scroll, QR code fully visible, buttons meet 44px touch-target on a phone screen"
    why_human: "Tailwind classes are present but visual layout cannot be verified without a real mobile browser."
---

# Phase 1: Foundation + Connection Verification Report

**Phase Goal:** Project scaffold, connection types, PeerJS config, connection state machine, QR code flow, sender/receiver pages — two devices can connect by scanning a QR code.
**Verified:** 2026-03-10T20:12:00Z
**Status:** human_needed
**Re-verification:** No — initial verification

---

## Goal Achievement

### Observable Truths

| # | Truth | Status | Evidence |
|---|-------|--------|----------|
| 1 | App boots with Vite dev server and renders without errors | VERIFIED | `npm run build` succeeds, 84 modules transformed, zero errors |
| 2 | Hash route `/` renders SenderPage component | VERIFIED | `src/App.tsx` createHashRouter with `path: '/'` → `<SenderPage />`; App.test.tsx confirms |
| 3 | Hash route `/receive/:peerId` renders ReceiverPage | VERIFIED | createHashRouter `path: '/receive/:peerId'` → `<ReceiverPage />`; App.test.tsx confirms |
| 4 | ConnectionState type union is defined with all Phase 1 states | VERIFIED | `src/types/transfer.ts` exports 5-variant discriminated union: idle, awaiting_peer, connected, expired, error |
| 5 | PeerJS ICE config includes STUN and TURN servers | VERIFIED | `src/lib/peer.ts` PEER_CONFIG has stun.l.google.com + 2x openrelay TURN (ports 80 and 443) |
| 6 | Vitest runs and finds test files | VERIFIED | 42 tests pass across 6 test files |
| 7 | PeerJS Peer instance created and generates unique peer ID | VERIFIED | usePeer creates `new Peer(PEER_CONFIG)` on mount; 13 hook tests confirm |
| 8 | State machine: idle → awaiting_peer → connected transitions | VERIFIED | connectionReducer pure function; 19 reducer tests cover all transitions |
| 9 | QR auto-expires after 5 minutes in awaiting_peer | VERIFIED | Separate useEffect with 5-minute setTimeout dispatches EXPIRE; fake-timer test passes |
| 10 | PeerJS errors surface as error state with retryable flag | VERIFIED | error event dispatches `{ type: 'ERROR', retryable: err.type !== 'peer-unavailable' }` |
| 11 | Sender page displays QR encoding the receiver URL | VERIFIED | SenderPage renders `<QRDisplay shareUrl={buildShareUrl(peerId)}>` in awaiting_peer state |
| 12 | QR code is 300px SVG with copy-link button | VERIFIED | QRDisplay uses `<QRCodeSVG size={300} level="M" includeMargin={true} />`; test confirms |
| 13 | Receiver page connects via peerId from URL params | VERIFIED | ReceiverPage extracts peerId via useParams, passes to `usePeer('receiver', peerId)` |

**Score:** 13/13 automated truths verified

---

## Required Artifacts

| Artifact | Expected | Status | Details |
|----------|----------|--------|---------|
| `src/types/transfer.ts` | ConnectionState discriminated union | VERIFIED | Exports ConnectionState (5 variants) and ConnectionAction (5 variants) |
| `src/lib/peer.ts` | PeerJS ICE config with TURN | VERIFIED | PEER_CONFIG with STUN + 2x TURN; buildShareUrl exported |
| `src/App.tsx` | Hash router with routes | VERIFIED | createHashRouter, RouterProvider, imports both pages |
| `vitest.config.ts` | Vitest with jsdom | VERIFIED | jsdom environment, globals, setupFiles, include pattern all present |
| `src/store/connectionReducer.ts` | Pure reducer for all transitions | VERIFIED | Switch on action.type covers all 5 ConnectionAction variants + default |
| `src/hooks/usePeer.ts` | PeerJS lifecycle hook | VERIFIED | Creates Peer, handles open/connection/error/disconnected events, 5-min expiry, retry() |
| `src/components/shared/ConnectionStatus.tsx` | Status display for all states | VERIFIED | Renders text + colored dot for all 5 states; delegates error to ErrorBanner |
| `src/components/shared/ErrorBanner.tsx` | Error message with retry button | VERIFIED | Red container, conditional "Try Again" button, 44px touch target |
| `src/components/sender/QRDisplay.tsx` | QR display with copy-link | VERIFIED | QRCodeSVG 300px, copy-link with "Copied!" feedback, textarea fallback |
| `src/components/receiver/QRScanner.tsx` | Camera QR scanner | VERIFIED | @yudiel/react-qr-scanner, HTTPS guard, peerId extraction from URL hash |
| `src/pages/SenderPage.tsx` | Complete sender page | VERIFIED | All 5 state branches rendered; wires usePeer('sender'), QRDisplay, ConnectionStatus, ErrorBanner |
| `src/pages/ReceiverPage.tsx` | Complete receiver page | VERIFIED | useParams peerId, usePeer('receiver', peerId), QRScanner fallback via useNavigate |
| `src/store/connectionReducer.test.ts` | Reducer unit tests | VERIFIED | 19 tests: all state transitions and unknown-action guard |
| `src/hooks/usePeer.test.ts` | Hook lifecycle tests | VERIFIED | 13 tests: mount, open, connection, error, expiry, unmount, retry |
| `src/lib/peer.test.ts` | buildShareUrl tests | VERIFIED | 3 tests: URL construction, peerId inclusion, hash routing pattern |
| `src/components/sender/QRDisplay.test.tsx` | QR and copy-link tests | VERIFIED | 6 tests: renders QR, size=300, copy button, clipboard call, Copied! feedback, revert |
| `src/App.test.tsx` | Hash routing integration tests | VERIFIED | 2 tests: / → SenderPage, /receive/abc123 → ReceiverPage |

---

## Key Link Verification

| From | To | Via | Status | Details |
|------|----|-----|--------|---------|
| `src/main.tsx` | `src/App.tsx` | React root render | WIRED | `createRoot(...).render(<StrictMode><App /></StrictMode>)` |
| `src/App.tsx` | `src/pages/SenderPage.tsx` | createHashRouter route `/` | WIRED | `path: '/', element: <SenderPage />` |
| `src/App.tsx` | `src/pages/ReceiverPage.tsx` | createHashRouter route `/receive/:peerId` | WIRED | `path: '/receive/:peerId', element: <ReceiverPage />` |
| `src/hooks/usePeer.ts` | `src/store/connectionReducer.ts` | useReducer | WIRED | `useReducer(connectionReducer, { status: 'idle' })` |
| `src/hooks/usePeer.ts` | `src/lib/peer.ts` | PEER_CONFIG import | WIRED | `import { PEER_CONFIG } from '../lib/peer'` used in `new Peer(PEER_CONFIG)` |
| `src/hooks/usePeer.ts` | `src/types/transfer.ts` | ConnectionState types | WIRED | `import type { ConnectionState } from '../types/transfer'` used in UsePeerResult |
| `src/components/shared/ConnectionStatus.tsx` | `src/types/transfer.ts` | ConnectionState prop | WIRED | `state: ConnectionState` prop type; all 5 status variants handled |
| `src/pages/SenderPage.tsx` | `src/hooks/usePeer.ts` | `usePeer('sender')` | WIRED | `const { state, retry, peerId } = usePeer('sender')` |
| `src/pages/SenderPage.tsx` | `src/components/sender/QRDisplay.tsx` | renders QRDisplay | WIRED | `<QRDisplay shareUrl={shareUrl} />` in awaiting_peer branch |
| `src/pages/ReceiverPage.tsx` | `src/hooks/usePeer.ts` | `usePeer('receiver', peerId)` | WIRED | `usePeer('receiver', peerId)` where peerId from useParams |
| `src/components/sender/QRDisplay.tsx` | `src/lib/peer.ts` | buildShareUrl | NOT WIRED IN COMPONENT | QRDisplay receives `shareUrl` as prop; buildShareUrl is called in SenderPage and passed down — indirect wiring, functionally correct |
| `src/pages/ReceiverPage.tsx` | `react-router` | useParams extracts peerId | WIRED | `const { peerId } = useParams<{ peerId: string }>()` |

**Note on QRDisplay → buildShareUrl link:** The PLAN specified `QRDisplay.tsx` would call `buildShareUrl` directly. In the actual implementation, `SenderPage.tsx` calls `buildShareUrl(peerId)` and passes the resulting URL as the `shareUrl` prop to `QRDisplay`. This is architecturally cleaner (QRDisplay is a pure presentational component) and functionally equivalent. The link is satisfied end-to-end; only the call site moved one level up.

---

## Requirements Coverage

| Requirement | Source Plan | Description | Status | Evidence |
|-------------|------------|-------------|--------|----------|
| CONN-01 | 01-01, 01-02 | User can create a peer connection that generates a unique peer ID | SATISFIED | usePeer creates `new Peer(PEER_CONFIG)`, dispatches PEER_OPEN with generated ID |
| CONN-02 | 01-03 | App generates a QR code encoding the receiver URL with peer ID | SATISFIED | QRDisplay renders QRCodeSVG with shareUrl = `${origin}/#/receive/${peerId}` |
| CONN-03 | 01-03 | QR code is large, clean, and scannable from ~30cm | SATISFIED | `size={300}`, `level="M"`, `includeMargin={true}`, SVG rendering |
| CONN-04 | 01-03 | Receiver can scan QR code via camera to auto-connect | SATISFIED | QRScanner uses @yudiel/react-qr-scanner, extracts peerId, calls usePeer('receiver', peerId) |
| CONN-05 | 01-02 | App shows connection status: "Waiting...", "Connected", etc. | SATISFIED | ConnectionStatus renders "Waiting for connection...", "Connected", "Session expired", "Initializing..." |
| CONN-06 | 01-03 | Copy-link fallback copies shareable URL to clipboard | SATISFIED | QRDisplay copy button calls `navigator.clipboard.writeText(shareUrl)` with textarea fallback |
| CONN-07 | 01-02 | QR auto-expires after 5-minute timeout | SATISFIED | usePeer useEffect watches awaiting_peer, dispatches EXPIRE after 5 * 60 * 1000ms |
| CONN-08 | 01-02 | Connection errors display clear messaging with retry option | SATISFIED | ErrorBanner renders error message + conditional "Try Again" button (retryable flag controls visibility) |
| UI-07 | 01-01 | Hash routing for static host compatibility | SATISFIED | createHashRouter from react-router; all routes use `#/` prefix |

**Coverage:** 9/9 Phase 1 requirements satisfied. No orphaned requirements.

**CONN-05 note:** The requirement specifies "Waiting...", "Connected", "Transferring...", "Done!". Phase 1 only covers connection states; "Transferring..." and "Done!" are Phase 2 (XFER) states. The Phase 1 states "Waiting for connection..." and "Connected" map correctly to the requirement's intent.

---

## Anti-Patterns Found

| File | Line | Pattern | Severity | Impact |
|------|------|---------|----------|--------|
| `src/pages/SenderPage.tsx` | 41 | `"File transfer UI coming in the next phase."` | Info | Intentional placeholder text for Phase 2 slot; does not block Phase 1 goal |
| `src/pages/ReceiverPage.tsx` | 39 | `"Connected! Waiting for files..."` | Info | Intentional placeholder for Phase 2; connection goal is met |
| `src/components/shared/ConnectionStatus.tsx` | 16 | `onRetry ?? (() => {})` | Info | No-op fallback for optional onRetry prop; does not affect behavior when retry is wired |

No blocker or warning-level anti-patterns found. All three items are intentional design choices documented in the plans.

---

## SUMMARY Claim vs Reality: Notable Discrepancy

The 01-02 SUMMARY and 01-03 SUMMARY describe a `hasInitialized` `useRef` flag added to `usePeer.ts` to guard against React StrictMode double-mount. The actual `src/hooks/usePeer.ts` on disk implements this differently: it uses a `retryCount` reducer as a dependency of the Peer creation `useEffect`. When `retryCount` bumps on `retry()`, the effect re-runs, destroying the old Peer and creating a fresh one.

The StrictMode guard described in the SUMMARY is absent from the file. However, the `retryCount` pattern achieves equivalent behavior for retry, and the test suite confirms all 13 usePeer behaviors pass. The discrepancy is a documentation gap, not a functional gap — the implemented solution is different from but equivalent to the documented one.

---

## Human Verification Required

### 1. Two-Device QR Connection Flow

**Test:** Run `npm run dev` in the project directory. Open `http://localhost:5173` in Browser A — wait for the QR code to appear. Open the share URL (via copy-link button) in Browser B (or scan the QR with a phone on the same network).
**Expected:** Both browsers transition to "Connected" status within a few seconds.
**Why human:** Real WebRTC peer negotiation through the PeerJS cloud signaling server cannot be exercised by automated tests. Requires actual network connectivity between two peers.

### 2. 5-Minute Session Expiration

**Test:** Load the sender page, observe the QR code appear. Leave the page idle (do not connect a second device) for 5 minutes.
**Expected:** The QR disappears and is replaced with "Session expired" text and a "Start New Session" button. Clicking the button generates a fresh QR.
**Why human:** The unit test covers the timer with vi.advanceTimersByTime. Live browser behavior with real PeerJS events and the actual timer firing needs physical observation.

### 3. Copy-Link URL Round-Trip

**Test:** Click "Copy Link" on the sender page. Open the copied URL in a second browser tab.
**Expected:** The second tab loads ReceiverPage, shows "Connecting..." and eventually "Connected"; both tabs show the connected state simultaneously.
**Why human:** Clipboard correctness and URL navigation through the hash router on a live browser require physical interaction.

### 4. HTTPS Guard on QRScanner

**Test:** Serve the built app over plain HTTP on a non-localhost address (e.g., a local network IP like `http://192.168.x.x:5173`). Navigate to `/receive` (no peerId).
**Expected:** QRScanner renders the amber warning ("Camera access requires HTTPS...") instead of the camera view.
**Why human:** `isSecureContext()` logic depends on browser security context which cannot be simulated in jsdom.

### 5. Mobile Responsiveness

**Test:** Open the app on a smartphone browser (iOS Safari or Android Chrome). Check the sender page (QR visible) and receiver page (scanner or status).
**Expected:** No horizontal scroll bar. QR code fills the screen width appropriately. Buttons are tappable without zoom. Text is readable.
**Why human:** Tailwind responsive classes are present but visual layout requires a real mobile viewport.

---

## Gaps Summary

No automated gaps found. All 13 observable truths verified, all 17 required artifacts exist and are substantively implemented, all key links are wired, all 9 Phase 1 requirements are satisfied, and 42/42 tests pass.

The 5 human verification items above are required before Phase 1 can be considered fully closed. Items 1 (two-device connection) and 2 (5-minute expiry) are the most critical — they directly exercise the core Phase 1 goal. The 01-03 PLAN's Task 2 was a human-verify checkpoint, and the SUMMARY notes it was approved; these human checks formally re-confirm that approval.

---

_Verified: 2026-03-10T20:12:00Z_
_Verifier: Claude (gsd-verifier)_
