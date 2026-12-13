# Build record

## Scope and decisions

The request included “build the product in codex”. The original concept proposed a remote hand sprite, a fixed fee example and inferred GST savings. The revised brief specified “Every rupee accounted for.” and “no API routes or telemetry”. This implementation uses a static Vite site, a locally generated canvas, a dedicated inline worker, reported deductions and documented GST. Repeated references never automatically consume a bank credit. The proposed sequence of eight prompts in the concept document was a plan, not a transcript.

## Local history

- `a59db4b` records the reviewed requirements and CSV contract.
- `a3c0f7d` implements the settlement worker, tax comparison, sample data and engine tests.
- `59bf0a9` adds the interactive studio and portable build.
- `69887e9` adds production-browser checks and a CI workflow.
- `7f9e3c9` prioritizes settlement fields, narrows candidate searches and adds cancellation tests.

Use `git log --oneline` in the original repository or a clone of the release bundle for the full history. A downloaded source snapshot alone has no .git folder.

## Verification at 7f9e3c9

Local Linux environment with Node 24.24.0 and Chromium 158.0.8127.0. The system browser launcher was incomplete and the Playwright browser download was inaccessible, so the tests used a separate Chromium binary via CHROMIUM_PATH.

| Check | Local outcome |
| --- | --- |
| npm run typecheck | Passed |
| npm run lint | Passed |
| npm run test:run | 50 tests passed. Vitest V8 reported 100% lines and 96.86% branches for src/engine only. |
| npm run build | Vite static production site and standalone HTML generated |
| npm run test:e2e | All 5 Playwright cases passed |

The tests exercised the one-click sample and discrepancy download while offline, manual file mapping and validation, mobile viewport with reduced motion, direct file launch offline, and cancellation during a synthetic 50,000-row import. No HTTP(S) or WebSocket activity was observed during the tested import after initial page load. The initial mobile test assumed the review item came first. It was corrected to assert the specific settlement because an unpaired reversal legitimately sorted first.

These checks do not measure a full 50,000-row run, frame rate, latency or production throughput. No live account, real bank data, macOS, Safari, hosted CI or competition evaluation was used. No model-setting screenshot or inference metadata is included.
