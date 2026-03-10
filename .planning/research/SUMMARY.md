# Project Research Summary

**Project:** P2P File Sharing Web App
**Domain:** Browser-based P2P file sharing via WebRTC + QR code (static-hosted SPA)
**Researched:** 2026-03-10
**Confidence:** HIGH

## Executive Summary

This is a browser-based, serverless P2P file sharing application where WebRTC DataChannels carry all file data directly between peers, and QR codes serve as the primary out-of-band signaling mechanism for connection setup. Experts in this space (Snapdrop, PairDrop, Wormhole) agree on the foundational pattern: a lightweight signaling server exchanges SDP and ICE candidates, after which all data flows directly between browsers with no server touch. The recommended stack — React 19 + TypeScript + Vite + PeerJS + TailwindCSS v4 — is well-established and pre-decided, with PeerJS providing signaling infrastructure that requires zero operational overhead at MVP scale.

The core technical challenge is not the happy path (send a 5MB file over home WiFi) but the hard edges: large file transfers (500MB+) require explicit backpressure control on the DataChannel send loop, in-memory chunk accumulation will crash mobile browsers for files above ~200MB, and approximately 15% of real-world user pairs behind symmetric NAT will fail to connect entirely without a TURN relay. These are not edge cases — they are the primary failure modes that will define whether the product actually works for its stated use case.

The project's differentiator is QR-first connection (competing tools use LAN auto-discovery or plain URL sharing), which reduces same-room connection to a 2-second scan. This is a real, validated UX advantage. The risk is iOS: both QR scanning (WebKit camera inconsistencies) and sending from iOS Safari (known DataChannel send bug) are brittle paths that must be treated as first-class test requirements, not afterthoughts.

## Key Findings

### Recommended Stack

The stack is pre-decided and well-suited to the problem. React 19 + TypeScript handles connection state machines cleanly; PeerJS abstracts ICE/SDP negotiation with a cloud signaling server that is free and zero-config for MVP. TailwindCSS v4 with the Vite plugin eliminates PostCSS configuration overhead. The one area of moderate uncertainty is `@yudiel/react-qr-scanner` (the selected QR scanning library) — it is actively maintained and React 19 compatible, but its iOS scanning reliability has not been independently stress-tested; the PITFALLS research calls out iOS camera issues specifically in `html5-qrcode`, and the selected library wraps a similar engine.

**Core technologies:**
- React 19 + TypeScript: UI and type-safe state modeling — hooks map well to connection lifecycle; types prevent hard-to-debug async transfer bugs
- Vite 7: Build tool — fastest HMR, native ESM, no config for React+TS; v8/Rolldown is still beta, stay on v7
- PeerJS 1.5.5: WebRTC abstraction — cloud signaling is zero-config for MVP; encodes only a short peer ID in QR (not full SDP)
- TailwindCSS v4: Styling — CSS-first config via Vite plugin; 5x faster builds than v3; no tailwind.config.js needed
- react-router v7: Hash routing — `createHashRouter` enables `/#/receive/{peerId}` routes that never hit the server
- qrcode.react + @yudiel/react-qr-scanner: QR encode/decode — SVG output for crisp rendering; scanner wraps BarcodeDetector API

### Expected Features

All 12 MVP features are clearly defined and have natural implementation order driven by the dependency graph in FEATURES.md. The QR connection method is the project's primary differentiator versus Snapdrop/PairDrop (LAN discovery) and Wormhole (URL sharing). Multiple file transfer and 500MB+ file support are table stakes, not nice-to-haves, for the target use case.

**Must have (table stakes):**
- File selection (drag-drop + file picker) — baseline UX; every P2P tool has this
- QR code generation (encodes peer URL) — core differentiator; must be ready before receiver can connect
- QR code scanning on receiver — required to complete connection; iOS is the hard case
- Connection status feedback (connecting / connected / error) — without this users refresh and break the connection
- File metadata preview before download — receiver must know what they are accepting
- Chunked transfer with progress (% and MB/s) — large files require chunking; progress prevents perceived failure
- Multiple file support — single-file-only is too restrictive for the photo-sharing use case
- Copy-link fallback — QR scan not always possible (desktop-to-desktop)
- QR auto-expire (5 min timeout) — security hygiene; prevents phantom connections
- Transfer reset ("New transfer" button) — users send multiple files per session
- Error handling with user-visible messaging — silent failures destroy trust
- Cross-platform: Android, iOS, Windows, Mac — the core promise requires all four

**Should have (competitive):**
- Transfer speed display (MB/s + ETA) — differentiates a waiting screen from an active status
- Transfer resume capability — high value for large files on mobile; high complexity; defer to v1.x
- Mobile-first dark mode UI — primary receiver device is mobile; poor mobile UX = failed transfers

