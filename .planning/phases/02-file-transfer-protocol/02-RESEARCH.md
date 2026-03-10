# Phase 2: File Transfer Protocol - Research

**Researched:** 2026-03-10
**Domain:** WebRTC DataChannel file transfer (PeerJS), file chunking, backpressure control, receiver file saving
**Confidence:** HIGH (core patterns verified via MDN official docs and PeerJS issue tracker; iOS-specific items MEDIUM)

---

<phase_requirements>
## Phase Requirements

| ID | Description | Research Support |
|----|-------------|-----------------|
| XFER-01 | User can drag-drop or use file picker to select files | HTML5 drag-and-drop events + `<input type="file" multiple>` + `File` API; no third-party library needed; `react-dropzone` available if needed |
| XFER-02 | Files are chunked into ~64KB ArrayBuffer pieces for transfer | `File.slice()` produces Blob chunks; `FileReader.readAsArrayBuffer()` or `Blob.arrayBuffer()` converts to ArrayBuffer; 64KB is MDN-recommended cross-browser max |
| XFER-03 | Sender transmits file metadata (name, size, type, chunk count) before transfer | JSON message sent over `conn.send()` with `{ type: 'file-meta', name, size, fileType, chunkCount, fileIndex, totalFiles }` before binary chunks |
| XFER-04 | Receiver sees file metadata preview and can accept/decline | State machine holds `pendingFilesMeta`; receiver dispatches ACCEPT or DECLINE action; sender waits for JSON control message before sending chunks |
| XFER-05 | Real-time progress bar with percentage for both sender and receiver | Sender tracks `chunksSent / totalChunks`; receiver tracks `chunksReceived / totalChunks`; both update state on each chunk |
| XFER-06 | Transfer speed indicator (MB/s) during active transfer | Rolling window: track bytes transferred in last 1s using `performance.now()` timestamps; compute MB/s = bytes / elapsed_seconds / 1e6 |
| XFER-07 | Multiple file support with per-file and overall progress | Sequential file transfer loop with per-file metadata; overall = files_completed / total_files + current_file_progress |
| XFER-08 | Backpressure handling to prevent DataChannel buffer overflow | PeerJS exposes `conn.dataChannel.bufferedAmount`; use `bufferedAmountLowThreshold` + `bufferedamountlow` event to pause/resume chunk sending |
| XFER-09 | File saves to receiver's device on completion | `URL.createObjectURL(new Blob(chunks, { type }))` + programmatic anchor click; File System Access API NOT available on iOS/Firefox — must use Blob URL download |
| XFER-10 | "New transfer" button resets state without page reload | RESET action in state machine; destroy and re-create PeerJS connection; no `window.location.reload()` |
</phase_requirements>

---

## Summary

Phase 2 builds on the established PeerJS `DataConnection` from Phase 1 to implement a complete file transfer protocol. The core pattern is: sender reads files in 64KB ArrayBuffer chunks via `File.slice()` + `Blob.arrayBuffer()`, sends a JSON metadata message first, then streams chunks over the DataChannel while respecting backpressure via `bufferedAmountLowThreshold`. The receiver reassembles chunks in memory and triggers a browser download via `URL.createObjectURL`.

The most important architectural decisions are: (1) use `serialization: 'none'` when establishing the DataConnection on the sender side for raw ArrayBuffer transmission to avoid BinaryPack overhead on binary chunks; send JSON control messages as a separate, parallel concern using a second channel or mixed-type detection on the receiver; OR use the default `binary` serialization and let PeerJS handle encoding — the correct approach depends on PeerJS version behavior documented below. (2) Implement backpressure from the start — `bufferedAmountLowThreshold` cannot be retrofitted without restructuring the entire send loop (STATE.md locked decision). (3) File saving MUST use `URL.createObjectURL` + anchor download as the primary path because `showSaveFilePicker` is unavailable on iOS Safari and Firefox.

For 200MB+ files, keep the chunk collection in a flat `Uint8Array[]` array and concatenate only at download time — do not pre-allocate a single large ArrayBuffer per file. Memory consumption is the most common cause of tab crashes on mobile during large transfers.

**Primary recommendation:** Build a `useFileTransfer` hook that owns the DataConnection, implements the message protocol, manages chunk state, and exposes progress/speed observables. Sender and receiver get separate hook call signatures.

---

## Standard Stack

### Core (Phase 1 established — all already installed)
| Library | Version | Purpose | Why Standard |
|---------|---------|---------|--------------|
| PeerJS | ^1.5.5 | DataConnection for file data | Already used; `DataConnection.send()` accepts ArrayBuffer and JSON |
| React | ^19.2 | Hook lifecycle for transfer state | Pre-decided |
| TypeScript | ^5.9 | Type-safe message protocol | Essential for discriminated union message types |

### No New Libraries Required
All file I/O (File API, FileReader, Blob, URL) and DataChannel backpressure are native browser APIs. No npm additions needed for Phase 2.

