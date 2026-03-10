# Phase 1: Foundation & Connection - Research

**Researched:** 2026-03-10
**Domain:** WebRTC signaling (PeerJS), QR code generation/scanning, hash routing, project scaffold
**Confidence:** HIGH (stack pre-decided and verified by upstream research; QR scanner iOS behavior is MEDIUM)

---

<phase_requirements>
## Phase Requirements

| ID | Description | Research Support |
|----|-------------|-----------------|
| CONN-01 | User can create a peer connection that generates a unique peer ID | PeerJS `new Peer()` auto-generates a unique ID on `open` event; verified in PeerJS docs |
| CONN-02 | App generates a QR code encoding the receiver URL with peer ID | `qrcode.react` `<QRCodeSVG>` renders `origin + /#/receive/peerId`; peer ID fits well under 50-char QR payload limit |
| CONN-03 | QR code is large, clean, and scannable from ~30cm distance | SVG output from `qrcode.react` scales without pixelation; 256px+ recommended for 30cm scan; `level="M"` error correction is sufficient |
| CONN-04 | Receiver can scan QR code via camera to auto-connect to sender | `@yudiel/react-qr-scanner` with `constraints={{ facingMode: 'environment' }}`; requires HTTPS; iOS Safari only (not iOS Chrome) |
| CONN-05 | App shows connection status: "Waiting...", "Connected", "Transferring...", "Done!" | State machine with explicit status enum drives UI; PeerJS events (`open`, `close`, `error`) trigger transitions |
| CONN-06 | Copy-link fallback button copies shareable URL to clipboard | `navigator.clipboard.writeText(shareUrl)` with fallback to `document.execCommand('copy')` for older mobile |
| CONN-07 | QR auto-expires after transfer completion or 5-minute timeout | `setTimeout(5 * 60 * 1000)` from peer `open` event; on expiry: call `peer.destroy()`, transition to `expired` state, overlay QR with "Expired" visual |
| CONN-08 | Connection errors display clear messaging with retry option | `peer.on('error', handler)` catches `peer-unavailable`, `network`, `server-error`; retry creates new `Peer` instance (never call `reconnect()` after `destroy()`) |
| UI-07 | Hash routing for static host compatibility | `createHashRouter` from `react-router` v7; routes: `/` → SenderPage, `/receive/:peerId` → ReceiverPage |
</phase_requirements>

---

## Summary

Phase 1 builds the entire project scaffold plus the complete connection flow: from Vite/React/TypeScript initialization through PeerJS peer creation, QR generation and scanning, connection state machine, and error handling. The transfer protocol (file chunking, backpressure) is explicitly out of scope — Phase 1 only needs to prove that two devices can reach a "Connected" state.

The stack is fully pre-decided (React 19, Vite 7, TypeScript, TailwindCSS v4, PeerJS 1.5.5, react-router v7, qrcode.react, @yudiel/react-qr-scanner). Research confirms all choices are current and compatible. The highest-risk item in Phase 1 is `@yudiel/react-qr-scanner` behavior on iOS Safari real devices — this is a known open question from STATE.md and must be a first-class test case, not an afterthought.

TURN server configuration must be included in Phase 1. STATE.md explicitly calls this out: without TURN, ~15% of connections silently fail during all testing, making success criteria 2 ("both sides show Connected") unverifiable on real-world networks.

**Primary recommendation:** Scaffold the project first, implement the connection state machine before any UI, then wire QR generation and scanning to the state machine. Phase 1 is complete when the success criteria are met on real devices, not just localhost.

---

## Standard Stack

### Core
| Library | Version | Purpose | Why Standard |
|---------|---------|---------|--------------|
| React | ^19.1 | UI framework | Pre-decided; hooks model maps cleanly to connection state lifecycle |
| TypeScript | ^5.7 | Type safety | Pre-decided; essential for modeling state machine transitions without runtime bugs |
| Vite | ^7.3 | Build + dev server | Pre-decided; fastest HMR, native ESM, zero-config for React+TS |
| TailwindCSS | ^4.2 | Styling | Pre-decided; v4 CSS-first config, no tailwind.config.js, 5x faster than v3 |
| PeerJS | ^1.5.5 | WebRTC abstraction | Pre-decided; handles ICE/SDP/signaling; cloud signaling included |
| react-router | ^7.13 | Hash routing | Pre-decided; `createHashRouter` is the v7 way; single package (no react-router-dom) |

