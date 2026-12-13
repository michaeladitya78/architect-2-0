import { describe, expect, it } from "vitest";
import { createSelfHostZip } from "@/lib/deploy/bundle";

describe("Self-Host Zip Bundle (S8)", () => {
  it("packages docker-compose.yml, Dockerfile, .env.example, README.md, and project files", async () => {
    const zip = await createSelfHostZip(
      {
        name: "Demo Bot",
        slug: "demo-bot",
        description: "Test app",
        framework: "langgraph",
      },
      [
        {
          id: "f1",
          projectId: "p1",
          path: "index.html",
          content: "<html><body><h1>Demo Bot</h1></body></html>",
          language: "html",
          editedByUser: false,
          updatedAt: "2026-12-13T00:00:00.000Z",
        },
      ]
    );

    const fileNames = Object.keys(zip.files);
    expect(fileNames).toContain("docker-compose.yml");
    expect(fileNames).toContain("Dockerfile");
    expect(fileNames).toContain(".env.example");
    expect(fileNames).toContain("README.md");
    expect(fileNames).toContain("app/index.html");

    const compose = await zip.file("docker-compose.yml")!.async("string");
    expect(compose).toContain("architect-demo-bot-web");
    expect(compose).toContain("ollama/ollama:latest");
  });
});