### Optional (only if needed)
| Library | Version | Purpose | When to Use |
|---------|---------|---------|-------------|
| react-dropzone | ^14.3 | Polished drag-drop zone | Only if custom drag-drop proves too complex; adds ~10KB gzip |

**Do not install react-dropzone by default.** The native HTML5 drag-and-drop API is sufficient and reduces bundle size. Add it only if multi-file ordering or accessibility proves problematic.

### Alternatives Considered
| Instead of | Could Use | Tradeoff |
|------------|-----------|----------|
| Native `File.slice()` chunking | StreamSaver.js | StreamSaver handles streaming large files to disk without RAM buffering — only needed for files >500MB; overkill for 200MB target |
| `URL.createObjectURL` download | File System Access API `showSaveFilePicker` | File System Access API is unavailable on Firefox and iOS Safari (all versions); cannot be primary path |
| In-memory chunk array | IndexedDB intermediate storage | IndexedDB avoids OOM for very large files; adds complexity; not required for 200MB target on modern devices |

**Installation:** No new packages required.

---

## Architecture Patterns

### Recommended Project Structure (Phase 2 additions)
```
src/
├── hooks/
│   ├── usePeer.ts              # Phase 1: unchanged
│   └── useFileTransfer.ts      # NEW: owns DataConnection, transfer state machine
│
├── lib/
│   ├── peer.ts                 # Phase 1: unchanged
│   ├── chunker.ts              # NEW: File -> ArrayBuffer chunk generator
│   └── assembler.ts            # NEW: ArrayBuffer[] -> Blob -> download
│
├── store/
│   ├── connectionReducer.ts    # Phase 1: extend with transfer states
│   └── transferReducer.ts      # NEW: transfer-specific state machine
│
├── components/
│   ├── sender/
│   │   ├── QRDisplay.tsx       # Phase 1: unchanged
│   │   ├── FileDropzone.tsx    # NEW: drag-drop zone + file picker
│   │   └── TransferProgress.tsx # NEW: progress bar + speed display
│   │
│   ├── receiver/
│   │   ├── QRScanner.tsx       # Phase 1: unchanged
│   │   ├── FilePreview.tsx     # NEW: metadata preview + accept/decline
│   │   └── ReceiveProgress.tsx # NEW: receive progress + save trigger
│   │
│   └── shared/
│       ├── ConnectionStatus.tsx # Phase 1: unchanged
│       └── ErrorBanner.tsx      # Phase 1: unchanged
│
├── pages/
│   ├── SenderPage.tsx          # Phase 1: extend with transfer flow
│   └── ReceiverPage.tsx        # Phase 1: extend with receive flow
│
└── types/
    └── transfer.ts             # Phase 1: extend with transfer types
```

### Pattern 1: Message Protocol (Discriminated Union)

**What:** All DataChannel messages use a `type` field for discrimination. JSON messages and ArrayBuffer chunks are distinguishable by type check.

**When to use:** Always. Mixed-type detection is the standard pattern for WebRTC file transfer protocols.

```typescript
// src/types/transfer.ts — extend Phase 1 types

// Sender → Receiver control messages (JSON, sent via conn.send())
export type SenderMessage =
  | {
      type: 'file-meta';
      fileIndex: number;       // 0-based index in the batch
      totalFiles: number;
      name: string;
      size: number;            // bytes
      fileType: string;        // MIME type
      chunkCount: number;      // total chunks for this file
    }
  | {
      type: 'transfer-complete'; // all files done
    };

// Receiver → Sender control messages (JSON)
export type ReceiverMessage =
  | { type: 'accept' }
  | { type: 'decline' }
  | { type: 'chunk-ack'; fileIndex: number; chunkIndex: number }; // optional, for future XFER-11

// On receiver's 'data' event: distinguish by type
function onData(data: unknown) {
  if (data instanceof ArrayBuffer) {
    handleChunk(data);
  } else if (typeof data === 'object' && data !== null && 'type' in data) {
    handleControlMessage(data as SenderMessage);
  }
}
```

**Serialization note:** PeerJS 1.5.5 default serialization is `binary` (BinaryPack). BinaryPack can encode both JSON objects and ArrayBuffers. On the receiver `data` event, PeerJS decodes BinaryPack — ArrayBuffer chunks arrive as `ArrayBuffer`, JSON arrives as plain objects. This means the mixed-type approach above works with default serialization. Do NOT use `serialization: 'none'` unless you implement your own framing protocol — with `none`, you lose the type distinction.

### Pattern 2: File Chunker

**What:** Slice a `File` into 64KB `ArrayBuffer` chunks without loading the whole file into memory at once.

