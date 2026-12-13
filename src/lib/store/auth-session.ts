"use client";

import { create } from "zustand";
import { persist } from "zustand/middleware";
import { isSupabaseConfigured } from "@/lib/auth/supabase";
import { isShowcase, SHOWCASE_USER } from "@/lib/flags";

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

const initialUser: AuthSessionUser | null =
  isShowcase && !isSupabaseConfigured() ? SHOWCASE_USER : null;

export const useAuthSessionStore = create<AuthSessionState>()(
  persist(
    (set) => ({
      user: initialUser,
      signInDemo: () => set({ user: SHOWCASE_USER }),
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
