import { expect, test, type Locator, type Page } from "@playwright/test";

// Read the rendered frame. Button state alone cannot detect an empty GPU texture
// or a lens ring left on screen after the last transition.
async function filmIsClear(page: Page, canvas: Locator) {
  const png = await canvas.screenshot();
  return page.evaluate(async (encoded) => {
    const img = new Image();
    img.src = "data:image/png;base64," + encoded;
    await img.decode();
    const sample = document.createElement("canvas");
    sample.width = 160;
    sample.height = 100;
    const context = sample.getContext("2d")!;
    context.drawImage(img, 0, 0, 160, 100);
    const pixels = context.getImageData(0, 0, 160, 100).data;
    let edgeInk = 0;
    let artwork = 0;
    for (let y = 28; y < 62; y++) {
      for (let x = 1; x < 104; x++) {
        const i = (y * 160 + x) * 4;
        const [r, g, b] = pixels.subarray(i, i + 3);
        if (x < 8 && r < 155 && g < 155 && b < 155) edgeInk++;
        if (x >= 56 && b > g + 8 && b > 65) artwork++;
      }
    }
    return edgeInk < 3 && artwork > 200;
  }, png.toString("base64"));
}

test.use({ launchOptions: { args: ["--enable-unsafe-swiftshader"] } });

for (const width of [390, 1280]) {
  test(`the lens leaves a clear, textured film frame at ${width}px`, async ({
    page,
  }) => {
    await page.setViewportSize({ width, height: 844 });
    const errors: string[] = [];
    page.on("pageerror", (error) => errors.push(error.message));
    page.on("console", (message) => {
      if (/GL_INVALID_|WebGL: INVALID_/.test(message.text()))
        errors.push(message.text());
    });
    await page.goto("/");
    const stage = page.locator(".lens-stage");
    const frame = stage.getByRole("button", {
      name: "Khung hình",
      exact: true,
    });
    const exploded = stage.getByRole("button", {
      name: "Tách lớp",
      exact: true,
    });
    await frame.click();
    await expect
      .poll(() => filmIsClear(page, stage.locator("canvas")), {
        timeout: 15000,
      })
      .toBe(true);
    await exploded.click();
    await expect(exploded).toHaveAttribute("aria-pressed", "true");
    await page
      .getByRole("button", { name: "Chọn Aurora / Motion Study", exact: true })
      .click();
    await expect(stage.locator("img")).toHaveAttribute(
      "alt",
      "Aurora / Motion Study",
    );
    await frame.click();
    await expect
      .poll(() => filmIsClear(page, stage.locator("canvas")), {
        timeout: 15000,
      })
      .toBe(true);
    expect(errors).toEqual([]);
  });
}
