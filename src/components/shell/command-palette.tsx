"use client";

import { useEffect } from "react";
import { useRouter } from "next/navigation";
import { Command } from "cmdk";
import {
  Boxes,
  Code2,
  FlaskConical,
  FolderKanban,
  Home,
  LogIn,
  Network,
  Search,
  Settings,
  Sparkles,
  SunMoon,
} from "lucide-react";
import { useTheme } from "next-themes";
import { Dialog, DialogContent, DialogTitle } from "@/components/ui/dialog";
import { useWorkspaceUIStore } from "@/lib/store/workspace-ui";
import type { Lens } from "@/types/lens";

export function CommandPalette() {
  const router = useRouter();
  const { resolvedTheme, setTheme } = useTheme();
  const open = useWorkspaceUIStore((s) => s.commandOpen);
  const setOpen = useWorkspaceUIStore((s) => s.setCommandOpen);
  const setLens = useWorkspaceUIStore((s) => s.setLens);

  useEffect(() => {
    const onKeyDown = (event: KeyboardEvent) => {
      if ((event.metaKey || event.ctrlKey) && event.key.toLowerCase() === "k") {
        event.preventDefault();
        setOpen(!open);
      }
      if (event.altKey && ["1", "2", "3"].includes(event.key)) {
        event.preventDefault();
        const lensByKey: Record<string, Lens> = {
          "1": "simple",
          "2": "studio",
          "3": "code",
        };
        const next = lensByKey[event.key];
        if (next) setLens(next);
      }
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [open, setLens, setOpen]);

  const navigate = (href: string) => {
    setOpen(false);
    router.push(href);
  };

  const selectLens = (nextLens: Lens) => {
    setLens(nextLens);
    setOpen(false);
  };

  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogContent
        showCloseButton={false}
        className="overflow-hidden p-0 sm:max-w-lg"
      >
        <DialogTitle className="sr-only">Command palette</DialogTitle>
        <Command label="Architect command palette" className="w-full">
          <div className="flex items-center gap-2 border-b px-3 py-2.5">
            <Search
              className="size-4 shrink-0 text-muted-foreground"
              aria-hidden="true"
            />
            <Command.Input
              placeholder="Jump to a screen, switch lens, or run an action..."
              className="w-full bg-transparent text-sm text-foreground placeholder:text-muted-foreground outline-none"
            />
          </div>

          <Command.List className="max-h-80 overflow-y-auto p-2 text-sm">
            <Command.Empty className="py-8 text-center text-xs text-muted-foreground">
              No matching commands found.
            </Command.Empty>

            <Command.Group
              heading="Navigation"
              className="px-1 py-1 text-[11px] font-medium text-muted-foreground"
            >
              <Command.Item
                value="home prompt builder"
                onSelect={() => navigate("/home")}
                className="flex cursor-pointer items-center gap-2.5 rounded-md px-2.5 py-2 text-foreground aria-selected:bg-accent aria-selected:text-accent-foreground"
              >
                <Home className="size-4" aria-hidden="true" />
                <span>Home — New App Prompt</span>
              </Command.Item>
              <Command.Item
                value="projects list import github"
                onSelect={() => navigate("/projects")}
                className="flex cursor-pointer items-center gap-2.5 rounded-md px-2.5 py-2 text-foreground aria-selected:bg-accent aria-selected:text-accent-foreground"
              >
                <FolderKanban className="size-4" aria-hidden="true" />
                <span>Projects</span>
              </Command.Item>
              <Command.Item
                value="models vault api keys ollama"
                onSelect={() => navigate("/models")}
                className="flex cursor-pointer items-center gap-2.5 rounded-md px-2.5 py-2 text-foreground aria-selected:bg-accent aria-selected:text-accent-foreground"
              >
                <Boxes className="size-4" aria-hidden="true" />
                <span>Models &amp; Encrypted Vault</span>
              </Command.Item>
              <Command.Item
                value="thesis lab telemetry metrics"
                onSelect={() => navigate("/lab")}
                className="flex cursor-pointer items-center gap-2.5 rounded-md px-2.5 py-2 text-foreground aria-selected:bg-accent aria-selected:text-accent-foreground"
              >
                <FlaskConical className="size-4" aria-hidden="true" />
                <span>Thesis Lab</span>
              </Command.Item>
              <Command.Item
                value="settings preferences"
                onSelect={() => navigate("/settings/general")}
                className="flex cursor-pointer items-center gap-2.5 rounded-md px-2.5 py-2 text-foreground aria-selected:bg-accent aria-selected:text-accent-foreground"
              >
                <Settings className="size-4" aria-hidden="true" />
                <span>Settings</span>
              </Command.Item>
              <Command.Item
                value="login sign in demo account"
                onSelect={() => navigate("/login")}
                className="flex cursor-pointer items-center gap-2.5 rounded-md px-2.5 py-2 text-foreground aria-selected:bg-accent aria-selected:text-accent-foreground"
              >
                <LogIn className="size-4" aria-hidden="true" />
                <span>Sign In / Demo Mode</span>
              </Command.Item>
              <Command.Item
                value="onboarding setup wizard choose ai"
                onSelect={() => navigate("/onboarding")}
                className="flex cursor-pointer items-center gap-2.5 rounded-md px-2.5 py-2 text-foreground aria-selected:bg-accent aria-selected:text-accent-foreground"
              >
                <Sparkles className="size-4" aria-hidden="true" />
                <span>Onboarding Setup</span>
              </Command.Item>
            </Command.Group>

            <Command.Group
              heading="Switch Lens"
              className="mt-1 px-1 py-1 text-[11px] font-medium text-muted-foreground"
            >
              <Command.Item
                value="lens simple prompt preview"
                onSelect={() => selectLens("simple")}
                className="flex cursor-pointer items-center gap-2.5 rounded-md px-2.5 py-2 text-foreground aria-selected:bg-accent aria-selected:text-accent-foreground"
              >
                <Sparkles className="size-4" aria-hidden="true" />
                <span>Switch to Simple Lens (Alt+1)</span>
              </Command.Item>
              <Command.Item
                value="lens studio agent graph"
                onSelect={() => selectLens("studio")}
                className="flex cursor-pointer items-center gap-2.5 rounded-md px-2.5 py-2 text-foreground aria-selected:bg-accent aria-selected:text-accent-foreground"
              >
                <Network className="size-4" aria-hidden="true" />
                <span>Switch to Studio Lens (Alt+2)</span>
              </Command.Item>
              <Command.Item
                value="lens code editor terminal"
                onSelect={() => selectLens("code")}
                className="flex cursor-pointer items-center gap-2.5 rounded-md px-2.5 py-2 text-foreground aria-selected:bg-accent aria-selected:text-accent-foreground"
              >
                <Code2 className="size-4" aria-hidden="true" />
                <span>Switch to Code Lens (Alt+3)</span>
              </Command.Item>
            </Command.Group>

            <Command.Group
              heading="Appearance"
              className="mt-1 px-1 py-1 text-[11px] font-medium text-muted-foreground"
            >
              <Command.Item
                value="toggle theme dark light"
                onSelect={() => {
                  setTheme(resolvedTheme === "dark" ? "light" : "dark");
                  setOpen(false);
                }}
                className="flex cursor-pointer items-center gap-2.5 rounded-md px-2.5 py-2 text-foreground aria-selected:bg-accent aria-selected:text-accent-foreground"
              >
                <SunMoon className="size-4" aria-hidden="true" />
                <span>Toggle Light / Dark Theme</span>
              </Command.Item>
            </Command.Group>
          </Command.List>
        </Command>
      </DialogContent>
    </Dialog>
  );
}
