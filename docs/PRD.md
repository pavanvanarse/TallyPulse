# TallyPulse — Every rupee accounted for.

Build a private browser-local reconciliation studio for Indian finance teams, founders and freelancers. The latest scope removes all preloaded financial records. Production must never import the test fixture generator or expose a demo selector.

## Product flow

1. Home introduces settlement matching, reversal checks and invoice review. A procedural halftone canvas, animated ledger paths, workflow, privacy guidance, FAQ and footer lead to Launch Studio.
2. Import opens an empty workspace. Accept UTF-8 CSVs via the keyboard-accessible picker or drop zone. Detect common bank, gateway and GST columns, permit manual overrides and show missing fields or source pairs. A bank-only session supports anomaly checks. Gateway reports need the bank. GST review requires both invoice sources.
3. Review files first validates each mapped source inside a worker. Only show the validated screen for successful parses. Surface file names, periods, record counts, mapped fields and missing references. Accept optional matching settings, then run reconciliation in the worker.
4. Results display KPIs for supplied sources only, based on calculated records. Show discrepancies, potential ITC for review, possible duplicates, reversals, ambiguous suggestions and unlinked rows. Support search, filtering, pagination, source evidence, a settlement waterfall and safe CSV exports.
5. Retain inputs in tab memory across hash navigation. Invalidate results when mappings, sources or settings change. Confirm clearing the session. Never revive discarded records from browser history.

## Acceptance criteria

Static React, strict TypeScript and Vite. Use local assets and no server-side computation, tracking, or persistence of financial data. The production site works after disconnecting, and the standalone HTML starts offline. Respect reduced motion and keyboard navigation. Do not introduce artificial computation delays for animation.

Keep integer-paise math, one-time bank credit consumption, review-only fuzzy and estimated links, and documented GST amounts only. Preserve source evidence. Test the production entry, portable file, invalid data and interrupted work as well as normal runs. See the field guide and build record for scope and verification.

## Device layouts and input

The complete flow must support touch, mouse and keyboard, from 320px portrait and short landscape viewports to 2560px desktop displays. Fit the launch action in the initial view at the tested sizes. Allow the ledger to become cards, wrap source identifiers and protect large currency values. Keep the evidence panel scrollable with its actions reachable. Preserve state through orientation changes and restore keyboard focus on dialog dismissal. Respect display cutouts and reduced motion. Verify both production entry points with the [device matrix](COMPATIBILITY.md).
