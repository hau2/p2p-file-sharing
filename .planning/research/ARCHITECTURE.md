# Architecture Research

**Domain:** Browser-based P2P file sharing (WebRTC + QR code)
**Researched:** 2026-03-10
**Confidence:** HIGH

## Standard Architecture

### System Overview

```
┌──────────────────────────────────────────────────────────────────────┐
│                         SENDER BROWSER                               │
│                                                                      │
│  ┌──────────────┐   ┌──────────────┐   ┌──────────────────────────┐  │
│  │  File Input  │   │  QR Display  │   │  Transfer Progress UI    │  │
│  │  (drag/drop) │   │  (qrcode.    │   │  (speed, %, status)      │  │
│  │              │   │   react)     │   │                          │  │
│  └──────┬───────┘   └──────┬───────┘   └────────────┬─────────────┘  │
│         │                  │                        │               │
│  ┌──────▼──────────────────▼────────────────────────▼─────────────┐  │
│  │                    Transfer State Machine                       │  │
│  │  idle → awaiting_peer → connected → transferring → complete    │  │
│  └──────────────────────────────┬──────────────────────────────────┘  │
│                                 │                                   │
│  ┌──────────────────────────────▼──────────────────────────────────┐  │
│  │                  usePeer / PeerJS Wrapper                        │  │
│  │  (Peer instance, DataConnection, chunk queue, backpressure)      │  │
│  └──────────────────────────────┬──────────────────────────────────┘  │
└─────────────────────────────────┼───────────────────────────────────┘
                                  │ WebSocket (signaling only)
                        ┌─────────▼─────────┐
                        │  PeerJS Cloud      │
                        │  Signaling Server  │
                        │  (peerjs.com)      │
                        └─────────┬─────────┘
                                  │ WebSocket (signaling only)
┌─────────────────────────────────┼───────────────────────────────────┐
│                         RECEIVER BROWSER                             │
│                                                                      │
│  ┌──────────────────────────────▼──────────────────────────────────┐  │
│  │                  usePeer / PeerJS Wrapper                        │  │
│  │  (Peer instance, DataConnection, chunk assembly, progress)       │  │
│  └──────────────────────────────┬──────────────────────────────────┘  │
│                                 │                                   │
│  ┌──────────────────────────────▼──────────────────────────────────┐  │
│  │                    Transfer State Machine                       │  │
│  │  idle → connecting → metadata_preview → receiving → complete    │  │
│  └──────┬──────────────────────┬────────────────────────┬──────────┘  │
│         │                      │                        │            │
│  ┌──────▼───────┐   ┌──────────▼────────┐   ┌──────────▼──────────┐  │
│  │  QR Scanner  │   │  File Metadata    │   │  Transfer Progress  │  │
│  │  (html5-     │   │  Preview (accept/ │   │  + Download Trigger │  │
│  │   qrcode)    │   │  reject)          │   │                     │  │
│  └──────────────┘   └───────────────────┘   └─────────────────────┘  │
└──────────────────────────────────────────────────────────────────────┘

                  ┌──────────────────────────────────┐
                  │        STUN Servers               │
                  │  (Google public, PeerJS default)  │
                  │  Used once during ICE negotiation  │
                  └──────────────────────────────────┘

     After signaling: direct RTCDataChannel between peers (DTLS encrypted)
```

### Component Responsibilities

| Component | Responsibility | Typical Implementation |
|-----------|----------------|------------------------|
| File Input | Accept user files, expose File objects and metadata | `<input type="file">` + drag-drop event handlers |
| QR Display | Encode peer ID + hash URL into scannable QR | `qrcode.react` `<QRCodeSVG>` component |
| QR Scanner | Decode camera frames into peer ID URL string | `html5-qrcode` library, camera permission handling |
| Transfer State Machine | Single source of truth for connection/transfer lifecycle | `useReducer` hook or Zustand store |
| usePeer hook | Wrap PeerJS lifecycle: create Peer, open DataConnection, send/receive | Custom React hook owning PeerJS `Peer` instance |
| Chunk Sender | Split File into 64KB ArrayBuffers, respect `bufferedAmount` backpressure | FileReader + `bufferedamountlow` event loop |
| Chunk Assembler | Accumulate received ArrayBuffers, reassemble into Blob for download | Array of ArrayBuffers + final `Blob` construction |
| File Metadata Preview | Show name/size/type to receiver before accepting | Simple display component fed from first message |
| Progress Tracker | Compute transfer % and MB/s, expose to UI | Derived from bytes-received vs total-bytes |
| PeerJS Cloud Signaling | Exchange SDP offer/answer and ICE candidates between peers | External: `0.peerjs.com` (WebSocket) |
| STUN Servers | Help peers discover public IP/port for direct connection | External: Google STUN, PeerJS default STUN |

