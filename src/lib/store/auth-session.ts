"use client";

import { create } from "zustand";
import { persist } from "zustand/middleware";

export interface AuthSessionUser {
  id: string;
  name: string;
  email: string;
  provider: "demo" | "google" | "github" | "email";
  githubConnected: boolean;
}

interface AuthSessionState {
  user: AuthSessionUser | null;
  signInDemo: () => void;
  signInSimulated: (
    provider: "google" | "github" | "email",
    email?: string
  ) => void;
  signOut: () => void;
}

export const useAuthSessionStore = create<AuthSessionState>()(
  persist(
    (set) => ({
      user: null,
      signInDemo: () =>
        set({
          user: {
            id: "demo-builder",
            name: "Demo Builder",
            email: "local@architect.demo",
            provider: "demo",
            githubConnected: false,
          },
        }),
      signInSimulated: (provider, email) =>
        set({
          user: {
            id: `sim-${provider}`,
            name:
              provider === "github"
                ? "GitHub Builder"
                : provider === "google"
                  ? "Google Builder"
                  : (email?.split("@")[0] ?? "Builder"),
            email: email ?? `${provider}-user@architect.demo`,
            provider,
            githubConnected: provider === "github",
          },
        }),
      signOut: () => set({ user: null }),
    }),
    { name: "architect-auth-session" }
  )
);
