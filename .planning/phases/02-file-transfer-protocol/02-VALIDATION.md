---
phase: 2
slug: file-transfer-protocol
status: draft
nyquist_compliant: false
wave_0_complete: false
created: 2026-03-10
---

# Phase 2 — Validation Strategy

> Per-phase validation contract for feedback sampling during execution.

---

## Test Infrastructure

| Property | Value |
|----------|-------|
| **Framework** | Vitest ^4.0.18 (established in Phase 1) |
| **Config file** | `vitest.config.ts` (exists) |
| **Quick run command** | `npx vitest run src/lib/chunker.test.ts src/lib/assembler.test.ts src/hooks/useFileTransfer.test.ts` |
| **Full suite command** | `npm test` |
| **Estimated runtime** | ~2 seconds |

---

## Sampling Rate

- **After every task commit:** Run `npx vitest run src/lib/chunker.test.ts src/lib/assembler.test.ts src/hooks/useFileTransfer.test.ts`
- **After every plan wave:** Run `npm test`
- **Before `/gsd:verify-work`:** Full suite must be green
- **Max feedback latency:** 5 seconds

---

## Per-Task Verification Map

| Task ID | Plan | Wave | Requirement | Test Type | Automated Command | File Exists | Status |
|---------|------|------|-------------|-----------|-------------------|-------------|--------|
| 02-01-01 | 01 | 1 | XFER-02 | unit | `npx vitest run src/lib/chunker.test.ts` | W0 | pending |
| 02-01-02 | 01 | 1 | XFER-09 | unit | `npx vitest run src/lib/assembler.test.ts` | W0 | pending |
| 02-01-03 | 01 | 1 | XFER-04, XFER-10 | unit | `npx vitest run src/store/transferReducer.test.ts` | W0 | pending |
| 02-02-01 | 02 | 2 | XFER-01 | unit | `npx vitest run src/components/sender/FileDropzone.test.tsx` | W0 | pending |
| 02-02-02 | 02 | 2 | XFER-03, XFER-05, XFER-06, XFER-07, XFER-08 | unit | `npx vitest run src/hooks/useFileTransfer.test.ts` | W0 | pending |
| 02-03-01 | 03 | 3 | XFER-04 | unit | `npx vitest run src/components/receiver/FilePreview.test.tsx` | W0 | pending |
| 02-03-02 | 03 | 3 | XFER-10 | unit | `npx vitest run src/components/sender/TransferProgress.test.tsx` | W0 | pending |
| 02-03-03 | 03 | 3 | XFER-05, XFER-06 | unit | `npx vitest run src/components/receiver/ReceiveProgress.test.tsx` | W0 | pending |

*Status: pending / green / red / flaky*

---

## Wave 0 Requirements

- [ ] `src/lib/chunker.test.ts` — stubs for XFER-02 (chunk count, chunk sizes, last chunk)
- [ ] `src/lib/assembler.test.ts` — stubs for XFER-09 (object URL creation, revocation)
- [ ] `src/store/transferReducer.test.ts` — stubs for XFER-04, XFER-10 (state transitions)
- [ ] `src/hooks/useFileTransfer.test.ts` — stubs for XFER-03, XFER-05, XFER-06, XFER-07, XFER-08
- [ ] `src/components/sender/FileDropzone.test.tsx` — stubs for XFER-01 (drag-drop + picker)
- [ ] `src/components/receiver/FilePreview.test.tsx` — stubs for XFER-04 (accept/decline)
- [ ] `src/components/sender/TransferProgress.test.tsx` — stubs for XFER-10 (new transfer button)
- [ ] `src/components/receiver/ReceiveProgress.test.tsx` — stubs for XFER-05, XFER-06 (progress bar, speed, complete state)
- [ ] `src/setupTests.ts` — add `URL.createObjectURL` and `URL.revokeObjectURL` mocks

---

## Manual-Only Verifications

| Behavior | Requirement | Why Manual | Test Instructions |
|----------|-------------|------------|-------------------|
| 200MB+ file transfers without tab crash | XFER-02, XFER-08 | Requires real WebRTC DataChannel and two devices | Transfer 200MB+ file between two physical devices |
| Real-time progress bar visible at ~60fps on mobile | XFER-05 | Requires visual inspection | Watch progress bar during transfer on mobile device |
| MB/s reading is accurate | XFER-06 | Requires controlled network | Compare displayed speed to known bandwidth |
| File downloads correctly to receiver's device | XFER-09 (e2e) | Requires two physical devices | Verify downloaded file matches original |

---

## Validation Sign-Off

- [ ] All tasks have `<automated>` verify or Wave 0 dependencies
- [ ] Sampling continuity: no 3 consecutive tasks without automated verify
- [ ] Wave 0 covers all MISSING references
- [ ] No watch-mode flags
- [ ] Feedback latency < 5s
- [ ] `nyquist_compliant: true` set in frontmatter

**Approval:** pending