```typescript
// src/lib/chunker.ts
// Source: MDN File API + web.dev WebRTC data channels article
const CHUNK_SIZE = 64 * 1024; // 64KB — MDN recommended cross-browser max

export function getChunkCount(fileSize: number): number {
  return Math.ceil(fileSize / CHUNK_SIZE);
}

export async function* fileChunkGenerator(
  file: File
): AsyncGenerator<ArrayBuffer> {
  let offset = 0;
  while (offset < file.size) {
    const slice = file.slice(offset, offset + CHUNK_SIZE);
    const buffer = await slice.arrayBuffer(); // Blob.arrayBuffer() — modern, no FileReader needed
    yield buffer;
    offset += CHUNK_SIZE;
  }
}
```

**Why `Blob.arrayBuffer()` not `FileReader`:** `Blob.arrayBuffer()` returns a Promise directly, enabling clean async iteration. `FileReader` requires event callbacks, making the chunking loop awkward. `Blob.arrayBuffer()` is supported in all target browsers (Chrome 76+, Firefox 69+, Safari 14+).

### Pattern 3: Backpressure via bufferedAmountLowThreshold

**What:** Pause chunk sending when the DataChannel buffer is full; resume when it drains.

**When to use:** Always — mandatory per STATE.md. Without this, sending 200MB of 64KB chunks without pausing will overflow the DataChannel buffer and crash the connection or the tab.

```typescript
// Source: MDN RTCDataChannel.bufferedAmountLowThreshold
// Pattern: promise-based drain wait
const HIGH_WATERMARK = 1 * 1024 * 1024;  // 1MB: pause sending above this
const LOW_WATERMARK  = 512 * 1024;        // 512KB: resume sending below this

function waitForBufferDrain(dataChannel: RTCDataChannel): Promise<void> {
  if (dataChannel.bufferedAmount <= LOW_WATERMARK) {
    return Promise.resolve();
  }
  return new Promise((resolve) => {
    dataChannel.bufferedAmountLowThreshold = LOW_WATERMARK;
    const onLow = () => {
      dataChannel.removeEventListener('bufferedamountlow', onLow);
      resolve();
    };
    dataChannel.addEventListener('bufferedamountlow', onLow);
  });
}

// In the send loop:
async function sendFileChunks(conn: DataConnection, file: File) {
  const dc = conn.dataChannel; // PeerJS exposes the underlying RTCDataChannel
  for await (const chunk of fileChunkGenerator(file)) {
    await waitForBufferDrain(dc);
    conn.send(chunk);
  }
}
```

**Accessing PeerJS DataChannel:** `conn.dataChannel` is the underlying `RTCDataChannel` instance. This property exists on PeerJS `DataConnection` but is not prominently documented — it is used in practice and visible in PeerJS source code.

### Pattern 4: Receiver Assembly and Download

**What:** Collect incoming ArrayBuffer chunks in an array; on transfer-complete, concatenate into a Blob and trigger browser download.

```typescript
// src/lib/assembler.ts
// Source: MDN Blob API; MDN URL.createObjectURL
export function assembleAndDownload(
  chunks: ArrayBuffer[],
  fileName: string,
  mimeType: string
): void {
  const blob = new Blob(chunks, { type: mimeType });
  const url = URL.createObjectURL(blob);

  const a = document.createElement('a');
  a.href = url;
  a.download = fileName;
  a.style.display = 'none';
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);

  // Revoke after short delay to allow download to start
  setTimeout(() => URL.revokeObjectURL(url), 10_000);
}
```

**Memory constraint:** Do NOT use `new Uint8Array(totalFileSize)` and copy chunks into it during receipt — this allocates the entire file's size in memory upfront. Instead, keep chunks as an `ArrayBuffer[]` and pass the array to `new Blob(chunks)`. The Blob constructor accepts an array of BufferSource objects and does NOT require contiguous memory.

### Pattern 5: Transfer Speed Calculation

**What:** Rolling 1-second window for MB/s display.

```typescript
// In useFileTransfer hook
let transferredBytes = 0;
let speedWindowBytes = 0;
let speedWindowStart = performance.now();

function onChunkReceived(chunk: ArrayBuffer) {
  transferredBytes += chunk.byteLength;
  speedWindowBytes += chunk.byteLength;

  const now = performance.now();
  const elapsed = (now - speedWindowStart) / 1000; // seconds

  if (elapsed >= 1.0) {
    const speedMBps = speedWindowBytes / elapsed / 1_000_000;
    setTransferSpeed(speedMBps);
    speedWindowBytes = 0;
    speedWindowStart = now;
  }

  setProgress(transferredBytes / totalFileSize);
}
```

### Pattern 6: Connection Reference from usePeer

**What:** Phase 1's `usePeer` hook does not expose the `DataConnection` object — it only exposes state and peerId. Phase 2 must expose the connection for `useFileTransfer` to call `conn.send()`.

**Decision:** Extend `usePeer` to expose the active `DataConnection` from its return value.

```typescript
// Extend UsePeerResult in usePeer.ts
export interface UsePeerResult {
  state: ConnectionState;
  retry: () => void;
  peerId: string | null;
  connection: DataConnection | null; // NEW — add to Phase 1 hook
}
```

