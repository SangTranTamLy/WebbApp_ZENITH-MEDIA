import { test, expect } from "@playwright/test";
test("a guest can reserve one asset, buy another, and recover the basket after sign-in", async ({
  page,
  request,
}) => {
  await page.goto("/products/blue-hour");
  await page
    .getByRole("button", { name: "Thêm vào giỏ hàng", exact: true })
    .click();
  await expect(page.getByRole("dialog")).toContainText("Blue Hour");
  await page.keyboard.press("Escape");
  await page.goto("/products/aurora");
  await page.getByRole("button", { name: "720p", exact: true }).click();
  await page
    .getByRole("button", { name: "Mua ngay", exact: true })
    .first()
    .click();
  await expect(page).toHaveURL(/login\?next=/);
  expect(
    await page.evaluate(() =>
      JSON.parse(localStorage.getItem("zenith-cart") ?? "[]").map(
        (i: { offerId: string }) => i.offerId,
      ),
    ),
  ).toEqual(["blue-hour-standard"]);
  // The independent demo identity keeps this purchase isolated from the customer lifecycle suite.
  await page.evaluate(() =>
    sessionStorage.setItem("zenith-demo-token", "demo-other"),
  );
  const next = new URL(page.url()).searchParams.get("next")!;
  await page.goto(next);
  await expect(page.getByRole("checkbox")).toBeVisible();
  await expect(page.locator("main")).toContainText("720p");
  await expect(page.locator("main")).not.toContainText("Blue Hour");
  await page.getByRole("checkbox").check();
  await page
    .getByRole("button", { name: "Tạo đơn & thanh toán", exact: true })
    .click();
  await expect(page).toHaveURL(/\/orders\/ZM/);
  const cart = await request.get("/api/cart", {
    headers: { Authorization: "Bearer demo-other" },
  });
  expect((await cart.json()).offerIds).toEqual(["blue-hour-standard"]);
  await page.reload();
  await expect(
    page.getByRole("button", { name: "Tôi đã chuyển khoản MB Bank" }),
  ).toBeVisible();
});
test("the share card, filtered quick view and keyboard comparison refer to the chosen asset", async ({
  page,
  request,
}) => {
  const html = await (await request.get("/products/aurora")).text();
  expect(html).toContain(
    'property="og:title" content="Aurora / Motion Study | ZENITH MEDIA"',
  );
  expect((await request.get("/products/unknown-motion-study")).status()).toBe(
    404,
  );
  await page.goto("/shop?quality=720p");
  await page.getByRole("button", { name: /Xem nhanh.*Aurora/ }).click();
  const dialog = page.getByRole("dialog");
  await expect(dialog.getByRole("button", { name: "720p" })).toHaveAttribute(
    "aria-pressed",
    "true",
  );
  await dialog.getByRole("link", { name: "Xem chi tiết" }).click();
  await expect(page).toHaveURL(/option=aurora-720/);
  await expect(page).toHaveTitle(/Aurora/);
  await page.goto("/products/light-leaks");
  const compare = page.getByRole("slider", { name: /So sánh ảnh gốc/ });
  await compare.focus();
  await page.keyboard.press("ArrowRight");
  await expect(compare).toHaveValue("51");
  await expect(page.locator(".compare-stage")).toHaveCSS("--split", "51%");
  await page.emulateMedia({ reducedMotion: "reduce" });
  await page.goto("/");
  await expect(page.locator(".lens-stage")).toHaveAttribute(
    "data-ready",
    "false",
  );
  await expect(
    page.getByRole("button", { name: "Xem 3D", exact: true }),
  ).toBeVisible();
});

test("mobile filter sheet counts draft choices and applies a consistent option", async ({
  page,
}) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto("/shop");
  await page.getByRole("button", { name: "Giá & thông số" }).click();
  const sheet = page.getByRole("dialog", { name: "Giá & thông số" });
  await sheet.getByLabel("Chất lượng", { exact: true }).selectOption("720p");
  await sheet.getByLabel("Giá đến (VND)", { exact: true }).fill("150000");
  await expect(sheet.getByRole("status")).toContainText("0 tài nguyên");
  await sheet.getByLabel("Giá đến (VND)", { exact: true }).fill("180000");
  await expect(sheet.getByRole("status")).toContainText("1 tài nguyên");
  await sheet.getByRole("button", { name: "Áp dụng" }).click();
  await expect(sheet).not.toBeVisible();
  await expect(page.locator(".product-card")).toHaveCount(1);
  await expect(page.locator(".product-card")).toContainText("180.000");
});
