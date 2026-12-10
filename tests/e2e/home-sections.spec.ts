import { expect, test } from "@playwright/test";

test("the homepage loads bundle scenes on approach and plays the keyboard selection", async ({
  page,
}) => {
  const lookups: string[] = [];
  page.on("request", (request) => {
    if (request.url().includes("/api/products/studio-bundle?related=none"))
      lookups.push(request.url());
  });
  await page.goto("/");
  await expect(page.locator(".product-card")).toHaveCount(6);
  expect(lookups).toHaveLength(0);
  const bundle = page.locator(".bundle-feature");
  await bundle.scrollIntoViewIfNeeded();
  const scenes = bundle.locator(".screening-strip button");
  await expect(scenes).toHaveCount(3);
  await scenes.first().focus();
  await page.keyboard.press("ArrowLeft");
  await expect(scenes.nth(2)).toBeFocused();
  await expect(scenes.nth(2)).toHaveAttribute("aria-pressed", "true");
  await expect(bundle.locator(".screening-caption strong")).toHaveText(
    "Blue Hour / Slow Motion",
  );
  const play = bundle.getByRole("button", {
    name: /Phát bản xem trước.*Blue Hour/,
  });
  await play.click();
  const dialog = page.getByRole("dialog", { name: "Blue Hour / Slow Motion" });
  await expect(dialog.locator("video")).toHaveAttribute(
    "src",
    "/demo-media/studio-preview-2.mp4",
  );
  await expect
    .poll(() =>
      dialog
        .locator("video")
        .evaluate((v) => (v as HTMLVideoElement).currentTime),
    )
    .toBeGreaterThan(0);
  await page.keyboard.press("Escape");
  await expect(dialog).toBeHidden();
  await expect(play).toBeFocused();
  expect(lookups).toHaveLength(1);
});

test("release artwork follows pointer and keyboard, including with reduced motion", async ({
  page,
}) => {
  await page.goto("/#studio-sections");
  const lower = page.locator("#studio-sections");
  await expect(lower).toHaveAttribute("data-motion", "on");
  const rows = page.locator(".latest-item");
  await rows.nth(1).hover();
  const caption = page.locator(".release-caption a");
  await expect(caption).toHaveText("The Motion Collection");
  await rows.nth(2).focus();
  await expect(caption).toHaveText("Kinetic Type / Essentials");
  await expect(
    page.locator('.release-layer[data-current="true"] img'),
  ).toHaveAttribute("alt", "Kinetic Type / Essentials");
  await page.emulateMedia({ reducedMotion: "reduce" });
  await expect(lower).toHaveAttribute("data-motion", "off");
  await expect(page.locator('.release-layer[data-current="true"]')).toHaveCSS(
    "animation-name",
    "none",
  );
  const faq = page.locator(".store-faq details").first();
  await faq.locator("summary").focus();
  await page.keyboard.press("Enter");
  await expect(faq.locator("p")).toBeVisible();
  await page.keyboard.press("Space");
  await expect(faq).toHaveJSProperty("open", false);
  await rows.first().focus();
  await page.keyboard.press("Enter");
  await expect(page).toHaveURL(/\/products\/violet/);
});

test.describe("touch controls", () => {
  test.use({
    viewport: { width: 390, height: 844 },
    hasTouch: true,
    isMobile: true,
  });
  test("a horizontal swipe changes scenes, filters fit and releases open on the first tap", async ({
    page,
    context,
  }) => {
    await page.goto("/#studio-sections");
    const filter = page
      .locator(".featured-filters")
      .getByRole("button", { name: "Flowframes", exact: true });
    await filter.tap();
    await expect(filter).toHaveAttribute("aria-pressed", "true");
    await expect(page.locator(".collection-section .product-card")).toHaveCount(
      2,
    );
    const bundle = page.locator(".bundle-feature");
    const screen = bundle.locator(".screening-window");
    await bundle.locator(".screening-player").scrollIntoViewIfNeeded();
    await expect(bundle.locator(".screening-strip button")).toHaveCount(3);
    const box = (await screen.boundingBox())!;
    const input = await context.newCDPSession(page);
    const x = Math.round(box.x + box.width * 0.75),
      y = Math.round(box.y + box.height * 0.45);
    await input.send("Input.dispatchTouchEvent", {
      type: "touchStart",
      touchPoints: [{ x, y }],
    });
    for (const d of [20, 45, 75, 110])
      await input.send("Input.dispatchTouchEvent", {
        type: "touchMove",
        touchPoints: [{ x: x - d, y }],
      });
    await input.send("Input.dispatchTouchEvent", {
      type: "touchEnd",
      touchPoints: [],
    });
    await expect(bundle.locator(".screening-caption strong")).toHaveText(
      "Aurora / Motion Study",
    );
    await bundle.locator(".screening-strip button").nth(2).tap();
    await expect(bundle.locator(".screening-caption strong")).toHaveText(
      "Blue Hour / Slow Motion",
    );
    await expect(page.locator(".release-monitor")).toBeHidden();
    const first = page.locator(".latest-item").first();
    await expect(first.locator(".release-thumb img")).toBeVisible();
    expect(
      await page.evaluate(() => document.documentElement.scrollWidth),
    ).toBe(390);
    const path = await first.getAttribute("href");
    await first.tap();
    await expect(page).toHaveURL(new RegExp(path! + "$"));
  });
});
