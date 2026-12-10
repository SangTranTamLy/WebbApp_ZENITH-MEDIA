import { expect, test } from "@playwright/test";
import type { CatalogCard } from "../../packages/shared/src/index";

test("loading another catalog page tolerates an overlapping result and a changing total", async ({
  page,
  request,
}) => {
  const response = await request.get("/api/catalog?view=cards");
  const { products } = (await response.json()) as { products: CatalogCard[] };
  const rows = Array.from({ length: 13 }, (_, i) => ({
    ...products[i % products.length],
    id: `item-${i}`,
    slug: `item-${i}`,
    title: { vi: `Tác phẩm ${i + 1}`, en: `Work ${i + 1}` },
  }));
  const offsets: number[] = [];
  await page.route("**/api/catalog?**", async (route) => {
    const params = new URL(route.request().url()).searchParams;
    const offset = Number(params.get("offset") ?? 0);
    if (offset) offsets.push(offset);
    await route.fulfill({
      json: offset
        ? { products: [rows[11], rows[12]], total: 14 }
        : { products: rows.slice(0, 12), total: 13 },
    });
  });
  await page.goto("/shop");
  const more = page.getByRole("button", { name: "Xem thêm sản phẩm" });
  await expect(page.locator(".product-card")).toHaveCount(12);
  await more.click();
  await expect(page.locator(".product-card")).toHaveCount(13);
  await expect(more).toHaveCount(0);
  await expect(page.locator(".catalog-result-bar")).toContainText(
    "14 tài nguyên",
  );
  expect(offsets).toEqual([12]);
});

test("switch featured works, play the chosen preview and change language without refetching the gallery", async ({
  page,
}) => {
  const requests: string[] = [];
  page.on("request", (req) => requests.push(req.url()));
  await page.emulateMedia({ reducedMotion: "reduce" });
  await page.goto("/");
  const frame = page.getByRole("button", {
    name: "Chọn Aurora / Motion Study",
    exact: true,
  });
  await frame.click();
  await expect(frame).toHaveAttribute("aria-pressed", "true");
  await expect(page.locator(".showcase-caption a")).toHaveAttribute(
    "href",
    "/products/aurora",
  );
  await page.getByRole("button", { name: "Xem preview nổi bật" }).click();
  const dialog = page.getByRole("dialog", { name: "Aurora / Motion Study" });
  await expect(dialog.locator("video")).toHaveAttribute(
    "src",
    "/demo-media/studio-preview-1.mp4",
  );
  await page.keyboard.press("Escape");
  const count = () =>
    requests.filter((url) => /\/api\/(config|storefront)\b/.test(url)).length;
  const before = count();
  await page.getByRole("combobox", { name: "Ngôn ngữ" }).selectOption("en");
  await expect(
    page.getByRole("heading", { name: /Every frame/ }),
  ).toBeVisible();
  await expect(
    page.getByRole("button", { name: "Select Aurora / Motion Study" }),
  ).toHaveAttribute("aria-pressed", "true");
  expect(count()).toBe(before);
});

test("mobile catalog search, sorting, history and filters keep the visible results in sync", async ({
  page,
}) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await page.addInitScript(() => {
    Object.defineProperty(navigator, "connection", {
      configurable: true,
      value: Object.assign(new EventTarget(), { saveData: true }),
    });
  });
  await page.goto("/shop");
  const cards = page.locator(".product-card");
  await expect(cards).toHaveCount(6);
  await cards.first().scrollIntoViewIfNeeded();
  await expect(cards.first().locator("video")).toBeInViewport();
  await expect(cards.first().locator("video")).not.toHaveAttribute("src", /.+/);
  const sort = page.getByRole("combobox", { name: "Sắp xếp sản phẩm" });
  await sort.selectOption("price-asc");
  await expect(cards.first()).toContainText("Prism / Light Overlays");
  const category = page.getByRole("button", { name: /Danh mục/ });
  await category.click();
  await page.getByRole("button", { name: "Flowframes", exact: true }).click();
  await expect(cards).toHaveCount(2);
  await expect(category).toBeFocused();
  const search = page.getByRole("searchbox", { name: "Tìm sản phẩm" });
  await search.fill("  study aurora  ");
  await search.press("Enter");
  await expect(cards).toHaveCount(1);
  await expect(cards.first()).toContainText("Aurora / Motion Study");
  await search.fill("unlisted-title");
  await search.press("Enter");
  await expect(
    page.getByRole("heading", { name: "Chưa tìm thấy sản phẩm" }),
  ).toBeVisible();
  await page.getByRole("button", { name: "Xóa bộ lọc" }).click();
  await expect(search).toHaveValue("");
  await expect(cards).toHaveCount(6);
  await expect(sort).toHaveValue("price-asc");
  await page.goBack();
  await expect(search).toHaveValue("unlisted-title");
  await expect(
    page.getByRole("heading", { name: "Chưa tìm thấy sản phẩm" }),
  ).toBeVisible();
});
