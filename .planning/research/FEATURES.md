# Feature Research

**Domain:** Browser-based P2P file sharing with QR code connection
**Researched:** 2026-03-10
**Confidence:** HIGH

## Feature Landscape

### Table Stakes (Users Expect These)

Features users assume exist. Missing these = product feels incomplete.

| Feature | Why Expected | Complexity | Notes |
|---------|--------------|------------|-------|
| File selection (drag-drop + file picker) | Every file sharing tool has this; drag-drop is baseline UX | LOW | Both input modes expected; drag-drop especially on desktop |
| Transfer progress indicator | Users need to know if the transfer is working; opaque transfers feel broken | LOW | % complete + bytes transferred; applies to both sender and receiver |
| Cross-platform support (iOS, Android, Windows, Mac) | The whole point of P2P sharing is any-to-any; single-platform kills the use case | MEDIUM | WebRTC works everywhere modern; camera access for QR scan is the tricky part on iOS |
| No account / no signup | Established convention for browser P2P tools (Snapdrop, Wormhole, ShareDrop all do this); friction kills adoption | LOW | Session-based identity is the norm |
| No server-side file storage | Users sending private files expect them not to land on a stranger's server; privacy expectation is strong | MEDIUM | Requires proper WebRTC P2P or explicit "no storage" messaging |
| File name + size preview before download | Receivers need to know what they're accepting; standard in PairDrop, ShareDrop | LOW | Show metadata from sender before initiating download |
| Connection status feedback | Without feedback, users assume things are broken and refresh; this kills transfers | LOW | States: connecting → connected → transferring → complete → error |
| Large file support (500MB+) | Primary use case is photos, videos, large docs; 100MB cap is a dealbreaker | HIGH | Requires chunked transfer + buffer management; 64KB chunks standard |
| Multiple file transfer | Sending a batch of photos is the dominant mobile use case | MEDIUM | Iterate over files, show per-file and overall progress |
| Transfer completion indication | Without a clear "done" signal, users don't know when to close the tab | LOW | Explicit success state on both sender and receiver |
| Error handling with user-visible messaging | Network drops happen; silent failures make users distrust the tool | MEDIUM | Connection lost, timeout, transfer interrupted — all need clear messaging |

### Differentiators (Competitive Advantage)

Features that set the product apart. Not required, but valuable.

| Feature | Value Proposition | Complexity | Notes |
|---------|-------------------|------------|-------|
| QR code as primary connection method | Eliminates link-copying friction for same-room transfers; phone-to-laptop in 2 seconds flat | MEDIUM | Core differentiator per PROJECT.md; competing tools (Snapdrop) use LAN discovery instead, not QR; PairShare uses QR but is newer/less known |
| Instant start (receiver downloads while sender uploads) | Wormhole does this for server-assisted; browser P2P equivalent = streaming chunks as they arrive | HIGH | Requires chunk-streaming protocol; WebRTC DataChannel delivers chunks sequentially so streaming is achievable |
| Transfer speed display (MB/s) | Gives users confidence; transforms a waiting screen into an active status | LOW | Calculate bytes-per-second from chunk timing; display rolling average |
| QR auto-expire after transfer or timeout | Security-conscious users appreciate cleanup; also prevents phantom connections | LOW | 5-minute timeout per PROJECT.md; clear "QR expired" state |
| Copy-link fallback for non-camera devices | Desktop-to-desktop without camera; covers the case where QR scan is impossible | LOW | Copy to clipboard + shareable URL with hash-embedded peer ID |
| Resume capability for interrupted transfers | Large file transfers on mobile are fragile; resume avoids re-sending 400MB after a 1-second drop | HIGH | Track chunk index; on reconnect, sender resumes from last ACK'd chunk — requires state management |
| Transfer speed/chunk optimization for large files | 64KB is conservative; dynamically sizing up on stable connections improves throughput | HIGH | Adaptive chunk sizing; out of scope for MVP but valuable at v1.x |
| "New transfer" reset without page reload | Power users send multiple files in a session; requiring reload kills workflow | LOW | Reset connection state, regenerate QR, clear file list |
| Mobile-first / dark mode UI | Mobile is primary receiver; poor mobile UX creates failed transfers | MEDIUM | TailwindCSS dark: classes; min-touch-target 44px; large QR display for scanning |

### Anti-Features (Commonly Requested, Often Problematic)

Features that seem good but create problems.

