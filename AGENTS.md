# TallyPulse

Read docs/PRD.md and docs/CSV_SCHEMAS.md first. The reviewed scope takes precedence over the initial pasted draft.

- Static React and strict TypeScript only. No any or ignored TypeScript errors. Never add telemetry, remote sprites, external fonts, API routes or persistent financial records.
- Pure functions under src/engine. Worker owns parsing, matching and CSV generation. Use integer paise from decimal digits. Preserve each source row. Never treat an estimate or a fuzzy signal as confirmed. Never infer GST eligibility.
- Use local scanline hands, #f7f7f5 paper, #111111 ink, #0d0d0d dots, #9a9a9a muted headline and rainbow glow only at the primary action. Respect reduced motion and tabular numerals.
- Before committing code run npm run verify (typecheck, lint, test:run, build in that order) and npm run test:e2e. Keep engine tests for INR, dates, UTR, fee scenarios, grouping, ambiguity, reversals, duplicate debits, tax and CSV safety.
- Start with an empty session. Synthetic records belong exclusively under tests/. Never import those fixtures from src/, embed dashboard values, or restore production demos. Screenshots showing test uploads must be labelled accordingly.
- Preserve the Home → Import → Review → Results flow, keyboard and history navigation, cancel and clear controls, and direct offline launch. Check the production site and portable build. Record actual results and limitations.

## Device compatibility

- Keep the complete workflow usable from 320 CSS pixels to wide desktop screens. Preserve keyboard focus, safe area padding, readable amounts, 44px action heights and a picker alternative to dropping files.
- Check long filenames, custom headers and identifiers, large INR values, portrait to landscape transitions, reduced motion and dialog controls. Do not mask layout problems by hiding overflow on the page.
- Run `ALL_ENGINES=1 npm run test:e2e` when all Playwright engines are installed. See docs/COMPATIBILITY.md. Preserve the local-file byte transfer for WebKit and abort pending reads on cancel. Keep CSV parsing in the worker.
