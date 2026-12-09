"use client";

import { Code2, Network, Sparkles } from "lucide-react";
import { LENS_OPTIONS, type Lens } from "@/types/lens";
import { useWorkspaceUIStore } from "@/lib/store/workspace-ui";
import { cn } from "@/lib/utils";
import {
  Tooltip,
  TooltipContent,
  TooltipTrigger,
} from "@/components/ui/tooltip";

const LENS_ICONS: Record<Lens, typeof Sparkles> = {
  simple: Sparkles,
  studio: Network,
  code: Code2,
};

export function LensSwitcher() {
  const lens = useWorkspaceUIStore((s) => s.lens);
  const setLens = useWorkspaceUIStore((s) => s.setLens);

  return (
    <div
      role="radiogroup"
      aria-label="Workspace lens"
      className="inline-flex items-center gap-1 rounded-lg border bg-secondary/70 p-1"
    >
      {LENS_OPTIONS.map((option) => {
        const Icon = LENS_ICONS[option.id];
        const active = lens === option.id;

        return (
          <Tooltip key={option.id}>
            <TooltipTrigger
              render={
                <button
                  type="button"
                  role="radio"
                  aria-checked={active}
                  onClick={() => setLens(option.id)}
                  className={cn(
                    "motion-control inline-flex items-center gap-1.5 rounded-[7px] px-2.5 py-1 text-xs font-medium outline-none focus-visible:ring-2 focus-visible:ring-ring",
                    active
                      ? "bg-card text-foreground shadow-xs border border-border/80"
                      : "text-muted-foreground hover:text-foreground border border-transparent"
                  )}
                />
              }
            >
              <Icon
                className={cn(
                  "size-3.5",
                  active ? "text-primary" : "text-muted-foreground"
                )}
                aria-hidden="true"
              />
              <span>{option.label}</span>
            </TooltipTrigger>
            <TooltipContent side="bottom">
              <div className="space-y-0.5">
                <p className="font-medium">
                  {option.label} ({option.shortcut})
                </p>
                <p className="text-[11px] opacity-80">{option.description}</p>
              </div>
            </TooltipContent>
          </Tooltip>
        );
      })}
    </div>
  );
}
