---
phase: 1
slug: foundation-connection
status: draft
nyquist_compliant: false
wave_0_complete: false
created: 2026-03-10
---

# Phase 1 — Validation Strategy

> Per-phase validation contract for feedback sampling during execution.

---

## Test Infrastructure

| Property | Value |
|----------|-------|
| **Framework** | Vitest (greenfield — Wave 0 installs) |
| **Config file** | `vitest.config.ts` — created in Wave 0 |
| **Quick run command** | `npx vitest run --reporter=verbose` |
| **Full suite command** | `npx vitest run` |
| **Estimated runtime** | ~5 seconds |

---

## Sampling Rate

- **After every task commit:** Run `npx vitest run --reporter=verbose`
- **After every plan wave:** Run `npx vitest run`
- **Before `/gsd:verify-work`:** Full suite must be green
- **Max feedback latency:** 5 seconds

---

## Per-Task Verification Map

| Task ID | Plan | Wave | Requirement | Test Type | Automated Command | File Exists | Status |
|---------|------|------|-------------|-----------|-------------------|-------------|--------|
| 01-01 | 01 | 0 | CONN-01 | unit (mock PeerJS) | `npx vitest run src/hooks/usePeer.test.ts` | Wave 0 | ⬜ pending |
| 01-02 | 01 | 0 | CONN-02 | unit | `npx vitest run src/lib/peer.test.ts` | Wave 0 | ⬜ pending |
| 01-03 | 01 | 0 | CONN-03 | unit (component render) | `npx vitest run src/components/sender/QRDisplay.test.tsx` | Wave 0 | ⬜ pending |
| 01-04 | 01 | 0 | CONN-04 | unit | `npx vitest run src/pages/ReceiverPage.test.tsx` | Wave 0 | ⬜ pending |
| 01-05 | 01 | 0 | CONN-05 | unit | `npx vitest run src/store/connectionReducer.test.ts` | Wave 0 | ⬜ pending |
| 01-06 | 01 | 0 | CONN-06 | unit (mock clipboard) | `npx vitest run src/components/sender/QRDisplay.test.tsx` | Wave 0 | ⬜ pending |
| 01-07 | 01 | 0 | CONN-07 | unit (fake timers) | `npx vitest run src/hooks/usePeer.test.ts` | Wave 0 | ⬜ pending |
| 01-08 | 01 | 0 | CONN-08 | unit (mock PeerJS) | `npx vitest run src/hooks/usePeer.test.ts` | Wave 0 | ⬜ pending |
| 01-09 | 01 | 0 | UI-07 | unit | `npx vitest run src/App.test.tsx` | Wave 0 | ⬜ pending |

*Status: ⬜ pending · ✅ green · ❌ red · ⚠️ flaky*

---

## Wave 0 Requirements

- [ ] `vitest.config.ts` — Vitest configuration with jsdom environment
- [ ] `src/setupTests.ts` — global test setup (mock PeerJS, mock navigator.clipboard)
- [ ] `src/hooks/usePeer.test.ts` — covers CONN-01, CONN-07, CONN-08
- [ ] `src/store/connectionReducer.test.ts` — covers CONN-05 (all state transitions)
- [ ] `src/lib/peer.test.ts` — covers CONN-02
- [ ] `src/components/sender/QRDisplay.test.tsx` — covers CONN-03, CONN-06
- [ ] `src/pages/ReceiverPage.test.tsx` — covers CONN-04
- [ ] `src/App.test.tsx` — covers UI-07

*Framework install: `vitest @testing-library/react @testing-library/jest-dom jsdom`*

---

## Manual-Only Verifications

| Behavior | Requirement | Why Manual | Test Instructions |
|----------|-------------|------------|-------------------|
| Physical iOS Safari QR scanning | CONN-04 | Requires physical iOS device | Open receiver URL on iPhone Safari, scan QR from laptop screen |
| TURN relay between separate networks | CONN-01 | Requires two physical devices on different networks | Connect phone on cellular to laptop on WiFi, verify connection |
| QR scannable at 30cm on real screen | CONN-03 | Physical measurement required | Display QR on screen, scan from 30cm with phone camera |

---

## Validation Sign-Off

- [ ] All tasks have `<automated>` verify or Wave 0 dependencies
- [ ] Sampling continuity: no 3 consecutive tasks without automated verify
- [ ] Wave 0 covers all MISSING references
- [ ] No watch-mode flags
- [ ] Feedback latency < 5s
- [ ] `nyquist_compliant: true` set in frontmatter

**Approval:** pending