## Recommended Project Structure

```
src/
├── hooks/                   # WebRTC and peer lifecycle
│   ├── usePeer.ts           # PeerJS Peer instance, connection management
│   ├── useFileTransfer.ts   # Chunk send/receive logic, progress tracking
│   └── useQRScanner.ts      # html5-qrcode camera integration
│
├── store/                   # Global transfer state
│   └── transferStore.ts     # Zustand store: state machine, file metadata
│
├── components/
│   ├── sender/
│   │   ├── FileDropzone.tsx      # Drag-drop + file picker
│   │   ├── QRDisplay.tsx         # qrcode.react QR + copy-link fallback
│   │   └── SenderProgress.tsx    # Upload speed, progress bar, status
│   │
│   ├── receiver/
│   │   ├── QRScanner.tsx         # Camera scanner (html5-qrcode)
│   │   ├── MetadataPreview.tsx   # File name/size/type + accept/reject
│   │   └── ReceiverProgress.tsx  # Download speed, progress bar
│   │
│   └── shared/
│       ├── ConnectionStatus.tsx  # Connection state indicator
│       ├── ErrorBanner.tsx       # Error display + retry action
│       └── NewTransferButton.tsx # Reset to idle state
│
├── pages/
│   ├── SenderPage.tsx       # Route: / — file selection + QR display
│   └── ReceiverPage.tsx     # Route: /#/:peerId — scanner + download
│
├── lib/
│   ├── peer.ts              # PeerJS configuration constants
│   ├── chunker.ts           # File → ArrayBuffer chunk utilities
│   └── assembler.ts         # ArrayBuffer[] → Blob reassembly
│
└── types/
    └── transfer.ts          # TransferState, FileMetadata, ChunkMessage types
```

### Structure Rationale

- **hooks/:** Isolates all WebRTC side effects from React components. Components call hooks, never touch PeerJS directly. Makes testing and replacement straightforward.
- **store/:** A single Zustand store owns the state machine. Avoids prop-drilling connection state across sender/receiver component trees.
- **components/sender + receiver:** Separated because the two roles have entirely different UI flows and are never shown simultaneously.
- **components/shared/:** Cross-cutting UI concerns (error states, reset) shared between roles without coupling sender to receiver.
- **lib/:** Pure functions with no React dependency. Chunker and assembler are stateless utilities — easy to unit test and easy to swap.
- **pages/:** Thin routing layer — each page wires hooks and components together but contains no business logic.

## Architectural Patterns

### Pattern 1: State Machine for Transfer Lifecycle

**What:** Model the entire connection-to-transfer flow as an explicit finite state machine with defined transitions (idle → awaiting_peer → connected → transferring → complete → error).

**When to use:** Any time async multi-step operations have strict ordering requirements and invalid transitions must be rejected.

**Trade-offs:** Slightly more upfront code than ad-hoc boolean flags; pays off immediately when debugging race conditions or connection retries.

**Example:**
```typescript
type TransferState =
  | { status: 'idle' }
  | { status: 'awaiting_peer'; peerId: string }
  | { status: 'connected'; conn: DataConnection }
  | { status: 'metadata_preview'; metadata: FileMetadata; conn: DataConnection }
  | { status: 'transferring'; metadata: FileMetadata; bytesTotal: number; bytesReceived: number }
  | { status: 'complete'; blob: Blob; metadata: FileMetadata }
  | { status: 'error'; message: string; retryable: boolean };
```

### Pattern 2: Backpressure-Aware Chunk Sender

**What:** Instead of dumping all chunks into `dataChannel.send()` at once (which buffers everything in memory and can crash Chrome at ~16MB), send the next chunk only when `bufferedamountlow` fires, keeping the buffer under a threshold.

