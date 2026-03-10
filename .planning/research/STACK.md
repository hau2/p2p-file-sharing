# Stack Research

**Domain:** P2P file sharing web app (WebRTC + QR code, static-hosted)
**Researched:** 2026-03-10
**Confidence:** HIGH (core stack pre-decided and verified; QR scanner choice is MEDIUM due to maintenance concerns)

---

## Recommended Stack

### Core Technologies

| Technology | Version | Purpose | Why Recommended |
|------------|---------|---------|-----------------|
| React | ^19.1 | UI framework | Industry standard for component-based UIs; React 19 brings improved concurrent features; hooks model maps well to connection state lifecycle |
| TypeScript | ^5.7 | Type safety | Essential for modeling transfer state machines, chunk sequencing, and connection events — runtime bugs in P2P are hard to debug without types |
| Vite | ^7.3 | Build tool + dev server | Fastest HMR in the ecosystem; native ESM; no config needed for React + TS; v7 is current stable (v8/Rolldown is beta, not yet production-ready) |
| TailwindCSS | ^4.2 | Styling | v4 is current stable; zero-config with Vite; utility-first maps well to mobile-first dark-mode UI; 5x faster builds than v3 |
| PeerJS | ^1.5.5 | WebRTC abstraction | Higher-level API over raw RTCPeerConnection + RTCDataChannel; built-in cloud signaling server (0-config MVP); handles ICE negotiation; last published ~Jun 2025 |
| react-router | ^7.13 | Hash routing | v7 consolidates react-router-dom into single package; `createHashRouter` is the v7 way to do hash routing for static hosts |

### Supporting Libraries

| Library | Version | Purpose | When to Use |
|---------|---------|---------|-------------|
| qrcode.react | ^4.2 | QR code generation | Sender side: render peer ID as scannable QR; supports SVG and Canvas output; ships with TypeScript types |
| @yudiel/react-qr-scanner | ^2.5 | QR code scanning | Receiver side: camera-based QR decode; actively maintained (v2.5.1, published ~Jan 2026); wraps ZXing/BarcodeDetector API; supports React 19; ~49K weekly downloads |
| clsx | ^2.1 | Conditional classNames | Combining Tailwind classes conditionally (e.g., connection status indicators); tiny and tree-shakeable |

### Development Tools

| Tool | Purpose | Notes |
|------|---------|-------|
| @vitejs/plugin-react | Vite React transform | Required for JSX + Fast Refresh; use the Babel variant (not SWC) if you encounter issues with PeerJS's CommonJS internals |
| eslint + @typescript-eslint | Linting | Catch async/await misuse in data channel callbacks; use eslint v9 flat config |
| prettier | Formatting | Pair with TailwindCSS prettier plugin for class sorting |
| vite-plugin-pwa | (deferred) | PWA support is out of scope for MVP per PROJECT.md |

---

## Installation

```bash
# Bootstrap (Vite scaffolding handles React + TS)
npm create vite@latest . -- --template react-ts

# Core runtime
npm install peerjs react-router qrcode.react @yudiel/react-qr-scanner clsx

# Styling
npm install tailwindcss @tailwindcss/vite

# Dev dependencies
npm install -D eslint @typescript-eslint/eslint-plugin @typescript-eslint/parser prettier
```

**TailwindCSS v4 Vite setup** (no `tailwind.config.js` needed — v4 uses CSS-first config):

```ts
// vite.config.ts
import tailwindcss from '@tailwindcss/vite'
export default { plugins: [react(), tailwindcss()] }
```

```css
/* src/index.css */
@import "tailwindcss";
```

---

## Alternatives Considered

| Recommended | Alternative | When to Use Alternative |
|-------------|-------------|-------------------------|
| PeerJS 1.5.5 | simple-peer | simple-peer gives lower-level access to RTCDataChannel; use it only if PeerJS's double-chunking (see Pitfalls) becomes an unresolvable bottleneck — it requires you to implement signaling yourself |
| PeerJS 1.5.5 | Raw WebRTC | Only if you need precise bufferedAmount control from day one and want no abstraction overhead; adds ~200 lines of ICE/SDP boilerplate |
| @yudiel/react-qr-scanner | html5-qrcode | html5-qrcode is in maintenance mode (last release 3 years ago, author explicitly halted contributions); do not use for new projects |
| @yudiel/react-qr-scanner | nimiq/qr-scanner | qr-scanner is excellent (lightweight, WASM-based decode) but is a vanilla JS library requiring manual React integration; @yudiel/react-qr-scanner already wraps a similar engine |
| react-router v7 | wouter | wouter is smaller (~2KB) and supports hash routing natively; valid choice if bundle size is critical; however react-router v7 has better TypeScript integration and type-safe routes |
| TailwindCSS v4 | CSS Modules | CSS Modules are fine but Tailwind's utility classes eliminate the context-switch between JSX and CSS files; particularly valuable for rapid mobile-first dark mode implementation |
| Vite 7 | Vite 8 (beta) | Vite 8 uses Rolldown for faster builds but is still in beta (as of Mar 2026); use Vite 7 for production stability |
| zustand (if needed) | Redux Toolkit | Redux adds unnecessary boilerplate for a single-session, no-persistence app; if state complexity grows beyond React's built-in hooks, reach for zustand first |

---

## What NOT to Use

