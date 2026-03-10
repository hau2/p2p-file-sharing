---
phase: 3
slug: full-ui-ux
status: draft
nyquist_compliant: false
wave_0_complete: false
created: 2026-03-10
---

# Phase 3 — Validation Strategy

> Per-phase validation contract for feedback sampling during execution.

---

## Test Infrastructure

| Property | Value |
|----------|-------|
| **Framework** | Vitest ^4.0.18 |
| **Config file** | `vitest.config.ts` |
| **Quick run command** | `npx vitest run src/components/shared/TabBar.test.tsx src/components/sender/TransferProgress.test.tsx src/components/receiver/ReceiveProgress.test.tsx` |
| **Full suite command** | `npm test` |
| **Estimated runtime** | ~15 seconds |

---

## Sampling Rate

- **After every task commit:** Run `npm test`
- **After every plan wave:** Run `npm test`
- **Before `/gsd:verify-work`:** Full suite must be green
- **Max feedback latency:** 15 seconds

---

## Per-Task Verification Map

| Task ID | Plan | Wave | Requirement | Test Type | Automated Command | File Exists | Status |
|---------|------|------|-------------|-----------|-------------------|-------------|--------|
| 3-01-01 | 01 | 0 | UI-01 | unit | `npx vitest run src/components/shared/TabBar.test.tsx` | ❌ W0 | ⬜ pending |
| 3-01-02 | 01 | 0 | UI-02 | unit | `npx vitest run src/pages/SenderPage.test.tsx` | ❌ W0 | ⬜ pending |
| 3-01-03 | 01 | 1 | UI-01 | unit | `npx vitest run src/components/shared/TabBar.test.tsx` | ❌ W0 | ⬜ pending |
| 3-01-04 | 01 | 1 | UI-02, UI-03 | unit | `npx vitest run src/pages/SenderPage.test.tsx src/pages/ReceiverPage.test.tsx` | ✅ partial | ⬜ pending |
| 3-01-05 | 01 | 1 | UI-04 | visual | manual dark mode inspection | N/A | ⬜ pending |
| 3-01-06 | 01 | 1 | UI-05 | visual | manual 375px viewport check | N/A | ⬜ pending |
| 3-01-07 | 01 | 2 | UI-06 | unit | `npx vitest run src/components/sender/TransferProgress.test.tsx src/components/receiver/ReceiveProgress.test.tsx` | ✅ extend | ⬜ pending |

*Status: ⬜ pending · ✅ green · ❌ red · ⚠️ flaky*

---

## Wave 0 Requirements

- [ ] `src/components/shared/TabBar.test.tsx` — stubs for UI-01 tab rendering, navigation, aria-selected
- [ ] `src/pages/SenderPage.test.tsx` — stubs for UI-02 conditional rendering of QRDisplay, FileDropzone, TransferProgress

*Existing `src/pages/ReceiverPage.test.tsx` covers UI-03; existing `TransferProgress.test.tsx` and `ReceiveProgress.test.tsx` need shimmer-overlay assertions added for UI-06*

---

## Manual-Only Verifications

| Behavior | Requirement | Why Manual | Test Instructions |
|----------|-------------|------------|-------------------|
| App usable on 375px without horizontal scroll | UI-05 | Requires visual inspection in responsive mode | Open DevTools → responsive mode → 375px width → verify no horizontal scrollbar |
| Dark mode looks correct | UI-04 | Visual color/contrast assessment | Review all screens in dark room or dark browser theme |
| Shimmer animation is smooth and engaging | UI-06 | Subjective visual quality | Trigger file transfer → observe progress bar animation on device |
| QR code scannable at 240px | UI-05 | Physical device test | Display QR on screen → scan from 30cm with phone camera |

---

## Validation Sign-Off

- [ ] All tasks have `<automated>` verify or Wave 0 dependencies
- [ ] Sampling continuity: no 3 consecutive tasks without automated verify
- [ ] Wave 0 covers all MISSING references
- [ ] No watch-mode flags
- [ ] Feedback latency < 15s
- [ ] `nyquist_compliant: true` set in frontmatter

**Approval:** pending