In `usePeer`, when `PEER_CONNECTED` fires, store `conn` in a `useRef<DataConnection | null>` and expose it. `useFileTransfer` receives the connection and attaches `data` event listeners.

### Pattern 7: "New Transfer" Reset

**What:** XFER-10 requires resetting both sides without a page reload.

```typescript
// TransferState resets cleanly; connection stays open
// Both sides go back to their connected/idle-for-transfer state

// In transferReducer.ts:
case 'RESET_TRANSFER':
  return initialTransferState;  // clears selectedFiles, progress, chunks[], etc.

// In useFileTransfer: clear chunk accumulator, cancel in-flight sends, reset speed window
function resetTransfer() {
  chunksRef.current = [];
  dispatch({ type: 'RESET_TRANSFER' });
  // Do NOT destroy the PeerJS connection — it stays connected
}
```

### Anti-Patterns to Avoid

- **Loading the whole file into memory before sending:** Never `file.arrayBuffer()` for large files — reads entire file at once. Use `file.slice()` per chunk.
- **Sending chunks without backpressure:** Without `bufferedAmountLowThreshold`, the DataChannel buffer overflows on large files and kills the connection.
- **Allocating a single large ArrayBuffer on the receiver:** `new Uint8Array(fileSize)` for a 200MB file pre-allocates 200MB on the receiver heap. Use `ArrayBuffer[]` instead.
- **Using `showSaveFilePicker` as the primary save path:** Unavailable on iOS Safari (all versions) and Firefox. Triggers a confusing "not supported" error. Use `URL.createObjectURL + <a download>` as primary; `showSaveFilePicker` as an opt-in enhancement.
- **Revoking the object URL immediately after click:** The browser download dialog may not trigger instantly. Revoke after a delay (10+ seconds), not immediately.
- **Attaching `data` event listener in a component:** The `DataConnection.on('data', ...)` listener must be attached once, immediately when the connection opens. Attaching in a React component risks missing early messages due to render timing.
- **`serialization: 'none'` without custom framing:** With raw serialization, all messages arrive as plain ArrayBuffers — you cannot distinguish JSON from file chunks without prepending a type byte. Default PeerJS binary serialization handles this correctly.

---

## Don't Hand-Roll

| Problem | Don't Build | Use Instead | Why |
|---------|-------------|-------------|-----|
| File slicing/chunking | Custom binary protocol | `File.slice()` + `Blob.arrayBuffer()` | Native browser API; handles last-chunk partial size automatically |
| Receiver download | Custom save dialog | `URL.createObjectURL` + `<a download>` | Works on all target browsers; File System Access API excluded (iOS/Firefox) |
| DataChannel flow control | Manual `setTimeout` delay between chunks | `bufferedAmountLowThreshold` + `bufferedamountlow` event | Event-driven; no polling; handles variable network conditions |
| Drag-and-drop | Custom pointer event tracking | `ondragover` / `ondrop` events on a div | Native HTML5 DnD is sufficient; `react-dropzone` optional only if accessibility polish needed |

**Key insight:** The entire file transfer pipeline is native browser APIs. The value of this phase is correct orchestration of existing primitives, not new library integration.

---

## Common Pitfalls

### Pitfall 1: DataChannel Buffer Overflow on Large Files

**What goes wrong:** Sending 200MB as 3,200 consecutive 64KB chunks without pausing overwhelms the DataChannel SCTP send buffer (~16MB in Chrome). Chrome terminates the DataChannel. The connection drops silently — no error event fires reliably.

**Why it happens:** `conn.send()` is synchronous-looking but async under the hood. The JavaScript loop runs faster than the network drains the buffer.

**How to avoid:** Implement `bufferedAmountLowThreshold` backpressure (Pattern 3 above). Check `conn.dataChannel.bufferedAmount > HIGH_WATERMARK` before each chunk send; await `waitForBufferDrain()` when over threshold.

**Warning signs:** Transfer works for small files (<5MB) but fails silently for large files. No error event, connection just goes quiet.

### Pitfall 2: Receiver Chunks Arriving Out of Order

**What goes wrong:** DataChannel in reliable mode (default) guarantees ordered delivery. However, if the send loop sends chunks asynchronously and `await waitForBufferDrain()` introduces re-ordering at the application level, chunks may be processed out of order.

**Why it happens:** If the send loop is refactored to use concurrency (e.g., `Promise.all` across multiple chunks), ordering is not guaranteed at the application layer even though DataChannel itself is ordered.

**How to avoid:** Keep the chunk send loop strictly sequential — one chunk awaited fully before the next. Never parallelize chunk sends over a single DataChannel.

**Warning signs:** Assembled file is corrupt (garbled images, ZIP extraction errors).

### Pitfall 3: receiver 'data' Event Listener Registered Too Late

**What goes wrong:** If `conn.on('data', handler)` is attached inside a React `useEffect` that runs after render, the very first `data` message (the file-meta JSON) may arrive before the listener is attached and be lost. The receiver UI never shows the file preview.

