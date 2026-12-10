/**
 * Screenshots of the real pages against the local guide mock. Not the shared database.
 */
import { mkdir } from "node:fs/promises";
import path from "node:path";
import { chromium } from "@playwright/test";

const base = process.env.GUIDE_BASE ?? "http://127.0.0.1:43124";
const out = path.resolve("public/guide");
const chrome = process.env.CHROME_PATH ?? "/usr/local/bin/google-chrome";

async function shot(page, name) {
  await page.evaluate(() => {
    const portal = document.querySelector("nextjs-portal");
    if (portal instanceof HTMLElement) portal.style.display = "none";
  });
  await page.waitForTimeout(400);
  await page.screenshot({ path: path.join(out, name), type: "png" });
  console.log("wrote", name);
}

const browser = await chromium.launch({
  executablePath: chrome,
  args: ["--no-sandbox", "--disable-dev-shm-usage"],
});
const page = await browser.newPage({ viewport: { width: 1280, height: 800 } });
page.setDefaultTimeout(20000);

await mkdir(out, { recursive: true });
await page.goto(`${base}/login`, { waitUntil: "networkidle" });
await page.getByTestId("login-email").fill("demo@example.com");
await page.locator("input[name=password]").fill("demo-flower-2026");
await page.getByRole("button", { name: "Log in" }).click();
await page.waitForURL((url) => !url.pathname.startsWith("/login"), { timeout: 20000 });

const farm = "11111111-1111-4111-8111-111111111111";
await page.goto(`${base}/flowers/farms/${farm}/place`, { waitUntil: "networkidle" });
await page.getByText("Last spring frost", { exact: true }).scrollIntoViewIfNeeded();
await shot(page, "flowers-place.png");

await page.goto(`${base}/flowers/farms/${farm}/map`, { waitUntil: "domcontentloaded" });
await page.getByTestId("tool-outline").waitFor();
await page.waitForTimeout(1200);
const zoomIn = page.locator(".leaflet-control-zoom-in");
for (let i = 0; i < 2; i += 1) await zoomIn.click();
await page.waitForTimeout(400);
await shot(page, "flowers-outline.png");
await page.getByTestId("tool-block").click();
await page.getByRole("button", { name: "Draw the block" }).waitFor();
await shot(page, "flowers-blocks.png");

await page.goto(`${base}/flowers/farms/${farm}/flowers`, { waitUntil: "networkidle" });
await page.getByRole("button", { name: "Add your own flower" }).waitFor();
await page.evaluate(() => {
  for (const node of document.querySelectorAll("p")) {
    if (node.textContent?.includes("built-in catalogue")) node.style.display = "none";
  }
});
await page.getByPlaceholder("Search flowers").fill("sweet pea");
await page.getByRole("heading", { name: "Sweet pea" }).evaluate((el) => el.scrollIntoView({ block: "center" }));
await page.getByText("Growing this year").first().waitFor();
await shot(page, "flowers-grow.png");
await page.getByRole("button", { name: "Add to Plantings" }).first().click();
await page.getByRole("heading", { name: "Add a planting" }).waitFor();
await shot(page, "flowers-planting.png");

await page.goto(`${base}/flowers/farms/${farm}/timeline`, { waitUntil: "networkidle" });
await page.getByText("1-1").first().waitFor();
await shot(page, "flowers-year.png");

await page.goto(`${base}/veg/settings`, { waitUntil: "networkidle" });
await page.getByRole("heading", { name: "Frost dates" }).waitFor();
await shot(page, "veg-frost.png");

await page.goto(`${base}/veg/farm`, { waitUntil: "domcontentloaded" });
await page.getByTestId("tool-outline").waitFor();
await page.waitForTimeout(1200);
for (let i = 0; i < 7; i += 1) await page.getByTestId("tool-zoom-in").click();
await page.waitForTimeout(500);
await shot(page, "veg-map.png");

await page.goto(`${base}/veg/crops`, { waitUntil: "networkidle" });
await page.getByRole("button", { name: "Add crop" }).waitFor();
await shot(page, "veg-crops.png");

await page.goto(`${base}/veg/plan`, { waitUntil: "networkidle" });
await page.getByRole("button", { name: "Add planting" }).first().click();
await page.getByTestId("variety-search").fill("Beetroot");
await page.getByRole("button", { name: /Boltardy/ }).click();
await page.getByTestId("method-nursery").click();
await page.getByText("Transplant date", { exact: true }).waitFor();
await shot(page, "veg-planting.png");

await page.goto(`${base}/veg/timeline`, { waitUntil: "networkidle" });
await page.getByText("4B").first().waitFor();
await shot(page, "veg-year.png");

await browser.close();
