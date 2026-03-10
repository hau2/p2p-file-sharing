# Requirements: P2P File Sharing with QR Code

**Defined:** 2026-03-10
**Core Value:** Any two devices can transfer files directly by scanning a QR code — zero friction, zero signup, zero server storage.

## v1 Requirements

Requirements for initial release. Each maps to roadmap phases.

### Connection

- [x] **CONN-01**: User can create a peer connection that generates a unique peer ID
- [x] **CONN-02**: App generates a QR code encoding the receiver URL with peer ID
- [x] **CONN-03**: QR code is large, clean, and scannable from ~30cm distance
- [x] **CONN-04**: Receiver can scan QR code via camera to auto-connect to sender
- [x] **CONN-05**: App shows connection status: "Waiting...", "Connected", "Transferring...", "Done!"
- [x] **CONN-06**: Copy-link fallback button copies shareable URL to clipboard
- [x] **CONN-07**: QR auto-expires after transfer completion or 5-minute timeout
- [x] **CONN-08**: Connection errors display clear messaging with retry option

### Transfer

- [x] **XFER-01**: User can drag-drop or use file picker to select files
- [x] **XFER-02**: Files are chunked into ~64KB ArrayBuffer pieces for transfer
- [x] **XFER-03**: Sender transmits file metadata (name, size, type, chunk count) before transfer
- [x] **XFER-04**: Receiver sees file metadata preview and can accept/decline
- [x] **XFER-05**: Real-time progress bar with percentage for both sender and receiver
- [x] **XFER-06**: Transfer speed indicator (MB/s) during active transfer
- [x] **XFER-07**: Multiple file support with per-file and overall progress
- [x] **XFER-08**: Backpressure handling to prevent DataChannel buffer overflow
- [x] **XFER-09**: File saves to receiver's device on completion
- [x] **XFER-10**: "New transfer" button resets state without page reload

### UI/UX

- [x] **UI-01**: Two main views: "Send" and "Receive" (tab or toggle)
- [x] **UI-02**: Send view: drag-drop zone -> QR display -> progress flow
- [x] **UI-03**: Receive view: QR scanner -> file preview -> download progress flow
- [x] **UI-04**: Dark mode by default, clean minimal design
- [x] **UI-05**: Mobile-first responsive layout
- [x] **UI-06**: Animated file transfer progress (visually engaging, not just a bar)
- [x] **UI-07**: Hash routing for static host compatibility

### Platform

- [ ] **PLAT-01**: Works on Android Chrome and iOS Safari
- [ ] **PLAT-02**: Works on desktop Chrome, Firefox, Safari, Edge
- [ ] **PLAT-03**: Graceful camera permission request with fallback UI on denial

## v2 Requirements

Deferred to future release. Tracked but not in current roadmap.

### Transfer Enhancements

- **XFER-11**: Transfer resume capability for interrupted large file transfers
- **XFER-12**: Adaptive chunk sizing for optimized throughput on stable connections

### Platform Enhancements

- **PLAT-04**: PWA support (installable on mobile home screen)
- **PLAT-05**: Self-hosted signaling server option (replace PeerJS cloud)

### Feature Expansion

- **FEAT-01**: 1-to-many file broadcasting
- **FEAT-02**: Text/clipboard sharing alongside files

## Out of Scope

Explicitly excluded. Documented to prevent scope creep.

| Feature | Reason |
|---------|--------|
| User accounts / authentication | Zero-friction is core value; accounts add onboarding friction |
| Server-side file storage | Contradicts P2P value prop; adds backend infrastructure costs |
| Extra encryption (AES on top of WebRTC) | WebRTC DTLS is sufficient; no server storage means no at-rest concern |
| LAN/offline discovery (AirDrop-style) | Requires server component; internet signaling covers primary use cases |
| Transfer history / file log | Ephemeral sessions communicate privacy; logging raises concerns |
| Custom signaling server (MVP) | PeerJS cloud sufficient at MVP scale; adds ops burden prematurely |

## Traceability

Which phases cover which requirements. Updated during roadmap creation.

| Requirement | Phase | Status |
|-------------|-------|--------|
| CONN-01 | Phase 1 | Complete |
| CONN-02 | Phase 1 | Complete |
| CONN-03 | Phase 1 | Complete |
| CONN-04 | Phase 1 | Complete |
| CONN-05 | Phase 1 | Complete |
| CONN-06 | Phase 1 | Complete |
| CONN-07 | Phase 1 | Complete |
| CONN-08 | Phase 1 | Complete |
| XFER-01 | Phase 2 | Complete |
| XFER-02 | Phase 2 | Complete |
| XFER-03 | Phase 2 | Complete |
| XFER-04 | Phase 2 | Complete |
| XFER-05 | Phase 2 | Complete |
| XFER-06 | Phase 2 | Complete |
| XFER-07 | Phase 2 | Complete |
| XFER-08 | Phase 2 | Complete |
| XFER-09 | Phase 2 | Complete |
| XFER-10 | Phase 2 | Complete |
| UI-01 | Phase 3 | Complete |
| UI-02 | Phase 3 | Complete |
| UI-03 | Phase 3 | Complete |
| UI-04 | Phase 3 | Complete |
| UI-05 | Phase 3 | Complete |
| UI-06 | Phase 3 | Complete |
| UI-07 | Phase 1 | Complete |
| PLAT-01 | Phase 4 | Pending |
| PLAT-02 | Phase 4 | Pending |
| PLAT-03 | Phase 4 | Pending |

**Coverage:**
- v1 requirements: 28 total
- Mapped to phases: 28
- Unmapped: 0 ✓

---
*Requirements defined: 2026-03-10*
*Last updated: 2026-03-10 after roadmap creation — all 28 requirements mapped*
