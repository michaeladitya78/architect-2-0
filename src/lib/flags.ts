import { z } from "zod";

export const AppModeSchema = z.enum(["showcase", "full"]);
export type AppMode = z.infer<typeof AppModeSchema>;

export const FeatureStatusSchema = z.enum(["live", "simulated", "roadmap"]);
export type FeatureStatus = z.infer<typeof FeatureStatusSchema>;

export type FeatureKey =
  | "build"
  | "preview"
  | "agents"
  | "github"
  | "deploy"
  | "lab"
  | "models";

export type FeatureMap = Record<FeatureKey, FeatureStatus>;

export function getAppMode(...args: [rawMode?: string | undefined]): AppMode {
  const rawMode =
    args.length === 0 ? process.env.NEXT_PUBLIC_APP_MODE : args[0];
  return rawMode?.trim().toLowerCase() === "full" ? "full" : "showcase";
}

export function getFeatures(mode: AppMode): FeatureMap {
  if (mode === "full") {
    return {
      build: "live",
      preview: "live",
      agents: "live",
      github: "live",
      deploy: "live",
      lab: "live",
      models: "live",
    };
  }

  return {
    build: "simulated",
    preview: "simulated",
    agents: "simulated",
    github: "roadmap",
    deploy: "roadmap",
    lab: "simulated",
    models: "live",
  };
}

export const APP_MODE: AppMode = getAppMode();
export const isShowcase: boolean = APP_MODE === "showcase";
export const FEATURES: FeatureMap = getFeatures(APP_MODE);

export const SHOWCASE_USER = {
  id: "showcase-aditya",
  name: "Aditya Raj",
  email: "aditya.raj@architect.showcase",
  provider: "demo" as const,
  githubConnected: false,
};