**Why it happens:** PeerJS fires events synchronously once the DataChannel opens. If the React tree hasn't rendered and called `useEffect` yet, the event is missed.

**How to avoid:** Attach the `data` listener immediately in the `connection` event callback (sender side: `peer.on('connection', conn => conn.on('data', ...))`) and in the `open` callback (receiver side: `conn.on('open', () => conn.on('data', ...))`). The listener must be attached before any data arrives, not in a component `useEffect`.

**Warning signs:** Receiver never shows file preview; sender sends but receiver state stays idle.

### Pitfall 4: iOS DataChannel Send Issue (Known Risk from STATE.md)

**What goes wrong:** STATE.md explicitly flags "iOS Safari DataChannel send is potentially broken (PeerJS issue #572) — Phase 4 must include detection + user-visible error." Issue #572 was closed as fixed in PeerJS 1.1.0 (the fix was to convert Blobs to ArrayBuffers on send). PeerJS 1.5.5 includes this fix.

**Current status:** Fixed for Blob sends. However, iOS Safari's RTCDataChannel implementation is still less robust than Chrome's. If the sender is on iOS Safari, monitor for silent send failures.

**How to avoid:** Always send `ArrayBuffer`, never `Blob`, through the DataConnection. The chunker in Pattern 2 uses `Blob.arrayBuffer()` which converts to `ArrayBuffer` before sending — this is the correct approach.

**Warning signs:** Transfer appears to progress on sender (iOS) but receiver never receives chunks. No error thrown.

### Pitfall 5: Object URL Memory Leak

**What goes wrong:** `URL.createObjectURL()` holds a reference to the Blob in memory until the URL is revoked or the document unloads. If multiple files are transferred and URLs are not revoked, the browser accumulates Blob memory. On mobile, this can cause the tab to be killed by the OS.

**Why it happens:** `revokeObjectURL` is required but easy to forget, especially in cleanup paths.

**How to avoid:** Call `URL.revokeObjectURL(url)` after a 10-second delay in `assembleAndDownload`. Additionally, clear the `chunks[]` array after download to release ArrayBuffer memory.

**Warning signs:** Memory usage grows with each file download; tab becomes slow or crashes after multiple transfers.

### Pitfall 6: Progress Calculation Skips Last Chunk

**What goes wrong:** `Math.ceil(file.size / CHUNK_SIZE)` correctly counts chunks. But if progress is updated as `chunksReceived / chunkCount`, the last chunk may bring progress to 99.x% rather than 100% due to floating point, and the "transfer complete" action has to be triggered separately.

**How to avoid:** Track `bytesReceived` as the primary progress metric, not chunk count. Set progress to 100% explicitly when `type: 'transfer-complete'` message is received, not when `bytesReceived === fileSize`.

**Warning signs:** Progress bar shows 99.x% and "done" state never triggers.

### Pitfall 7: Multiple File Transfer State Confusion

**What goes wrong:** When transferring multiple files sequentially, the receiver's chunk accumulator must be reset between files. If chunks from file N+1 are appended to the accumulator from file N, the assembled Blob is corrupt.

**How to avoid:** When the receiver processes a `file-meta` message for `fileIndex > 0`, clear the previous chunk accumulator before accepting new chunks. Trigger the download for the completed file before resetting.

**Warning signs:** Second file download is always corrupted; first file may contain extra bytes.

---

## Code Examples

Verified patterns from MDN and PeerJS source:

### File Picker Input
```typescript
// XFER-01: File picker input
// No external library needed
<input
  type="file"
  multiple
  onChange={(e) => {
    if (e.target.files) {
      setSelectedFiles(Array.from(e.target.files));
    }
  }}
/>
```

### Drag-and-Drop Zone
```typescript
// XFER-01: Drag-drop event handling
function onDrop(e: React.DragEvent<HTMLDivElement>) {
  e.preventDefault();
  const files = Array.from(e.dataTransfer.files);
  setSelectedFiles(files);
}

<div
  onDragOver={(e) => e.preventDefault()}
  onDrop={onDrop}
>
  Drop files here
</div>
```

### Sending Metadata Then Chunks
```typescript
// XFER-02, XFER-03: Send metadata then chunks with backpressure
async function sendFiles(conn: DataConnection, files: File[]) {
  const dc = conn.dataChannel;

  for (let fileIndex = 0; fileIndex < files.length; fileIndex++) {
    const file = files[fileIndex];
    const chunkCount = getChunkCount(file.size);

    // XFER-03: Send metadata first
    conn.send({
      type: 'file-meta',
      fileIndex,
      totalFiles: files.length,
      name: file.name,
      size: file.size,
      fileType: file.type || 'application/octet-stream',
      chunkCount,
    });

    // Wait for receiver to accept (XFER-04) before sending chunks
    await waitForAccept(); // resolved by receiver 'accept' message

    // XFER-02: Send chunks with backpressure
    for await (const chunk of fileChunkGenerator(file)) {
      await waitForBufferDrain(dc); // XFER-08
      conn.send(chunk);
      dispatch({ type: 'CHUNK_SENT' }); // XFER-05: update sender progress
    }
  }

  conn.send({ type: 'transfer-complete' });
}
```

