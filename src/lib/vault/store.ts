"use client";

import { create } from "zustand";
import type { VaultProviderId } from "@/types/models";

interface VaultSessionState {
  passphrase: string | null;
  unlockedKeys: Partial<Record<VaultProviderId, string>>;
  setUnlocked: (
    passphrase: string,
    keys?: Partial<Record<VaultProviderId, string>>
  ) => void;
  setDecryptedKey: (provider: VaultProviderId, apiKey: string) => void;
  removeDecryptedKey: (provider: VaultProviderId) => void;
  lockVault: () => void;
}

export const useVaultSessionStore = create<VaultSessionState>()((set) => ({
  passphrase: null,
  unlockedKeys: {},
  setUnlocked: (passphrase, keys) =>
    set((state) => ({
      passphrase,
      unlockedKeys: keys ?? state.unlockedKeys,
    })),
  setDecryptedKey: (provider, apiKey) =>
    set((state) => ({
      unlockedKeys: { ...state.unlockedKeys, [provider]: apiKey },
    })),
  removeDecryptedKey: (provider) =>
    set((state) => {
      const next = { ...state.unlockedKeys };
      delete next[provider];
      return { unlockedKeys: next };
    }),
  lockVault: () => set({ passphrase: null, unlockedKeys: {} }),
}));
