"use client";

import Link from "next/link";
import { Activity, Cpu, ShieldCheck } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { isShowcase } from "@/lib/flags";
import { useWorkspaceUIStore } from "@/lib/store/workspace-ui";
import { cn } from "@/lib/utils";

export function StatusBar() {
  const activeProvider = useWorkspaceUIStore((s) => s.activeProvider);
  const activeModelId = useWorkspaceUIStore((s) => s.activeModelId);
  const sessionTokensUsed = useWorkspaceUIStore((s) => s.sessionTokensUsed);
  const sessionTokenCap = useWorkspaceUIStore((s) => s.sessionTokenCap);
  const lastRunStatus = useWorkspaceUIStore((s) => s.lastRunStatus);

  const pct =
    sessionTokenCap > 0
      ? Math.min(100, Math.round((sessionTokensUsed / sessionTokenCap) * 100))
      : 0;

  return (
    <footer
      aria-label="Workspace status bar"
      className="sticky bottom-0 z-20 flex h-8 shrink-0 items-center justify-between gap-3 border-t bg-card/95 px-4 text-[11px] text-muted-foreground backdrop-blur-xs"
    >
      <div className="flex items-center gap-3 min-w-0">
        <Link
          href="/models"
          className="inline-flex items-center gap-1.5 font-medium text-foreground hover:text-primary focus-visible:ring-2 focus-visible:ring-ring rounded"
        >
          <Cpu className="size-3 text-primary" aria-hidden="true" />
          <span className="truncate">
            {activeProvider === "mock"
              ? "Demo AI (Mock)"
              : `${activeProvider} · ${activeModelId}`}
          </span>
        </Link>

        {activeProvider === "mock" ? (
          <Badge
            variant="outline"
            className="hidden sm:inline-flex border-warn/40 bg-warn/10 text-warn px-1.5 py-0 text-[10px]"
          >
            Simulated
          </Badge>
        ) : null}

        <span className="hidden md:inline-flex items-center gap-1">
          <Activity className="size-3 text-primary" aria-hidden="true" />
          <span>{lastRunStatus}</span>
        </span>
      </div>

      <div className="flex items-center gap-3">
        <Link
          href="/models"
          data-testid="status-bar-usage"
          className={cn(
            "inline-flex items-center gap-1.5 font-mono rounded px-1.5 py-0.5 hover:bg-secondary",
            pct >= 80
              ? "text-destructive font-semibold"
              : pct >= 50
                ? "text-warn font-medium"
                : "text-foreground"
          )}
        >
          <span>
            Tokens: {sessionTokensUsed.toLocaleString()} /{" "}
            {sessionTokenCap.toLocaleString()}
          </span>
          <span className="text-muted-foreground">({pct}%)</span>
        </Link>

        <span className="hidden sm:inline-flex items-center gap-1 text-muted-foreground">
          <ShieldCheck className="size-3 text-primary" aria-hidden="true" />
          {isShowcase ? "Free mode on" : "Full mode"}
        </span>
      </div>
    </footer>
  );
}
