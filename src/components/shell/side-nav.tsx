"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import {
  Boxes,
  ChevronLeft,
  ChevronRight,
  Compass,
  FlaskConical,
  FolderKanban,
  Home,
  Settings,
  TerminalSquare,
} from "lucide-react";
import { useWorkspaceUIStore } from "@/lib/store/workspace-ui";
import { cn } from "@/lib/utils";
import { Button } from "@/components/ui/button";

const NAV_ITEMS = [
  { href: "/home", label: "Home", icon: Home },
  { href: "/demo", label: "Guided Demo", icon: Compass },
  { href: "/projects", label: "Projects", icon: FolderKanban },
  { href: "/p/demo-workspace", label: "Workspace", icon: TerminalSquare },
  { href: "/models", label: "Models & Vault", icon: Boxes },
  { href: "/lab", label: "Thesis Lab", icon: FlaskConical },
  { href: "/settings/general", label: "Settings", icon: Settings },
] as const;

export function SideNav() {
  const pathname = usePathname();
  const collapsed = useWorkspaceUIStore((s) => s.sidebarCollapsed);
  const toggleSidebar = useWorkspaceUIStore((s) => s.toggleSidebar);

  return (
    <aside
      aria-label="Primary navigation"
      className={cn(
        "motion-panel hidden md:flex shrink-0 flex-col border-r bg-sidebar text-sidebar-foreground",
        collapsed ? "w-16" : "w-56"
      )}
    >
      <nav className="flex flex-1 flex-col gap-1 p-2.5">
        {NAV_ITEMS.map((item) => {
          const Icon = item.icon;
          const active =
            pathname === item.href ||
            (item.href !== "/home" && pathname.startsWith(item.href.split("/").slice(0, 2).join("/")));

          return (
            <Link
              key={item.href}
              href={item.href}
              aria-current={active ? "page" : undefined}
              className={cn(
                "motion-control flex items-center gap-2.5 rounded-lg px-2.5 py-2 text-sm font-medium outline-none focus-visible:ring-2 focus-visible:ring-ring",
                active
                  ? "bg-accent text-accent-foreground"
                  : "text-muted-foreground hover:bg-sidebar-accent hover:text-sidebar-foreground",
                collapsed && "justify-center px-2"
              )}
              title={collapsed ? item.label : undefined}
            >
              <Icon className="size-4 shrink-0" aria-hidden="true" />
              {!collapsed ? <span className="truncate">{item.label}</span> : null}
            </Link>
          );
        })}
      </nav>

      <div className="border-t p-2.5">
        <Button
          type="button"
          variant="ghost"
          size="sm"
          onClick={toggleSidebar}
          aria-label={collapsed ? "Expand navigation sidebar" : "Collapse navigation sidebar"}
          className={cn(
            "w-full justify-start text-muted-foreground",
            collapsed && "justify-center px-0"
          )}
        >
          {collapsed ? (
            <ChevronRight className="size-4" aria-hidden="true" />
          ) : (
            <>
              <ChevronLeft className="size-4" aria-hidden="true" />
              <span>Collapse</span>
            </>
          )}
        </Button>
      </div>
    </aside>
  );
}
