import { NextResponse } from "next/server";
import { isSupabaseConfigured } from "@/lib/auth/supabase";
import { createServerSupabaseClient } from "@/lib/auth/supabase-server";

export async function GET(request: Request) {
  const url = new URL(request.url);
  const code = url.searchParams.get("code");
  const next = url.searchParams.get("next") ?? "/home";
  const safeNext = next.startsWith("/") ? next : "/home";

  if (!isSupabaseConfigured() || !code) {
    return NextResponse.redirect(new URL(safeNext, url.origin));
  }

  try {
    const supabase = await createServerSupabaseClient();
    const { error } = await supabase.auth.exchangeCodeForSession(code);
    if (error) {
      return NextResponse.redirect(
        new URL(`/login?error=${encodeURIComponent(error.message)}`, url.origin)
      );
    }
  } catch {
    return NextResponse.redirect(
      new URL("/login?error=auth_callback_failed", url.origin)
    );
  }

  return NextResponse.redirect(new URL(safeNext, url.origin));
}
