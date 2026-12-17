import { expect, type Page, test } from "@playwright/test";

const signIn = async (page: Page) => {
  await page.goto("/admin/login");
  await page.getByLabel("Email").fill(process.env.ADMIN_EMAIL!);
  await page.getByLabel("Password").fill(process.env.ADMIN_PASSWORD!);
  await page.getByRole("button", { name: "Sign in" }).click();
  await expect(page.getByRole("navigation", { name: "Admin" })).toBeVisible();
};
const search = (page: Page, kind: "products" | "inventory", text: string) =>
  page.goto(`/admin/${kind}`).then(() => page.getByLabel(`Search ${kind}`).fill(text));

test("cart keeps the chosen options, and checkout says it is not ready @safari @phone", async ({ page }) => {
  await page.goto("/shop/multilayer-zirconia-disc");
  await page.getByText("A2", { exact: true }).click();
  await page.getByText("14 mm", { exact: true }).click();
  await page.getByRole("button", { name: "Add to cart" }).click();
  const drawer = page.getByRole("dialog", { name: "Your cart" });
  await expect(drawer.getByText("A2 / 14 mm")).toBeVisible();
  await drawer.getByRole("button", { name: "One more" }).click();
  await expect(drawer.getByText("$150").first()).toBeVisible();
  await page.goto("/cart");
  await expect(page.locator("main").getByText("A2 / 14 mm")).toBeVisible();
  await expect(page.locator("main").getByText("$150").first()).toBeVisible();
  await page.locator("main").getByRole("button", { name: "Check out" }).click();
  await expect(page.locator("main").getByText("Online checkout is coming soon")).toBeVisible();
  await expect(page).toHaveURL(/\/cart$/);
});

test("opening the cart does not scroll the page away @safari", async ({ page }) => {
  await page.goto("/");
  await page.evaluate(() => scrollTo(0, 1200));
  await page.waitForTimeout(300);
  // A real mouse click: Playwright's own click scrolls sticky buttons "into view" first.
  const at = (await page.getByRole("button", { name: /Open cart/ }).boundingBox())!;
  await page.mouse.click(at.x + at.width / 2, at.y + at.height / 2);
  await expect(page.getByRole("dialog", { name: "Your cart" })).toBeVisible();
  await page.waitForTimeout(600);
  expect(await page.evaluate(() => scrollY)).toBeGreaterThan(1100);
});

test("a demo request reaches the admin, and the time closes @phone", async ({ page, browser }, info) => {
  const name = `Booking ${info.project.name}`;
  await page.goto("/demo?product=corvane-m4-chairside");
  await page.getByRole("button", { name: "Choose a time" }).click();
  await page.locator('[role="grid"] button:not([disabled]):not([aria-disabled="true"])').first().click();
  const time = page.getByRole("radio").or(page.getByRole("button", { name: /\d:\d\d [AP]M/ })).first();
  await expect(time).toBeAttached();
  const before = await page.locator("main").getByText(/^\d{1,2}:\d\d [AP]M/).count();
  await page.locator("main").getByText(/^\d{1,2}:\d\d [AP]M/).first().click();
  await page.getByRole("button", { name: "Add your details" }).click();
  for (const [label, value] of Object.entries({ "Your name": name, "Practice or lab": "Test Practice", Email: "t@example.com", Phone: "305 555 0177", "Street address": "1 Test St", City: "Miami", State: "FL", "ZIP code": "33130" })) {
    await page.getByLabel(label, { exact: true }).fill(value);
  }
  await page.getByRole("button", { name: "Request this demo" }).click();
  await expect(page).toHaveURL(/\/demo\/[\w-]{20,}$/);
  await expect(page.locator("main")).toContainText("Corvane M4");

  const admin = await (await browser.newContext()).newPage();
  await signIn(admin);
  await admin.goto("/admin/demos");
  await admin.getByRole("button", { name: `Confirm the demo for ${name}` }).or(admin.getByRole("button", { name: /Confirm the demo for Test Practice/ })).first().click();
  await expect(admin.getByRole("status").filter({ hasText: /confirmed/i }).first()).toBeVisible();
  await page.reload();
  await expect(page.locator("main")).toContainText(/confirmed/i);

  await page.goto("/demo?product=corvane-m4-chairside");
  await page.getByRole("button", { name: "Choose a time" }).click();
  await page.locator('[role="grid"] button:not([disabled]):not([aria-disabled="true"])').first().click();
  const after = await page.locator("main").getByText(/^\d{1,2}:\d\d [AP]M/).count();
  expect(after).not.toBe(before);
});