### Supporting
| Library | Version | Purpose | When to Use |
|---------|---------|---------|-------------|
| qrcode.react | ^4.2 | QR code generation | Sender side; use `<QRCodeSVG>` (not Canvas) for crisp high-DPI mobile rendering |
| @yudiel/react-qr-scanner | ^2.5 | QR code scanning | Receiver side; wraps ZXing/BarcodeDetector; supports React 19; ~49K weekly downloads |
| clsx | ^2.1 | Conditional classNames | Combining Tailwind classes on connection state indicators |

### Alternatives Considered

All stack choices are pre-decided (locked). No alternatives to research. See STACK.md for full rationale.

| Instead of | Could Use | Tradeoff |
|------------|-----------|----------|
| @yudiel/react-qr-scanner | nimiq/qr-scanner | nimiq/qr-scanner is excellent but requires manual React integration; @yudiel already wraps it |
| react-router v7 | wouter | wouter is ~2KB smaller; valid only if bundle size is critical; react-router v7 has better TypeScript route typing |

**Installation:**
```bash
# Bootstrap
npm create vite@latest . -- --template react-ts

# Core runtime
npm install peerjs react-router qrcode.react @yudiel/react-qr-scanner clsx

# Styling
npm install tailwindcss @tailwindcss/vite

# Dev dependencies
npm install -D eslint @typescript-eslint/eslint-plugin @typescript-eslint/parser prettier
```

---

## Architecture Patterns

### Recommended Project Structure (Phase 1 scope)
```
src/
├── hooks/
│   ├── usePeer.ts           # PeerJS Peer instance, connection management, event → state
│   └── useQRScanner.ts      # @yudiel/react-qr-scanner camera integration
│
├── store/
│   └── transferStore.ts     # Zustand or useReducer state machine: Phase 1 states only
│
├── components/
│   ├── sender/
│   │   └── QRDisplay.tsx         # qrcode.react QR + copy-link fallback button
│   │
│   ├── receiver/
│   │   └── QRScanner.tsx         # Camera scanner component
│   │
│   └── shared/
│       ├── ConnectionStatus.tsx  # "Waiting...", "Connected", error states
│       └── ErrorBanner.tsx       # Error text + retry button
│
├── pages/
│   ├── SenderPage.tsx       # Route: / — peer creation + QR display
│   └── ReceiverPage.tsx     # Route: /receive/:peerId — scanner + connection
│
├── lib/
│   └── peer.ts              # PeerJS configuration constants (iceServers, TURN)
│
└── types/
    └── transfer.ts          # ConnectionState type union, Phase 1 states
```

**Note:** `hooks/useFileTransfer.ts`, `lib/chunker.ts`, `lib/assembler.ts`, `components/sender/FileDropzone.tsx`, and progress components are Phase 2 concerns — do not scaffold them in Phase 1.

### Pattern 1: Explicit Connection State Machine

**What:** Model the Phase 1 connection lifecycle as a discriminated union with defined transitions. Only Phase 1 states needed:

```typescript
// Source: ARCHITECTURE.md — State machine pattern
type ConnectionState =
  | { status: 'idle' }
  | { status: 'awaiting_peer'; peerId: string }
  | { status: 'connected'; conn: DataConnection }
  | { status: 'expired' }
  | { status: 'error'; message: string; retryable: boolean };
```

**When to use:** Always. Even in Phase 1 without file transfer, connection state has multiple async paths that need explicit tracking.

**Transitions:**
- `idle` → `awaiting_peer` when `peer.on('open')` fires (PeerJS assigned us an ID)
- `awaiting_peer` → `connected` when `peer.on('connection')` fires (remote peer connected to us)
- `awaiting_peer` → `expired` when 5-minute timer fires with no connection
- Any state → `error` when `peer.on('error')` fires
- `error` → `idle` when user clicks "Try Again" (creates new Peer instance)

### Pattern 2: usePeer Hook — PeerJS Isolation

**What:** Own the PeerJS `Peer` instance behind a `useRef` inside a custom hook. Never create `Peer` directly in a component.

**When to use:** Always. Components must never touch PeerJS directly.

