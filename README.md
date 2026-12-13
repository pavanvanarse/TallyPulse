# TallyPulse

**Every rupee accounted for.** A browser-local reconciliation studio for Indian bank credits, UPI and gateway settlements, purchase registers and GSTR-2B. No account, API or analytics.

## Start on a phone, tablet or computer

Open the static site in a current browser. To start offline, extract the release ZIP and open **TallyPulse.html** in a full browser. On a Mac you can use **Open With** from Finder. This copy needs no server or installation. If a phone opens the HTML in a file preview, use a browser that allows local HTML, JavaScript, workers, file selection and downloads, or open the static site before going offline. For a source checkout, see the build steps below.

1. Choose **Launch Studio**. The session opens empty. Files never need to leave your device.
2. Drop a CSV on its source card or select **Choose CSV**. Use a bank statement for duplicate and reversal checks. Add a gateway or UPI report to compare settlements. For GST, select a purchase register and GSTR-2B for the same period. You can run both workflows together.
3. Open **Map columns** to check the detected fields. Use rupees and one header row per file. Select **Review files**. Correct any reported row errors, then remove and reselect a corrected CSV.
4. Verify the source periods, column mappings and counts. Optional matching settings control the tolerance for suggestions and fee estimates. Choose **Run reconciliation**. You can cancel while the worker is running.
5. Search or filter the results and open a record to check its source rows. Select **Export CSV** to save all filtered results, or download one record from its evidence panel.

Back and Forward navigate between steps. Editing sources or settings invalidates previous results. **Clear data** asks before removing the current session. Refreshing or closing the page also discards the session. Export first to keep a copy.

### Touch and keyboard

On compact screens, use **Menu** to jump to a landing section. Tap **Choose CSV** to open the device picker. The ledger switches to cards on narrow screens. Open a card for the full reference, amounts and source rows. Rotate without reloading to keep your selections. Find downloaded CSVs in your browser’s downloads list.

With a keyboard, use Tab and Shift+Tab to move, Enter to activate buttons and Escape to close the evidence panel. System reduced-motion preferences suppress animation. For tested sizes and browser limitations see [device checks](docs/COMPATIBILITY.md).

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

To add the Firefox and WebKit device checks, run `npx playwright install --with-deps chromium firefox webkit` and then `ALL_ENGINES=1 npm run test:e2e` in a POSIX shell.

The verification script runs TypeScript, ESLint, Vitest with engine coverage, then the production build. Playwright tests the production page and portable file. Set `CHROMIUM_PATH` for a local Chromium binary if needed. CI is defined in [the workflow](.github/workflows/ci.yml). Local results and decisions are in [the build record](docs/BUILD.md). See [reviewed requirements](docs/PRD.md), [engineering guidance](AGENTS.md) and [dependency notices](docs/THIRD_PARTY.txt).
