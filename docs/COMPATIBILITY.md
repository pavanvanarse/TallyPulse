# Device checks

## How to open the app

Use a current browser with JavaScript, native dialogs, BigInt, Web Workers and local file selection. Use the built site from a static host, or open the standalone TallyPulse.html directly in a browser. The site can finish a session without a network connection once loaded. Only the standalone copy is designed to launch from disk without a server.

Some mobile file viewers preview HTML without running the application. In that case use the site in a full browser. If the browser restricts downloads, check its downloads list and local file permissions before clearing your session. A mobile operating system may discard a background tab. Save your export first.

## Automated coverage

Run `npm run verify`, install the Playwright browsers and their host libraries, then run `ALL_ENGINES=1 npm run test:e2e`. The default suite runs Chromium. The opt-in suite also runs the device tests in Firefox and WebKit. Set `DEVICE_SHOTS=1` to capture selected Chromium screenshots in the parent directory. Screens marked Test-Uploads show synthetic test inputs only.

| Entry point | Touch viewports in CSS pixels | Mouse viewports in CSS pixels |
| --- | --- | --- |
| Production static site on localhost | 320×568, 390×844, 844×390, 768×1024, 1024×768 | 1440×900, 2560×1440 |
| Standalone HTML with networking disabled before launch | 360×800, 430×932, 568×320, 932×430, 820×1180 | 1280×720, 1920×1080 |

Each engine tests all 14 viewports. The touch contexts use a 2× scale factor and taps. Chromium and WebKit also use Playwright mobile mode. Firefox uses a touch-enabled viewport because Playwright does not support its mobile flag there. The mouse contexts use a 1× scale factor. The layout checks request reduced motion to measure settled geometry.

- Each case opens the landing page, checks the launch action, enters an empty import, selects test CSVs, maps a nonstandard column, reviews sources, reconciles, filters, searches and opens evidence. The test reads the discrepancy from the downloaded CSV and returns to review.
- The checks compare browser width and height with the requested viewport, test page and dialog widths, measure action heights and check selected labels, rows, totals and controls for clipping. Long identifiers, filenames and monetary values stress the layout.
- Separate tests resize an active session across portrait and landscape, verify the open inspector survives, clear the session, and exercise keyboard activation, Escape and focus return. Additional Chromium checks include normal motion, offline processing with four sources, history, validation, cancellation, privacy and empty-state behavior.

## Limits

These are emulations in Linux browsers. WebKit testing does not establish Safari or iOS compatibility. No physical phone, tablet or display, mobile OS file picker, virtual keyboard, hardware cutout, screen reader or branded Safari build was tested. Browser and enterprise restrictions on local HTML, workers or downloads can still affect use. Files must fit in tab memory. In standalone mode each job reads the selected files into transferable buffers before worker parsing, so very large exports may exceed the memory available on smaller devices.
