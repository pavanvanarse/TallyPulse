import { test, expect, type Page } from "@playwright/test";
import { readFile } from "node:fs/promises";
const button = (p: Page, name: string) =>
  p.getByRole("button", { name, exact: true });
async function start(p: Page) {
  await p.goto("/");
  await expect(p.getByRole("heading", { level: 1 })).toContainText(
    "Every rupee",
  );
  await p.evaluate(() => document.fonts.ready);
}
const snap = async (p: Page, name: string) => {
  if (process.env.CAPTURE)
    await p.screenshot({ path: "../" + name + ".png", animations: "disabled" });
};
test("open offline, reconcile, inspect the original payments, export and clear", async ({
  page,
  context,
}) => {
  await page.setViewportSize({ width: 1440, height: 900 });
  const errors: string[] = [];
  page.on("pageerror", (e) => errors.push(e.message));
  const urls: string[] = [];
  context.on("request", (r) => urls.push(r.url()));
  await start(page);
  await expect
    .poll(() =>
      page
        .locator("canvas")
        .evaluate((el) => (el as HTMLCanvasElement).toDataURL().length),
    )
    .toBeGreaterThan(20000);
  await snap(page, "TallyPulse-home");
  expect(urls.every((url) => url.startsWith("http://127.0.0.1:4173/"))).toBe(
    true,
  );
  urls.length = 0;
  await context.setOffline(true);
  await button(page, "Run instant sample").click();
  const alert = page.getByRole("button", {
    name: /₹100 unexplained shortfall/,
  });
  await expect(alert).toBeVisible();
  await snap(page, "TallyPulse-ledger");
  await alert.click();
  const drawer = page.getByRole("dialog");
  await expect(drawer).toContainText("608712345601");
  for (const s of [
    "₹10,000",
    "−₹200",
    "−₹36",
    "₹9,764",
    "₹9,664",
    "6000",
    "4000",
    "Bank statement · Row 2",
    "Gateway / UPI · Row 3",
  ])
    await expect(drawer).toContainText(s);
  await drawer.evaluate(async (el) => {
    await Promise.all(
      el.getAnimations({ subtree: true }).map((a) => a.finished),
    );
  });
  await snap(page, "TallyPulse");
  const downloading = page.waitForEvent("download");
  await button(page, "Export discrepancy").click();
  const file = await downloading;
  const text = await readFile(await file.path(), "utf8");
  expect(text).toContain(
    "100.00,10000.00,200.00,36.00,0.00,0.00,9764.00,9664.00",
  );
  expect(text).toContain("set_MAR08_01");
  await button(page, "Close").click();
  await page.getByLabel("Filter status").selectOption("GST review");
  await page.getByRole("button", { name: /INV-2048/ }).click();
  await expect(drawer).toContainText("₹1,800 potential ITC");
  await page.keyboard.press("Escape");
  await button(page, "Clear data").click();
  await expect(button(page, "Run instant sample")).toBeVisible();
  expect(errors).toEqual([]);
  expect(urls.filter((u) => /^https?:/.test(u))).toEqual([]);
});
test("manual CSV mapping, error correction, search and zero outbound requests", async ({
  page,
  context,
}) => {
  await start(page);
  const outbound: string[] = [];
  context.on("request", (r) => {
    if (/^https?:/.test(r.url())) outbound.push(r.url());
  });
  page.on("websocket", (ws) => outbound.push(ws.url()));
  await button(page, "Launch Studio").click();
  const upload = async (s: string) =>
    page.getByLabel("Bank statement", { exact: true }).setInputFiles({
      name: "bank.csv",
      mimeType: "text/csv",
      buffer: Buffer.from(s),
    });
  await upload("When,Value,Narration\n08/03/26,960,UPI/609999999999/Example");
  await page.getByText("bank.csv · Edit mapping").click();
  await page.getByLabel("Bank statement Date").selectOption("When");
  await button(page, "Reconcile files").click();
  await expect(page.getByRole("alert")).toContainText("row 2");
  await page.getByLabel("Bank statement Amount").selectOption("Value");
  await page.getByLabel("Gateway / UPI", { exact: true }).setInputFiles({
    name: "gateway.csv",
    mimeType: "text/csv",
    buffer: Buffer.from(
      "Date,Settlement ID,Amount,UTR\n08/03/26,local-1,1000,609999999999",
    ),
  });
  await expect(page.getByText("gateway.csv · Edit mapping")).toBeAttached();
  await button(page, "Reconcile files").click();
  await expect(page.locator(".notice")).toContainText(
    "₹40 unexplained shortfall",
  );
  await page.getByLabel("Search ledger").fill("nothing");
  await expect(page.getByText("No records match these filters.")).toBeVisible();
  await page.getByLabel("Search ledger").fill("local-1");
  await expect(page.locator(".record")).toHaveCount(1);
  expect(outbound).toEqual([]);
});
test("mobile reduced motion and alternative samples", async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await page.emulateMedia({ reducedMotion: "reduce" });
  await start(page);
  const canvas = page.locator("canvas");
  const a = await canvas.evaluate((el) =>
    (el as HTMLCanvasElement).toDataURL(),
  );
  await snap(page, "TallyPulse-mobile");
  expect(
    (await canvas.evaluate((el) => (el as HTMLCanvasElement).toDataURL())) ===
      a,
  ).toBe(true);
  await button(page, "Menu").click();
  await button(page, "Samples").click();
  await page
    .getByRole("dialog")
    .getByRole("button", { name: /Freelance Dev/ })
    .click();
  await expect(
    page.locator(".record").filter({ hasText: "set_DESIGN_87" }),
  ).toContainText("Review");
  await button(page, "Clear data").click();
  await page.getByRole("button", { name: /D2C Store UPI Rush/ }).click();
  await expect(page.locator(".ledger")).toContainText("Duplicate?");
  await page.getByLabel("Filter status").selectOption("Reversed");
  await expect(page.locator(".record")).toHaveCount(1);
  expect(
    await page.evaluate(() => document.body.scrollWidth),
  ).toBeLessThanOrEqual(390);
});

test("downloadable file launches without a server or a network", async ({
  context,
  page,
}) => {
  const { pathToFileURL } = await import("node:url");
  await context.setOffline(true);
  const urls: string[] = [];
  context.on("request", (r) => urls.push(r.url()));
  await page.goto(pathToFileURL(process.cwd() + "/dist/TallyPulse.html").href);
  await button(page, "Run instant sample").click();
  await expect(page.locator(".notice")).toContainText(
    "₹100 unexplained shortfall",
  );
  expect(urls.filter((x) => /^https?:/.test(x))).toEqual([]);
});

test("cancelling a large import discards the worker result", async ({
  page,
}) => {
  await start(page);
  await button(page, "Launch Studio").click();
  await page
    .getByLabel("Bank statement", { exact: true })
    .setInputFiles({
      name: "volume.csv",
      mimeType: "text/csv",
      buffer: Buffer.from(
        "Date,Amount,Narration\n" + "08/03/26,100,Sample\n".repeat(50000),
      ),
    });
  await expect(page.getByText("volume.csv · Edit mapping")).toBeAttached();
  await button(page, "Reconcile files").click();
  await button(page, "Cancel").click();
  await expect(button(page, "Reconcile files")).toBeEnabled();
  await button(page, "Close").click();
  await button(page, "Run instant sample").click();
  await expect(page.locator(".notice")).toContainText(
    "₹100 unexplained shortfall",
  );
});
