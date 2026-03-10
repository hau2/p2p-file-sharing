# Pitfalls Research

**Domain:** Browser-based P2P file sharing via WebRTC + QR code
**Researched:** 2026-03-10
**Confidence:** HIGH (most pitfalls verified via official docs, GitHub issues, and MDN)

---

## Critical Pitfalls

### Pitfall 1: DataChannel Buffer Overflow Crashes the Connection

**What goes wrong:**
Sending chunks as fast as possible without monitoring `bufferedAmount` causes the DataChannel's internal send buffer to fill beyond its 16MB hard limit (Chrome). When the buffer overflows, Chrome closes the DataChannel immediately with no recoverable error. The transfer dies silently — the sender sees no exception thrown from `send()`, the connection just goes dead.

**Why it happens:**
PeerJS wraps `RTCDataChannel.send()` but does not implement backpressure by default. Developers loop through chunks and call `send()` in rapid succession. The JS event loop outpaces SCTP's ability to drain the buffer, especially on slower links.

**How to avoid:**
Implement send-side backpressure using `bufferedAmountLowThreshold` and the `bufferedamountlow` event:
- Set `dataChannel.bufferedAmountLowThreshold = 64 * 1024` (64KB)
- Pause sending when `dataChannel.bufferedAmount > highWaterMark` (e.g. 1MB)
- Resume sending only when the `bufferedamountlow` event fires
- Never queue all chunks into memory at once — use an async send loop

**Warning signs:**
- Transfer works for small files (<10MB) but silently fails for large ones
- `dataChannel.readyState` drops to `'closing'` mid-transfer without an error event
- Chrome DevTools shows memory climbing then crashing during transfer

**Phase to address:**
Core transfer implementation phase (chunked transfer). Must be built correctly from the start — retrofitting backpressure into a naively-coded send loop is a full rewrite.

---

### Pitfall 2: Receiver Holds Entire File in Memory Before Download

**What goes wrong:**
The naive pattern is: receive all chunks → push to array → `new Blob(chunks)` → `URL.createObjectURL()` → trigger `<a>` click download. For a 500MB file this means 500MB (or more, due to ArrayBuffer overhead) lives in the JS heap simultaneously. On mobile devices with 2-3GB RAM shared across tabs, this causes tab crashes. The user sees a blank/crashed page with no error, with no idea the transfer completed.

**Why it happens:**
Tutorials demonstrate the simple array-of-chunks-to-Blob pattern because it works for small files. The project target of 500MB minimum makes this a guaranteed failure path on mobile.

**How to avoid:**
For MVP scope, maintain the in-memory pattern but enforce a transfer size warning (e.g. warn above 200MB on mobile). For full robustness, use the File System Access API's `createWritable()` stream to write chunks directly to disk as they arrive — bypassing the in-memory accumulation entirely. Detect support and fall back gracefully.

**Warning signs:**
- Transfer UI shows 100% complete but download never triggers on iOS
- Tab reloads unexpectedly on Android during large transfers
- `performance.memory.usedJSHeapSize` (Chrome only) spikes to device RAM limit

**Phase to address:**
Chunked transfer phase. Add explicit memory warnings in the initial implementation; plan a streaming-write enhancement as a follow-on task.

---

### Pitfall 3: No TURN Server = ~15% of User Pairs Cannot Connect

**What goes wrong:**
Users behind symmetric NAT (common in corporate networks, many mobile carriers, and some ISPs) cannot establish a direct WebRTC connection using only STUN. PeerJS's default cloud server provides STUN-only ICE by default. These users see a connection timeout with no clear error message — the UI just spins forever.

**Why it happens:**
Developers test on home WiFi where STUN works. Corporate networks and many 4G mobile setups use symmetric NAT, which requires a TURN relay. Without TURN configured in the `iceServers` config, the ICE negotiation fails silently after the candidates are exhausted.

**How to avoid:**
Configure a free TURN server (e.g. Metered TURN, Xirsys free tier, or a self-hosted coturn instance) in PeerJS's `iceServers` configuration. Pass TURN credentials to the `Peer` constructor:
```js
new Peer(id, {
  config: {
    iceServers: [
      { urls: 'stun:stun.l.google.com:19302' },
      { urls: 'turn:your-turn-server.com', username: '...', credential: '...' }
    ]
  }
})
```
Use `iceConnectionState` monitoring to detect failed connections and surface a human-readable error rather than a spinner.

