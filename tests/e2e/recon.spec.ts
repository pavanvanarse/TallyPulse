import { test, expect, type Page } from "@playwright/test";
import { pathToFileURL } from "node:url";
import { readFile, readdir } from "node:fs/promises";
import { sample } from "../fixtures";
import { kinds, labels, type Kind } from "../../src/types/recon";

const button = (p: Page, name: string) =>
  p.getByRole("button", { name, exact: true });
const heading = (p: Page) => p.getByRole("heading", { level: 1 });
async function snap(p: Page, name: string, fullPage = false) {
  if (process.env.CAPTURE)
    await p.screenshot({
      path: "../" + name + ".png",
      animations: "disabled",
      fullPage,
    });
}
async function load(p: Page, portable = false) {
  await p.goto(
    portable
      ? pathToFileURL(process.cwd() + "/dist/TallyPulse.html").href
      : "/",
  );
  await expect(heading(p)).toContainText("Every rupee");
  await p.evaluate(() => document.fonts.ready);
  await expect(p.getByText(/sample|demo|₹/i)).toHaveCount(0);
}
async function launch(p: Page) {
  await p
    .locator(".hero")
    .getByRole("button", { name: "Launch Studio" })
    .click();
  await expect(heading(p)).toContainText("Bring your files");
  await expect(button(p, "Review files")).toBeDisabled();
  await expect(p.locator(".fileRow")).toHaveCount(0);
}
async function upload(p: Page, k: Kind, contents: string, name = k + ".csv") {
  await p.getByLabel(labels[k], { exact: true }).setInputFiles({
    name,
    mimeType: "text/csv",
    buffer: Buffer.from(contents),
  });
  await expect(p.getByText(name, { exact: true })).toBeVisible();
}
async function run(p: Page) {
  await button(p, "Review files").click();
  await expect(heading(p)).toContainText("Review your sources");
  await button(p, "Run reconciliation").click();
  await expect(heading(p)).toContainText("Your reconciliation");
}
const bank = "Date,Amount,UTR\n01/03/26,920,601234567890";
const gateway =
  "Settlement ID,Date,Amount,Fee,Tax,UTR\ninvoice-ledger,01/03/26,1000,10,1.80,601234567890";

