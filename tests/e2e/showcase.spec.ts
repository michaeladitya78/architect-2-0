import { expect, test, type Page } from "@playwright/test";

function attachErrorCollectors(page: Page) {
  const consoleErrors: string[] = [];
  const failedRequests: string[] = [];

  page.on("console", (msg) => {
    if (msg.type() === "error") {
      consoleErrors.push(msg.text());
    }
  });
  page.on("pageerror", (err) => {
    consoleErrors.push(err.message);
  });
  page.on("requestfailed", (req) => {
    failedRequests.push(`${req.method()} ${req.url()}: ${req.failure()?.errorText ?? "failed"}`);
  });

  return { consoleErrors, failedRequests };
}

test.describe("Architect 2.0 Showcase E2E", () => {
  test("S1: /projects lists 3 seeds, creates, renames, reloads, and deletes", async ({
    page,
  }) => {
    const { consoleErrors, failedRequests } = attachErrorCollectors(page);

    await page.goto("/projects");
    await expect(page.getByText("Customer dispute triage")).toBeVisible({
      timeout: 15_000,
    });
    await expect(page.getByText("Sales lead qualifier")).toBeVisible();
    await expect(page.getByText("HR policy assistant")).toBeVisible();

    await page.screenshot({
      path: "docs/screens/S1-projects-seeded.png",
      fullPage: true,
      caret: "initial",
    });

    // Create a new project (opens /p/[id])
    await page.getByRole("button", { name: /new project/i }).click();
    await page.getByLabel("Project name").fill("S1 E2E Bot");
    await page.getByLabel("Description").fill("Created in S1 browser test");
    await page.getByRole("button", { name: /^create project$/i }).click();
    await page.waitForURL(/\/p\/proj-/);

    // Go back to /projects, rename it, reload, verify persisted
    await page.goto("/projects");
    await expect(page.getByText("S1 E2E Bot")).toBeVisible();
    await page.getByRole("button", { name: "Rename S1 E2E Bot" }).click();
    await page.getByLabel("New project name").fill("S1 Renamed Bot");
    await page.getByRole("button", { name: /save name/i }).click();
    await expect(page.getByText("S1 Renamed Bot")).toBeVisible();

    await page.reload();
    await expect(page.getByText("S1 Renamed Bot", { exact: true })).toBeVisible();

    // Delete it and verify reload keeps deletion
    await page.getByRole("button", { name: "Delete S1 Renamed Bot" }).click();
    await page.getByRole("button", { name: /^delete project$/i }).click();
    await expect(page.getByText("S1 Renamed Bot", { exact: true })).not.toBeVisible();

    await page.reload();
    await expect(page.getByText("S1 Renamed Bot", { exact: true })).not.toBeVisible();
    await page.screenshot({
      path: "docs/screens/S1-projects-after-crud.png",
      fullPage: true,
      caret: "initial",
    });

    expect(consoleErrors).toEqual([]);
    expect(failedRequests).toEqual([]);
  });

  test("S2: Mock adapter streams deterministic output twice, Stop aborts, and StatusBar shows usage", async ({
    page,
  }) => {
    const { consoleErrors, failedRequests } = attachErrorCollectors(page);

    await page.goto("/models");
    await expect(page.getByText("Mock Story & Repair Stream")).toBeVisible({
      timeout: 15_000,
    });

    const input = page.getByLabel("Mock story prompt");
    await input.fill("Customer dispute triage");

    // Run 1
    await page.getByRole("button", { name: /^run story$/i }).click();
    await expect(page.getByTestId("mock-story-output")).toContainText(
      "All syntax, type, and preview render checks passed.",
      { timeout: 15_000 }
    );
    const firstOutput = await page.getByTestId("mock-story-output").textContent();

    // Status bar usage should reflect non-zero tokens
    await expect(page.getByTestId("status-bar-usage")).not.toContainText(
      "Tokens: 0 /"
    );

    // Run 2 with same prompt -> identical output
    await page.getByRole("button", { name: /^run story$/i }).click();
    await expect(page.getByTestId("mock-story-output")).toContainText(
      "All syntax, type, and preview render checks passed.",
      { timeout: 15_000 }
    );
    const secondOutput = await page.getByTestId("mock-story-output").textContent();
    expect(secondOutput).toBe(firstOutput);

    // Stop mid-stream
    await page.getByRole("button", { name: /^run story$/i }).click();
    await page.getByRole("button", { name: /^stop$/i }).click();
    await expect(page.getByRole("button", { name: /^run story$/i })).toBeVisible();

    await page.screenshot({
      path: "docs/screens/S2-mock-story-status-bar.png",
      fullPage: true,
      caret: "initial",
    });

    expect(consoleErrors).toEqual([]);
    expect(failedRequests).toEqual([]);
  });
});