### Receiver Data Handler
```typescript
// XFER-04, XFER-05, XFER-09: Receiver handles mixed messages
function createReceiverDataHandler(conn: DataConnection, dispatch: Dispatch) {
  let chunks: ArrayBuffer[] = [];
  let currentMeta: SenderMessage & { type: 'file-meta' } | null = null;

  return function onData(data: unknown) {
    if (data instanceof ArrayBuffer) {
      // Binary chunk
      chunks.push(data);
      dispatch({ type: 'CHUNK_RECEIVED', bytes: data.byteLength });

    } else if (typeof data === 'object' && data !== null) {
      const msg = data as SenderMessage;

      if (msg.type === 'file-meta') {
        currentMeta = msg;
        chunks = []; // Reset accumulator for new file
        dispatch({ type: 'FILE_META_RECEIVED', meta: msg });
        // Show preview (XFER-04) — user must ACCEPT before chunks arrive

      } else if (msg.type === 'transfer-complete') {
        // Trigger download for last file
        if (currentMeta) {
          assembleAndDownload(chunks, currentMeta.name, currentMeta.fileType);
          chunks = [];
        }
        dispatch({ type: 'TRANSFER_COMPLETE' });
      }
    }
  };
}
```

### Blob Download Trigger
```typescript
// XFER-09: Cross-browser file save (iOS Safari + Firefox compatible)
// Source: MDN Blob API
export function assembleAndDownload(
  chunks: ArrayBuffer[],
  fileName: string,
  mimeType: string
): void {
  const blob = new Blob(chunks, { type: mimeType || 'application/octet-stream' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = fileName;
  a.style.display = 'none';
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  setTimeout(() => URL.revokeObjectURL(url), 10_000);
}
```

### Transfer State Extension
```typescript
// src/types/transfer.ts — Phase 2 additions
export type TransferStatus =
  | 'idle'              // connected, no transfer started
  | 'selecting'         // sender choosing files
  | 'waiting_accept'    // sender sent meta, waiting for receiver accept/decline
  | 'transferring'      // chunks in flight
  | 'complete'          // all files done
  | 'declined'          // receiver declined
  | 'error';            // transfer error

export interface TransferState {
  status: TransferStatus;
  selectedFiles: File[];               // sender side
  pendingMeta: SenderMessage | null;   // receiver side: awaiting accept/decline
  progress: number;                    // 0.0 - 1.0 overall
  perFileProgress: number;             // 0.0 - 1.0 current file
  speedMBps: number;                   // MB/s current
  currentFileIndex: number;
  totalFiles: number;
  error: string | null;
}
```

---

## State of the Art

| Old Approach | Current Approach | When Changed | Impact |
|--------------|------------------|--------------|--------|
| `FileReader` callbacks for chunking | `Blob.arrayBuffer()` async/await | Chrome 76, Firefox 69, Safari 14 (2020-2021) | Cleaner async generator pattern; no event callback pyramid |
| `showSaveFilePicker` for large file saves | `URL.createObjectURL + <a download>` as primary | File System Access API never shipped on iOS/Firefox | Primary path must be the Blob URL; FSAPI is optional enhancement only |
| Sending `Blob` through PeerJS | PeerJS auto-converts to `ArrayBuffer` internally | PeerJS 1.5 (commit 094f849, 2023) | Sending `Blob` now works, but sending `ArrayBuffer` directly is still preferred for clarity |
| Manual `setTimeout` throttling | `bufferedAmountLowThreshold` + `bufferedamountlow` | WebRTC spec stabilized 2019; widely supported 2020 | Event-driven; no arbitrary delay; adapts to actual network conditions |

**Deprecated/outdated:**
- `FileReader.readAsArrayBuffer()` for chunking: Not wrong, but the callback-based API is harder to compose than `Blob.arrayBuffer()`. Use `Blob.arrayBuffer()`.
- `serialization: 'none'` approach for file transfer: Without BinaryPack framing, all received messages are raw `ArrayBuffer` — impossible to distinguish from file chunk data. Only use `none` if you implement a custom binary framing protocol. Default `binary` serialization is correct for the mixed JSON + ArrayBuffer protocol.

---

## Open Questions

1. **PeerJS `conn.dataChannel` property availability**
   - What we know: PeerJS `DataConnection` wraps an `RTCDataChannel`. The `.dataChannel` property is visible in PeerJS source code but not formally documented in the public API reference.
   - What's unclear: Whether `.dataChannel` is stable across PeerJS versions 1.5.x or could be removed.
   - Recommendation: Access via `(conn as any).dataChannel` with a TypeScript type assertion + runtime check. If unavailable, implement backpressure by checking `conn.send()` return value and using a `setTimeout`-based polling fallback (less ideal but functional).

