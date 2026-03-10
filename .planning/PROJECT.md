# P2P File Sharing with QR Code

## What This Is

A peer-to-peer file sharing web app where users transfer files directly between devices using WebRTC — no server storage, no accounts. Instead of sharing links, the sender displays a QR code that the receiver scans to connect and download. Think WeTransfer, but fully P2P and QR-first.

## Core Value

Any two devices (phone, laptop, any OS) can transfer files directly by scanning a QR code — zero friction, zero signup, zero server storage.

## Requirements

### Validated

(None yet — ship to validate)

### Active

- [ ] Sender can drag-drop or select files and generate a QR code for the transfer
- [ ] Receiver can scan QR code to auto-connect and download files
- [ ] Real-time transfer progress for both sender and receiver
- [ ] Works across devices: phone-to-phone, phone-to-laptop, laptop-to-laptop, Android-to-iOS
- [ ] Dark mode, mobile-first, minimal UI
- [ ] QR encodes a URL with hash routing for static host compatibility
- [ ] Copy-link fallback for desktop-to-desktop sharing
- [ ] File metadata preview (name, size, type) before accepting download
- [ ] Connection status indicators throughout the flow
- [ ] Chunked transfer for large files (64KB chunks, ArrayBuffer)
- [ ] Multiple file support
- [ ] Transfer speed indicator (MB/s)
- [ ] Auto-expire QR after transfer or timeout (5 min)
- [ ] "New transfer" button to reset
- [ ] Connection error handling with retry
- [ ] Chunked transfer with resume capability

### Out of Scope

- User accounts / authentication — zero-friction is the core value
- Server-side file storage — fully P2P, no backend storage
- 1-to-many transfers — 1-to-1 only for this version
- Offline/LAN mode — internet required for PeerJS signaling
- Extra encryption layer — WebRTC's built-in DTLS is sufficient
- PWA support — defer to later polish
- Custom signaling server — use PeerJS cloud for MVP

## Context

- Cross-platform is critical: Android, iOS, Windows, Mac all need to work
- Primary scenarios are same-room transfers: phone-to-phone, phone-to-laptop
- QR scanning is the primary connection method; link sharing is fallback
- Will be deployed to a static host (Vercel, Netlify, or GitHub Pages)
- No backend infrastructure — everything runs client-side except PeerJS signaling
- Target file sizes up to 500MB minimum

## Constraints

- **Tech stack**: React + Vite + TypeScript + TailwindCSS — decided
- **P2P library**: PeerJS (WebRTC wrapper) — decided
- **QR libraries**: qrcode.react (generate) + html5-qrcode (scan) — decided
- **Signaling**: PeerJS default cloud server (free) — decided for MVP
- **Routing**: Hash routing (#) for static host compatibility — decided
- **Hosting**: Static host (no server-side capabilities) — decided
- **Chunk size**: ~64KB for WebRTC data channel transfer — decided
- **Transfer format**: ArrayBuffer (not base64) — decided

## Key Decisions

| Decision | Rationale | Outcome |
|----------|-----------|---------|
| PeerJS over simple-peer | Higher-level API, built-in cloud signaling, simpler setup | — Pending |
| QR-first over link-first | Core differentiator; optimized for same-room mobile transfers | — Pending |
| Hash routing | Works on any static host without server config | — Pending |
| 64KB chunks | Balance between transfer speed and WebRTC buffer management | — Pending |
| No auth/accounts | Zero friction is the core value proposition | — Pending |
| 1-to-1 only | Simplifies data channel management; covers primary use cases | — Pending |

---
*Last updated: 2026-03-10 after initialization*