test("admin edits show on the site", async ({ page }) => {
  await signIn(page);

  await search(page, "products", "Polishing paste");
  const price = page.getByLabel("Price of Polishing paste");
  await price.fill("61.50");
  await price.press("Enter");
  await expect(page.getByRole("status").filter({ hasText: /paste|saved|price/i }).first()).toBeVisible();

  await search(page, "inventory", "FN-P");
  const count = page.getByLabel(/^Count of Polishing paste/);
  await count.fill("3");
  await count.press("Enter");
  await page.waitForTimeout(800);
  await page.reload();
  await expect(page.getByLabel(/^Count of Polishing paste/)).toHaveValue("3");
  await page.goto("/shop/polishing-paste");
  await expect(page.getByText("$61.50")).toBeVisible();
  await expect(page.getByText("Only 3 left")).toBeVisible();

  await page.goto("/admin/content");
  const hero = page.locator("form", { has: page.getByRole("button", { name: "Save top of home page" }) });
  await hero.getByLabel("Heading").fill("A new headline from the owner");
  await hero.getByRole("button", { name: "Save top of home page" }).click();
  await expect(hero.getByText("Saved", { exact: true })).toBeVisible();
  await page.goto("/");
  await expect(page.getByRole("heading", { level: 1 })).toHaveText("A new headline from the owner");
});

test("a machine can be switched to online purchase", async ({ page }) => {
  await page.goto("/equipment/halden-d3-desktop");
  await expect(page.getByRole("link", { name: "Book a demo" }).first()).toBeVisible();
  await expect(page.locator("main").getByRole("button", { name: "Add to cart" })).toHaveCount(0);
  await signIn(page);
  await search(page, "products", "Halden D3");
  await page.getByRole("link", { name: /Halden D3/ }).first().click();
  await page.getByRole("switch", { name: "Can be bought online" }).click();
  await page.getByRole("button", { name: "Save product" }).click();
  await expect(page.getByRole("button", { name: "Save product" })).toBeHidden();
  await page.goto("/equipment/halden-d3-desktop");
  await expect(page.locator("main").getByRole("button", { name: "Add to cart" }).first()).toBeVisible();
});

test("admin pages and admin changes are refused when signed out", async ({ page, request }) => {
  for (const p of ["", "/products", "/products/1", "/products/new", "/inventory", "/demos", "/demos/1", "/demos/hours", "/carts", "/carts/1", "/orders", "/orders/1", "/content"]) {
    const r = await request.get(`/admin${p}`, { maxRedirects: 0 });
    const body = await r.text();
    expect(r.status() === 307 || body.includes("/admin/login"), p).toBe(true);
    expect(body, p).not.toContain("example.com");
  }
  // Replay a real save without the sign-in cookie.
  await signIn(page);
  await page.goto("/admin/content");
  const form = page.locator("form", { has: page.getByRole("button", { name: "Save pickup text" }) });
  await form.getByLabel("Heading").fill("Saved while signed in");
  const sent = page.waitForRequest((r) => r.method() === "POST" && !!r.headers()["next-action"]);
  await form.getByRole("button", { name: "Save pickup text" }).click();
  const r = await sent;
  await expect(form.getByText("Saved", { exact: true })).toBeVisible();
  const replay = await request.post("/admin/content", {
    headers: { "next-action": r.headers()["next-action"], "content-type": r.headers()["content-type"] ?? "text/plain;charset=UTF-8", accept: "text/x-component" },
    data: r.postData()!.replace("Saved while signed in", "Changed by a stranger"),
  });
  expect(await replay.text()).toContain("You are signed out");
  await page.goto("/");
  await expect(page.getByText("Saved while signed in")).toBeVisible();
});

test("no page scrolls sideways on a phone @phone", async ({ page }) => {
  await signIn(page);
  for (const p of ["/", "/equipment", "/equipment/mills", "/equipment/corvane-m4-chairside", "/shop", "/shop/multilayer-zirconia-disc", "/cart", "/demo", "/contact", "/admin", "/admin/products", "/admin/products/9", "/admin/inventory", "/admin/demos", "/admin/demos/hours", "/admin/carts", "/admin/orders", "/admin/orders/3", "/admin/content"]) {
    const r = await page.goto(p);
    expect(r?.status(), p).toBe(200);
    expect(await page.evaluate(() => document.documentElement.scrollWidth - innerWidth), p).toBeLessThanOrEqual(0);
  }
});