**Warning signs:**
- Connection works on home/office WiFi but fails on mobile data
- `iceConnectionState` transitions to `'failed'` or stays at `'checking'` indefinitely
- Users report the QR scan appears to work but the transfer never starts

**Phase to address:**
Connection establishment phase. Configure TURN before any real-world testing — without it, connection reliability testing is meaningless.

---

### Pitfall 4: iOS Safari DataChannel Send Bug

**What goes wrong:**
On iOS (Safari, and all other iOS browsers, which are also WebKit), `dataChannel.send()` executes without throwing an error, but the data is never received by the remote peer. This is a known WebKit bug affecting data channel send from iOS. The receiver-side connection is open and functional, but the iOS sender is silently broken.

**Why it happens:**
iOS forces all browsers to use WebKit's engine. WebKit has had intermittent DataChannel send bugs. PeerJS issue #572 documents the specific case where iOS can receive but not send. This manifests as: iOS-to-desktop works only in one direction, iOS-to-iOS fails entirely.

**How to avoid:**
- Test the iOS-as-sender path explicitly during development — do not assume "WebRTC works on iOS"
- Implement a ping/pong protocol message during connection setup. Sender sends a ping; if no pong arrives within 5 seconds, show "This device may not support sending files. Try the other device as sender."
- Check `peerjs` version — newer versions have partial mitigations; use latest `peerjs` npm package
- Use Safari on iOS as the test device, not Chrome on Android

**Warning signs:**
- Transfer initiates (connection established, metadata received) but no data chunks arrive at receiver
- `dataChannel.bufferedAmount` stays at 0 on iOS sender while transfer appears "in progress"
- Only reproducible when iOS device is the sender

**Phase to address:**
Cross-device testing phase. Add explicit iOS sender test case to the test plan. Surface a clear error rather than an infinite progress bar.

---

### Pitfall 5: PeerJS Cloud Signaling Server is Unreliable for Production

**What goes wrong:**
The PeerJS default cloud server (`0.peerjs.com`) is a free community resource with no SLA. It has experienced rate limiting (HTTP 429 errors), downtime, and connection refusals. When the signaling server is down, `new Peer()` never emits `'open'` — the app appears to load but the QR code never generates, with no user-visible error.

**Why it happens:**
The PeerJS cloud is documented as "not suitable for production." Developers use it for MVPs and forget to add error handling or a fallback. The failure mode is quiet: `Peer` emits an `'error'` event that goes unhandled.

**How to avoid:**
- Always handle `peer.on('error', ...)` and display a human-readable message: "Could not reach signaling server. Check your connection."
- Monitor the `peer.on('disconnected', ...)` event and implement reconnection with `peer.reconnect()`
- For production, self-host `peerjs-server` (Node.js, deployable to Railway/Render/Fly.io for free) to eliminate dependency on the community cloud
- Consider the PeerJS cloud acceptable for MVP only, with self-hosted server as a near-term milestone

**Warning signs:**
- QR code never appears after file selection
- Console shows `WebSocket connection failed` or HTTP 429
- Intermittent failures not reproducible locally

**Phase to address:**
Initial connection/signaling phase. Add error handling from day one. Plan signaling server self-hosting as a post-MVP hardening task.

---

### Pitfall 6: html5-qrcode Scanning Reliability on iOS

**What goes wrong:**
The `html5-qrcode` library has documented poor scanning reliability on iOS devices (multiple open issues from 2024). Scans on iOS/iPadOS often freeze immediately, fail to decode, or never fire the success callback — even with proper camera permissions. iOS Chrome additionally cannot access the camera at all (WebKit restriction), so the scanner only works in Safari on iOS.

**Why it happens:**
WebKit's camera API has subtly different behavior from Android Chrome's `getUserMedia`. `html5-qrcode` relies on `getUserMedia` + canvas frame analysis, which behaves inconsistently in WebKit. The "Ask Every Time" camera permission mode in some iOS/browser combinations also breaks initialization.

**How to avoid:**
- Target iOS Safari specifically during QR scanning tests — do not test only on Android
- Implement a prominent "Open in Safari" banner when the receiver accesses the URL from an iOS non-Safari browser
- Provide the copy-link fallback as a clearly visible alternative to QR scanning (already in project scope)
- Consider the iOS camera issue a known gap; document it clearly rather than promising universal QR scan support
- Test with the exact `html5-qrcode` version in package.json; do not assume latest is most stable