**When to use:** Any file transfer over a few megabytes through WebRTC data channels.

**Trade-offs:** Slightly more complex send loop than naive iteration; required for files >5MB.

**Example:**
```typescript
const CHUNK_SIZE = 64 * 1024; // 64KB
const BUFFER_THRESHOLD = 256 * 1024; // 256KB — pause sending above this

function sendWithBackpressure(conn: DataConnection, file: File) {
  const channel = (conn as any)._dc as RTCDataChannel;
  channel.bufferedAmountLowThreshold = BUFFER_THRESHOLD;
  let offset = 0;

  const sendNextChunk = () => {
    if (offset >= file.size) return; // done
    if (channel.bufferedAmount > BUFFER_THRESHOLD) return; // wait for low event
    const slice = file.slice(offset, offset + CHUNK_SIZE);
    slice.arrayBuffer().then(buf => {
      channel.send(buf);
      offset += buf.byteLength;
      sendNextChunk(); // recurse while buffer is clear
    });
  };

  channel.addEventListener('bufferedamountlow', sendNextChunk);
  sendNextChunk(); // kick off
}
```

### Pattern 3: Hash-Encoded Peer ID for Static Hosting

**What:** The sender's peer ID is embedded in the URL as a hash fragment (`/#/receive/PEER_ID`). The QR code encodes this full URL. When receiver scans and navigates, the ReceiverPage extracts the peer ID from `window.location.hash` and initiates the connection.

**When to use:** Hosting on Vercel, Netlify, GitHub Pages — any static host that cannot handle server-side routing.

**Trade-offs:** Limits peer ID to URL-safe characters (PeerJS IDs are safe by default); hash fragment is never sent to the server, preserving some privacy.

**Example:**
```typescript
// Sender: build sharable URL
const shareUrl = `${window.location.origin}/#/receive/${peer.id}`;

// Receiver: extract peer ID from hash
const peerId = window.location.hash.split('/').pop();
conn = peer.connect(peerId);
```

## Data Flow

### Sender Flow (file selection → QR → transfer)

```
User selects files
    ↓
FileDropzone emits File[]
    ↓
transferStore: idle → awaiting_peer
    ↓
usePeer: creates Peer(randomId) → registers with PeerJS signaling server
    ↓
QRDisplay encodes: origin + /#/receive/ + peerId → QR image
    ↓
Receiver scans QR, navigates to URL, calls peer.connect(senderId)
    ↓
PeerJS signaling: SDP offer/answer + ICE candidates exchanged over WebSocket
    ↓
transferStore: awaiting_peer → connected
    ↓
usePeer: DataConnection 'open' event fires
    ↓
useFileTransfer: sends JSON metadata message {name, size, type, totalChunks}
    ↓
Receiver sends acceptance signal back
    ↓
transferStore: connected → transferring
    ↓
useFileTransfer: backpressure chunk loop sends ArrayBuffer chunks
    ↓
Progress events update transferStore.bytesReceived (on receiver)
    ↓
useFileTransfer: final sentinel chunk / totalChunks count reached
    ↓
assembler.ts: ArrayBuffer[] → Blob → URL.createObjectURL()
    ↓
transferStore: transferring → complete
    ↓
ReceiverProgress: triggers auto-download + shows "New transfer"
```

### Signaling Flow (how peers find each other)

```
Sender                  PeerJS Cloud             Receiver
  │                          │                       │
  ├─── WebSocket connect ───→│                       │
  ├─── register(peerId) ────→│                       │
  │                          │                       │
  │   [QR scanned, receiver navigates to URL]        │
  │                          │←── WebSocket connect ─┤
  │                          │←── connect(peerId) ───┤
  │                          │                       │
  │←── SDP offer ────────────│←── SDP offer ─────────┤
  ├─── SDP answer ──────────→│──── SDP answer ──────→│
  │←── ICE candidates ───────│←── ICE candidates ────┤
  ├─── ICE candidates ──────→│──── ICE candidates ──→│
  │                          │                       │
  │◄══════════════ Direct RTCDataChannel (DTLS) ═════►│
  │             (signaling server no longer needed)   │
```

### State Updates

```
PeerJS events (DataConnection, Peer)
    ↓ (event handlers in usePeer)