test("starts empty, accepts four uploaded fixtures offline and exports auditable differences", async ({
  page,
  context,
}) => {
  await page.setViewportSize({ width: 1440, height: 960 });
  const requests: string[] = [],
    errors: string[] = [];
  context.on("request", (r) => requests.push(r.url()));
  page.on("pageerror", (e) => errors.push(e.message));
  await load(page);
  await expect
    .poll(() =>
      page
        .locator("canvas")
        .evaluate((el) => (el as HTMLCanvasElement).toDataURL().length),
    )
    .toBeGreaterThan(20000);
  await snap(page, "TallyPulse-Landing");
  expect(requests.every((r) => r.startsWith("http://127.0.0.1:4173/"))).toBe(
    true,
  );
  requests.length = 0;
  await context.setOffline(true);
  await launch(page);
  await snap(page, "TallyPulse-Import", true);
  const fixture = sample(0);
  for (const kind of kinds)
    await upload(page, kind, fixture[kind]!.file, "test-" + kind + ".csv");
  await button(page, "Review files").click();
  await expect(heading(page)).toContainText("Review your sources");
  await expect(page.locator(".total")).toContainText("120");
  await snap(page, "TallyPulse-Review-Test-Files", true);
  await button(page, "Run reconciliation").click();
  const alert = page.locator(".notice");
  await expect(alert).toContainText("₹100 unexplained shortfall");
  await expect(page.locator(".kpis")).toContainText("₹1,800");
  await snap(page, "TallyPulse-Results-Test-Files");
  await alert.click();
  const drawer = page.getByRole("dialog");
  for (const text of [
    "608712345601",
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
    await expect(drawer).toContainText(text);
  await drawer.evaluate(async (el) => {
    await Promise.all(
      el.getAnimations({ subtree: true }).map((a) => a.finished),
    );
  });
  await snap(page, "TallyPulse-Evidence-Test-Files");
  const downloading = page.waitForEvent("download");
  await button(page, "Export discrepancy").click();
  const file = await downloading;
  const text = await readFile(await file.path(), "utf8");
  expect(text).toContain(
    "100.00,10000.00,200.00,36.00,0.00,0.00,9764.00,9664.00",
  );
  expect(text).toContain("test-bank.csv");
  await page.keyboard.press("Escape");
  await page.getByLabel("Filter status").selectOption("GST review");
  await page.locator(".record").filter({ hasText: "INV-2048" }).click();
  await expect(drawer).toContainText("₹1,800 potential ITC");
  await button(page, "Close").click();
  await button(page, "Clear data").click();
  await button(page, "Clear and start over").click();
  await expect(button(page, "Review files")).toBeDisabled();
  await page.goBack();
  await expect(page.locator(".record")).toHaveCount(0);
  expect(errors).toEqual([]);
  expect(requests.filter((u) => /^https?:/.test(u))).toEqual([]);
});
test("manual mapping, history, altered credit and no file egress", async ({
  page,
  context,
}) => {
  await load(page);
  await launch(page);
  const requests: string[] = [];
  context.on("request", (r) => {
    if (/^https?:/.test(r.url())) requests.push(r.url());
  });
  page.on("websocket", (s) => requests.push(s.url()));
  await upload(page, "gateway", gateway);
  await expect(
    page.getByText("Add the bank statement for these payouts."),
  ).toBeVisible();
  await upload(page, "bank", bank.replace("Date,Amount", "When,Value"));
  await page.getByLabel("Bank statement Date").selectOption("When");
  await page.getByLabel("Bank statement Amount").selectOption("Value");
  await run(page);
  await expect(page.locator(".notice")).toContainText("₹68.20");
  await page.goBack();
  await expect(heading(page)).toContainText("Review your sources");
  await page.goBack();
  await expect(page.locator(".fileRow")).toHaveCount(2);
  await page.goForward();
  await expect(page.locator(".reviewCard")).toHaveCount(2);
  await page.goForward();
  await expect(page.locator(".notice")).toContainText("₹68.20");
  await button(page, "Review sources").click();
  await button(page, "Edit files or mapping").click();
  await button(page, "Remove Bank statement").click();
  await expect(button(page, "Results")).toBeDisabled();
  await upload(page, "bank", bank.replace("920", "988.20"));
  await run(page);
  await expect(page.locator(".record")).toContainText("Matched");
  await expect(page.locator(".notice")).toHaveCount(0);
  await page.getByLabel("Search ledger").fill("absent");
  await expect(button(page, "Export CSV")).toBeDisabled();
  await page.getByLabel("Search ledger").fill("invoice-ledger");
  const download = page.waitForEvent("download");
  await button(page, "Export CSV").click();
  expect(await readFile(await (await download).path(), "utf8")).toContain(
    "invoice-ledger",
  );
  expect(requests).toEqual([]);
});
test("portable offline HTML accepts mobile uploads with reduced motion", async ({
  page,
  context,
}) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await page.emulateMedia({ reducedMotion: "reduce" });
  await context.setOffline(true);
  await load(page, true);
  const canvas = page.locator("canvas");
  const a = await canvas.evaluate((el) =>
    (el as HTMLCanvasElement).toDataURL(),
  );
  await snap(page, "TallyPulse-Mobile");
  expect(
    (await canvas.evaluate((el) => (el as HTMLCanvasElement).toDataURL())) ===
      a,
  ).toBe(true);
  await launch(page);
  await upload(page, "bank", bank);
  await upload(page, "gateway", gateway);
  await run(page);
  await expect(page.locator(".notice")).toContainText("₹68.20");
  expect(
    await page.evaluate(() => document.body.scrollWidth),
  ).toBeLessThanOrEqual(390);
  await page.reload();
  await expect(heading(page)).toContainText("Bring your files");
  await expect(page.locator(".record")).toHaveCount(0);
});
test("invalid amounts block review and missing GST files are explained", async ({
  page,
}) => {
  await load(page);
  await launch(page);
  await upload(page, "bank", bank.replace("920", "invalid"));
  await button(page, "Review files").click();
  await expect(page.getByRole("alert")).toContainText("row 2");
  await expect(heading(page)).toContainText("Bring your files");
  await button(page, "Dismiss").click();
  await button(page, "Remove Bank statement").click();
  const files = sample(0);
  await upload(page, "purchases", files.purchases!.file);
  await expect(button(page, "Review files")).toBeDisabled();
  await expect(
    page.getByText("Add the GSTR-2B statement for the same period."),
  ).toBeVisible();
  await upload(page, "gstr", files.gstr!.file);
  await run(page);
  await expect(page.locator(".kpis")).not.toContainText("Shortfalls");
  await expect(page.locator(".kpis")).toContainText("₹1,800");
});
test("cancel validation, remove source, then run bank-only checks", async ({
  page,
}) => {
  await load(page);
  await launch(page);
  await upload(
    page,
    "bank",
    "Date,Amount,Narration\n" + "08/03/26,100,Transfer\n".repeat(60000),
  );
  await button(page, "Review files").click();
  await button(page, "Cancel").click();
  await expect(button(page, "Review files")).toBeEnabled();
  await button(page, "Remove Bank statement").click();
  await upload(page, "bank", sample(2).bank!.file);
  await run(page);
  await expect(page.locator(".ledger")).toContainText("Duplicate?");
  await page.getByLabel("Filter status").selectOption("Reversed");
  await expect(page.locator(".record")).toHaveCount(1);
});
test("production files contain no scenario fixtures, including the inlined worker", async () => {
  const paths = [
    "dist/TallyPulse.html",
    ...(await readdir("dist/assets"))
      .filter((x) => x.endsWith(".js"))
      .map((x) => "dist/assets/" + x),
  ];
  for (const file of paths) {
    const text = await readFile(file, "utf8");
    const decoded = Array.from(
      text.matchAll(/[a-zA-Z0-9+/]{10000,}={0,2}/g),
      (m) => Buffer.from(m[0], "base64").toString(),
    ).join("");
    expect(
      /Pune SaaS|D2C Store|Run instant sample|608712345601|set_MAR08_01|INV-2048/.test(
        text + decoded,
      ),
    ).toBe(false);
  }
});
test("landing navigation, animated canvas, keyboard FAQ and footer launch", async ({
  page,
}) => {
  await page.setViewportSize({ width: 1280, height: 850 });
  await load(page);
  const canvas = page.locator("canvas");
  const first = await canvas.evaluate((el) =>
    (el as HTMLCanvasElement).toDataURL(),
  );
  await expect
    .poll(
      async () =>
        (await canvas.evaluate((el) =>
          (el as HTMLCanvasElement).toDataURL(),
        )) !== first,
    )
    .toBe(true);
  for (const [name, section] of [
    ["Workflow", "workflow"],
    ["Checks", "features"],
    ["Privacy", "privacy"],
    ["FAQ", "faq"],
  ]) {
    await page
      .getByRole("navigation")
      .getByRole("button", { name, exact: true })
      .click();
    await expect(page.locator("#" + section)).toBeInViewport();
  }
  const question = page.getByText("Can I work offline?", { exact: true });
  await question.focus();
  await page.keyboard.press("Enter");
  await expect(page.getByText(/Keep this tab open/)).toBeVisible();
  await page.keyboard.press("Enter");
  await page.getByRole("button", { name: "Back to top" }).click();
  await expect(heading(page)).toBeInViewport();
  await expect(page.locator(".reveal:not(.shown)")).toHaveCount(0);
  await snap(page, "TallyPulse-Full-Landing", true);
  await page
    .locator("footer")
    .getByRole("button", { name: "Launch Studio" })
    .click();
  await expect(heading(page)).toContainText("Bring your files");
});