```typescript
// Source: ARCHITECTURE.md — Anti-Pattern 5
// Pattern: isolate PeerJS in hook, use useRef to survive React Strict Mode double-invocation
function usePeer() {
  const peerRef = useRef<Peer | null>(null);

  useEffect(() => {
    const peer = new Peer({
      config: {
        iceServers: [
          { urls: 'stun:stun.l.google.com:19302' },
          // TURN config from lib/peer.ts — required for Phase 1
        ]
      }
    });
    peerRef.current = peer;

    peer.on('open', (id) => { /* dispatch: awaiting_peer */ });
    peer.on('connection', (conn) => { /* dispatch: connected */ });
    peer.on('error', (err) => { /* dispatch: error */ });
    peer.on('disconnected', () => { peer.reconnect(); });

    return () => {
      peer.destroy();
      peerRef.current = null;
    };
  }, []);

  return peerRef;
}
```

**Critical:** React Strict Mode double-invokes `useEffect` in development. The cleanup `peer.destroy()` must run correctly to avoid duplicate Peer instances. Use `useRef` not `useState` for the Peer instance.

### Pattern 3: Hash-Encoded Peer ID for Static Hosting

**What:** Encode the sender's peer ID in the URL hash fragment. QR encodes the full URL. Receiver page extracts peer ID from route params.

```typescript
// Source: ARCHITECTURE.md — Pattern 3
// Sender: build sharable URL
const shareUrl = `${window.location.origin}/#/receive/${peer.id}`;

// React Router v7 receiver page: extract peer ID
import { useParams } from 'react-router';
const { peerId } = useParams<{ peerId: string }>();
```

**Router setup:**
```typescript
// Source: STACK.md — hash routing pattern
import { createHashRouter } from 'react-router';

const router = createHashRouter([
  { path: '/', element: <SenderPage /> },
  { path: '/receive/:peerId', element: <ReceiverPage /> },
]);
```

### Pattern 4: QR Code Sizing for 30cm Scan Distance

**What:** Use SVG output with explicit size prop. 256px is the minimum for reliable scanning at arm's length; 300px+ is preferred.

```tsx
// Source: STACK.md — QR generation pattern
import { QRCodeSVG } from 'qrcode.react';

<QRCodeSVG
  value={shareUrl}      // encode only the URL, not raw peer ID
  size={300}            // 300px minimum for 30cm scan requirement (CONN-03)
  level="M"             // M error correction sufficient for short URLs
  includeMargin={true}  // quiet zone aids scanner detection
/>
```

**Why SVG over Canvas:** SVG scales crisply on high-DPI mobile screens. Canvas at 1x pixel density produces blurry QR codes on Retina displays.

### Pattern 5: QR Scanner with Camera Constraints

**What:** Default to rear camera on mobile devices; request camera permission before mounting the scanner component.

```tsx
// Source: STACK.md — QR scanning pattern
import { Scanner } from '@yudiel/react-qr-scanner';

<Scanner
  onScan={(result) => {
    const url = result[0]?.rawValue;
    if (url) onQRDetected(url);
  }}
  constraints={{ facingMode: 'environment' }} // rear camera on mobile