**Defer (v2+):**
- PWA / installable app — update/cache complexity before product-market fit
- Self-hosted signaling server docs — PeerJS cloud is sufficient at MVP scale
- 1-to-many transfers — multi-DataChannel management is a significant rewrite; 1-to-1 covers primary use case
- Text/clipboard sharing — changes the mental model; out of scope

### Architecture Approach

The architecture follows a clear separation: pure utility functions (chunker, assembler) at the base; a Zustand-backed state machine as single source of truth; custom React hooks (`usePeer`, `useFileTransfer`, `useQRScanner`) isolating all WebRTC side effects; and thin page components that wire hooks and components together. Sender and receiver are entirely separate render trees routed via hash URL (`/#/receive/{peerId}`). This isolation prevents the most common architecture pitfall — PeerJS logic bleeding into components and creating duplicate Peer instances on re-render.

**Major components:**
1. `usePeer` hook — owns PeerJS Peer instance behind a `useRef`; maps PeerJS events to state machine transitions; handles cleanup on unmount
2. `useFileTransfer` hook — implements backpressure-aware chunk send loop and chunk assembler; tracks bytes sent/received for progress
3. `store/transferStore` — Zustand state machine (idle → awaiting_peer → connected → transferring → complete → error); single source of truth consumed by all components
4. `lib/chunker` + `lib/assembler` — pure functions with no React dependency; split File into 64KB ArrayBuffers; reassemble ArrayBuffer[] into Blob
5. `components/sender/` + `components/receiver/` — role-separated UI trees; never shown simultaneously
6. PeerJS Cloud + STUN — external signaling only; after ICE negotiation completes, all data flows direct via RTCDataChannel (DTLS encrypted)

### Critical Pitfalls

The research identified 7 critical pitfalls, all verified with official sources or documented GitHub issues. The top 5 most impactful:

1. **DataChannel buffer overflow (silent crash on large files)** — Never call `conn.send()` in a tight loop; implement `bufferedAmountLowThreshold` + `bufferedamountlow` backpressure from the first line of the send loop. This cannot be retrofitted — it must be in the initial protocol design. Recovery cost: HIGH.

2. **Receiver holds entire file in memory (tab crash on mobile)** — Do not pre-allocate a `Uint8Array` of the full file size. Accumulate chunks as `ArrayBuffer[]` and construct `Blob` at the end (lazy browser-managed allocation). For 500MB+ robustness, use File System Access API `createWritable()` streaming. Add a size warning above 200MB for MVP.

3. **No TURN server = ~15% of users cannot connect** — PeerJS cloud provides STUN only. Symmetric NAT (corporate networks, many mobile carriers) requires TURN. Configure a free TURN server (Metered, Xirsys) in `iceServers` before any real-world connection testing. Recovery cost: LOW (config change) but user-facing failures are guaranteed without it.