2. **Receiver accept/decline flow timing**
   - What we know: Sender sends metadata; receiver must send an `accept` message before chunks start. This requires a round-trip before transfer begins.
   - What's unclear: What should happen if the receiver's `accept` message is slow (user is reading the preview)? The sender must await indefinitely with a cancel option.
   - Recommendation: Sender side: after sending metadata, enter `waiting_accept` state with a visible "Waiting for receiver..." indicator and a "Cancel" button. No timeout — wait indefinitely (user may need time to read the file details).

3. **Multiple simultaneous files: sequential vs parallel DataChannels**
   - What we know: Requirements say "multiple file support" — XFER-07 specifies per-file and overall progress. Sequential transfer over a single DataChannel is simpler.
   - What's unclear: Whether the UX requires all files to be listed in the preview simultaneously (receiver sees all 5 files before accepting any).
   - Recommendation: Send all file metadata up-front as an array in a single `files-meta` message, get one `accept` or `decline` for the batch, then transfer files sequentially. This is simpler and the UX is cleaner than per-file accept/decline.

---

## Validation Architecture

### Test Framework
| Property | Value |
|----------|-------|
| Framework | Vitest ^4.0.18 (established in Phase 1) |
| Config file | `vitest.config.ts` (exists) |
| Quick run command | `npx vitest run src/lib/chunker.test.ts src/lib/assembler.test.ts src/hooks/useFileTransfer.test.ts` |
| Full suite command | `npm test` (runs `vitest run --reporter=verbose`) |

### Phase Requirements → Test Map
| Req ID | Behavior | Test Type | Automated Command | File Exists? |
|--------|----------|-----------|-------------------|-------------|
| XFER-01 | File picker populates selectedFiles state | unit | `npx vitest run src/components/sender/FileDropzone.test.tsx` | Wave 0 |
| XFER-01 | Drag-drop populates selectedFiles state | unit | `npx vitest run src/components/sender/FileDropzone.test.tsx` | Wave 0 |
| XFER-02 | `fileChunkGenerator` produces 64KB chunks; last chunk sized correctly | unit | `npx vitest run src/lib/chunker.test.ts` | Wave 0 |
| XFER-02 | `getChunkCount` returns correct count for edge sizes | unit | `npx vitest run src/lib/chunker.test.ts` | Wave 0 |
| XFER-03 | Sender sends `file-meta` JSON before any ArrayBuffer chunk | unit (mock DataConnection) | `npx vitest run src/hooks/useFileTransfer.test.ts` | Wave 0 |
| XFER-04 | Receiver state transitions to `waiting_accept` on `file-meta` receipt | unit | `npx vitest run src/store/transferReducer.test.ts` | Wave 0 |
| XFER-04 | `accept` message sent when user clicks Accept | unit | `npx vitest run src/components/receiver/FilePreview.test.tsx` | Wave 0 |
| XFER-04 | `decline` message sent when user clicks Decline | unit | `npx vitest run src/components/receiver/FilePreview.test.tsx` | Wave 0 |
| XFER-05 | Progress increments with each received chunk | unit | `npx vitest run src/hooks/useFileTransfer.test.ts` | Wave 0 |
| XFER-06 | Speed (MB/s) updates after 1s window | unit (mock `performance.now`) | `npx vitest run src/hooks/useFileTransfer.test.ts` | Wave 0 |
| XFER-07 | Multiple files: per-file progress resets between files | unit | `npx vitest run src/hooks/useFileTransfer.test.ts` | Wave 0 |
| XFER-07 | Overall progress accounts for all files | unit | `npx vitest run src/hooks/useFileTransfer.test.ts` | Wave 0 |
| XFER-08 | Backpressure: send loop awaits buffer drain before each chunk | unit (mock DataChannel `bufferedAmount`) | `npx vitest run src/hooks/useFileTransfer.test.ts` | Wave 0 |
| XFER-09 | `assembleAndDownload` creates object URL and triggers anchor click | unit (mock `URL.createObjectURL`, spy on DOM) | `npx vitest run src/lib/assembler.test.ts` | Wave 0 |
| XFER-09 | Object URL is revoked after delay | unit (fake timers) | `npx vitest run src/lib/assembler.test.ts` | Wave 0 |
| XFER-10 | RESET_TRANSFER action clears all transfer state | unit | `npx vitest run src/store/transferReducer.test.ts` | Wave 0 |
| XFER-10 | "New transfer" button dispatches RESET_TRANSFER | unit | `npx vitest run src/components/sender/TransferProgress.test.tsx` | Wave 0 |

**Manual-only tests (cannot be automated):**
- 200MB+ file transfers without tab crash (XFER-02, XFER-08) — requires real WebRTC DataChannel, real file, two physical devices
- Real-time progress bar visible at ~60fps on mobile (XFER-05) — requires visual inspection on device
- MB/s reading is accurate against known network conditions (XFER-06) — requires controlled network environment
- File downloads correctly to receiver's device (XFER-09 end-to-end) — requires two physical devices

