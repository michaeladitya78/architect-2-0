import { describe, expect, it, vi } from "vitest";
import { GET } from "@/app/api/health/route";
import { HealthResponseSchema } from "@/types/lens";

describe("GET /api/health", () => {
  it("returns demo mode when Supabase env vars are absent", async () => {
    vi.stubEnv("NEXT_PUBLIC_SUPABASE_URL", "");
    vi.stubEnv("NEXT_PUBLIC_SUPABASE_ANON_KEY", "");

    const response = await GET();
    expect(response.status).toBe(200);

    const body = HealthResponseSchema.parse(await response.json());
    expect(body.ok).toBe(true);
    expect(body.service).toBe("architect-2.0");
    expect(body.mode).toBe("demo");
    expect(body.supabase).toBe("demo");
    expect(body.capabilities.mockAdapter).toBe(true);
    expect(body.capabilities.supabase).toBe(false);

    vi.unstubAllEnvs();
  });

  it("returns configured mode when Supabase env vars are set", async () => {
    vi.stubEnv("NEXT_PUBLIC_SUPABASE_URL", "https://example.supabase.co");
    vi.stubEnv("NEXT_PUBLIC_SUPABASE_ANON_KEY", "anon-key-placeholder");

    const response = await GET();
    const body = HealthResponseSchema.parse(await response.json());
    expect(body.mode).toBe("configured");
    expect(body.supabase).toBe("ok");
    expect(body.capabilities.supabase).toBe(true);

    vi.unstubAllEnvs();
  });
});
