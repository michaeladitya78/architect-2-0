"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import {
  AlertTriangle,
  Bug,
  Crosshair,
  ExternalLink,
  Laptop,
  RefreshCw,
  Smartphone,
  Tablet,
  Terminal,
  Wrench,
  X,
} from "lucide-react";
import { toast } from "sonner";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { EmptyState, SimulatedBadge } from "@/components/common/state-view";
import {
  injectPreviewBridge,
  type PreviewBridgeEvent,
} from "@/lib/preview/bridge";
import { cn } from "@/lib/utils";
import type { Lens } from "@/types/lens";

type DeviceMode = "desktop" | "tablet" | "phone";

export interface PreviewConsoleItem {
  id: string;
  type: "error" | "console_error";
  message: string;
  stack?: string;
  timestamp: string;
}

export function PreviewPanel({
  projectName,
  htmlContent,
  lens,
  onGoToPlan,
  onOpenInEditor,
  onSendInspectPrompt,
  onFixError,
}: {
  projectName: string;
  htmlContent: string | undefined;
  lens: Lens;
  onGoToPlan: () => void;
  onOpenInEditor?: (componentName: string) => void;
  onSendInspectPrompt: (componentName: string, promptText: string) => Promise<void>;
  onFixError: (errorMessage: string) => Promise<void>;
}) {
  const [device, setDevice] = useState<DeviceMode>("desktop");
  const [refreshKey, setRefreshKey] = useState(0);
  const [inspectMode, setInspectMode] = useState(false);
  const [consoleOpen, setConsoleOpen] = useState(false);
  const [consoleItems, setConsoleItems] = useState<PreviewConsoleItem[]>([]);
  const [selectedComponent, setSelectedComponent] = useState<{
    name: string;
    snippet: string;
  } | null>(null);
  const [inspectPrompt, setInspectPrompt] = useState("");
  const iframeRef = useRef<HTMLIFrameElement | null>(null);

  const bridgedHtml = useMemo(
    () => (htmlContent ? injectPreviewBridge(htmlContent) : ""),
    [htmlContent]
  );

  useEffect(() => {
    const onMessage = (event: MessageEvent) => {
      // Strict origin & source window check (sandbox without allow-same-origin emits origin === "null")
      const isExpectedSource =
        iframeRef.current?.contentWindow !== undefined &&
        event.source === iframeRef.current?.contentWindow;
      const isAllowedOrigin =
        event.origin === "null" || event.origin === window.location.origin;

      if (!isExpectedSource || !isAllowedOrigin) return;
      const payload = event.data as Partial<PreviewBridgeEvent> | undefined;
      if (!payload || payload.source !== "architect-preview-bridge") return;

      if (payload.type === "error" || payload.type === "console_error") {
        const nextItem: PreviewConsoleItem = {
          id: `err-${crypto.randomUUID().slice(0, 8)}`,
          type: payload.type,
          message: payload.message ?? "Preview runtime error",
          stack: payload.stack,
          timestamp: new Date().toLocaleTimeString(),
        };
        setConsoleItems((prev) => [nextItem, ...prev].slice(0, 20));
        setConsoleOpen(true);
      } else if (payload.type === "inspect_select" && payload.componentName) {
        setSelectedComponent({
          name: payload.componentName,
          snippet: payload.snippet ?? "",
        });
      }
    };

    window.addEventListener("message", onMessage);
    return () => window.removeEventListener("message", onMessage);
  }, []);

  useEffect(() => {
    iframeRef.current?.contentWindow?.postMessage(
      {
        source: "architect-preview-host",
        type: "set_inspect",
        enabled: inspectMode,
      },
      "*"
    );
  }, [inspectMode, refreshKey, bridgedHtml]);

  const handleOpenNewTab = () => {
    if (!bridgedHtml) return;
    const blob = new Blob([bridgedHtml], { type: "text/html" });
    const url = URL.createObjectURL(blob);
    window.open(url, "_blank", "noopener,noreferrer");
  };

  const handleInjectError = () => {
    iframeRef.current?.contentWindow?.postMessage(
      {
        source: "architect-preview-host",
        type: "trigger_test_error",
      },
      "*"
    );
  };

  const handleSendInspect = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedComponent || !inspectPrompt.trim()) return;
    await onSendInspectPrompt(selectedComponent.name, inspectPrompt.trim());
    setInspectPrompt("");
    setSelectedComponent(null);
    setInspectMode(false);
    toast.success(`Sent change request for ${selectedComponent.name}`);
  };

  if (!htmlContent) {
    return (
      <EmptyState
        title="No preview built yet"
        description="Review your Plan tab and click Build it to generate a runnable preview."
        action={
          <Button type="button" size="sm" onClick={onGoToPlan}>
            Go to Plan
          </Button>
        }
      />
    );
  }

  return (
    <div className="space-y-3">
      {/* Preview Toolbar */}
      <div className="flex flex-wrap items-center justify-between gap-2 rounded-lg border bg-secondary/40 px-2.5 py-1.5">
        <div className="flex items-center gap-1">
          <Button
            type="button"
            size="icon-xs"
            variant={device === "desktop" ? "secondary" : "ghost"}
            aria-label="Desktop preview"
            onClick={() => setDevice("desktop")}
          >
            <Laptop className="size-3.5" aria-hidden="true" />
          </Button>
          <Button
            type="button"
            size="icon-xs"
            variant={device === "tablet" ? "secondary" : "ghost"}
            aria-label="Tablet preview"
            onClick={() => setDevice("tablet")}
          >
            <Tablet className="size-3.5" aria-hidden="true" />
          </Button>
          <Button
            type="button"
            size="icon-xs"
            variant={device === "phone" ? "secondary" : "ghost"}
            aria-label="Phone preview"
            onClick={() => setDevice("phone")}
          >
            <Smartphone className="size-3.5" aria-hidden="true" />
          </Button>
          <Button
            type="button"
            size="icon-xs"
            variant="ghost"
            aria-label="Refresh preview"
            onClick={() => setRefreshKey((k) => k + 1)}
          >
            <RefreshCw className="size-3.5" aria-hidden="true" />
          </Button>
        </div>

        <div className="flex flex-wrap items-center gap-1.5">
          <Button
            type="button"
            size="xs"
            variant={inspectMode ? "default" : "outline"}
            aria-pressed={inspectMode}
            onClick={() => {
              setInspectMode((v) => !v);
              setSelectedComponent(null);
            }}
            className="gap-1"
          >
            <Crosshair className="size-3.5" aria-hidden="true" />
            <span>Inspect</span>
          </Button>

          <Button
            type="button"
            size="xs"
            variant={consoleOpen ? "secondary" : "outline"}
            onClick={() => setConsoleOpen((v) => !v)}
            className="gap-1"
          >
            <Terminal className="size-3.5" aria-hidden="true" />
            <span>Console</span>
            {consoleItems.length > 0 ? (
              <Badge variant="destructive" className="px-1 py-0 text-[10px]">
                {consoleItems.length}
              </Badge>
            ) : null}
          </Button>

          <Button
            type="button"
            size="xs"
            variant="outline"
            onClick={handleInjectError}
            className="gap-1"
          >
            <Bug className="size-3.5 text-warn" aria-hidden="true" />
            <span>Inject error</span>
          </Button>

          <Button
            type="button"
            size="icon-xs"
            variant="ghost"
            aria-label="Open preview in new tab"
            onClick={handleOpenNewTab}
          >
            <ExternalLink className="size-3.5" aria-hidden="true" />
          </Button>
        </div>
      </div>

      {/* Inspect Hint / Prompt Box */}
      {inspectMode && !selectedComponent ? (
        <div className="flex items-center justify-between rounded-lg border border-primary/30 bg-accent/50 px-3 py-2 text-xs">
          <span>
            Inspect mode active — hover and click any component inside the
            preview to target a change.
          </span>
          <SimulatedBadge label="Click-to-Edit" />
        </div>
      ) : null}

      {selectedComponent ? (
        <form
          onSubmit={(e) => void handleSendInspect(e)}
          className="workshop-card space-y-2.5 border-primary/40 bg-accent/30 p-3"
        >
          <div className="flex items-center justify-between gap-2">
            <div className="flex items-center gap-2 text-xs">
              <Badge variant="default" className="font-mono text-[10px]">
                {selectedComponent.name}
              </Badge>
              <span className="font-medium text-foreground">
                What should change here?
              </span>
            </div>
            <div className="flex items-center gap-1">
              {lens === "code" && onOpenInEditor ? (
                <Button
                  type="button"
                  size="xs"
                  variant="outline"
                  onClick={() => onOpenInEditor(selectedComponent.name)}
                >
                  Open in editor
                </Button>
              ) : null}
              <Button
                type="button"
                size="icon-xs"
                variant="ghost"
                aria-label="Close inspect prompt"
                onClick={() => setSelectedComponent(null)}
              >
                <X className="size-3.5" aria-hidden="true" />
              </Button>
            </div>
          </div>

          <div className="flex gap-2">
            <Input
              aria-label="Inspect change prompt"
              value={inspectPrompt}
              onChange={(e) => setInspectPrompt(e.target.value)}
              placeholder={`Describe how to change ${selectedComponent.name}...`}
              className="h-8 text-xs"
              autoFocus
            />
            <Button type="submit" size="sm">
              Send
            </Button>
          </div>
        </form>
      ) : null}

      {/* Sandboxed Preview Frame (allow-scripts ONLY, no allow-same-origin) */}
      <div className="flex justify-center rounded-xl border bg-secondary/30 p-3">
        <iframe
          key={refreshKey}
          ref={iframeRef}
          title={`${projectName} preview`}
          sandbox="allow-scripts"
          srcDoc={bridgedHtml}
          onLoad={() => {
            iframeRef.current?.contentWindow?.postMessage(
              {
                source: "architect-preview-host",
                type: "set_inspect",
                enabled: inspectMode,
              },
              "*"
            );
          }}
          className={cn(
            "h-[400px] rounded-lg border bg-white transition-all",
            device === "desktop"
              ? "w-full"
              : device === "tablet"
                ? "w-[768px] max-w-full"
                : "w-[390px] max-w-full"
          )}
        />
      </div>

      {/* Console Drawer */}
      {consoleOpen ? (
        <div
          aria-label="Preview console"
          className="rounded-xl border bg-card p-3 space-y-2"
        >
          <div className="flex items-center justify-between">
            <span className="text-xs font-semibold">
              Preview Console ({consoleItems.length})
            </span>
            {consoleItems.length > 0 ? (
              <Button
                type="button"
                size="xs"
                variant="ghost"
                onClick={() => setConsoleItems([])}
              >
                Clear
              </Button>
            ) : null}
          </div>

          {consoleItems.length === 0 ? (
            <p className="text-xs text-muted-foreground">
              No runtime errors captured from preview bridge.
            </p>
          ) : (
            <div className="max-h-44 space-y-2 overflow-y-auto">
              {consoleItems.map((item) => (
                <div
                  key={item.id}
                  role="alert"
                  className="flex flex-wrap items-center justify-between gap-2 rounded-lg border border-destructive/30 bg-destructive/10 px-3 py-2 text-xs"
                >
                  <div className="flex items-start gap-2 min-w-0 flex-1">
                    <AlertTriangle
                      className="mt-0.5 size-3.5 shrink-0 text-destructive"
                      aria-hidden="true"
                    />
                    <div className="min-w-0">
                      <p className="font-mono text-[11px] text-foreground break-words">
                        {item.message}
                      </p>
                      <p className="text-[10px] text-muted-foreground">
                        {item.timestamp}
                      </p>
                    </div>
                  </div>
                  <Button
                    type="button"
                    size="xs"
                    variant="outline"
                    onClick={() => void onFixError(item.message)}
                    className="gap-1 shrink-0"
                  >
                    <Wrench className="size-3" aria-hidden="true" />
                    <span>Fix it</span>
                  </Button>
                </div>
              ))}
            </div>
          )}
        </div>
      ) : null}
    </div>
  );
}