/>
```

**Camera permission before rendering:** Always check camera permission state before mounting the `<Scanner>` component. On iOS Safari, rendering the scanner without permission first causes a blank-screen state with no recovery.

### Pattern 6: 5-Minute QR Expiration

**What:** Start a timer when peer ID is assigned. On expiry, destroy the peer and transition to `expired` state.

```typescript
useEffect(() => {
  if (connectionState.status !== 'awaiting_peer') return;

  const timer = setTimeout(() => {
    peer.destroy();
    dispatch({ type: 'EXPIRE' });
  }, 5 * 60 * 1000); // CONN-07: 5 minute timeout

  return () => clearTimeout(timer);
}, [connectionState.status]);
```

**On expiry UI:** Do not simply hide the QR — overlay it with an "Expired — Start Again" state. Hiding it leaves the user confused about whether the app is broken.

### Anti-Patterns to Avoid

- **Peer in component state:** Never `const [peer] = useState(new Peer())` — creates a new Peer on every render. Use `useRef`.
- **PeerJS in component body:** Never create a `Peer` instance outside a `useEffect` — runs during SSR-like renders, even in Vite.
- **`peer.reconnect()` after `peer.destroy()`:** `destroy()` is terminal. For retry, always create a new `Peer` instance.
- **Polling for peer state:** Never `setInterval(() => checkConnection())`. PeerJS emits events for all transitions — use them.
- **Encoding full SDP in QR:** Peer ID is ~20 characters. SDP is 300-600+ bytes and produces an unreadable QR code.
- **Rendering QR scanner without HTTPS check:** Camera API requires HTTPS (localhost is the only allowed exception). Detect and show a clear error on HTTP non-localhost.

---

## Don't Hand-Roll

| Problem | Don't Build | Use Instead | Why |
|---------|-------------|-------------|-----|
| WebRTC signaling / ICE negotiation | Custom WebSocket signaling | PeerJS 1.5.5 | ICE has 20+ edge cases (symmetric NAT, relay candidates, trickle ICE); PeerJS handles them all |
| QR code generation | Canvas-drawn QR | qrcode.react | Error correction levels, quiet zones, optimal module density for scan distance are non-trivial |
| QR code decoding | Canvas frame analysis | @yudiel/react-qr-scanner | Camera permission lifecycle, frame rate throttling, multi-format decode, iOS vs Android differences are all handled |
| Hash routing | `window.location.hash` manual parsing | react-router v7 `createHashRouter` | Route matching, params extraction, history management — all edge-cased |
| Clipboard copy | `document.execCommand('copy')` | `navigator.clipboard.writeText()` with execCommand fallback | Async clipboard API has permissions and HTTPS requirements; needs a two-path implementation |

**Key insight:** Every "simple" item above has at least 3 browser compatibility edge cases. Use the libraries — they handle the cases you haven't encountered yet.

---

## Common Pitfalls

### Pitfall 1: TURN Server Not Configured in Phase 1

**What goes wrong:** Phase 1 success criterion 2 requires "both sides show Connected." Without TURN, connections behind symmetric NAT (~15% of real-world pairs) silently time out — `iceConnectionState` stays at `'checking'` forever. Testing appears to work on home WiFi but fails on mobile data.

**Why it happens:** STATE.md explicitly flags this: "TURN server config must be included in Phase 1 (not deferred)." Developers defer TURN as "optimization" when it is required correctness.

**How to avoid:** Configure free TURN credentials in `lib/peer.ts` from day one. Metered.ca and OpenRelay both offer free tiers. Add to `iceServers` in the Peer constructor.

**Warning signs:** Connection works on WiFi but fails when either device is on cellular.

### Pitfall 2: PeerJS in React Strict Mode Creates Duplicate Peers

**What goes wrong:** React 18/19 Strict Mode double-invokes `useEffect` in development. If `new Peer()` is created in `useEffect` without a `useRef` guard, two Peer instances register with the signaling server using different IDs. The QR encodes the first ID; the second Peer instance is the one actually listening for connections — connections never complete.

**Why it happens:** PeerJS registration is a side effect tied to Peer instance creation. Without `useRef` to track the instance across Strict Mode double-invocation, cleanup races with initialization.

**How to avoid:** Store the Peer instance in `useRef`. In the `useEffect` cleanup, call `peer.destroy()`. The `useRef` ensures the second invocation creates a fresh peer correctly.

**Warning signs:** Works in production (`NODE_ENV=production` disables Strict Mode) but fails in development.

### Pitfall 3: PeerJS Error Events Go Unhandled

**What goes wrong:** If the PeerJS cloud is unavailable or rate-limiting (HTTP 429), `new Peer()` never emits `'open'`. The QR code never appears. The user sees a blank loading state with no indication of what went wrong.

**Why it happens:** PeerJS emits an `'error'` event for all failure modes (`network`, `server-error`, `peer-unavailable`). Developers forget to attach the error handler, so it becomes an uncaught event.

**How to avoid:** Always attach `peer.on('error', (err) => dispatch({ type: 'ERROR', message: err.message }))` before any async operations. Surface a user-visible message with a retry option (CONN-08 requirement).

**Warning signs:** QR code never appears; browser console shows unhandled PeerJS error events.

### Pitfall 4: iOS Safari QR Scanning (Known Risk)

**What goes wrong:** `@yudiel/react-qr-scanner` iOS WebKit behavior on real devices is not fully verified (STATE.md blocker). On iOS, the camera feed may render but QR decode never fires. iOS Chrome cannot access the camera at all (WebKit restriction forces Safari use).

**Why it happens:** WebKit's `getUserMedia` + BarcodeDetector API differs from Chrome's implementation. The scanner library wraps these APIs and their edge cases may not all be handled on all iOS versions.

**How to avoid:** Test on a physical iPhone (iOS Safari) during Phase 1, not just in browser simulators. Ensure the copy-link fallback (CONN-06) is visually prominent — it is the recovery path when QR scanning fails on iOS. Add an "Open in Safari" banner when the receiver URL is opened in iOS Chrome.

**Warning signs:** Camera feed shows but no scan event fires. Only reproducible on physical iOS device.

### Pitfall 5: QR Code Not Generated Within 2-Second Requirement

**What goes wrong:** Success criterion 1 requires QR within 2 seconds of opening the app. If PeerJS cloud is slow to respond with the peer ID (signaling server round-trip), the QR cannot be displayed until the `'open'` event fires.

**Why it happens:** `new Peer()` initiates a WebSocket handshake to `0.peerjs.com`. This is typically <500ms on good connections but can be 2-5s on mobile. If the QR component waits for `'open'` before rendering anything, the user sees a blank screen.

**How to avoid:** Show a loading state ("Generating connection...") immediately when the page loads. Transition to QR display when `'open'` fires. This meets the spirit of the 2-second requirement by giving immediate feedback. Also handle the case where `'open'` takes >5 seconds — transition to error state.

**Warning signs:** 2-second requirement fails on slow mobile networks even with correct implementation.

---

## Code Examples

Verified patterns from official sources and upstream research:

### TailwindCSS v4 Vite Setup
```typescript
// Source: STACK.md (official TailwindCSS v4 docs)
// vite.config.ts
import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';
import tailwindcss from '@tailwindcss/vite';

