---
phase: 4
slug: cross-platform-hardening
status: draft
nyquist_compliant: false
wave_0_complete: false
created: 2026-03-11
---

# Phase 4 — Validation Strategy

> Per-phase validation contract for feedback sampling during execution.

---

## Test Infrastructure

| Property | Value |
|----------|-------|
| **Framework** | Vitest 4.x |
| **Config file** | `vite.config.ts` (test block present, environment: jsdom) |
| **Quick run command** | `npx vitest run --reporter=verbose` |
| **Full suite command** | `npx vitest run --reporter=verbose` |
| **Estimated runtime** | ~15 seconds |

---

## Sampling Rate

- **After every task commit:** Run `npx vitest run --reporter=verbose`
- **After every plan wave:** Run `npx vitest run --reporter=verbose`
- **Before `/gsd:verify-work`:** Full suite must be green
- **Max feedback latency:** 15 seconds

---

## Per-Task Verification Map

| Task ID | Plan | Wave | Requirement | Test Type | Automated Command | File Exists | Status |
|---------|------|------|-------------|-----------|-------------------|-------------|--------|
| 04-01-01 | 01 | 1 | PLAT-01 | unit | `npx vitest run src/hooks/useFileTransfer.test.ts -t "probe"` | ❌ W0 | ⬜ pending |
| 04-01-02 | 01 | 1 | PLAT-01 | unit | `npx vitest run src/hooks/useFileTransfer.test.ts -t "probe"` | ❌ W0 | ⬜ pending |
| 04-01-03 | 01 | 1 | PLAT-01 | unit | `npx vitest run src/hooks/useFileTransfer.test.ts -t "probe"` | ❌ W0 | ⬜ pending |
| 04-02-01 | 02 | 1 | PLAT-03 | unit | `npx vitest run src/components/receiver/QRScanner.test.tsx -t "permission"` | ❌ W0 | ⬜ pending |
| 04-02-02 | 02 | 1 | PLAT-03 | unit | `npx vitest run src/components/receiver/QRScanner.test.tsx -t "fallback"` | ❌ W0 | ⬜ pending |
| 04-03-01 | 03 | 1 | PLAT-02 | manual | N/A — requires real browsers | N/A | ⬜ pending |

*Status: ⬜ pending · ✅ green · ❌ red · ⚠️ flaky*

---

## Wave 0 Requirements

- [ ] `src/components/receiver/QRScanner.test.tsx` — stubs for PLAT-03 (camera permission denied + fallback UI)
- [ ] `src/hooks/useFileTransfer.test.ts` — additional test cases for PLAT-01 (probe/probe-ack/probe-timeout)

*Existing test infrastructure covers framework setup.*

---

## Manual-Only Verifications

| Behavior | Requirement | Why Manual | Test Instructions |
|----------|-------------|------------|-------------------|
| Desktop Chrome/Firefox/Safari/Edge layout and WebRTC function | PLAT-02 | WebRTC and cross-browser layout cannot be tested in jsdom | Open app in each browser, complete a file transfer, verify no layout regressions |
| iOS Safari ↔ Android Chrome file transfer | PLAT-01 | Real device WebRTC behavior | Send file from iPhone to Android and vice versa, verify completion |

---

## Validation Sign-Off

- [ ] All tasks have `<automated>` verify or Wave 0 dependencies
- [ ] Sampling continuity: no 3 consecutive tasks without automated verify
- [ ] Wave 0 covers all MISSING references
- [ ] No watch-mode flags
- [ ] Feedback latency < 15s
- [ ] `nyquist_compliant: true` set in frontmatter

**Approval:** pending
