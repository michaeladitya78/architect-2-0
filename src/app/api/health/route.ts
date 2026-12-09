import { NextResponse } from "next/server";
import { isSupabaseConfigured } from "@/lib/auth/supabase";
import { HealthResponseSchema } from "@/types/lens";

export async function GET() {
  const supabaseConfigured = isSupabaseConfigured();

  const payload = HealthResponseSchema.parse({
    ok: true,
    service: "architect-2.0",
    mode: supabaseConfigured ? "configured" : "demo",
    supabase: supabaseConfigured ? "ok" : "demo",
    capabilities: {
      supabase: supabaseConfigured,
      githubProxy: true,
      byokVault: true,
      mockAdapter: true,
    },
    timestamp: new Date().toISOString(),
  });

  return NextResponse.json(payload, { status: 200 });
}