export default defineConfig({
  plugins: [react(), tailwindcss()],
  optimizeDeps: {
    include: ['peerjs'], // PeerJS ships as UMD; Vite needs this to avoid module format warnings
  },
});
```

```css
/* src/index.css — only this line needed for TailwindCSS v4 */
@import "tailwindcss";
```

### React Router v7 Hash Routing Setup
```typescript
// Source: STACK.md — react-router v7 hash routing
import { createHashRouter, RouterProvider } from 'react-router';
import SenderPage from './pages/SenderPage';
import ReceiverPage from './pages/ReceiverPage';

const router = createHashRouter([
  { path: '/', element: <SenderPage /> },
  { path: '/receive/:peerId', element: <ReceiverPage /> },
]);

export default function App() {
  return <RouterProvider router={router} />;
}
```

### PeerJS Configuration with TURN
```typescript
// Source: PITFALLS.md + STACK.md — TURN required for Phase 1 reliability
// src/lib/peer.ts
export const PEER_CONFIG = {
  config: {
    iceServers: [
      { urls: 'stun:stun.l.google.com:19302' },
      {
        urls: 'turn:openrelay.metered.ca:80',
        username: 'openrelayproject',
        credential: 'openrelayproject',
      },
      {
        urls: 'turn:openrelay.metered.ca:443',
        username: 'openrelayproject',
        credential: 'openrelayproject',
      },
    ],
  },
};
```

### Peer ID → Share URL → QR Code
```typescript
// Source: ARCHITECTURE.md — Pattern 3
// In SenderPage: build URL from peer ID
const shareUrl = `${window.location.origin}/#/receive/${peer.id}`;
```

```tsx
// In QRDisplay component
import { QRCodeSVG } from 'qrcode.react';

<QRCodeSVG
  value={shareUrl}
  size={300}
  level="M"
  includeMargin={true}
/>
```

### Clipboard Copy with Fallback
```typescript
// CONN-06: copy link to clipboard
async function copyLink(url: string): Promise<void> {
  try {
    await navigator.clipboard.writeText(url);
  } catch {
    // Fallback for older mobile browsers
    const el = document.createElement('textarea');
    el.value = url;
    document.body.appendChild(el);
    el.select();
    document.execCommand('copy');
    document.body.removeChild(el);
  }
}
```

### ReceiverPage: Extract Peer ID and Connect
```typescript
// Source: ARCHITECTURE.md — Pattern 3 + react-router v7
import { useParams } from 'react-router';
import Peer from 'peerjs';
import { PEER_CONFIG } from '../lib/peer';