transferStore dispatch(action)
    ↓ (Zustand state update)
React components re-render
    ↓ (derived UI: QR, progress bars, file preview, error banners)
User sees updated state
```

### Key Data Flows

1. **File metadata:** Sender → JSON message on DataConnection → Receiver's MetadataPreview component (before any binary data is sent).
2. **File chunks:** Sender → sequential 64KB ArrayBuffer messages → Receiver's chunk assembler array → final Blob.
3. **Progress:** Receiver counts incoming bytes against `metadata.size`, derives % and MB/s, writes to store, Progress component reads.
4. **Connection signals:** PeerJS events (`open`, `close`, `error`) map to state machine transitions in the store, driving UI state globally.

## Scaling Considerations

This is a P2P app with no server-side file storage, so "scaling" refers to two distinct concerns: signaling server load and transfer reliability.

| Scale | Architecture Adjustments |
|-------|--------------------------|
| 0-1k concurrent sessions | PeerJS free cloud handles this comfortably — no changes needed |
| 1k-10k sessions | Monitor PeerJS cloud limits; consider self-hosting `peerjs-server` on a small VPS |
| 10k+ sessions | Self-host `peerjs-server` behind a load balancer; add TURN server for users behind symmetric NAT |

### Scaling Priorities

1. **First bottleneck:** PeerJS free cloud signaling rate limits. Mitigation: self-host `peerjs-server` (it is open source and lightweight — a $5/month VPS handles tens of thousands of sessions).
2. **Second bottleneck:** TURN relay capacity. ~10-15% of WebRTC connections fail NAT traversal and require a TURN relay. For high traffic, this becomes expensive bandwidth. Mitigation: Cloudflare Calls TURN or Metered.ca TURN are affordable options.

## Anti-Patterns

### Anti-Pattern 1: Sending All Chunks Without Backpressure

**What people do:** Loop over file slices and call `conn.send(chunk)` for each one in a tight `for` loop.

**Why it's wrong:** WebRTC's SCTP buffer holds data in memory on the sender side. Chrome closes the data channel when `bufferedAmount` exceeds ~16MB. With large files (>50MB), this causes silent connection drops mid-transfer.

**Do this instead:** Listen to `bufferedamountlow` events and only send the next chunk when the buffer has drained below the threshold. See Pattern 2 above.

### Anti-Pattern 2: Storing Entire File in Memory on Receiver

**What people do:** Accumulate all chunks in a flat `Uint8Array` pre-allocated to `metadata.size` bytes.

**Why it's wrong:** For 500MB files, this allocates 500MB in the browser's JS heap immediately. Mobile browsers (iOS Safari especially) will terminate the tab under memory pressure before the transfer completes.

**Do this instead:** Accumulate chunks as an `ArrayBuffer[]` array and construct the `Blob` at the end using `new Blob(chunks, { type: metadata.type })`. Blob construction is lazy — the browser can use disk-backed storage and doesn't hold all bytes in the heap simultaneously.

### Anti-Pattern 3: Encoding the Entire SDP in the QR Code

**What people do:** Encode the full WebRTC SDP offer (hundreds of bytes of text) directly into the QR code for "serverless" signaling.

**Why it's wrong:** SDP is 300-600+ bytes, which generates a very dense QR code that mobile cameras struggle to scan reliably, especially in low light or at arm's length.

**Do this instead:** Use a signaling server (PeerJS cloud) and encode only the peer ID (a short alphanumeric string) in the QR code. The project has already decided on this approach.

### Anti-Pattern 4: Polling for Connection State with `setInterval`

**What people do:** Use `setInterval` to check `peer.connections` or connection readiness state.

**Why it's wrong:** PeerJS emits events for all state transitions (`open`, `close`, `error`, `iceStateChanged`). Polling creates timing bugs and burns CPU.

**Do this instead:** Map PeerJS events directly to state machine transitions in the `usePeer` hook. All connection state changes are event-driven.

### Anti-Pattern 5: Putting PeerJS Logic Directly in Components

**What people do:** Create a `Peer` instance inside a component's `useEffect`, handle all DataConnection events inline in JSX files.

**Why it's wrong:** PeerJS connection lifecycle doesn't map cleanly to React component lifecycle. Components unmount/remount (especially in Strict Mode), causing duplicate Peer instances and connection leaks.

**Do this instead:** Isolate PeerJS in a custom `usePeer` hook (or a Zustand store action). The hook owns the `Peer` instance behind a `useRef`, calls `peer.destroy()` in cleanup, and exposes only derived state to components.

## Integration Points

### External Services

| Service | Integration Pattern | Notes |
|---------|---------------------|-------|
| PeerJS Cloud (`0.peerjs.com`) | WebSocket via PeerJS SDK — no direct integration needed | Free tier; rate limits not publicly documented; self-host for production |
| Google STUN (`stun.l.google.com:19302`) | Configured in PeerJS `config.iceServers` — default | No auth required; used only during ICE negotiation, not during transfer |
| TURN server (optional) | Configured in `config.iceServers` with credentials | Needed for users behind symmetric NAT (~10-15% of connections); PeerJS cloud includes basic TURN support |

### Internal Boundaries

| Boundary | Communication | Notes |
|----------|---------------|-------|
| Components ↔ Transfer state | Zustand store (subscribe/read) | Components never call PeerJS directly |
| Components ↔ PeerJS | Via `usePeer` / `useFileTransfer` hooks | PeerJS events map to store actions inside hooks |
| `usePeer` ↔ `useFileTransfer` | Shared DataConnection ref via store or hook composition | `usePeer` owns connection; `useFileTransfer` uses it to send/receive |
| `useFileTransfer` ↔ `lib/chunker` | Direct function calls (pure utils) | No React state inside chunker/assembler |
| SenderPage ↔ ReceiverPage | URL hash only (peer ID in route) | Pages never communicate directly; entirely separate render trees |

## Build Order (Dependencies)

The components above have clear dependencies that inform implementation order:

```
1. lib/chunker + lib/assembler        (pure utils, no dependencies)
       ↓