**Warning signs:**
- Camera feed renders but QR decode never fires on iOS devices
- Users report having to scan multiple times before it works
- Console shows `getUserMedia` errors on iOS Chrome

**Phase to address:**
QR scanning implementation phase and cross-device testing phase. iOS QR scan must be a first-class test case, not an afterthought.

---

### Pitfall 7: Chunk Sequence Numbers Not Included in Protocol

**What goes wrong:**
Sending raw ArrayBuffer chunks without sequence numbers assumes delivery order is always preserved. While WebRTC's ordered, reliable DataChannel mode does preserve order, PeerJS previously had a bug (fixed in PR #1038) where chunk ordering was not correctly preserved. Without sequence numbers, a single ordering bug produces a corrupt, silently-wrong file — no error is raised, the download just contains garbage bytes.

**Why it happens:**
Developers trust "ordered and reliable" mode and skip sequence tracking. The PeerJS ordering fix in PR #1038 was for a real production regression. Protocol-level sequence numbers are cheap insurance.

**How to avoid:**
Design a simple framing protocol from the start:
```json
{ "type": "chunk", "index": 42, "total": 800, "data": "<ArrayBuffer>" }
```
On the receiver, validate `index` is sequential. If a gap is detected, abort and surface an error. This also enables progress calculation without out-of-band metadata.

**Warning signs:**
- Transferred files open but show corruption (images display artifacts, ZIPs fail to extract)
- Problem appears intermittently, not on every transfer
- Corruption is not reproducible on localhost but appears on real networks

**Phase to address:**
Chunked transfer protocol design phase. Sequence numbers must be in the initial protocol spec, not added later.

---

## Technical Debt Patterns

| Shortcut | Immediate Benefit | Long-term Cost | When Acceptable |
|----------|-------------------|----------------|-----------------|
| Use PeerJS cloud signaling | No infrastructure to maintain | Single point of failure, 429 rate limits at scale, no SLA | MVP only — plan self-hosted migration |
| In-memory chunk accumulation | Simple implementation | Tab crashes on 200MB+ files on mobile | MVP if file size is capped or warned; never for 500MB target without streaming |
| Skip backpressure, `send()` in tight loop | Simpler code | Silent DataChannel crash on large files or slow links | Never — backpressure is required correctness, not optimization |
| No TURN server | Zero infrastructure cost | ~15% of user pairs can't connect | Never for a product where "cross-device" is the core feature |
| No connection error UI | Faster to build | Users see a spinner forever; abandonment with no recourse | Never — error handling is table stakes |
| Hardcode 64KB chunk size | Simple | May need tuning for mobile/slow networks | Acceptable for MVP; expose as config constant |

---

## Integration Gotchas

| Integration | Common Mistake | Correct Approach |
|-------------|----------------|------------------|
| PeerJS `Peer()` constructor | Not handling the `'error'` event | Always attach `peer.on('error', handler)` before any async operations; errors include `peer-unavailable`, `network`, `server-error` |
| PeerJS `DataConnection` | Using `conn.send(largeArrayBuffer)` without checking `conn.open` | Check `conn.open` before each send; listen to `conn.on('close')` to abort transfer loops |
| `html5-qrcode` | Calling `Html5Qrcode.start()` without checking HTTPS context | Camera API requires HTTPS; on localhost use `http://localhost` (allowed exception); test on actual HTTPS deploy early |
| `qrcode.react` | Encoding full signaling data in QR payload | QR codes degrade in readability above ~300 chars at standard sizes; encode only the peer ID and derive the full URL client-side |
| Blob + `createObjectURL` | Never calling `URL.revokeObjectURL()` after download | Memory leak; revoke the URL after the download link is clicked or after a timeout |
| PeerJS reconnection | Calling `peer.reconnect()` after `peer.destroy()` | `destroy()` is terminal; create a new `Peer` instance on reconnect after destroy |

---

## Performance Traps

| Trap | Symptoms | Prevention | When It Breaks |
|------|----------|------------|----------------|
| All chunks queued before send loop checks buffer | Transfer works in dev, crashes in prod | Implement backpressure from day one | First large file (>50MB) on any non-localhost network |
| `FileReader.readAsArrayBuffer()` on entire file | UI freezes during file read, memory spike | Read file in slices matching chunk size using `file.slice(start, end)` | Files above ~100MB |
| Receiver stores chunks in raw `ArrayBuffer[]` array | Memory doubles during `Blob` construction (original array + new Blob) | Pre-allocate a single ArrayBuffer and write into it with offset | Files above ~200MB on low-RAM mobile |
| Signaling events processed after peer destroyed | Race condition crashes on fast page navigations | Clean up all event listeners in `useEffect` return / component unmount | Any user who navigates back during connection setup |
| No `URL.revokeObjectURL` on download blob | Memory grows with each transfer on long-running sessions | Revoke after `click` event fires on the anchor | After 3-5 transfers in a session |

