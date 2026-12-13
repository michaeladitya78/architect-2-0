"use client";

import { Suspense, type ReactNode } from "react";
import { TopBar } from "@/components/shell/top-bar";
import { SideNav } from "@/components/shell/side-nav";
import { StatusBar } from "@/components/shell/status-bar";
import { CommandPalette } from "@/components/shell/command-palette";

export function AppShell({ children }: { children: ReactNode }) {
  return (
    <div className="flex min-h-screen flex-col overflow-x-hidden bg-background text-foreground">
      <TopBar />
      <div className="flex flex-1 min-h-0">
        <Suspense
          fallback={
            <aside
              aria-hidden="true"
              className="hidden md:block w-56 shrink-0 border-r bg-sidebar"
            />
          }
        >
          <SideNav />
        </Suspense>
        <main className="flex-1 min-w-0 p-4 md:p-6">{children}</main>
      </div>
      <StatusBar />
      <CommandPalette />
    </div>
  );
}