### Sampling Rate
- **Per task commit:** `npx vitest run src/lib/chunker.test.ts src/lib/assembler.test.ts src/hooks/useFileTransfer.test.ts`
- **Per wave merge:** `npm test`
- **Phase gate:** Full suite green before `/gsd:verify-work`

### Wave 0 Gaps
- [ ] `src/lib/chunker.test.ts` — covers XFER-02 (chunk count, chunk sizes, last chunk)
- [ ] `src/lib/assembler.test.ts` — covers XFER-09 (object URL creation, revocation)
- [ ] `src/store/transferReducer.test.ts` — covers XFER-04, XFER-10 (state transitions)
- [ ] `src/hooks/useFileTransfer.test.ts` — covers XFER-03, XFER-05, XFER-06, XFER-07, XFER-08 (mock DataConnection with synthetic `bufferedAmount`)
- [ ] `src/components/sender/FileDropzone.test.tsx` — covers XFER-01 (drag-drop + picker events)
- [ ] `src/components/receiver/FilePreview.test.tsx` — covers XFER-04 (accept/decline buttons)
- [ ] `src/components/sender/TransferProgress.test.tsx` — covers XFER-10 (new transfer button)
- [ ] `src/setupTests.ts` — add `URL.createObjectURL` and `URL.revokeObjectURL` mocks

No framework install needed — Vitest, jsdom, and @testing-library/react are all installed from Phase 1.

---

## Sources

### Primary (HIGH confidence)
- [MDN RTCDataChannel.bufferedAmountLowThreshold](https://developer.mozilla.org/en-US/docs/Web/API/RTCDataChannel/bufferedAmountLowThreshold) — backpressure pattern, default value, event behavior
- [MDN RTCDataChannel.bufferedamountlow event](https://developer.mozilla.org/en-US/docs/Web/API/RTCDataChannel/bufferedamountlow_event) — flow control event
- [MDN Using WebRTC data channels](https://developer.mozilla.org/en-US/docs/Web/API/WebRTC_API/Using_data_channels) — reliable/ordered behavior, backpressure overview
- [web.dev WebRTC data channels article](https://web.dev/articles/webrtc-datachannels) — 64KB chunk size recommendation, chunking rationale
- [Can I Use: File System Access API](https://caniuse.com/native-filesystem-api) — iOS Safari/Firefox unsupported status confirmed
- [PeerJS issue #572](https://github.com/peers/peerjs/issues/572) — iOS DataChannel send fix (resolved in PeerJS 1.1.0, included in 1.5.5)
- [PeerJS commit 094f849](https://github.com/peers/peerjs/commit/094f849816d327bf74a447fbf7d58195c1a4fc66) — Blob-to-ArrayBuffer conversion during send (2023)
- [jsDocs.io PeerJS 1.5.5](https://www.jsdocs.io/package/peerjs) — DataConnection.send() signature, SerializationType enum, MAX_BUFFERED_AMOUNT

### Secondary (MEDIUM confidence)
- [webrtc.github.io file transfer sample](https://webrtc.github.io/samples/src/content/datachannel/filetransfer/) — reference implementation: Blob API assembly, ordered reliable channel
- [getstream.io WebRTC buffers guide](https://getstream.io/resources/projects/webrtc/advanced/buffers/) — HIGH/LOW watermark pattern, backpressure flow control
- [webrtc.link RTCDataChannel guide](https://webrtc.link/en/articles/rtcdatachannel-usage-and-message-size-limits/) — chunk size limits per browser

### Tertiary (LOW confidence / flagged for validation)
- PeerJS `conn.dataChannel` property accessibility — seen in PeerJS source code and community issues; not in official public API docs; validate at implementation time
- iOS Safari DataChannel send with 1.5.5 — issue #572 closed as fixed; real-device behavior unverified at Phase 2 (STATE.md ongoing risk)
- Speed calculation accuracy with rolling 1s window under high jitter — theoretical; validate during 200MB transfer test

---

## Metadata

**Confidence breakdown:**
- Standard stack (no new libraries): HIGH — all required APIs are native browser; PeerJS already installed
- Core chunking pattern (File.slice + Blob.arrayBuffer): HIGH — MDN documented, cross-browser compatible
- Backpressure pattern (bufferedAmountLowThreshold): HIGH — MDN documented; PeerJS `conn.dataChannel` access is MEDIUM (undocumented but used in practice)
- File save pattern (URL.createObjectURL): HIGH — MDN documented; iOS/Firefox File System Access API absence confirmed by caniuse
- iOS DataChannel send behavior: MEDIUM — fixed in PeerJS 1.1+, but real-device behavior with 1.5.5 unverified
- Multiple file protocol design: MEDIUM — logical design; no canonical PeerJS multi-file reference implementation found

**Research date:** 2026-03-10
**Valid until:** 2026-04-10 (30 days — WebRTC APIs are stable; PeerJS 1.5.x is the primary risk point)
