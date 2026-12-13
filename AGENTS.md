# TallyPulse

Read docs/PRD.md and docs/CSV_SCHEMAS.md first. The reviewed scope takes precedence over the initial pasted draft.

- Static React and strict TypeScript only. No any or ignored TypeScript errors. Never add telemetry, remote sprites, external fonts, API routes or persistent financial records.
- Pure functions under src/engine. Worker owns parsing, matching and CSV generation. Use integer paise from decimal digits. Preserve each source row. Never treat an estimate or a fuzzy signal as confirmed. Never infer GST eligibility.
- Use local scanline hands, #f7f7f5 paper, #111111 ink, #0d0d0d dots, #9a9a9a muted headline and rainbow glow only at the primary action. Respect reduced motion and tabular numerals.
- Before committing code run npm run verify (typecheck, lint, test:run, build in that order) and npm run test:e2e. Keep engine tests for INR, dates, UTR, fee scenarios, grouping, ambiguity, reversals, duplicate debits, tax and CSV safety.
- Use only fictional data for evidence. Record real actions and limitations.
