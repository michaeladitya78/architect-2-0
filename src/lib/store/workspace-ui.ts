"use client";

import { create } from "zustand";
import { persist } from "zustand/middleware";
import { LensSchema, type Lens } from "@/types/lens";
import { ModelProviderIdSchema, type ModelProviderId } from "@/types/models";

interface WorkspaceUIState {
  lens: Lens;
  sidebarCollapsed: boolean;
  commandOpen: boolean;
  demoMode: boolean;
  activeProvider: ModelProviderId;
  activeModelId: string;
  sessionTokensUsed: number;
  sessionTokenCap: number;
  lastRunStatus: string;
  setLens: (lens: Lens) => void;
  setActiveModel: (provider: ModelProviderId, modelId: string) => void;
  addSessionTokens: (tokens: number) => void;
  resetSessionTokens: () => void;
  setLastRunStatus: (status: string) => void;
  toggleSidebar: () => void;
  setSidebarCollapsed: (collapsed: boolean) => void;
  setCommandOpen: (open: boolean) => void;
}

export const useWorkspaceUIStore = create<WorkspaceUIState>()(
  persist(
    (set) => ({
      lens: "simple",
      sidebarCollapsed: false,
      commandOpen: false,
      demoMode: true,
      activeProvider: "mock",
      activeModelId: "mock-architect-1",
      sessionTokensUsed: 0,
      sessionTokenCap: 100_000,
      lastRunStatus: "Ready",
      setLens: (lens) => {
        const parsed = LensSchema.safeParse(lens);
        if (parsed.success) {
          set({ lens: parsed.data });
        }
      },
      setActiveModel: (provider, modelId) => {
        const parsed = ModelProviderIdSchema.safeParse(provider);
        if (parsed.success && modelId.trim()) {
          set({ activeProvider: parsed.data, activeModelId: modelId.trim() });
        }
      },
      addSessionTokens: (tokens) =>
        set((state) => ({
          sessionTokensUsed: state.sessionTokensUsed + Math.max(0, Math.round(tokens)),
        })),
      resetSessionTokens: () => set({ sessionTokensUsed: 0 }),
      setLastRunStatus: (status) => set({ lastRunStatus: status }),
      toggleSidebar: () =>
        set((state) => ({ sidebarCollapsed: !state.sidebarCollapsed })),
      setSidebarCollapsed: (collapsed) => set({ sidebarCollapsed: collapsed }),
      setCommandOpen: (open) => set({ commandOpen: open }),
    }),
    {
      name: "architect-ui-preferences",
      partialize: (state) => ({
        lens: state.lens,
        sidebarCollapsed: state.sidebarCollapsed,
        activeProvider: state.activeProvider,
        activeModelId: state.activeModelId,
        sessionTokensUsed: state.sessionTokensUsed,
      }),
    }
  )
);