---

## Security Mistakes

| Mistake | Risk | Prevention |
|---------|------|------------|
| Displaying file metadata from sender without sanitization | XSS if filename contains `<script>` or HTML entities | Always escape/sanitize filename before rendering; use `textContent` not `innerHTML` |
| Not validating chunk count/total from metadata message | Malicious peer sends infinite chunk stream, causing memory exhaustion | Validate `total` chunks is a reasonable number (e.g. < 100,000); abort if exceeded |
| Trusting sender-provided file size for progress calculation | Sender lies about size, causing incorrect progress UI or premature download trigger | Use actual received byte count for progress; treat metadata as informational only |
| QR URL contains sensitive peer state (not just peer ID) | URL shared accidentally exposes state | Encode only the peer ID in the QR; reconstruct full URL client-side |
| Peer ID is long-lived and reused across sessions | Replay attacks or peer ID squatting | Generate a fresh random peer ID for every new transfer session |

---

## UX Pitfalls

| Pitfall | User Impact | Better Approach |
|---------|-------------|-----------------|
| QR code displayed with no fallback for desktop receivers | Desktop users cannot initiate a transfer without a phone | Always show copy-link alongside QR; this is already in project scope but must be visually prominent |
| Transfer completes with no clear download trigger on mobile | User sees 100% progress but has no idea where the file is | Auto-trigger download + show "Check your Downloads folder" guidance on mobile |
| Connection state shown only at start, not during transfer | User has no recourse when connection silently drops mid-transfer | Show live connection quality indicator; surface "Connection lost — transfer failed" with retry option |
| QR code shown before sender selects files | Receiver connects before files are ready, sees empty state | Only generate/display QR after files are selected and metadata is ready to send |
| No size warning before accepting large download | Receiver on cellular unknowingly downloads 500MB | Show file size prominently in the pre-accept preview (already in scope); add explicit warning above ~50MB |
| Expired session QR still visually present | User scans old QR, gets confusing connection error | Grey out / overlay QR with "Expired" state after timeout; do not just hide it |
| Progress percent only — no speed or ETA | User cannot judge if transfer is stalled or slow | Show MB/s and estimated remaining time alongside percentage |

---

## "Looks Done But Isn't" Checklist

- [ ] **Connection establishment:** Test passes on localhost — verify it works on real devices over mobile data, not just WiFi
- [ ] **Large file transfer:** Demo uses a small file — test with a 200MB+ file before claiming large file support works
- [ ] **iOS sender path:** Tested Android→Desktop but not iOS→Desktop — iOS sender is a distinct and broken code path
- [ ] **Backpressure:** `send()` loop exists and chunks are sent — verify `bufferedAmount` is monitored and loop pauses correctly
- [ ] **TURN server:** ICE is configured — verify a TURN credential is present, not just STUN; test from a network that requires TURN
- [ ] **Error handling:** `peer.on('error')` handler exists — verify it surfaces a user-visible message, not just a console.log
- [ ] **QR expiration:** Timer counts down — verify connecting on an expired QR shows a clear "session expired" message, not a blank state
- [ ] **Reconnection after failure:** Retry button exists — verify a new `Peer` instance is created on retry, not `.reconnect()` called on a destroyed peer
- [ ] **Memory cleanup:** Blob download works — verify `URL.revokeObjectURL()` is called and chunks array is cleared after download
- [ ] **Multiple files:** Single file transfer works — verify file metadata protocol handles an array of files, not just one

---

## Recovery Strategies

