import fs from "node:fs";
import JSZip from "jszip";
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
    const reason = req.failure()?.errorText ?? "failed";
    // Ignore cancelled Next.js background <Link> chunk prefetches on rapid test navigation
    if (reason === "net::ERR_ABORTED" && req.url().includes("/_next/static/")) {
      return;
    }
    failedRequests.push(`${req.method()} ${req.url()}: ${reason}`);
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
    await page.waitForLoadState("networkidle");

    // Go back to /projects, rename it, reload, verify persisted
    await page.goto("/projects");
    await expect(page.getByText("S1 E2E Bot")).toBeVisible();
    await page.getByRole("button", { name: "Rename S1 E2E Bot" }).click();
    await page.getByLabel("New project name").fill("S1 Renamed Bot");
    await page.getByRole("button", { name: /save name/i }).click();
    await expect(page.getByText("S1 Renamed Bot")).toBeVisible();

    await page.waitForLoadState("networkidle");
    await page.reload();
    await expect(page.getByText("S1 Renamed Bot", { exact: true })).toBeVisible();

    // Delete it and verify reload keeps deletion
    await page.getByRole("button", { name: "Delete S1 Renamed Bot" }).click();
    await page.getByRole("button", { name: /^delete project$/i }).click();
    await expect(page.getByText("S1 Renamed Bot", { exact: true })).not.toBeVisible();

    await page.waitForLoadState("networkidle");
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
      "App is ready to preview.",
      { timeout: 15_000 }
    );
    await expect(page.getByRole("button", { name: /^run story$/i })).toBeVisible();
    const firstOutput = await page.getByTestId("mock-story-output").textContent();

    // Status bar usage should reflect non-zero tokens
    await expect(page.getByTestId("status-bar-usage")).not.toContainText(
      "Tokens: 0 /"
    );

    // Run 2 with same prompt -> identical output
    await page.getByRole("button", { name: /^run story$/i }).click();
    await expect(page.getByTestId("mock-story-output")).toContainText(
      "App is ready to preview.",
      { timeout: 15_000 }
    );
    await expect(page.getByRole("button", { name: /^run story$/i })).toBeVisible();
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

  test("S3: /home -> /p/[id] -> skip questions -> edit Not in version 1 -> reload persists + offline works", async ({
    page,
  }) => {
    const { consoleErrors, failedRequests } = attachErrorCollectors(page);

    await page.goto("/home");
    await expect(
      page.getByRole("heading", { name: /what do you want to build today/i })
    ).toBeVisible({ timeout: 15_000 });

    const promptBox = page.getByLabel("Application prompt");
    await promptBox.fill("Build an invoice dispute triage agent");
    await page.getByRole("button", { name: /^build$/i }).click();

    await page.waitForURL(/\/p\/proj-/, { timeout: 15_000 });
    await expect(
      page.getByRole("button", { name: /skip, you decide/i }).first()
    ).toBeVisible({ timeout: 15_000 });

    // Skip clarifying questions to reveal the 4 Plan cards
    await page.getByRole("button", { name: /skip, you decide/i }).first().click();

    await expect(page.getByText("What we'll build")).toBeVisible();
    await expect(page.getByText("Not in version 1")).toBeVisible();

    // Edit "Not in version 1"
    await page.getByLabel("Add Not in version 1 item").fill("No crypto payouts in v1");
    await page.getByRole("button", { name: /^add$/i }).click();
    await expect(page.getByText("No crypto payouts in v1")).toBeVisible();

    await page.screenshot({
      path: "docs/screens/S3-workspace-plan.png",
      fullPage: true,
      caret: "initial",
    });

    // Reload and verify "Not in version 1" persisted in IndexedDB
    await page.reload();
    await expect(page.getByText("No crypto payouts in v1")).toBeVisible({
      timeout: 15_000,
    });

    // Verify offline mode keeps local edits & Mock chat working
    await page.context().setOffline(true);
    await page.getByLabel("Add Not in version 1 item").fill("Offline scope guard");
    await page.getByRole("button", { name: /^add$/i }).click();
    await expect(page.getByText("Offline scope guard")).toBeVisible();
    await page.context().setOffline(false);

    expect(consoleErrors).toEqual([]);
    expect(failedRequests).toEqual([]);
  });

  test("S4: Build theater completes into sandboxed Preview, Inspect posts to chat, and injected error shows Fix it", async ({
    page,
  }) => {
    const { consoleErrors, failedRequests } = attachErrorCollectors(page);

    await page.goto("/p/seed-customer-dispute-triage");
    await page.getByRole("tab", { name: /plan/i }).click();
    await expect(page.getByRole("button", { name: /build it/i })).toBeVisible({
      timeout: 15_000,
    });

    await page.getByRole("button", { name: /build it/i }).click();

    // Build theater shows self-repair chip and completes into Preview
    await expect(
      page.getByText("Found a small problem, fixed it")
    ).toBeVisible({ timeout: 15_000 });

    const frame = page.frameLocator('iframe[title*="preview"]');
    await expect(frame.getByText("Customer Dispute Triage")).toBeVisible({
      timeout: 15_000,
    });

    // Inspect mode click -> "What should change here?" -> posts to chat
    await page.getByRole("button", { name: /^inspect$/i }).click();
    await frame.locator('[data-component="PromptBar"]').click();
    await expect(page.getByText("What should change here?")).toBeVisible();
    await page
      .getByLabel("Inspect change prompt")
      .fill("Add priority selector");
    await page
      .locator("form")
      .filter({ hasText: "What should change here?" })
      .getByRole("button", { name: /^send$/i })
      .click();
    await expect(
      page.getByText("[Component: PromptBar] Add priority selector")
    ).toBeVisible();

    // Inject runtime error in sandboxed preview -> appears in Console with Fix it
    await page.getByRole("button", { name: /inject error/i }).click();
    await expect(
      page.getByText(/Simulated preview runtime error/i)
    ).toBeVisible({ timeout: 10_000 });
    await expect(
      page.getByLabel("Preview console").getByRole("button", { name: /fix it/i })
    ).toBeVisible();

    await page.screenshot({
      path: "docs/screens/S4-build-preview-inspect.png",
      fullPage: true,
      caret: "initial",
    });

    // Offline check for preview interaction
    await page.context().setOffline(true);
    await page.getByRole("button", { name: /tablet preview/i }).click();
    await page.context().setOffline(false);

    const unexpectedErrors = consoleErrors.filter(
      (msg) => !msg.includes("Simulated preview runtime error")
    );
    expect(unexpectedErrors).toEqual([]);
    expect(failedRequests).toEqual([]);
  });

  test("S5: Agent graph renders seeded cycle warning, clears on cap, and persists across reload", async ({
    page,
  }) => {
    const { consoleErrors, failedRequests } = attachErrorCollectors(page);

    await page.goto("/p/seed-sales-lead-qualifier");
    await page.getByRole("tab", { name: /agents/i }).click();

    await expect(page.getByTestId("agent-cycle-warning")).toBeVisible({
      timeout: 15_000,
    });
    await page.screenshot({
      path: "docs/screens/S5-agents-warning.png",
      fullPage: true,
      caret: "initial",
    });

    // Open uncapped cycle node drawer and set cap (5)
    await page.getByRole("button", { name: /inspect loop node/i }).click();
    await page.getByRole("button", { name: /set cap \(5\)/i }).click();

    await expect(page.getByTestId("agent-cycle-warning")).not.toBeVisible();
    await expect(page.getByTestId("agent-cycle-ok")).toBeVisible();
    await expect(page.getByText("Set iteration cap to 5.")).toBeVisible();

    // Reload and verify cap persisted
    await page.reload();
    await page.getByRole("tab", { name: /agents/i }).click();
    await expect(page.getByTestId("agent-cycle-ok")).toBeVisible({
      timeout: 15_000,
    });

    // Offline auto-layout check
    await page.context().setOffline(true);
    await page.getByRole("button", { name: /auto layout/i }).click();
    await page.context().setOffline(false);

    await page.screenshot({
      path: "docs/screens/S5-agents-bounded.png",
      fullPage: true,
      caret: "initial",
    });

    expect(consoleErrors).toEqual([]);
    expect(failedRequests).toEqual([]);
  });

  test("S6: Models page renders local, vault, buckets, and fails over on spike with Why-this-model updates", async ({
    page,
  }) => {
    const { consoleErrors, failedRequests } = attachErrorCollectors(page);

    await page.goto("/models");
    await expect(
      page.getByRole("heading", { name: /Model Hub & Encrypted Vault/i })
    ).toBeVisible();
    await expect(
      page.getByRole("heading", { name: /^Local Models$/i })
    ).toBeVisible();
    await expect(page.getByTestId("why-this-model-panel")).toBeVisible();
    await expect(page.getByTestId("router-primary-pick")).toContainText(
      /Demo AI/i
    );
    await expect(page.getByTestId("router-safety-factor")).toContainText(
      "z = 4.3589"
    );

    const initialObjective = await page
      .getByTestId("router-objective")
      .textContent();

    // Run offline context test + trigger rate-limit spike
    await page.context().setOffline(true);
    await page
      .getByRole("button", { name: /Simulate a rate-limit spike/i })
      .click();

    await expect(page.getByTestId("active-router-model")).toContainText(
      /ollama/i,
      { timeout: 10_000 }
    );
    await expect(page.getByTestId("router-primary-pick")).toContainText(
      /Ollama/i
    );
    const afterSpikeObjective = await page
      .getByTestId("router-objective")
      .textContent();
    expect(afterSpikeObjective).not.toEqual(initialObjective);

    // Toggle Gaussian bound mode and verify zFactor updates
    await page.getByRole("button", { name: /^Gaussian$/i }).click();
    await expect(page.getByTestId("router-safety-factor")).toContainText(
      "z = 1.6449"
    );

    await page.context().setOffline(false);

    await page.screenshot({
      path: "docs/screens/S6-models-failover.png",
      fullPage: true,
      caret: "initial",
    });

    expect(consoleErrors).toEqual([]);
    expect(failedRequests).toEqual([]);
  });

  test("S7: Lab computes Q, N=(I-Q)^-1, expected tokens, and Cantelli budget from build logs", async ({
    page,
  }) => {
    const { consoleErrors, failedRequests } = attachErrorCollectors(page);

    // Run one mock build first so repairTransitions is populated in IndexedDB
    await page.goto("/p/seed-customer-dispute-triage");
    await page.getByRole("tab", { name: /plan/i }).click();
    await page.getByRole("button", { name: /^build it$/i }).click();
    await expect(page.getByText(/Found a small problem, fixed it/i)).toBeVisible(
      { timeout: 15_000 }
    );
    await expect(page.locator('iframe[title*="preview"]')).toBeVisible({
      timeout: 15_000,
    });

    // Navigate to /lab and verify Markov estimation renders cleanly offline
    await page.goto("/lab");
    await expect(
      page.getByRole("heading", { name: /^Thesis Lab$/i })
    ).toBeVisible();
    await expect(page.getByTestId("lab-low-sample-note")).toBeVisible();

    await page.context().setOffline(true);
    await page.getByRole("button", { name: /^Refresh$/i }).click();
    await expect(page.getByTestId("lab-matrix-q")).toBeVisible();
    await expect(page.getByTestId("lab-matrix-n")).toBeVisible();
    await expect(page.getByTestId("lab-runs-table")).toBeVisible();
    await expect(page.getByTestId("star-expected-tokens")).toContainText(
      "3,560"
    );
    await expect(page.getByTestId("star-sd-tokens")).toContainText("3,346");

    await page.screenshot({
      path: "docs/screens/S7-lab-matrix.png",
      fullPage: true,
      caret: "initial",
    });
    await page.context().setOffline(false);

    expect(consoleErrors).toEqual([]);
    expect(failedRequests).toEqual([]);
  });

  test("S8: GitHub promotion pipeline, Versions restore, real Deploy zip download, and /live/[slug] playback", async ({
    page,
  }) => {
    const { consoleErrors, failedRequests } = attachErrorCollectors(page);

    await page.goto("/p/seed-customer-dispute-triage");
    await expect(
      page.getByRole("button", { name: /^Versions$/i })
    ).toBeVisible();

    // 1. Versions drawer: save snapshot + restore creates a new version
    await page.getByRole("button", { name: /^Versions$/i }).click();
    await expect(page.getByTestId("versions-dialog")).toBeVisible();
    await page.getByRole("button", { name: /save snapshot/i }).click();
    await expect(
      page.getByText(/Manual workspace snapshot/i).first()
    ).toBeVisible();
    await page.getByRole("button", { name: /^Restore$/i }).first().click();
    await page.getByRole("button", { name: /confirm restore/i }).click();
    await expect(page.getByText(/Restore v\d+/i).first()).toBeVisible();
    await page.keyboard.press("Escape");

    // 2. GitHub drawer: 4-step promotion pipeline -> Approve & Merge
    await page.getByRole("button", { name: /^GitHub$/i }).click();
    await expect(page.getByTestId("github-dialog")).toBeVisible();
    await page.getByRole("button", { name: /run promotion pipeline/i }).click();
    const approveBtn = page.getByRole("button", {
      name: /Approve & Merge/i,
    });
    await expect(approveBtn).toBeEnabled({ timeout: 10_000 });
    await approveBtn.click();
    await expect(page.getByText("Merged", { exact: true })).toBeVisible();
    await page.keyboard.press("Escape");

    // 3. Deploy modal: download real self-host zip & inspect files, then publish /live/[slug]
    await page.getByRole("button", { name: /^Deploy$/i }).click();
    await expect(page.getByTestId("deploy-dialog")).toBeVisible();

    const downloadPromise = page.waitForEvent("download");
    await page
      .getByRole("button", { name: /download self-host zip/i })
      .click();
    const download = await downloadPromise;
    expect(download.suggestedFilename()).toContain("-self-host.zip");
    const zipPath = await download.path();
    expect(zipPath).toBeTruthy();
    const zipBytes = fs.readFileSync(zipPath!);
    const parsedZip = await JSZip.loadAsync(zipBytes);
    expect(Object.keys(parsedZip.files)).toEqual(
      expect.arrayContaining([
        "docker-compose.yml",
        "Dockerfile",
        ".env.example",
        "README.md",
        "app/index.html",
      ])
    );

    await page.getByRole("button", { name: /^Publish live$/i }).click();
    await expect(page.getByText("Live URL ready")).toBeVisible({
      timeout: 10_000,
    });
    const liveHref = await page
      .locator('a[href^="/live/"]')
      .getAttribute("href");
    expect(liveHref).toMatch(/^\/live\/customer-dispute-triage/);
    await page.screenshot({
      path: "docs/screens/S8-deploy-modal.png",
      fullPage: true,
      caret: "initial",
    });

    // Open /live/<slug> and verify sandboxed iframe renders the published app
    await page.goto(liveHref!);
    const liveFrame = page.frameLocator('iframe[title*="Live release"]');
    await expect(
      liveFrame.getByText("Customer Dispute Triage")
    ).toBeVisible({ timeout: 15_000 });

    await page.screenshot({
      path: "docs/screens/S8-live-slug.png",
      fullPage: true,
      caret: "initial",
    });

    expect(consoleErrors).toEqual([]);
    expect(failedRequests).toEqual([]);
  });

  test("S9: Guided 7-step /demo tour runs deterministically twice offline with screenshots", async ({
    page,
  }) => {
    const { consoleErrors, failedRequests } = attachErrorCollectors(page);

    await page.goto("/demo");
    await expect(
      page.getByRole("heading", { name: /Guided 7-Step Showcase Tour/i })
    ).toBeVisible();
    await expect(page.getByTestId("demo-tour-overlay")).toBeVisible();

    // Run both full 7-step passes completely offline
    await page.context().setOffline(true);

    const runTourPass = async (passNumber: number) => {
      const overlay = page.getByTestId("demo-tour-overlay");

      // Step 1: Home prompt
      await expect(page.getByTestId("demo-step-1")).toBeVisible();
      if (passNumber === 1) {
        await page.screenshot({
          path: "docs/screens/S9-step-1.png",
          fullPage: true,
          caret: "initial",
        });
      }
      await overlay.getByRole("button", { name: /^Next$/i }).click();

      // Step 2: Plan cards
      await expect(page.getByTestId("demo-step-2")).toBeVisible();
      await expect(page.getByText(/What we'll build/i)).toBeVisible();
      if (passNumber === 1) {
        await page.screenshot({
          path: "docs/screens/S9-step-2.png",
          fullPage: true,
          caret: "initial",
        });
      }
      await overlay.getByRole("button", { name: /^Next$/i }).click();

      // Step 3: Build with self-repair
      await expect(page.getByTestId("demo-step-3")).toBeVisible();
      await page.getByRole("button", { name: /Run Mock build/i }).click();
      await expect(
        page.getByText(/Found a small problem, fixed it/i)
      ).toBeVisible({ timeout: 15_000 });
      if (passNumber === 1) {
        await page.screenshot({
          path: "docs/screens/S9-step-3.png",
          fullPage: true,
          caret: "initial",
        });
      }
      await overlay.getByRole("button", { name: /^Next$/i }).click();

      // Step 4: Preview inspect
      await expect(page.getByTestId("demo-step-4")).toBeVisible();
      const previewFrame = page.frameLocator('iframe[title*="preview"]');
      await expect(
        previewFrame.getByText("Customer Dispute Triage")
      ).toBeVisible({ timeout: 15_000 });
      if (passNumber === 1) {
        await page.screenshot({
          path: "docs/screens/S9-step-4.png",
          fullPage: true,
          caret: "initial",
        });
      }
      await overlay.getByRole("button", { name: /^Next$/i }).click();

      // Step 5: Agent graph warning
      await expect(page.getByTestId("demo-step-5")).toBeVisible();
      await expect(page.getByTestId("agent-cycle-warning")).toBeVisible({
        timeout: 10_000,
      });
      if (passNumber === 1) {
        await page.screenshot({
          path: "docs/screens/S9-step-5.png",
          fullPage: true,
          caret: "initial",
        });
      }
      await overlay.getByRole("button", { name: /^Next$/i }).click();

      // Step 6: Models spike and failover
      await expect(page.getByTestId("demo-step-6")).toBeVisible();
      await page
        .getByRole("button", { name: /Simulate a rate-limit spike/i })
        .click();
      await expect(page.getByTestId("active-router-model")).toContainText(
        /ollama/i,
        { timeout: 10_000 }
      );
      if (passNumber === 1) {
        await page.screenshot({
          path: "docs/screens/S9-step-6.png",
          fullPage: true,
          caret: "initial",
        });
      }
      await overlay.getByRole("button", { name: /^Next$/i }).click();

      // Step 7: Lab matrix
      await expect(page.getByTestId("demo-step-7")).toBeVisible();
      await expect(page.getByTestId("demo-lab-summary")).toContainText("3,560");
      const countText = await page.getByTestId("demo-lab-count").textContent();
      if (passNumber === 1) {
        await page.screenshot({
          path: "docs/screens/S9-step-7.png",
          fullPage: true,
          caret: "initial",
        });
      }
      return countText?.trim();
    };

    const firstPassCount = await runTourPass(1);

    // Reset & run tour a second time offline -> must match identically
    await page
      .getByTestId("demo-tour-overlay")
      .getByRole("button", { name: /Run tour again/i })
      .click();
    await expect(page.getByText(/Pass #2/i)).toBeVisible();

    const secondPassCount = await runTourPass(2);
    expect(secondPassCount).toBe(firstPassCount);

    await page.context().setOffline(false);

    expect(consoleErrors).toEqual([]);
    expect(failedRequests).toEqual([]);
  });

  test("S10: Routes return HTTP 200, security headers are set, accessible names exist, and responsive layouts fit 390/768/1280", async ({
    page,
    request,
  }) => {
    const { consoleErrors, failedRequests } = attachErrorCollectors(page);

    const routes = [
      "/home",
      "/demo",
      "/projects",
      "/p/seed-customer-dispute-triage",
      "/models",
      "/lab",
      "/onboarding",
      "/login",
      "/settings/general",
      "/settings/profile",
      "/settings/secrets",
      "/settings/usage",
      "/settings/danger",
      "/live/demo",
      "/api/health",
    ];

    for (const route of routes) {
      const res = await request.get(route);
      expect(res.status(), `HTTP status for ${route}`).toBe(200);
      expect(res.headers()["x-content-type-options"]).toBe("nosniff");
      expect(res.headers()["x-frame-options"]).toBe("SAMEORIGIN");
      expect(res.headers()["content-security-policy"]).toContain(
        "default-src 'self'"
      );
    }

    const widths = [390, 768, 1280] as const;
    for (const width of widths) {
      await page.setViewportSize({ width, height: 844 });
      await page.goto("/home");
      await page.waitForLoadState("networkidle");
      const overflowHome = await page.evaluate(
        () => document.documentElement.scrollWidth > window.innerWidth + 2
      );
      expect(overflowHome, `/home horizontal overflow at ${width}px`).toBe(
        false
      );

      // Verify all visible icon buttons / buttons have an accessible name
      const unnamedButtons = await page.evaluate(() => {
        const buttons = Array.from(document.querySelectorAll("button"));
        return buttons
          .filter((b) => {
            const style = window.getComputedStyle(b);
            if (style.display === "none" || style.visibility === "hidden") {
              return false;
            }
            const label =
              b.getAttribute("aria-label") ||
              b.textContent?.trim() ||
              b.getAttribute("title") ||
              "";
            return label.length === 0;
          })
          .map((b) => b.outerHTML.slice(0, 80));
      });
      expect(unnamedButtons, `Unnamed buttons at ${width}px`).toEqual([]);

      await page.goto("/p/seed-customer-dispute-triage");
      await page.waitForLoadState("networkidle");
      const overflowWs = await page.evaluate(
        () => document.documentElement.scrollWidth > window.innerWidth + 2
      );
      expect(overflowWs, `Workspace horizontal overflow at ${width}px`).toBe(
        false
      );
    }

    // Keyboard focus check (Tab reaches interactive element cleanly)
    await page.setViewportSize({ width: 1280, height: 844 });
    await page.goto("/home");
    await page.keyboard.press("Tab");
    const focusedTag = await page.evaluate(
      () => document.activeElement?.tagName ?? ""
    );
    expect(["A", "BUTTON", "TEXTAREA", "INPUT"]).toContain(focusedTag);

    await page.screenshot({
      path: "docs/screens/S10-responsive-home.png",
      fullPage: true,
      caret: "initial",
    });

    expect(consoleErrors).toEqual([]);
    expect(failedRequests).toEqual([]);
  });
});
