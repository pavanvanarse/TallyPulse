import { test, expect, type Locator, type Page } from "@playwright/test";
import { readFile } from "node:fs/promises";
import { pathToFileURL } from "node:url";
const button = (p: Page, name: string) =>
  p.getByRole("button", { name, exact: true });
const sizes = [
  [320, 568],
  [360, 800],
  [390, 844],
  [430, 932],
  [568, 320],
  [844, 390],
  [932, 430],
  [768, 1024],
  [820, 1180],
  [1024, 768],
  [1280, 720],
  [1440, 900],
  [1920, 1080],
  [2560, 1440],
] as const;
// Deliberately long imported fields and a large difference expose clipped values.
const reference =
  "Batch-Ref-9-LongIdentifierWithoutSpacesOrBreaks12345678901234567890";
const bank =
  "Date,Customer credit recorded in this bank account,UTR\n09/04/26,123456789.21,601234561024";
const gateway =
  "Date,Settlement ID,UTR,Amount\n09/04/26," +
  reference +
  ",601234561024,323456789.77";
const file = (name: string, value: string) => ({
  name,
  mimeType: "text/csv",
  buffer: Buffer.from(value),
});
const offlineFile = pathToFileURL(process.cwd() + "/dist/TallyPulse.html").href;
async function verify(p: Page, width: number, height: number, stage: string) {
  await p.evaluate(() => document.fonts.ready);
  const metrics = await p.evaluate(() => {
    const root = document.documentElement;
    const errors: string[] = [];
    const scope = document.querySelector("dialog[open]") || document;
    const nodes = scope.querySelectorAll<HTMLElement>(
      "button,summary,select,input:not([type=file]),.fileRow,.step,.record b,.kpis strong,.reviewFacts,.source,.pageIntro,h1,.pill",
    );
    for (const el of nodes) {
      const b = el.getBoundingClientRect();
      if (!b.width || !b.height || getComputedStyle(el).visibility === "hidden")
        continue;
      const key =
        el.tagName + "." + el.className + " " + el.textContent?.slice(0, 18);
      if (b.left < -1 || b.right > innerWidth + 1)
        errors.push("off-screen " + key);
      if (el.matches("button,summary") && b.height < 43.9)
        errors.push("short target " + key + " " + b.height);
      if (
        el.matches(
          "button,.record b,.step,.kpis strong,.reviewFacts,.source,h1",
        ) &&
        el.scrollWidth > el.clientWidth + 2
      )
        errors.push("clipped " + key);
    }
    const dialog = document.querySelector("dialog[open]");
    if (dialog && dialog.scrollWidth > dialog.clientWidth + 1)
      errors.push("dialog overflow");
    return {
      width: innerWidth,
      height: innerHeight,
      overflow: root.scrollWidth - root.clientWidth,
      errors,
    };
  });
  expect(metrics, stage).toEqual({ width, height, overflow: 0, errors: [] });
}
async function capture(p: Page, name: string, fullPage = false) {
  if (process.env.DEVICE_SHOTS)
    await p.screenshot({
      path: "../TallyPulse-" + name + ".png",
      animations: "disabled",
      fullPage,
    });
}
for (const [width, height] of sizes) {
  const touch = width < 1100;
  const portable = [360, 430, 568, 932, 820, 1280, 1920].some(
    (n) => n === width,
  );
  test(
    (portable ? "offline" : "static") +
      " " +
      width +
      "x" +
      height +
      " " +
      (touch ? "touch" : "mouse") +
      " through export",
    async ({ browser, browserName }) => {
      const context = await browser.newContext({
        viewport: { width, height },
        hasTouch: touch,
        deviceScaleFactor: touch ? 2 : 1,
        reducedMotion: "reduce",
        ...(browserName === "firefox" ? {} : { isMobile: touch }),
      });
      const page = await context.newPage();
      const act = (target: Locator) => (touch ? target.tap() : target.click());
      const failures: string[] = [];
      page.on("pageerror", (e) => failures.push(e.message));
      if (portable) await context.setOffline(true);
      await page.goto(portable ? offlineFile : "http://127.0.0.1:4173/");
      await expect(page.locator(".hero h1")).toBeVisible();
      await verify(page, width, height, "landing");
      await expect(page.locator(".glow")).toBeInViewport({ ratio: 0.97 });
      const shots = browserName === "chromium";
      if (shots && [390, 844, 768, 1440, 2560].some((w) => w === width))
        await capture(page, "Home-" + width);
      if (width <= 850) {
        await act(button(page, "Menu"));
        await verify(page, width, height, "menu");
        await act(button(page, "Close"));
      }
      await act(page.locator(".glow"));
      await expect(button(page, "Review files")).toBeDisabled();
      await verify(page, width, height, "empty import");
      if (shots && [390, 768, 1440].some((w) => w === width))
        await capture(page, "Import-" + width, true);
      const waiting = page.waitForEvent("filechooser");
      await act(page.locator("[data-source=bank] .pick"));
      await (
        await waiting
      ).setFiles(
        file(
          "bank-long-filename-without-breaks-FinancialStatement1234567890123456789.csv",
          bank,
        ),
      );
      const map = page.getByLabel("Bank statement Amount");
      await expect(map).toBeVisible();
      await verify(page, width, height, "mapping");
      await map.selectOption("Customer credit recorded in this bank account");
      await page
        .getByLabel("Gateway / UPI", { exact: true })
        .setInputFiles(file("gateway.csv", gateway));
      await expect(button(page, "Review files")).toBeEnabled();
      await act(button(page, "Review files"));
      await expect(page.locator(".total")).toContainText("2");
      await act(page.locator(".settings summary"));
      await verify(page, width, height, "review");
      await act(button(page, "Run reconciliation"));
      await expect(page.locator(".notice")).toContainText("₹20,00,00,000.56");
      await verify(page, width, height, "ledger");
      await page.getByLabel("Filter status").selectOption("Shortfall");
      await page.getByLabel("Search ledger").fill("Batch-Ref-9");
      await expect(page.locator(".record")).toHaveCount(1);
      await act(page.locator(".record"));
      await expect(page.locator("dialog")).toContainText(reference);
      await verify(page, width, height, "evidence");
      const download = page.waitForEvent("download", { timeout: 8000 });
      await act(button(page, "Export discrepancy"));
      const saved = await download;
      expect(await readFile(await saved.path(), "utf8")).toContain(
        "200000000.56",
      );
      await act(button(page, "Close"));
      await act(button(page, "Review sources"));
      await expect(page.locator(".total")).toBeVisible();
      expect(failures).toEqual([]);
      await context.close();
    },
  );
}
test("rotation retains the session, drawer and source evidence", async ({
  page,
  browserName,
}) => {
  await page.emulateMedia({ reducedMotion: "reduce" });
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto("/");
  await page.locator(".glow").click();
  await page
    .getByLabel("Bank statement", { exact: true })
    .setInputFiles(
      file(
        "test-bank.csv",
        bank
          .replace("Customer credit recorded in this bank account", "Amount")
          .replace("123456789.21", "9310"),
      ),
    );
  await page.locator(".fileRow").waitFor();
  await page.setViewportSize({ width: 844, height: 390 });
  await page
    .getByLabel("Gateway / UPI", { exact: true })
    .setInputFiles(
      file(
        "test-gateway.csv",
        gateway
          .replace(reference, "TEST-APR-09")
          .replace("323456789.77", "9620"),
      ),
    );
  await button(page, "Review files").click();
  await page.setViewportSize({ width: 768, height: 1024 });
  await expect(page.locator(".total")).toContainText("2");
  await verify(page, 768, 1024, "portrait review");
  if (browserName === "chromium")
    await capture(page, "Tablet-Review-Test-Uploads", true);
  await button(page, "Run reconciliation").click();
  await expect(page.locator(".notice")).toContainText("₹310");
  for (const [width, height] of [
    [1024, 768],
    [1440, 900],
    [390, 844],
  ]) {
    await page.setViewportSize({ width, height });
    await verify(page, width, height, "results after rotation");
    if (browserName === "chromium")
      await capture(page, "Results-Test-Uploads-" + width, true);
  }
  await page.locator(".notice").click();
  await expect(page.locator("dialog")).toContainText("₹310");
  if (browserName === "chromium")
    await capture(page, "Phone-Evidence-Test-Uploads");
  await page.setViewportSize({ width: 844, height: 390 });
  await verify(page, 844, 390, "landscape inspector");
  await button(page, "Close").click();
  await button(page, "Clear data").click();
  await button(page, "Clear and start over").click();
  await expect(button(page, "Review files")).toBeDisabled();
});
test("keyboard-only navigation and dialog focus", async ({ page }) => {
  await page.setViewportSize({ width: 360, height: 780 });
  await page.goto("/");
  await expect(page.locator("h1")).toBeFocused();
  const keyboard = page.keyboard;
  await keyboard.press("Tab");
  await expect(page.locator(".glow")).toBeFocused();
  await keyboard.press("Enter");
  await expect(page.locator("h1")).toContainText("Bring your files");
  await keyboard.press("Tab");
  await expect(
    page.getByLabel("Bank statement", { exact: true }),
  ).toBeFocused();
  const chooser = page.waitForEvent("filechooser");
  await keyboard.press("Enter");
  await (
    await chooser
  ).setFiles(file("bank.csv", "Date,Amount\n01/03/2026,5780"));
  await expect(button(page, "Review files")).toBeEnabled();
  await button(page, "Review files").focus();
  await keyboard.press("Enter");
  await expect(page.locator("h1")).toContainText("Review your sources");
  await button(page, "Run reconciliation").focus();
  await keyboard.press("Enter");
  const row = page.locator(".record");
  await row.focus();
  await keyboard.press("Enter");
  await expect(button(page, "Close")).toBeFocused();
  await keyboard.press("Escape");
  await expect(row).toBeFocused();
});
