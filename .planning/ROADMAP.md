# Roadmap: P2P File Sharing with QR Code

## Overview

Four phases deliver a complete, cross-platform P2P file sharing app. The first phase builds the project scaffold and establishes the full WebRTC signaling + QR connection flow. The second phase implements the file transfer protocol — the hardest and most critical work. The third phase assembles the polished sender/receiver UI flows. The fourth phase hardens the app across all target platforms with iOS-specific mitigations and cross-device validation.

## Phases

**Phase Numbering:**
- Integer phases (1, 2, 3): Planned milestone work
- Decimal phases (2.1, 2.2): Urgent insertions (marked with INSERTED)

Decimal phases appear between their surrounding integers in numeric order.

- [x] **Phase 1: Foundation & Connection** - Project scaffold, PeerJS signaling, QR code generation and scanning, connection state machine (completed 2026-03-10)
- [x] **Phase 2: File Transfer Protocol** - Chunked backpressure-aware transfer, metadata handshake, progress tracking, multiple files (completed 2026-03-10)
- [x] **Phase 3: Full UI & UX** - Complete sender/receiver flows, dark mode, mobile-first layout, animated progress (completed 2026-03-10)
- [ ] **Phase 4: Cross-Platform Hardening** - iOS Safari mitigations, Android Chrome validation, desktop browser compatibility, camera permission UX

## Phase Details

### Phase 1: Foundation & Connection
**Goal**: Two devices can connect to each other by scanning a QR code, with connection state visible to both sides
**Depends on**: Nothing (first phase)
**Requirements**: CONN-01, CONN-02, CONN-03, CONN-04, CONN-05, CONN-06, CONN-07, CONN-08, UI-07
**Success Criteria** (what must be TRUE):
  1. Sender opens the app and a QR code appears within 2 seconds, large enough to scan from 30cm
  2. Receiver scans the QR code on their device and both sides show "Connected" status
  3. Copy-link button copies a working URL to clipboard that opens the receiver view
  4. If connection fails or times out, a clear error message appears with a retry option
  5. QR code disappears and resets after 5 minutes of no connection
**Plans:** 3/3 plans complete
Plans:
- [x] 01-01-PLAN.md — Scaffold Vite+React+TS+Tailwind project, types, routing, test infra
- [x] 01-02-PLAN.md — Connection state machine, usePeer hook, status/error UI components
- [x] 01-03-PLAN.md — QR display, QR scanner, complete sender/receiver pages, human verify

### Phase 2: File Transfer Protocol
**Goal**: A connected sender can transfer one or more files of any size to the receiver, who sees progress and receives the downloaded file
**Depends on**: Phase 1
**Requirements**: XFER-01, XFER-02, XFER-03, XFER-04, XFER-05, XFER-06, XFER-07, XFER-08, XFER-09, XFER-10
**Success Criteria** (what must be TRUE):
  1. Sender can drag-drop files or use a file picker and the files appear ready to send
  2. Receiver sees file name, size, and type before accepting; can decline the transfer
  3. Both sender and receiver see a real-time progress percentage and MB/s transfer speed during transfer
  4. A 200MB+ file transfers successfully without the browser tab crashing on either device
  5. After transfer completes, clicking "New transfer" resets both sides without a page reload
**Plans:** 3/3 plans complete
Plans:
- [x] 02-01-PLAN.md — Transfer types, chunker, assembler, transfer reducer (pure logic + TDD)
- [x] 02-02-PLAN.md — Extend usePeer, build useFileTransfer hook with backpressure + progress
- [x] 02-03-PLAN.md — Sender/receiver UI components, page wiring, human-verify end-to-end

### Phase 3: Full UI & UX
**Goal**: The app has a polished, mobile-first dark mode interface that guides users through the send or receive flow without confusion
**Depends on**: Phase 2
**Requirements**: UI-01, UI-02, UI-03, UI-04, UI-05, UI-06
**Success Criteria** (what must be TRUE):
  1. Sender view flows clearly: drag-drop zone → QR display → transfer progress in a single screen
  2. Receiver view flows clearly: QR scanner → file preview → download progress in a single screen
  3. The app is usable and readable on a 375px phone screen in dark mode without horizontal scrolling
  4. Transfer progress is visually engaging beyond a plain bar (animated, communicates active state)
**Plans:** 2/2 plans complete
Plans:
- [x] 03-01-PLAN.md — TabBar component, route update, page layout restructure, dark mode hierarchy, mobile sizing
- [x] 03-02-PLAN.md — Shimmer animation on progress bars, human-verify complete UI polish

### Phase 4: Cross-Platform Hardening
**Goal**: The app works reliably on all target platforms including iOS Safari as both sender and receiver, Android Chrome, and all major desktop browsers
**Depends on**: Phase 3
**Requirements**: PLAT-01, PLAT-02, PLAT-03
**Success Criteria** (what must be TRUE):
  1. A file transfer completes successfully between an iPhone (iOS Safari) and an Android phone (Chrome)
  2. An iOS device attempting to send a file receives a clear, actionable error if the DataChannel send capability is broken, rather than an infinite progress bar
  3. Camera permission is requested with a clear prompt; if denied, a fallback UI appears offering the copy-link method instead
  4. The app functions on desktop Chrome, Firefox, Safari, and Edge without layout or functional regressions
**Plans:** 2 plans
Plans:
- [ ] 04-01-PLAN.md — iOS DataChannel probe detection + camera permission denied fallback
- [ ] 04-02-PLAN.md — Defensive file download fallback + cross-platform human-verify

## Progress

**Execution Order:**
Phases execute in numeric order: 1 → 2 → 3 → 4

| Phase | Plans Complete | Status | Completed |
|-------|----------------|--------|-----------|
| 1. Foundation & Connection | 3/3 | Complete   | 2026-03-10 |
| 2. File Transfer Protocol | 3/3 | Complete | 2026-03-10 |
| 3. Full UI & UX | 2/2 | Complete   | 2026-03-10 |
| 4. Cross-Platform Hardening | 0/2 | Planning complete | - |