| Avoid | Why | Use Instead |
|-------|-----|-------------|
| html5-qrcode | Explicitly in maintenance mode since ~2022; author halted bug fixes and PRs; last release 2.3.8 is 3 years old | @yudiel/react-qr-scanner |
| simple-peer | Unmaintained (last release 2021, repo shows minimal activity); feross/simple-peer has known memory issues with large file transfers | PeerJS |
| Socket.io for signaling | Adds a server dependency; PeerJS cloud covers signaling for free in MVP | PeerJS cloud signaling |
| base64 encoding for file transfer | 33% size overhead; slower encode/decode; PROJECT.md already specifies ArrayBuffer | ArrayBuffer with manual chunking |
| react-qr-reader (v2/v3) | Abandoned; v3 beta was never finished; uses deprecated MediaStream API patterns | @yudiel/react-qr-scanner |
| Redux / Redux Toolkit | No persistence, no multi-user, single session — Redux is overkill; adds significant boilerplate | React useState/useReducer + useContext, or zustand if needed |
| Next.js | SSR framework adds unnecessary complexity for a fully static client-side app; no server needed | Vite + React SPA |
| TailwindCSS v3 | v4 is current stable with 5x faster builds and CSS-first config; v3 requires tailwind.config.js and PostCSS setup | TailwindCSS v4 |

---

## Stack Patterns by Variant

**For QR generation (sender side):**
- Use `qrcode.react` SVG variant (not Canvas) — SVG scales crisply on high-DPI mobile screens and is more accessible

**For QR scanning (receiver side):**
- Use `@yudiel/react-qr-scanner` with `constraints={{ facingMode: 'environment' }}` to default to the rear camera on mobile
- Always request camera permission before rendering the scanner component to avoid blank-screen errors on iOS Safari

**For file chunking:**
- Implement custom chunking at the application layer (64KB per PROJECT.md) with explicit backpressure control — do NOT rely on PeerJS's internal chunking (`chunked: true`) alone for files > 100MB because PeerJS accumulates reassembled chunks in memory before delivering them, causing browser OOM crashes at ~500MB
- Monitor `dataChannel.bufferedAmount` and pause sending when it exceeds `bufferedAmountLowThreshold`

**For TURN relay (cellular/restrictive networks):**
- PeerJS cloud provides STUN but NOT TURN — direct WebRTC will fail for ~10-15% of connections behind symmetric NAT
- For MVP: accept this limitation (same-room transfers on WiFi almost never require TURN)
- For post-MVP: configure PeerJS with Metered or OpenRelay free TURN servers

**For hash routing:**
- Use `createHashRouter` from `react-router` (v7 API), not the legacy `<HashRouter>` component
- Encode the peer ID in the hash: `/#/receive/{peerId}` — this URL never hits the server

---

## Version Compatibility

| Package | Compatible With | Notes |
|---------|-----------------|-------|
| peerjs@1.5.5 | React 18/19, Vite 6/7 | PeerJS ships as a UMD bundle; Vite may warn about mixed module formats — add `optimizeDeps: { include: ['peerjs'] }` to vite.config.ts |
| qrcode.react@4.2 | React 18/19 | v4 dropped IE11 support; ships with its own TypeScript types (no @types needed) |
| @yudiel/react-qr-scanner@2.5 | React 18/19 | Requires camera permission; iOS Safari 14.5+ and Android Chrome 88+ for BarcodeDetector API |
| tailwindcss@4.2 | Vite 7 via @tailwindcss/vite | v4 does NOT use PostCSS by default; use the dedicated Vite plugin — do not add tailwindcss to postcss.config.js |
| react-router@7.13 | React 18/19 | v7 drops react-router-dom as a separate package; install `react-router` only |

---

## PeerJS Configuration Reference

```typescript
import Peer from 'peerjs'

const peer = new Peer({
  // Use PeerJS default cloud for MVP (no config needed)
  // Post-MVP: add iceServers for TURN relay
  config: {
    iceServers: [
      { urls: 'stun:stun.l.google.com:19302' },
      // Add Metered/OpenRelay TURN here when needed
    ]
  }
})
```

---

## Sources

- [peerjs on npm](https://www.npmjs.com/package/peerjs) — version 1.5.5, published ~Jun 2025 (MEDIUM confidence — npm search result)
- [peers/peerjs GitHub](https://github.com/peers/peerjs) — release history verified
- [qrcode.react on npm](https://www.npmjs.com/package/qrcode.react) — version 4.2.0, published ~Mar 2025 (MEDIUM confidence)
- [@yudiel/react-qr-scanner on npm](https://www.npmjs.com/package/@yudiel/react-qr-scanner) — version 2.5.1, published ~Jan 2026 (MEDIUM confidence — search result)
- [html5-qrcode maintenance mode notice](https://github.com/mebjas/html5-qrcode) — author halted contributions, last release 2.3.8 (HIGH confidence — official repo)
- [TailwindCSS v4.0 release](https://tailwindcss.com/blog/tailwindcss-v4) — v4.2.1 current, 5x faster builds (HIGH confidence — official blog)
- [Vite releases](https://vite.dev/releases) — v7.3.1 current stable (HIGH confidence — official site)
- [react-router v7 npm](https://www.npmjs.com/package/react-router) — v7.13.1, react-router-dom merged into react-router (MEDIUM confidence — search result)
- [WebRTC DataChannel file transfer sample](https://webrtc.github.io/samples/src/content/datachannel/filetransfer/) — chunking and backpressure patterns (HIGH confidence — official WebRTC samples)
- [PeerJS large file transfer memory issues](https://github.com/feross/simple-peer/issues/393) — confirmed OOM at ~1.5GB with PeerJS internal chunking (MEDIUM confidence — community issue report)
- [RTCDataChannel message size limits guide](https://webrtc.link/en/articles/rtcdatachannel-usage-and-message-size-limits/) — 16KB safe chunk size cross-browser (MEDIUM confidence)

---

*Stack research for: P2P file sharing web app with WebRTC + QR code*
*Researched: 2026-03-10*