| Feature | Why Requested | Why Problematic | Alternative |
|---------|---------------|-----------------|-------------|
| User accounts / authentication | "I want to send files to my contacts" | Adds onboarding friction that directly contradicts the zero-friction value prop; requires a backend, password reset flows, session management | Session-based pairing via QR is stateless and covers the same-room primary use case |
| Server-side file storage | "What if the receiver isn't available?" | Requires backend infrastructure, storage costs, data retention policies, GDPR compliance; contradicts the "no server storage" trust signal | Use QR expiry + retry flow; communicate the real-time requirement upfront |
| 1-to-many broadcasting | "Can I send to multiple people at once?" | Multiplies WebRTC connection complexity exponentially; separate data channels, synchronization, partial failure handling | 1-to-1 is the primary use case; users can send sequentially |
| Extra application-layer encryption | "I want AES-256 on top of WebRTC" | WebRTC already uses DTLS 1.2/1.3 for all DataChannel traffic; double-encrypting adds latency and complexity with no practical security gain | Communicate that WebRTC DTLS is the encryption; Wormhole's approach adds E2E at rest (for server storage) which is not relevant when there's no server storage |
| PWA / installable app | "Make it work offline" | File transfer is inherently online; offline installs create update complexity and platform-specific store requirements with minimal benefit | Ship as a progressive web page; defer PWA to later polish |
| Custom signaling server in MVP | "The PeerJS cloud might be slow" | Adds infrastructure ops burden before product-market fit is established; PeerJS cloud handles signaling fine at small scale | Use PeerJS default cloud server; add self-hosting docs post-validation |
| Transfer history / file log | "I want to see what I sent" | Requires local storage with a deletion/privacy story; creates user concern about what data is being logged | Ephemeral sessions communicate privacy by default |
| LAN / offline discovery (AirDrop-style) | "Should work without internet" | LAN mDNS/WebRTC discovery requires a WebSocket server component and platform-specific browser permissions; Snapdrop requires server; PairDrop requires server | Require internet for PeerJS signaling; document the requirement clearly |

## Feature Dependencies

```
[File Selection]
    └──requires──> [Connection Established]
                       └──requires──> [QR Code Generation]
                                          └──requires──> [PeerJS Peer ID Created]

[Transfer Progress]
    └──requires──> [Chunked Transfer Protocol]
                       └──requires──> [Connection Established]

[Resume Capability]
    └──requires──> [Chunked Transfer Protocol]
    └──requires──> [Chunk Index Tracking]

[QR Auto-Expire]
    └──requires──> [QR Code Generation]
    └──requires──> [Connection State Management]

[Copy-Link Fallback]
    └──requires──> [PeerJS Peer ID Created]
    └──enhances──> [QR Code Generation] (alternative path)

[Transfer Speed Display]
    └──requires──> [Chunked Transfer Protocol]

[File Metadata Preview (receiver side)]
    └──requires──> [Connection Established]
    └──requires──> [Metadata sent as first message before file chunks]

[Multiple File Transfer]
    └──requires──> [Chunked Transfer Protocol]
    └──enhances──> [Transfer Progress] (per-file + overall progress)

["New Transfer" Reset]
    └──requires──> [Connection State Management]
    └──conflicts──> [Active Transfer] (cannot reset during transfer)
```

### Dependency Notes

- **QR Code Generation requires PeerJS Peer ID:** The QR encodes a URL with the peer ID hash-routed, so the peer must be initialized before the QR renders.
- **File Metadata Preview requires pre-transfer handshake:** Sender must send a JSON metadata message (name, size, type, chunk count) before the first chunk; receiver renders preview and awaits user confirmation.
- **Resume Capability requires Chunk Index Tracking:** Both sender and receiver must maintain sequence numbers; this is non-trivial state management and is why it's deferred from MVP core.
- **Multiple File Transfer enhances Transfer Progress:** Progress must display at two levels — per-file and overall (all files) — otherwise batch transfers feel opaque.
- **Copy-Link Fallback and QR Code Generation share the same peer ID:** They are parallel presentation of the same connection data, not separate features.

## MVP Definition

### Launch With (v1)

Minimum viable product — what's needed to validate the concept.

- [ ] File selection via drag-drop and file picker — without this there's nothing to send
- [ ] QR code generation encoding peer connection URL — the core differentiator
- [ ] QR code scanning on receiver device — required to complete the connection
- [ ] Connection status indicators (connecting / connected / error) — without this users refresh and break the connection
- [ ] File metadata preview before download (name, size, type) — receiver must know what they're accepting
- [ ] Chunked file transfer with progress display (% and MB/s) — large files require chunking; progress prevents perceived failure
- [ ] Multiple file support — single-file only is too restrictive for the primary photo-sharing use case
- [ ] Copy-link fallback for desktop-to-desktop — QR scan not always possible
- [ ] QR auto-expire (5-minute timeout) — security hygiene; also cleans up stale connections
- [ ] "New transfer" reset button — users send multiple files in a session
- [ ] Connection error handling with clear messaging — network failures happen; silent failures destroy trust
- [ ] Cross-platform: Android, iOS, Windows, Mac — the core promise requires all four

### Add After Validation (v1.x)

Features to add once core is working.