2. types/transfer.ts                  (shared type definitions)
       ↓
3. store/transferStore.ts             (state machine, depends on types)
       ↓
4. hooks/usePeer.ts                   (PeerJS integration, depends on store)
       ↓
5. hooks/useFileTransfer.ts           (depends on usePeer + chunker/assembler)
       ↓
6. hooks/useQRScanner.ts              (independent, depends on html5-qrcode)
       ↓
7. components/shared/                 (connection status, errors — depend on store)
       ↓
8. components/sender/ + components/receiver/  (depend on all hooks + shared)
       ↓
9. pages/SenderPage + ReceiverPage    (wire everything together)
```

**Rationale:** Pure utilities and types first enables everything else. The state machine (store) must exist before hooks that dispatch to it. Hooks must exist before components that call them. Pages are the final integration layer and should be built last.

## Sources

- [PeerJS Architecture — DeepWiki](https://deepwiki.com/peers/peerjs) — HIGH confidence (authoritative generated from source)
- [WebRTC Peer Connections — webrtc.org](https://webrtc.org/getting-started/peer-connections) — HIGH confidence (official)
- [RTCDataChannel bufferedAmount — MDN](https://developer.mozilla.org/en-US/docs/Web/API/RTCDataChannel/bufferedAmount) — HIGH confidence (official)
- [Using WebRTC Data Channels — MDN](https://developer.mozilla.org/en-US/docs/Web/API/WebRTC_API/Using_data_channels) — HIGH confidence (official)
- [Large Data Channel Messages — Mozilla WebRTC Blog](https://blog.mozilla.org/webrtc/large-data-channel-messages/) — HIGH confidence (official Mozilla)
- [React WebRTC File Transfer (FullStack Labs)](https://www.fullstack.com/labs/resources/blog/creating-a-simple-file-transfer-webrtc-react-web-application) — MEDIUM confidence (implementation article)
- [WebRTC and Buffers — GetStream](https://getstream.io/resources/projects/webrtc/advanced/buffers/) — MEDIUM confidence (practitioner article)
- [Hybrid P2P Architecture — WebRTC.ventures, Jan 2026](https://webrtc.ventures/2026/01/reduce-webrtc-infrastructure-costs-with-a-hybrid-p2p-architecture/) — MEDIUM confidence (recent industry article)

---
*Architecture research for: P2P file sharing with WebRTC + QR code (React + PeerJS)*
*Researched: 2026-03-10*
