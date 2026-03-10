# Phase 4: Cross-Platform Hardening - Research

**Researched:** 2026-03-11
**Domain:** WebRTC cross-browser compatibility, iOS Safari quirks, camera permission UX, file download on mobile
**Confidence:** MEDIUM

---

## Summary

Phase 4 hardens an already-functional app against real-world platform variability. Three distinct problem areas must be addressed: (1) iOS Safari as a file sender via WebRTC DataChannel (a documented long-standing risk), (2) camera permission denial UX in the QR scanner, and (3) file download behavior across desktop browsers and mobile.

The core risk is iOS Safari's historically unreliable DataChannel send path. PeerJS issue #572 (Blob sending from iOS) was closed as fixed in PeerJS 1.1.0+ by converting Blobs to ArrayBuffers — and the current codebase already sends `ArrayBuffer` chunks, so the classic "Blob send" root cause may already be mitigated. However, PeerJS issue #786 (iOS Safari data events not firing on the receiver side) remained open as of February 2024, suggesting a different, potentially still-present iOS WebKit interaction problem. The project notes from STATE.md explicitly call out this risk. The Phase 4 requirement is not to "fix" what may be an unfixable WebKit bug, but to detect it and show a clear error rather than an infinite progress bar.

Camera permission handling requires adding `onError` to the `@yudiel/react-qr-scanner` `<Scanner>` component. The `onError` prop accepts `(error: unknown) => void` and fires when camera access fails (including `NotAllowedError`). Issue #113 in that repo was closed as fixed (August 2025). The current `QRScanner.tsx` does not pass `onError` at all — adding it and rendering fallback UI when caught is the required task.

File download on iOS Safari (iOS 17.3+) now supports `blob:` URLs with `<a download>`. The WebKit bug #216918 was resolved in January 2024 for Safari, though the issue persists for third-party iOS browsers (Chrome iOS, Firefox iOS) which all use WKWebView. The existing `assembleAndDownload` function uses `anchor.click()` with `anchor.download` — this pattern works on modern iOS Safari but may need a fallback for older iOS or third-party browsers.

**Primary recommendation:** Instrument `connection.send()` with a send-side probe test (send a small ArrayBuffer immediately after `conn.on('open')`, then wait for an echo back within a timeout) to reliably detect a broken iOS send path. On detection, dispatch a user-visible error state. Add `onError` to `<Scanner>` for camera permission fallback. Smoke-test across all target browsers manually — automated cross-browser tests are impractical for WebRTC at this layer.

---

<phase_requirements>
## Phase Requirements

| ID | Description | Research Support |
|----|-------------|-----------------|
| PLAT-01 | Works on Android Chrome and iOS Safari (both sender and receiver roles) | iOS DataChannel send detection pattern; ArrayBuffer-only serialization already in place; probe-and-error approach for broken send side |
| PLAT-02 | Works on desktop Chrome, Firefox, Safari, and Edge without layout or functional regressions | Existing stack (React 19 + TailwindCSS v4) is standard on all four desktop browsers; no layout-breaking API differences identified |
| PLAT-03 | Graceful camera permission request with fallback UI on denial | `@yudiel/react-qr-scanner` `onError` prop captures `NotAllowedError`; fallback UI offers copy-link method |
</phase_requirements>

---

## Standard Stack

### Core (already in project — no new installs needed for most tasks)

| Library | Version | Purpose | Why Standard |
|---------|---------|---------|--------------|
| peerjs | 1.5.5 | WebRTC signaling + DataChannel | Already installed; v1.5.4+ removes CBOR dep and updates webrtc-adapter to v9 |
| @yudiel/react-qr-scanner | 2.5.1 | QR camera scanning | Already installed; `onError` prop available, issue #113 closed fixed |
| React | 19.x | Component model | Already installed |
| TailwindCSS | 4.x | Styling | Already installed |
| vitest | 4.x | Unit testing | Already installed |

### No New Dependencies Required