| Pitfall | Recovery Cost | Recovery Steps |
|---------|---------------|----------------|
| Buffer overflow / no backpressure | HIGH | Rewrite send loop with async backpressure; requires protocol rethink if chunk sequence was not tracked |
| No TURN server (users can't connect) | LOW | Add TURN `iceServers` config to `Peer` constructor; register free Metered/Xirsys account |
| PeerJS cloud outage | MEDIUM | Deploy `peerjs-server` to Railway/Render; update `host`/`port`/`path` in Peer constructor |
| iOS sender broken, discovered late | HIGH | Add bidirectional capability detection ping/pong; surface error; may need to restructure app flow so iOS is always receiver |
| In-memory Blob crash on large files | MEDIUM | Add File System Access API streaming write path with in-memory fallback; gate on `showSaveFilePicker` availability |
| Corrupt files (no sequence numbers) | HIGH | Retrofit sequence numbering into protocol and update both sender and receiver state machines |

---

## Pitfall-to-Phase Mapping

| Pitfall | Prevention Phase | Verification |
|---------|------------------|--------------|
| DataChannel buffer overflow | Core transfer / chunked send implementation | Send a 200MB file over a throttled (1Mbps) network link without DataChannel closing |
| Receiver in-memory accumulation crash | Chunked transfer + download trigger | Transfer 300MB on an iOS device and confirm tab does not crash |
| No TURN server | Connection establishment / ICE configuration | Test connection between two devices where one is on mobile data behind a carrier NAT |
| iOS Safari DataChannel send bug | Cross-device testing | iOS device as sender to desktop receiver completes a full transfer |
| PeerJS cloud signaling unreliability | Signaling / error handling | Simulate signaling server failure; verify user-visible error appears within 10 seconds |
| html5-qrcode iOS scanning | QR scanning implementation | iOS Safari scans QR code successfully on a physical iPhone |
| Missing chunk sequence numbers | Transfer protocol design | Receive chunks in artificially randomized order (unit test); verify file integrity check catches corruption |
| Background tab throttling | Transfer robustness | Lock phone screen during transfer; verify transfer resumes or fails with clear message |
| QR encodes too much data | QR generation | Measure QR payload size; keep peer ID under 50 characters for reliable scanning at small sizes |
| Memory leak from unreleased Blob URLs | Cleanup / session reset | Run 5 consecutive transfers; confirm heap memory returns to baseline between transfers |

---

## Sources

- [RTCDataChannel bufferedAmount — MDN](https://developer.mozilla.org/en-US/docs/Web/API/RTCDataChannel/bufferedAmount)
- [RTCDataChannel bufferedAmountLowThreshold — MDN](https://developer.mozilla.org/en-US/docs/Web/API/RTCDataChannel/bufferedAmountLowThreshold)
- [Large Data Channel Messages — Mozilla WebRTC Blog](https://blog.mozilla.org/webrtc/large-data-channel-messages/)
- [WebRTC and Buffers — GetStream](https://getstream.io/resources/projects/webrtc/advanced/buffers/)
- [RTCDataChannel Complete Guide: Message Size Limits — WebRTC.link](https://webrtc.link/en/articles/rtcdatachannel-usage-and-message-size-limits/)
- [PeerJS Issue #572 — iOS Safari cannot send data](https://github.com/peers/peerjs/issues/572)
- [PeerJS Issue #289 — Connection closes on rapid chunk transmission](https://github.com/peers/peerjs/issues/289)
- [PeerJS PR #1038 — Fix for data channel send ordering](https://github.com/peers/peerjs/pull/1038)
- [PeerJS Issue #997 — Cloud server limitations](https://github.com/peers/peerjs/issues/997)
- [PeerJS Issue #471 — Rate limited 429 errors](https://github.com/peers/peerjs/issues/471)
- [html5-qrcode Issue #893 — Poor iOS scanning](https://github.com/mebjas/html5-qrcode/issues/893)
- [html5-qrcode Issue #750 — iOS Chrome camera permission](https://github.com/mebjas/html5-qrcode/issues/750)
- [STUN and TURN Servers Explained — WebRTC.link](https://webrtc.link/en/articles/stun-turn-servers-webrtc-nat-traversal/)
- [Troubleshooting WebRTC Connection Issues — Addpipe](https://blog.addpipe.com/troubleshooting-webrtc-connection-issues/)
- [Why WebRTC Calls Fail on Mobile Data — SoftPage](https://www.softpagecms.com/2026/01/06/why-webrtc-calls-fail-mobile-data-fix-2026/)
- [WebRTC DataChannel tutorial — web.dev](https://web.dev/articles/webrtc-datachannels)
- [Demystifying WebRTC DC Size Limits — Lennart Grahl](https://lgrahl.de/articles/demystifying-webrtc-dc-size-limit.html)
- [Browser Tab Throttling — getintechs](https://www.getintechs.com/blog/inactive-tab-throttling)

---
*Pitfalls research for: Browser-based P2P file sharing via WebRTC + QR code (PeerJS + React + Vite)*
*Researched: 2026-03-10*
