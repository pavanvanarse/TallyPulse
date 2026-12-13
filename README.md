# TallyPulse

**Every rupee accounted for.** A browser-local reconciliation studio for Indian bank credits, UPI and gateway settlements, purchase registers and GSTR-2B. No account, API or analytics.

## Try it on a Mac

If you have the release ZIP, extract it and double-click **TallyPulse.html** in the extracted folder. Open it with a recent Chrome or Chromium browser. No server or installation is required for this copy. For a source checkout, use the build steps below.

1. Select **Run instant sample**. The fictional Pune SaaS Startup loads 120 source rows.
2. Select **₹100 unexplained shortfall**. Two payments of ₹6,000 and ₹4,000 less ₹200 fee and ₹36 tax give ₹9,764 expected. The bank credited ₹9,664. Check the UTR, two gateway rows and one bank row. Choose **Export discrepancy**.
3. Filter by **GST review** and open INV-2048. ₹1,800 is the purchase record's documented tax missing from the supplied GSTR-2B. This is a review item only.
4. Try the other samples for a refund and competing credits (75 rows), or suspected duplicate debits and reversals (300 rows).
5. Choose **Launch Studio** for your own CSVs. Check each mapping, especially settlement IDs, units and deductions. **Clear data** removes the current ledger from the app. Starting a new successful run replaces the previous ledger.

## Run from source

Use Node.js 22.12+ or 24 and npm. Install dependencies once from the project directory.

```sh
npm ci
npm run dev
```

Open the local address printed by Vite. Use synthetic files for development. For production mode and the portable build use the following commands.

```sh
npm run verify
npm start
```

The build generates a static site in `dist/` and a single-file copy at `dist/TallyPulse.html`. The static site works offline in the open tab after loading. Use the single-file copy for offline launch after closing the browser.

## How matching works

- The TypeScript worker parses UTF-8 CSVs, converts INR to bigint paise, keeps source cells and groups by settlement ID. Original record numbers start at 2 after the header, excluding empty lines. See [CSV formats](docs/CSV_SCHEMAS.md).
- A unique shared reference links a bank credit to at most one batch. The difference is expected minus received. A positive difference is a shortfall. Conflicting references require review. With no shared reference, a nearby date, net amount and Dice similarity of at least 0.72 on vendor names can suggest a credit. Candidate credits remain unassigned and can also appear under Unmatched.
- Fees default to reported data. The optional percentage simulation is illustrative. Estimated batches always need verification. Duplicate checks compare distinct references for the same normalized vendor and amount within 24 hours after reversal checks.
- GST review compares supplier GSTIN and invoice number within the supplied period. The tool does not determine eligibility, calculate a tax return, or promise recovery. Supply one period at a time.
- Export works on all filtered results across pages or one inspector record. Text fields with formula-like prefixes are escaped. Source records are serialized as JSON in the last CSV column. Import identifiers as text in spreadsheet programs to preserve leading zeros.

## Privacy and boundaries

The production app embeds its worker, uses local fonts and graphics, and sets a Content Security Policy with `connect-src 'none'`. It does not persist financial files in browser storage. Exports include source data. Keep them private and remove copies yourself when finished.

Use one file per source, one invoice row per supplier invoice, and rupees throughout. No XLSX/PDF, direct bank login, multi-period identity resolution, automatic posting, review sign-off workflow or tax filing. Correct flagged items in the source system and rerun. Blank deductions count as zero. Names and dates are heuristic signals and can miss matches. Date-only inputs are treated as midnight. Very large files and many repeated candidates may exhaust tab memory.

## Verification and build record

```sh
npm run verify
npx playwright install chromium
npm run test:e2e
git log --oneline
```

The verification script runs TypeScript, ESLint, Vitest with engine coverage, then the production build. Playwright tests the production page and portable file. Set `CHROMIUM_PATH` for a local Chromium binary if needed. CI is defined in [the workflow](.github/workflows/ci.yml). Local results and decisions are in [the build record](docs/BUILD.md). See [reviewed requirements](docs/PRD.md), [engineering guidance](AGENTS.md) and [dependency notices](docs/THIRD_PARTY.txt).