All platform hardening work involves behavior changes in existing files, not new library additions. The only candidate for addition would be a user-agent parsing library, but feature detection is preferred over UA sniffing (see Anti-Patterns).

### Alternatives Considered

| Instead of | Could Use | Tradeoff |
|------------|-----------|----------|
| Feature-detect DataChannel send | UA sniff for iOS | UA sniff is fragile; iOS 26 freezes reported UA version at 18.6; feature detection is robust |
| Manual cross-browser smoke testing | Playwright + BrowserStack | Automates E2E but adds significant CI infrastructure; manual testing is sufficient for MVP hardening |

---

## Architecture Patterns

### Pattern 1: iOS DataChannel Send Probe

**What:** After DataChannel opens, the sender sends a small `probe` control message. The receiver echoes it back as `probe-ack`. If the sender receives the ack within 3 seconds, DataChannel send is confirmed working. If not, dispatch an error state visible to the user.

**When to use:** Fires once per connection, at the point where `conn.on('open')` resolves in `usePeer.ts`.

**Why this approach:** `connection.send()` on a broken iOS DataChannel returns no error — it silently drops the message. There is no synchronous flag to query. A probe-echo pattern is the only reliable runtime detection mechanism. 3 seconds is sufficient given TURN relay latency.

**Implementation location:** `useFileTransfer.ts` or a new `usePeerProbe.ts` hook. Integrating in `useFileTransfer` is simpler since it already owns the `connection.on('data')` handler.

**Example:**
```typescript
// In useFileTransfer — after connection established, in the onData handler:
if (msg.type === 'probe-ack') {
  dispatchRef.current({ type: 'PROBE_OK' });
  return;
}

// Sender side: emit probe on connection open
useEffect(() => {
  if (!connection) return;
  // Send probe; set a 3s timeout to detect silent failure
  connection.send({ type: 'probe' });
  const timeout = setTimeout(() => {
    dispatchRef.current({
      type: 'TRANSFER_ERROR',
      message: 'Your browser cannot send files on this connection. Try the copy-link method or use a different browser.',
    });
  }, 3000);

  const onData = (data: unknown) => {
    if (data && typeof data === 'object' && (data as Record<string,unknown>).type === 'probe-ack') {
      clearTimeout(timeout);
      // DataChannel send is functional
    }
  };
  connection.on('data', onData);
  return () => { clearTimeout(timeout); connection.off('data', onData); };
}, [connection]);
```

**Note on receiver role (PLAT-01):** The "receiver" in the app scans the QR and establishes the DataChannel connection as the WebRTC offerer. If the iOS device is acting as the *sender*, it's calling `connection.send()` to transmit file chunks. The probe must be sent from the sender side (the file transmitter), not from the connection initiator role.

### Pattern 2: Camera Permission Error Fallback

**What:** Wrap `<Scanner>` with local state. `onError` callback transitions state to `'denied'`. Render fallback UI (copy-link CTA) when state is `'denied'`.

**When to use:** Whenever `<Scanner>` is rendered (the receive tab, pre-connection).

**Example:**
```typescript
// QRScanner.tsx
const [permissionState, setPermissionState] = useState<'prompt' | 'denied'>('prompt');

const handleError = (error: unknown) => {
  const name = (error as { name?: string })?.name ?? '';
  if (name === 'NotAllowedError' || name === 'PermissionDeniedError') {
    setPermissionState('denied');
  }
};

if (permissionState === 'denied') {
  return <CameraPermissionDeniedFallback onCopyLink={onCopyLink} />;
}

return <Scanner onScan={handleScan} onError={handleError} constraints={{ facingMode: 'environment' }} />;
```

**Note:** `onCopyLink` must be threaded through from `ReceiverPage` where `buildShareUrl` is available (or alternatively, the fallback UI can instruct the user to ask the sender to share the link instead).

### Pattern 3: File Download on Mobile Safari