- [ ] Transfer resume capability — trigger: user feedback that large transfers fail on mobile networks; high complexity, high value
- [ ] Transfer speed optimization / adaptive chunk sizing — trigger: users reporting slow transfers on stable WiFi
- [ ] Better iOS camera permission UX — trigger: iOS user drop-off at QR scan step

### Future Consideration (v2+)

Features to defer until product-market fit is established.

- [ ] PWA / home screen install — why defer: adds update/cache complexity before we know what the sticky use case is
- [ ] Self-hosted signaling server support — why defer: operational complexity; PeerJS cloud is sufficient at MVP scale
- [ ] Text/clipboard sharing alongside files — why defer: out of scope; changes the mental model from file sharing
- [ ] 1-to-many transfers — why defer: multi-connection data channel management is a significant rewrite; primary use case is 1-to-1

## Feature Prioritization Matrix

| Feature | User Value | Implementation Cost | Priority |
|---------|------------|---------------------|----------|
| File selection (drag-drop + picker) | HIGH | LOW | P1 |
| QR code generation | HIGH | LOW | P1 |
| QR code scanning (receiver) | HIGH | MEDIUM | P1 |
| Connection status indicators | HIGH | LOW | P1 |
| Chunked transfer with progress | HIGH | MEDIUM | P1 |
| File metadata preview | HIGH | LOW | P1 |
| Multiple file support | HIGH | MEDIUM | P1 |
| Cross-platform compatibility | HIGH | MEDIUM | P1 |
| Copy-link fallback | MEDIUM | LOW | P1 |
| QR auto-expire | MEDIUM | LOW | P1 |
| "New transfer" reset | MEDIUM | LOW | P1 |
| Error handling + messaging | HIGH | MEDIUM | P1 |
| Transfer speed display (MB/s) | MEDIUM | LOW | P2 |
| Transfer resume capability | HIGH | HIGH | P2 |
| Mobile-first / dark mode UI | MEDIUM | MEDIUM | P2 |
| Adaptive chunk sizing | LOW | HIGH | P3 |
| PWA support | LOW | MEDIUM | P3 |
| 1-to-many transfers | LOW | HIGH | P3 |

**Priority key:**
- P1: Must have for launch
- P2: Should have, add when possible
- P3: Nice to have, future consideration

## Competitor Feature Analysis

| Feature | Snapdrop / PairDrop | Wormhole.app | Our Approach |
|---------|---------------------|--------------|--------------|
| Connection method | LAN auto-discovery (same network only) or QR pairing code | URL link sharing | QR-first with URL fallback — works same-room and cross-network |
| File size limit | Unlimited (P2P) | 10GB (server) / unlimited (P2P for >5GB) | Unlimited (pure P2P); target 500MB+ validated |
| Server storage | None (Snapdrop/PairDrop are pure P2P) | Yes, 24-hour server storage | None — pure P2P, no server storage |
| Encryption | WebRTC DTLS (in-transit) | AES-128-GCM end-to-end (including at-rest on server) | WebRTC DTLS (sufficient since no server storage) |
| Account required | No | No | No |
| Transfer progress | Yes | Yes (streaming start) | Yes (% + MB/s) |
| QR code | PairDrop: pairing code or QR for internet transfers | No | Yes — primary connection method |
| Resume | No | No | Planned for v1.x |
| Cross-platform | Yes (all modern browsers) | Yes | Yes (critical requirement) |
| Link expiry | No | 24 hours or download count | 5-minute QR expiry |
| Streaming download | No (complete then download) | Yes (start download during upload) | Partial: chunks arrive sequentially, trigger download at completion |

## Sources

- [PairDrop on GitHub](https://github.com/schlagmichdoch/PairDrop) — feature list from README (HIGH confidence)
- [Wormhole.app — About page](https://wormhole.app/about) — design principles and features (HIGH confidence)
- [Wormhole.app — Security Design](https://wormhole.app/security) — encryption approach (HIGH confidence)
- [PairShare QR Code Sharing](https://pairshare.io/qr-code-sharing) — QR P2P UX patterns (MEDIUM confidence)
- [5 Free Browser-Based P2P File Sharing Sites — GeekChamp](https://geekchamp.com/5-free-browser-based-p2p-file-sharing-sites-with-no-size-limits/) — table stakes survey (MEDIUM confidence)
- [WebRTC DataChannel file transfer — webrtc.link](https://webrtc.link/en/articles/rtcdatachannel-usage-and-message-size-limits/) — chunk size guidance (HIGH confidence)
- [TURN Server for WebRTC — VideoSDK](https://www.videosdk.live/developer-hub/webrtc/turn-server-for-webrtc) — NAT traversal and connection reliability (HIGH confidence)
- [Snapdrop vs Wormhole comparison — SaaSHub](https://www.saashub.com/compare-snapdrop-vs-wormhole-app) — competitor feature comparison (MEDIUM confidence)

---
*Feature research for: P2P file sharing with QR code (browser-based, WebRTC)*
*Researched: 2026-03-10*
