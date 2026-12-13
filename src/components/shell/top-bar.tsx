"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { Command as CommandIcon, Compass, Cpu, LogOut, User } from "lucide-react";
import { toast } from "sonner";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { LensSwitcher } from "@/components/shell/lens-switcher";
import { ThemeToggle } from "@/components/shell/theme-toggle";
import { isSupabaseConfigured } from "@/lib/auth/supabase";
import { getAppMode, isShowcase as defaultIsShowcase, SHOWCASE_USER, type AppMode } from "@/lib/flags";
import { useWorkspaceUIStore } from "@/lib/store/workspace-ui";
import { useAuthSessionStore } from "@/lib/store/auth-session";

export function TopBar({ modeOverride }: { modeOverride?: AppMode }) {
  const router = useRouter();
  const mode = modeOverride ?? getAppMode();
  const showcaseActive = modeOverride ? mode === "showcase" : defaultIsShowcase;
  const activeProvider = useWorkspaceUIStore((s) => s.activeProvider);
  const activeModelId = useWorkspaceUIStore((s) => s.activeModelId);
  const setCommandOpen = useWorkspaceUIStore((s) => s.setCommandOpen);
  const storedUser = useAuthSessionStore((s) => s.user);
  const signOut = useAuthSessionStore((s) => s.signOut);

  const effectiveUser =
    storedUser ?? (showcaseActive && !isSupabaseConfigured() ? SHOWCASE_USER : null);

  const modelPillLabel =
    activeProvider === "mock"
      ? "Demo AI"
      : activeProvider === "ollama"
        ? `Local · ${activeModelId}`
        : `${activeProvider} · ${activeModelId}`;

  return (
    <header className="sticky top-0 z-30 flex h-14 shrink-0 items-center justify-between gap-3 border-b bg-card/95 px-4 backdrop-blur-xs">
      <div className="flex items-center gap-2.5">
        <Link
          href="/home"
          className="flex items-center gap-2 rounded-lg px-1.5 py-1 text-sm font-semibold tracking-tight text-foreground outline-none focus-visible:ring-2 focus-visible:ring-ring"
        >
          <span className="flex size-7 items-center justify-center rounded-lg bg-primary text-primary-foreground">
            <Compass className="size-4" aria-hidden="true" />
          </span>
          <span>Architect 2.0</span>
        </Link>

        {showcaseActive ? (
          <Badge
            variant="outline"
            className="hidden sm:inline-flex border-primary/35 bg-accent/70 text-accent-foreground text-[11px] font-medium"
          >
            Showcase
          </Badge>
        ) : !isSupabaseConfigured() ? (
          <Badge
            variant="outline"
            className="hidden sm:inline-flex border-primary/30 bg-accent/60 text-accent-foreground text-[11px] font-medium"
          >
            Demo mode
          </Badge>
        ) : null}

        <Link
          href="/models"
          className="hidden md:inline-flex items-center gap-1.5 rounded-full border bg-secondary/70 px-2.5 py-0.5 text-[11px] font-medium text-foreground hover:bg-secondary focus-visible:ring-2 focus-visible:ring-ring"
          aria-label={`Active AI model: ${modelPillLabel}. Click to configure models and limits.`}
        >
          <Cpu className="size-3 text-primary" aria-hidden="true" />
          <span className="max-w-44 truncate">{modelPillLabel}</span>
        </Link>
      </div>

      <div className="hidden sm:flex items-center justify-center">
        <LensSwitcher />
      </div>

      <div className="flex items-center gap-1.5">
        <Button
          type="button"
          variant="outline"
          size="sm"
          onClick={() => setCommandOpen(true)}
          aria-label="Open command palette"
          className="hidden sm:inline-flex gap-2 rounded-lg text-xs text-muted-foreground"
        >
          <CommandIcon className="size-3.5" aria-hidden="true" />
          <span>Search</span>
          <kbd className="rounded bg-muted px-1.5 py-0.5 font-mono text-[10px] text-foreground">
            Ctrl K
          </kbd>
        </Button>

        <ThemeToggle />

        <Link
          href="/login"
          aria-label="Account and Demo Mode sign in"
          className="motion-control inline-flex h-8 items-center gap-1.5 rounded-lg border bg-secondary/70 px-2 text-xs font-medium text-foreground hover:bg-secondary focus-visible:ring-2 focus-visible:ring-ring"
        >
          <User className="size-3.5" aria-hidden="true" />
          {effectiveUser ? (
            <span className="hidden lg:inline max-w-28 truncate text-[11px]">
              {effectiveUser.name}
            </span>
          ) : null}
        </Link>

        {storedUser ? (
          <Button
            type="button"
            variant="ghost"
            size="icon-sm"
            aria-label="Sign out"
            onClick={() => {
              signOut();
              toast.info("Signed out.");
              router.push("/login");
            }}
          >
            <LogOut className="size-3.5" aria-hidden="true" />
          </Button>
        ) : null}
      </div>
    </header>
  );
}