4. **iOS Safari DataChannel send bug** — iOS devices can receive but may fail to send (PeerJS issue #572, confirmed). Implement a ping/pong capability check during connection setup; surface a clear error if iOS sender is broken rather than an infinite progress bar. iOS must be an explicit sender test case.

5. **PeerJS cloud signaling is unreliable at scale** — The free cloud has no SLA and has experienced 429 rate limiting. Always handle `peer.on('error', ...)` with user-visible messaging. Plan self-hosted `peerjs-server` as a post-MVP hardening milestone.

## Implications for Roadmap

Based on the architecture's build-order dependency graph, the feature dependency map, and pitfall phase warnings, a 5-phase structure is recommended:

### Phase 1: Foundation — Project Scaffold + Core Types
**Rationale:** Architecture research specifies pure utils and types must exist before everything else. No components can be built without the state machine and chunk protocol types. Getting Vite + React + TS + Tailwind + PeerJS wired correctly eliminates environment friction before real work begins.
**Delivers:** Buildable project with correct toolchain, TypeScript types for `TransferState` / `FileMetadata` / `ChunkMessage`, `lib/chunker` + `lib/assembler` (unit-testable pure functions), and hash routing scaffold.
**Addresses:** Establishes the framing protocol with sequence numbers (Pitfall 7 — chunk ordering corruption) from day one.
**Avoids:** Retrofitting sequence numbers or type system into an already-coded transfer protocol.

### Phase 2: Connection + Signaling
**Rationale:** The QR code cannot render until the PeerJS Peer ID exists; the file transfer cannot start until a DataConnection is open. This phase builds the entire signaling flow from PeerJS initialization through connection establishment.
**Delivers:** `usePeer` hook, `store/transferStore` state machine, QR code display (sender) + QR scanner (receiver), copy-link fallback, connection status UI, error handling for signaling failures.
**Uses:** PeerJS 1.5.5, qrcode.react, @yudiel/react-qr-scanner, Zustand, react-router hash routing.
**Implements:** Signaling flow, state machine transitions (idle → awaiting_peer → connected), TURN server ICE configuration.
**Avoids:** Pitfall 3 (no TURN = 15% connection failure), Pitfall 5 (unhandled PeerJS cloud errors).
**Research flag:** NEEDS phase research — iOS QR scanner behavior and TURN provider selection benefit from targeted investigation.

### Phase 3: File Transfer Protocol
**Rationale:** This is the hardest phase and the core of the product. The backpressure-aware send loop and chunk assembler are the implementation primitives that everything else depends on. Building this correctly with sequence numbers and backpressure from the start avoids the two highest-recovery-cost pitfalls.
**Delivers:** `useFileTransfer` hook with backpressure send loop, chunk assembler → Blob → auto-download, file metadata handshake (pre-transfer JSON message), transfer progress tracking (bytes + MB/s), multiple file support.
**Implements:** Backpressure pattern (Pitfall 1 prevention), in-memory Blob assembly with size warning (Pitfall 2 mitigation), sequence-numbered chunk protocol (Pitfall 7 prevention).
**Avoids:** Pitfall 1 (DataChannel buffer overflow), Pitfall 2 (receiver memory crash), Pitfall 7 (silent file corruption).

### Phase 4: Full UI + UX Polish
**Rationale:** With transfer working, this phase builds the complete user experience: sender and receiver page flows, mobile-first dark mode, file drag-drop, metadata preview, QR expiry, reset flow, and all error states. This is lower technical risk but high UX impact.
**Delivers:** `FileDropzone`, `QRDisplay`, `MetadataPreview`, `SenderProgress`, `ReceiverProgress`, `ErrorBanner`, `NewTransferButton` components; QR auto-expire (5-minute timer); mobile-first dark mode Tailwind styling; large file size warning.
**Addresses:** All remaining P1 features from FEATURES.md — file picker, metadata preview, QR expiry, reset, error messaging.
**Avoids:** UX pitfalls — QR shown before files selected, no size warning, no clear download trigger on mobile, expired QR still visually present.

### Phase 5: Cross-Platform Hardening + Launch Readiness
**Rationale:** Research identifies iOS as a distinct, brittle code path that must be tested explicitly. This phase runs systematic cross-device testing, adds iOS-specific mitigations (Safari-only banner for non-Safari iOS browsers, iOS sender capability detection), verifies TURN connectivity from mobile data, and validates large file transfer on real devices.
**Delivers:** iOS sender ping/pong detection with user-visible error, "Open in Safari" banner for iOS non-Safari browsers, verified 200MB+ transfer on iOS, verified connection from mobile carrier NAT, memory cleanup audit (Blob URL revocation, chunk array clearing), final performance validation.
**Avoids:** Pitfall 4 (iOS sender silent failure), Pitfall 6 (iOS QR scan reliability), "looks done but isn't" checklist from PITFALLS.md.
**Research flag:** Standard patterns — cross-device testing is execution, not research.

### Phase Ordering Rationale

- Phases 1-3 are strictly ordered by the architecture's dependency graph: types → state machine → hooks → components → pages. Violating this order creates expensive rework.
- Phase 2 (signaling) is separated from Phase 3 (transfer) because the signaling path can be tested end-to-end (QR scan → connection established) before any file data is sent. This isolates connection bugs from transfer bugs.
- Phase 4 (UI) is deliberately placed after transfer correctness is established — building UI on top of a broken transfer protocol wastes effort. Tailwind makes UI work fast; it can afford to be later.
- Phase 5 (hardening) is last because iOS-specific mitigations depend on knowing the full app flow. Attempting cross-device hardening before the app is complete leads to fixing the wrong version of problems.
- TURN server configuration is placed in Phase 2 (not Phase 5) because without it, all connection testing in Phases 2-4 is being done in a non-representative environment.

### Research Flags

Phases likely needing `/gsd:research-phase` during planning:
- **Phase 2 (Connection + Signaling):** iOS QR scanning reliability with `@yudiel/react-qr-scanner` on WebKit is not directly verified in current research (only `html5-qrcode`'s issues are documented). TURN provider comparison (Metered vs Xirsys free tiers) and credential management approach also benefit from targeted research before implementation.
- **Phase 3 (File Transfer):** File System Access API `createWritable()` streaming for large files — browser support matrix and fallback behavior on iOS Safari needs verification before committing to the implementation approach.

Phases with standard patterns (skip research-phase):
- **Phase 1 (Foundation):** Vite + React + TS + Tailwind v4 scaffolding is well-documented with official guides. PeerJS Vite interop (`optimizeDeps: { include: ['peerjs'] }`) is a known configuration.
- **Phase 4 (UI Polish):** Tailwind utility classes, drag-drop file input, and React component composition are established patterns with no novel integration challenges.
- **Phase 5 (Hardening):** This is execution testing, not research. The specific test cases are enumerated in PITFALLS.md's "Looks Done But Isn't" checklist.

## Confidence Assessment

| Area | Confidence | Notes |
|------|------------|-------|
| Stack | HIGH | Core technologies verified via official sites and npm; PeerJS version from npm is MEDIUM but the library choice itself is well-validated |
| Features | HIGH | Competitor analysis against PairDrop, Wormhole, Snapdrop; feature table stakes well-documented; MVP scope is clear |
| Architecture | HIGH | Official MDN, WebRTC.org, Mozilla WebRTC blog; patterns are established and well-sourced; build order derived from explicit dependency graph |
| Pitfalls | HIGH | 7 of 7 critical pitfalls sourced to official docs (MDN) or confirmed GitHub issues (PeerJS issue tracker); not community speculation |

**Overall confidence:** HIGH

### Gaps to Address

- **`@yudiel/react-qr-scanner` iOS behavior:** Research documented `html5-qrcode` iOS issues extensively, but the selected library is different. Its iOS WebKit behavior on real devices needs explicit validation in Phase 2 testing. Handle during Phase 2 planning with targeted research.
- **TURN provider selection:** The recommendation is to use Metered or Xirsys free TURN tiers, but credential management (environment variables vs runtime fetch) and free tier rate limits are not fully characterized. Resolve during Phase 2 planning.
- **File System Access API coverage:** The streaming-write approach for large files depends on `showSaveFilePicker` availability. iOS Safari support is limited. The fallback strategy (in-memory with size cap) needs explicit design before Phase 3 implementation begins.
- **PeerJS cloud rate limits at scale:** Documented as "not production-ready" but the specific limits are not publicly documented (PeerJS issue #997). This is acceptable for MVP; self-hosted `peerjs-server` migration should be scoped as a v1.x milestone with explicit trigger conditions (e.g., 100+ daily active sessions).

## Sources

### Primary (HIGH confidence)
- [MDN RTCDataChannel bufferedAmount](https://developer.mozilla.org/en-US/docs/Web/API/RTCDataChannel/bufferedAmount) — backpressure patterns
- [MDN Using WebRTC Data Channels](https://developer.mozilla.org/en-US/docs/Web/API/WebRTC_API/Using_data_channels) — DataChannel fundamentals
- [Mozilla WebRTC Blog — Large Data Channel Messages](https://blog.mozilla.org/webrtc/large-data-channel-messages/) — chunk size and buffer management
- [WebRTC.org — Peer Connections](https://webrtc.org/getting-started/peer-connections) — ICE/SDP fundamentals
- [TailwindCSS v4 release blog](https://tailwindcss.com/blog/tailwindcss-v4) — v4 CSS-first config and Vite plugin
- [Vite releases](https://vite.dev/releases) — v7 current stable confirmed
- [html5-qrcode maintenance mode notice](https://github.com/mebjas/html5-qrcode) — confirmed deprecated, do not use
- [PairDrop GitHub README](https://github.com/schlagmichdoch/PairDrop) — competitor feature list
- [Wormhole.app about + security](https://wormhole.app/security) — competitor design principles

### Secondary (MEDIUM confidence)
- [PeerJS npm package](https://www.npmjs.com/package/peerjs) — version 1.5.5 (~Jun 2025)
- [@yudiel/react-qr-scanner npm](https://www.npmjs.com/package/@yudiel/react-qr-scanner) — v2.5.1 (~Jan 2026), React 19 compatible
- [WebRTC DataChannel message size limits — WebRTC.link](https://webrtc.link/en/articles/rtcdatachannel-usage-and-message-size-limits/) — 64KB chunk guidance
- [React WebRTC File Transfer — FullStack Labs](https://www.fullstack.com/labs/resources/blog/creating-a-simple-file-transfer-webrtc-react-web-application) — implementation patterns
- [Hybrid P2P Architecture — WebRTC.ventures Jan 2026](https://webrtc.ventures/2026/01/reduce-webrtc-infrastructure-costs-with-a-hybrid-p2p-architecture/) — scaling context

### Tertiary (confirmed GitHub issues, not speculation)
- [PeerJS issue #572](https://github.com/peers/peerjs/issues/572) — iOS Safari DataChannel send bug (confirmed)
- [PeerJS issue #471](https://github.com/peers/peerjs/issues/471) — cloud server 429 rate limiting (confirmed)
- [PeerJS PR #1038](https://github.com/peers/peerjs/pull/1038) — chunk ordering fix (confirmed merged)
- [html5-qrcode issue #893](https://github.com/mebjas/html5-qrcode/issues/893) — iOS scanning failures (confirmed open)

---
*Research completed: 2026-03-10*
*Ready for roadmap: yes*