**What:** The existing `assembleAndDownload` pattern (create `<a>`, set `href` to `blob:`, set `download`, `anchor.click()`) is the correct pattern. iOS Safari 17.3+ supports blob URL download via this method.

**When to use:** No change needed for iOS Safari 17.3+. A defensive fallback is warranted for older iOS or third-party iOS browsers.

**Defensive fallback:**
```typescript
// If anchor.click() does not trigger download (e.g., WKWebView-based browsers),
// fall back to window.open() with the blob URL. This opens a preview tab
// rather than a save dialog, which is the best achievable UX on those browsers.
try {
  anchor.click();
} catch {
  window.open(url, '_blank');
}
```

**Important:** Do NOT use `FileReader` + data URL for large files. Data URLs are base64-encoded (33% size overhead) and held in memory as a string — for files > 50MB this will OOM the tab on iOS.

### Anti-Patterns to Avoid

- **UA sniffing for iOS:** `navigator.userAgent` check for "iPhone"/"iPad" is fragile. iOS 26 freezes the reported version. Use feature detection or the probe pattern instead.
- **Blocking on probe in `sendFiles`:** The probe should run independently. Do not gate the file-send UI on probe completion — surface the error state and let the user decide.
- **Swallowing `onError` in Scanner:** The current `QRScanner.tsx` has no `onError` at all. Omitting it causes unhandled promise rejection crashes (issue #113). Always pass `onError`.
- **Asserting DataChannel is broken based on iOS version:** The bug has historically affected many iOS versions but may be fixed in newer ones. Only probe-based detection is reliable.

### Recommended Project Structure Changes

No new directories needed. Changes are confined to:
```
src/
├── hooks/
│   └── useFileTransfer.ts    # Add probe logic + PROBE_OK/PROBE_FAIL states
├── components/receiver/
│   └── QRScanner.tsx          # Add onError + permission denied fallback UI
├── lib/
│   └── assembler.ts           # Optional: defensive window.open fallback
├── store/
│   └── transferReducer.ts     # Add PROBE_ERROR action if probe failure needs UI state
├── pages/
│   └── ReceiverPage.tsx       # Thread copy-link prop to QRScanner if needed
└── types/
    └── transfer.ts            # Add probe-related transfer states if needed
```

---

## Don't Hand-Roll

| Problem | Don't Build | Use Instead | Why |
|---------|-------------|-------------|-----|
| Camera permission detection | Custom `getUserMedia` wrapper | `@yudiel/react-qr-scanner` `onError` prop | Library already wraps getUserMedia; `onError` fires reliably for `NotAllowedError` |
| Cross-browser WebRTC abstraction | Custom RTCPeerConnection wrapper | PeerJS 1.5.5 (already installed) | Handles SDP negotiation, ICE, TURN relay, reconnection, serialization |
| Binary data transport encoding | Custom chunking on ArrayBuffer | Existing `fileChunkGenerator` + PeerJS send | Already correct — chunks are ArrayBuffer not Blob |

**Key insight:** The iOS DataChannel send issue is at the WebKit layer, below PeerJS. No library can reliably fix it. The right response is detection + user-visible error, not a custom transport workaround.

---

## Common Pitfalls

### Pitfall 1: Silent DataChannel Send Failure on iOS

**What goes wrong:** `connection.send(chunk)` executes without throwing, but the receiver never gets the data. The sender's progress bar advances to 100%. The receiver stays at 0%. Both sides appear "working" from their own perspective.

**Why it happens:** iOS WebKit's implementation of `RTCDataChannel.send()` may not actually transmit data in certain cross-browser configurations (Safari-to-Chrome). The DataChannel `open` event fires and `bufferedAmount` may report 0, making the channel appear healthy.

**How to avoid:** Use the probe pattern (see Pattern 1). On probe timeout, dispatch `TRANSFER_ERROR` with a message pointing to the copy-link alternative.

**Warning signs:** Sender reaches 100% while receiver stays at 0%. Check for the probe-ack timeout in logs.

### Pitfall 2: Camera Permission Error Crashes Scanner

**What goes wrong:** User denies camera permission. `@yudiel/react-qr-scanner` throws an unhandled promise rejection in its internal `useCamera` hook. React renders nothing or a blank component.

**Why it happens:** The scanner mounts and calls `getUserMedia`. The browser rejects with `NotAllowedError`. Without `onError`, the rejection is unhandled.

**How to avoid:** Always pass `onError` to `<Scanner>`. In the handler, check `error?.name === 'NotAllowedError'` and transition to the fallback UI.

**Warning signs:** Console error "Uncaught (in promise) NotAllowedError" when camera denied. Scanner area goes blank.

### Pitfall 3: Blob URL Download Fails on Third-Party iOS Browsers

**What goes wrong:** On Chrome iOS or Firefox iOS (both use WKWebView), `anchor.click()` with a `blob:` href may navigate to the blob URL rather than downloading it, or may fail silently.

**Why it happens:** WKWebView does not support `blob:` URLs as download targets (WebKit bug #216918). The fix landed for Safari proper but not for WKWebView, which third-party iOS browsers are forced to use.

**How to avoid:** The current `assembleAndDownload` function works on iOS Safari 17.3+ and all desktop browsers. For WKWebView-based browsers, `window.open(url, '_blank')` opens a preview tab — the user can long-press to save. This is acceptable degraded UX, not a blocker.

**Warning signs:** File doesn't download on Chrome iOS; instead, a new tab opens with the blob URL showing binary content.

### Pitfall 4: `window.isSecureContext` Check is Insufficient

**What goes wrong:** The current `QRScanner.tsx` uses `isSecureContext()` to guard camera access. This check passes in production HTTPS, so it doesn't gate the camera permission dialog. The real guard needed is handling the `NotAllowedError` when the user denies at the OS/browser level.

**Why it happens:** `isSecureContext` guards against calling `getUserMedia` on HTTP — the correct guard for that. But it does not cover user permission denial, which happens even on HTTPS.

**How to avoid:** Keep the `isSecureContext` check. Add `onError` to handle the permission denial case separately.

### Pitfall 5: Testing Platform Bugs in jsdom/vitest

**What goes wrong:** Platform compatibility bugs (iOS DataChannel, camera permission) cannot be reproduced in jsdom. Tests pass in CI; bugs appear only on real devices.

**Why it happens:** jsdom does not implement WebRTC or `getUserMedia`. All WebRTC interactions are mocked.

**How to avoid:** Unit tests cover the state machine logic (e.g., "PROBE_FAIL dispatches the correct error state"). Real-device smoke testing covers the actual platform behavior. Do not attempt to replicate WebRTC bugs in vitest.

---

## Code Examples

### Verified: `@yudiel/react-qr-scanner` Scanner with `onError`

```typescript
// Source: https://github.com/yudielcurbelo/react-qr-scanner (README, verified March 2026)
import { Scanner } from '@yudiel/react-qr-scanner';

<Scanner
  onScan={(results) => { /* handle */ }}
  onError={(error) => { /* error.name === 'NotAllowedError' */ }}
  constraints={{ facingMode: 'environment' }}
/>
```

### Verified: `NotAllowedError` vs `PermissionDeniedError` detection

```typescript
// Source: MDN Web Docs - MediaDevices.getUserMedia (HIGH confidence)
// Different browsers report the same denial with different names:
// Chrome: 'NotAllowedError'
// Firefox: 'NotAllowedError' (standardized name)
// Older Chrome: 'PermissionDeniedError' (legacy name)
const handleError = (error: unknown) => {
  const name = (error as { name?: string })?.name ?? '';
  if (name === 'NotAllowedError' || name === 'PermissionDeniedError') {
    setPermissionDenied(true);
  }
};
```

### Verified: Probe pattern structure

```typescript
// Source: derived from PeerJS DataConnection API (PeerJS docs + issue #572 analysis)
// Receiver side — echo probe back
if (msg.type === 'probe') {
  connection.send({ type: 'probe-ack' });
  return;
}

// Sender side — detect silent send failure
connection.send({ type: 'probe' });
const probeTimeout = setTimeout(() => {
  dispatch({
    type: 'TRANSFER_ERROR',
    message: 'Cannot send files from this browser. Use the copy-link method instead.',
  });
}, 3000);
```

---

## State of the Art

| Old Approach | Current Approach | When Changed | Impact |
|--------------|------------------|--------------|--------|
| Send Blobs via DataChannel | Convert Blobs to ArrayBuffer before send | PeerJS 1.1.0 (2019) + 1.5.0 (2023) | Current codebase already uses ArrayBuffer chunks — not affected |
| `html5-qrcode` for QR scanning | `@yudiel/react-qr-scanner` | Phase 1 decision | Project already uses the correct library |
| Binary/BinaryPack DataChannel serialization | Consider `serialization: 'raw'` for ArrayBuffer-only sends on iOS | PeerJS issue history | If probe fails, could retry connection with `serialization: 'raw'` as advanced fallback |
| `blob:` URL downloads broken on iOS | Fixed in iOS Safari 17.3+ | January 2024 (WebKit bug #216918 resolved) | Current `assembleAndDownload` pattern is correct for target platforms |

**Deprecated/outdated:**
- Checking `window.isSecureContext` as the only camera guard: correct but incomplete — must also handle `NotAllowedError` from user denial.
- PeerJS CBOR serialization: removed in 1.5.4. Not a concern for this project.

---

## Open Questions

1. **Will the probe pattern work when iOS is the receiver (not sender)?**
   - What we know: PeerJS issue #786 describes iOS not *receiving* DataConnection messages. If the iOS device is the *receiver* role in the app (scans QR, receives file), the iOS DataChannel may not fire `data` events at all.
   - What's unclear: Is this a separate unfixed bug, or was it resolved in newer iOS versions? The issue was updated Feb 2024 with a comment that upgrading iOS helped.
   - Recommendation: The probe pattern only detects broken *sending*. For broken *receiving*, the symptom is that the receiver never sees file-meta. Add a timeout on the receiver side: if `file-meta` is not received within N seconds after connection `open`, display an error suggesting they try a different browser.

2. **Does `connection.send({ type: 'probe' })` work if the underlying issue is that iOS cannot receive messages?**
   - What we know: Issue #786 is about iOS not receiving. The probe is sent *by the sender* (non-iOS device) and expected *at the receiver* (potentially iOS). If iOS can't receive, the probe-ack never comes back either — the timeout fires regardless.
   - What's unclear: Does the timeout correctly identify which side has the problem?
   - Recommendation: The probe timeout fires the error on the sender side. The message should say "The connection appears broken" without blaming a specific side. This is the right UX regardless.

3. **Should `serialization: 'raw'` be used as default or as a retry after probe failure?**
   - What we know: `serialization: 'raw'` sends ArrayBuffers directly via the native DataChannel API without PeerJS encoding. Some community reports suggest this helps on iOS.
   - What's unclear: Raw serialization means JSON control messages (file-meta, accept, decline) cannot be sent — they'd need to be ArrayBuffer-encoded separately.
   - Recommendation: Defer this as a secondary investigation. The current `binary-utf8` default with ArrayBuffer chunks is the supported path in PeerJS 1.5.5. Only explore `raw` if probe failures are confirmed during device testing.

---

## Validation Architecture

> `nyquist_validation` is enabled in `.planning/config.json`.

### Test Framework

| Property | Value |
|----------|-------|
| Framework | Vitest 4.x |
| Config file | `vite.config.ts` (test block present, environment: jsdom) |
| Quick run command | `npx vitest run --reporter=verbose` |
| Full suite command | `npx vitest run --reporter=verbose` |

### Phase Requirements → Test Map

| Req ID | Behavior | Test Type | Automated Command | File Exists? |
|--------|----------|-----------|-------------------|-------------|
| PLAT-01 | Probe timeout dispatches TRANSFER_ERROR with actionable message | unit | `npx vitest run src/hooks/useFileTransfer.test.ts -t "probe"` | Wave 0 |
| PLAT-01 | Probe-ack clears timeout and does not dispatch error | unit | `npx vitest run src/hooks/useFileTransfer.test.ts -t "probe"` | Wave 0 |
| PLAT-01 | Receiver echoes probe-ack on probe receipt | unit | `npx vitest run src/hooks/useFileTransfer.test.ts -t "probe"` | Wave 0 |
| PLAT-02 | Desktop browser regressions | manual-only | N/A — requires real browsers | N/A |
| PLAT-03 | NotAllowedError triggers permission-denied state | unit | `npx vitest run src/components/receiver/QRScanner.test.tsx -t "permission"` | Wave 0 |
| PLAT-03 | Fallback UI renders with copy-link CTA when permission denied | unit | `npx vitest run src/components/receiver/QRScanner.test.tsx -t "fallback"` | Wave 0 |

**PLAT-02 is manual-only.** Cross-browser layout and WebRTC behavior cannot be tested in jsdom. This is not a gap — it is a fundamental limitation of unit testing WebRTC.

### Sampling Rate

- **Per task commit:** `npx vitest run --reporter=verbose`
- **Per wave merge:** `npx vitest run --reporter=verbose`
- **Phase gate:** Full suite green before `/gsd:verify-work`

### Wave 0 Gaps

- [ ] `src/components/receiver/QRScanner.test.tsx` — covers PLAT-03 (camera permission denied state + fallback UI). Does not currently exist.
- [ ] `src/hooks/useFileTransfer.test.ts` needs additional test cases — covers PLAT-01 (probe/probe-ack/probe-timeout behavior). File exists; new test cases needed within it.

---

## Sources

### Primary (HIGH confidence)
- `@yudiel/react-qr-scanner` GitHub README — `onError` prop signature and behavior
- MDN Web Docs (getUserMedia) — `NotAllowedError` / `PermissionDeniedError` naming
- WebKit bug tracker #216918 — blob URL download status on iOS Safari

### Secondary (MEDIUM confidence)
- [PeerJS issue #572](https://github.com/peers/peerjs/issues/572) — iOS Blob send root cause and ArrayBuffer fix (closed 2019, confirmed in 1.1.0+)
- [PeerJS issue #786](https://github.com/peers/peerjs/issues/786) — iOS not receiving data events (open as of Feb 2024)
- [PeerJS releases](https://github.com/peers/peerjs/releases) — 1.5.x changelog; no iOS-specific fix found in 1.5.x series
- [react-qr-scanner issue #113](https://github.com/yudielcurbelo/react-qr-scanner/issues/113) — camera permission denied crash, closed as fixed Aug 2025

### Tertiary (LOW confidence — flagged for validation during device testing)
- Community reports: `serialization: 'json'` helps on iOS Safari in older PeerJS versions. Applicability to 1.5.5 + ArrayBuffer-only payloads is unverified.
- iOS DataChannel send-side behavior in Safari 17.x/18.x: no authoritative 2025 source confirms current status. Treat as broken until device-tested.

---

## Metadata

**Confidence breakdown:**
- Standard stack: HIGH — all libraries already installed; API verified from official sources
- Architecture (probe pattern): MEDIUM — logically sound; actual iOS behavior unconfirmed without device testing
- Architecture (camera permission fallback): HIGH — `onError` prop verified from library source
- Architecture (file download): MEDIUM — iOS Safari 17.3+ fix confirmed; WKWebView behavior verified
- Pitfalls: MEDIUM — most drawn from official issue trackers, some from community reports

**Research date:** 2026-03-11
**Valid until:** 2026-04-10 (30 days — PeerJS and WebKit move slowly)