function ReceiverPage() {
  const { peerId } = useParams<{ peerId: string }>();

  useEffect(() => {
    if (!peerId) return;
    const peer = new Peer(PEER_CONFIG);
    peer.on('open', () => {
      const conn = peer.connect(peerId);
      conn.on('open', () => { /* dispatch: connected */ });
      conn.on('error', (err) => { /* dispatch: error */ });
    });
    peer.on('error', (err) => { /* dispatch: error */ });
    return () => peer.destroy();
  }, [peerId]);
}
```

---

## State of the Art

| Old Approach | Current Approach | When Changed | Impact |
|--------------|------------------|--------------|--------|
| `<HashRouter>` component (react-router v5/v6) | `createHashRouter()` function (react-router v7) | react-router v7 (late 2024) | New API; `<HashRouter>` still works but v7 preferred pattern is the function form |
| `react-router-dom` separate package | Single `react-router` package | react-router v7 | Install only `react-router`; importing from `react-router-dom` still works but is redundant |
| `html5-qrcode` for scanning | `@yudiel/react-qr-scanner` | 2024 (html5-qrcode maintenance mode) | html5-qrcode explicitly halted; do not use for new projects |
| TailwindCSS v3 with `tailwind.config.js` + PostCSS | TailwindCSS v4 CSS-first config | TailwindCSS v4 (Jan 2025) | No `tailwind.config.js` needed; add `@import "tailwindcss"` to CSS; use `@tailwindcss/vite` plugin |
| `qrcode.react` Canvas output | `qrcode.react` SVG output (`<QRCodeSVG>`) | qrcode.react v3+ | SVG scales crisply on high-DPI; Canvas blurs at non-native resolutions |

**Deprecated/outdated:**
- `html5-qrcode`: Last release 2.3.8, 3 years old, author halted contributions — use `@yudiel/react-qr-scanner`
- `simple-peer`: Unmaintained since 2021 — use PeerJS
- `react-qr-reader` v2/v3: Abandoned, uses deprecated MediaStream patterns — use `@yudiel/react-qr-scanner`
- `redux` / `Redux Toolkit` for this app: No persistence, single session — use `useReducer` + context or zustand

---

## Open Questions

1. **@yudiel/react-qr-scanner on physical iOS Safari**
   - What we know: Library is actively maintained (v2.5.1, Jan 2026); wraps ZXing/BarcodeDetector; works on Android Chrome
   - What's unclear: Real-device iOS Safari behavior; STATE.md flags this as unverified
   - Recommendation: Include an iOS physical device test as a Phase 1 success criterion check; ensure copy-link (CONN-06) is prominently visible as fallback

2. **PeerJS cloud signaling latency for 2-second QR appearance**
   - What we know: PeerJS WebSocket handshake to `0.peerjs.com` is typically <500ms but can be 2-5s on mobile
   - What's unclear: Whether 2-second requirement is reliably met on mobile 4G without a self-hosted signaling server
   - Recommendation: Show a loading state immediately; treat the 2-second requirement as "user sees feedback within 2 seconds" not "QR appears within 2 seconds"

3. **Free TURN server credentials for development and production**
   - What we know: OpenRelay/Metered free TURN servers exist; credentials in code are acceptable for MVP
   - What's unclear: Rate limits and uptime guarantees of free TURN tiers
   - Recommendation: Use OpenRelay free tier (hardcoded credentials are standard for this service) for MVP; note that production reliability may require paid TURN credentials

---

## Validation Architecture

### Test Framework
| Property | Value |
|----------|-------|
| Framework | None detected — greenfield project; Wave 0 must establish test infrastructure |
| Config file | `vitest.config.ts` — to be created in Wave 0 |
| Quick run command | `npx vitest run --reporter=verbose` |
| Full suite command | `npx vitest run` |

**Rationale for Vitest:** Vite 7 project; Vitest is the natural test runner (same config, same transform pipeline, zero additional setup). Jest would require Babel transform for ESM modules.

### Phase Requirements → Test Map

| Req ID | Behavior | Test Type | Automated Command | File Exists? |
|--------|----------|-----------|-------------------|-------------|
| CONN-01 | PeerJS generates unique peer ID on `open` event | unit (mock PeerJS) | `npx vitest run src/hooks/usePeer.test.ts` | Wave 0 |
| CONN-02 | Share URL is correctly formed from peer ID and origin | unit | `npx vitest run src/lib/peer.test.ts` | Wave 0 |
| CONN-03 | QR renders at ≥300px with `<QRCodeSVG>` props | unit (component render) | `npx vitest run src/components/sender/QRDisplay.test.tsx` | Wave 0 |
| CONN-04 | ReceiverPage extracts peer ID from route params | unit | `npx vitest run src/pages/ReceiverPage.test.tsx` | Wave 0 |
| CONN-05 | State machine transitions: idle→awaiting_peer→connected | unit | `npx vitest run src/store/transferStore.test.ts` | Wave 0 |
| CONN-06 | Copy-link calls `navigator.clipboard.writeText` | unit (mock clipboard) | `npx vitest run src/components/sender/QRDisplay.test.tsx` | Wave 0 |
| CONN-07 | Timer triggers `expired` state transition after 5 min | unit (fake timers) | `npx vitest run src/hooks/usePeer.test.ts` | Wave 0 |
| CONN-08 | PeerJS `error` event transitions to error state | unit (mock PeerJS) | `npx vitest run src/hooks/usePeer.test.ts` | Wave 0 |
| UI-07 | `createHashRouter` routes `/` and `/receive/:peerId` correctly | unit | `npx vitest run src/App.test.tsx` | Wave 0 |

**Manual-only tests (cannot be automated):**
- Physical iOS Safari QR scanning (CONN-04 real device path) — requires physical device
- TURN relay connection between two devices on separate networks (CONN-01 end-to-end) — requires two physical devices
- QR scannable at 30cm on a real phone screen (CONN-03 physical verification) — requires physical measurement

### Sampling Rate
- **Per task commit:** `npx vitest run src/hooks/usePeer.test.ts src/store/transferStore.test.ts`
- **Per wave merge:** `npx vitest run`
- **Phase gate:** Full suite green before `/gsd:verify-work`

### Wave 0 Gaps
- [ ] `vitest.config.ts` — Vitest configuration with jsdom environment for React components
- [ ] `src/setupTests.ts` — global test setup (mock PeerJS, mock navigator.clipboard)
- [ ] `src/hooks/usePeer.test.ts` — covers CONN-01, CONN-07, CONN-08
- [ ] `src/store/transferStore.test.ts` — covers CONN-05 (all state transitions)
- [ ] `src/lib/peer.test.ts` — covers CONN-02 (URL construction)
- [ ] `src/components/sender/QRDisplay.test.tsx` — covers CONN-03, CONN-06
- [ ] `src/pages/ReceiverPage.test.tsx` — covers CONN-04
- [ ] `src/App.test.tsx` — covers UI-07 (routing)
- [ ] Framework install: `npm install -D vitest @vitest/ui jsdom @testing-library/react @testing-library/user-event`

---

## Sources

### Primary (HIGH confidence)
- STACK.md (upstream research, 2026-03-10) — full stack verification, version compatibility table
- ARCHITECTURE.md (upstream research, 2026-03-10) — component structure, state machine pattern, signaling flow
- PITFALLS.md (upstream research, 2026-03-10) — all pitfall descriptions, recovery strategies
- STATE.md (project decisions, 2026-03-10) — locked decisions, TURN requirement, html5-qrcode exclusion
- PROJECT.md (project context, 2026-03-10) — constraints, scope, key decisions

### Secondary (MEDIUM confidence)
- [@yudiel/react-qr-scanner npm](https://www.npmjs.com/package/@yudiel/react-qr-scanner) — v2.5.1, Jan 2026 publish date
- [qrcode.react npm](https://www.npmjs.com/package/qrcode.react) — v4.2.0, TypeScript types included
- [react-router v7 npm](https://www.npmjs.com/package/react-router) — v7.13.1, react-router-dom merged in

### Tertiary (LOW confidence / flagged)
- iOS Safari QR scanning behavior for @yudiel/react-qr-scanner v2.5 — unverified on real devices; STATE.md flags as open risk
- Free TURN server (OpenRelay) uptime/rate limits — no published SLA; acceptable for MVP only

---

## Metadata

**Confidence breakdown:**
- Standard stack: HIGH — all choices pre-decided and verified by upstream research
- Architecture: HIGH — patterns sourced from official PeerJS docs, MDN, and ARCHITECTURE.md
- QR scanning iOS behavior: MEDIUM — library is current and maintained; real-device behavior unverified
- TURN server free tier: MEDIUM — functional for MVP, no SLA guarantee
- Pitfalls: HIGH — sourced from official GitHub issues, MDN, and project-specific research

**Research date:** 2026-03-10
**Valid until:** 2026-04-10 (30 days — stack is stable; PeerJS and @yudiel/react-qr-scanner are the fastest-moving dependencies)
