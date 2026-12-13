"use client";

import { useCallback, useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import {
  ArrowLeft,
  ArrowRight,
  CheckCircle2,
  Code2,
  Copy,
  KeyRound,
  Loader2,
  Lock,
  Network,
  RefreshCw,
  Server,
  Sparkles,
} from "lucide-react";
import { toast } from "sonner";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { ensureSeededDemoData, getDb } from "@/lib/db";
import { ollamaAdapter } from "@/lib/models/adapters/ollama";
import { useWorkspaceUIStore } from "@/lib/store/workspace-ui";
import { encryptSecret } from "@/lib/vault/crypto";
import { useVaultSessionStore } from "@/lib/vault/store";
import { cn } from "@/lib/utils";
import type { Lens } from "@/types/lens";
import type { VaultProviderId } from "@/types/models";

const WORK_STYLE_CARDS: Array<{
  lens: Lens;
  title: string;
  subtitle: string;
  detail: string;
  icon: typeof Sparkles;
}> = [
  {
    lens: "simple",
    title: "Just describe it",
    subtitle: "Simple Lens",
    detail:
      "Plain-language prompts, friendly plan cards, and live preview without seeing code or terminals.",
    icon: Sparkles,
  },
  {
    lens: "studio",
    title: "Describe and tweak",
    subtitle: "Studio Lens",
    detail:
      "Inspect and edit the multi-agent workflow graph, console output, and framework snippets.",
    icon: Network,
  },
  {
    lens: "code",
    title: "I want the code",
    subtitle: "Code Lens",
    detail:
      "Full Monaco editor, file tree, diffs, GitHub sync, terminal, and token bucket telemetry.",
    icon: Code2,
  },
];

const PROVIDER_LINKS: Array<{
  id: VaultProviderId;
  name: string;
  url: string;
  hint: string;
}> = [
  {
    id: "gemini",
    name: "Google Gemini",
    url: "https://aistudio.google.com/apikey",
    hint: "Free tier available via AI Studio",
  },
  {
    id: "openrouter",
    name: "OpenRouter",
    url: "https://openrouter.ai/keys",
    hint: "Free community models + multi-provider routing",
  },
  {
    id: "openai",
    name: "OpenAI",
    url: "https://platform.openai.com/api-keys",
    hint: "GPT models",
  },
  {
    id: "anthropic",
    name: "Anthropic",
    url: "https://console.anthropic.com/settings/keys",
    hint: "Claude models",
  },
];

export default function OnboardingPage() {
  const router = useRouter();
  const lens = useWorkspaceUIStore((s) => s.lens);
  const setLens = useWorkspaceUIStore((s) => s.setLens);
  const setActiveModel = useWorkspaceUIStore((s) => s.setActiveModel);
  const setUnlocked = useVaultSessionStore((s) => s.setUnlocked);
  const setDecryptedKey = useVaultSessionStore((s) => s.setDecryptedKey);

  const [step, setStep] = useState<1 | 2 | 3>(1);
  const [ollamaProbing, setOllamaProbing] = useState(false);
  const [ollamaModels, setOllamaModels] = useState<string[]>([]);
  const [ollamaStatus, setOllamaStatus] = useState<string>(
    "Click Check Ollama to scan http://localhost:11434"
  );
  const [selectedAiLabel, setSelectedAiLabel] = useState("Demo AI (Built-in Mock)");

  const [selectedProvider, setSelectedProvider] =
    useState<VaultProviderId>("gemini");
  const [apiKeyInput, setApiKeyInput] = useState("");
  const [passphrase, setPassphrase] = useState("");
  const [savingKey, setSavingKey] = useState(false);

  const probeOllama = useCallback(async () => {
    setOllamaProbing(true);
    const result = await ollamaAdapter.testConnection({});
    setOllamaProbing(false);
    setOllamaModels(result.models);
    setOllamaStatus(result.detail);
    if (result.ok && result.models.length > 0) {
      const firstModel = result.models[0];
      if (firstModel) {
        setSelectedAiLabel(`Local · Ollama (${firstModel})`);
        setActiveModel("ollama", firstModel);
      }
      toast.success(`Detected ${result.models.length} Ollama model(s)`);
    }
  }, [setActiveModel]);

  useEffect(() => {
    void ensureSeededDemoData();
    if (step !== 2) return;
    let cancelled = false;
    void ollamaAdapter.testConnection({}).then((result) => {
      if (cancelled) return;
      setOllamaModels(result.models);
      setOllamaStatus(result.detail);
      if (result.ok && result.models.length > 0) {
        const firstModel = result.models[0];
        if (firstModel) {
          setSelectedAiLabel(`Local · Ollama (${firstModel})`);
          setActiveModel("ollama", firstModel);
        }
      }
    });
    return () => {
      cancelled = true;
    };
  }, [setActiveModel, step]);

  const handleSaveVaultKey = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!apiKeyInput.trim() || !passphrase.trim()) {
      toast.error("Enter both an API key and a vault passphrase.", {
        description:
          "Your passphrase encrypts the key locally in IndexedDB and is never sent to a server.",
      });
      return;
    }
    setSavingKey(true);
    try {
      const encrypted = await encryptSecret(apiKeyInput.trim(), passphrase);
      const db = getDb();
      const now = new Date().toISOString();
      await db.vaultSecrets.put({
        id: `vault-${selectedProvider}`,
        provider: selectedProvider,
        label:
          PROVIDER_LINKS.find((p) => p.id === selectedProvider)?.name ??
          selectedProvider,
        encryptedBase64: encrypted.encryptedBase64,
        ivBase64: encrypted.ivBase64,
        saltBase64: encrypted.saltBase64,
        keyHint: encrypted.keyHint,
        createdAt: now,
        updatedAt: now,
      });

      setUnlocked(passphrase);
      setDecryptedKey(selectedProvider, apiKeyInput.trim());

      const mappedProvider =
        selectedProvider === "openrouter" || selectedProvider === "openai"
          ? "openai-compat"
          : selectedProvider;
      const defaultModel =
        selectedProvider === "gemini"
          ? "gemini-2.5-flash"
          : selectedProvider === "anthropic"
            ? "claude-sonnet-4-5"
            : "gpt-4.1-mini";
      setActiveModel(mappedProvider, defaultModel);
      setSelectedAiLabel(`${selectedProvider} · ${defaultModel}`);
      setApiKeyInput("");
      toast.success("Encrypted API key saved to browser vault.");
      setStep(3);
    } catch (error) {
      toast.error(
        error instanceof Error ? error.message : "Failed to encrypt key."
      );
    } finally {
      setSavingKey(false);
    }
  };

  const handleFinish = async () => {
    try {
      const db = getDb();
      const currentPrefs = await db.preferences.get("default");
      const activeModel = useWorkspaceUIStore.getState();
      await db.preferences.put({
        id: "default",
        defaultLens: lens,
        onboardingCompleted: true,
        seededDemoProjects: currentPrefs?.seededDemoProjects ?? false,
        activeProvider: activeModel.activeProvider,
        activeModelId: activeModel.activeModelId,
        updatedAt: new Date().toISOString(),
      });
      if (currentPrefs) {
        toast.success("Workspace preferences saved.");
      }
    } catch {
      // Safe fallback in environments without IndexedDB
    }
    router.push("/home");
  };

  return (
    <div className="mx-auto max-w-4xl space-y-6 py-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <p className="text-xs font-semibold uppercase tracking-wider text-primary">
            Step {step} of 3
          </p>
          <h1 className="text-2xl font-semibold tracking-tight">
            {step === 1
              ? "How do you want to work?"
              : step === 2
                ? "Choose your AI"
                : "Ready to build"}
          </h1>
        </div>

        <Button
          type="button"
          variant="ghost"
          size="sm"
          onClick={() => router.push("/home")}
        >
          Skip setup
        </Button>
      </div>

      {/* Step Indicator */}
      <div className="grid grid-cols-3 gap-2" aria-label="Onboarding progress">
        {[1, 2, 3].map((num) => (
          <div
            key={num}
            className={cn(
              "h-1.5 rounded-full transition-colors",
              step >= num ? "bg-primary" : "bg-border"
            )}
          />
        ))}
      </div>

      {step === 1 ? (
        <div className="space-y-6">
          <div className="grid gap-4 md:grid-cols-3">
            {WORK_STYLE_CARDS.map((card) => {
              const Icon = card.icon;
              const selected = lens === card.lens;
              return (
                <button
                  key={card.lens}
                  type="button"
                  onClick={() => setLens(card.lens)}
                  className={cn(
                    "workshop-card motion-control flex flex-col items-start gap-3 p-5 text-left outline-none focus-visible:ring-2 focus-visible:ring-ring",
                    selected
                      ? "border-primary bg-accent/50"
                      : "hover:border-primary/50"
                  )}
                >
                  <div className="flex w-full items-center justify-between">
                    <span className="flex size-9 items-center justify-center rounded-lg bg-primary/10 text-primary">
                      <Icon className="size-5" aria-hidden="true" />
                    </span>
                    <Badge variant={selected ? "default" : "outline"}>
                      {card.subtitle}
                    </Badge>
                  </div>
                  <div className="space-y-1">
                    <h2 className="text-base font-semibold text-foreground">
                      {card.title}
                    </h2>
                    <p className="text-xs leading-relaxed text-muted-foreground">
                      {card.detail}
                    </p>
                  </div>
                </button>
              );
            })}
          </div>

          <div className="flex justify-end">
            <Button type="button" onClick={() => setStep(2)} className="gap-1.5">
              <span>Next: Choose your AI</span>
              <ArrowRight className="size-4" aria-hidden="true" />
            </Button>
          </div>
        </div>
      ) : null}

      {step === 2 ? (
        <div className="space-y-5">
          {/* Local Ollama Detection */}
          <Card className="workshop-card">
            <CardHeader>
              <div className="flex flex-wrap items-center justify-between gap-2">
                <CardTitle className="flex items-center gap-2 text-base">
                  <Server className="size-4 text-primary" aria-hidden="true" />
                  Local Models (Ollama)
                </CardTitle>
                <Button
                  type="button"
                  size="sm"
                  variant="outline"
                  onClick={() => void probeOllama()}
                  disabled={ollamaProbing}
                >
                  {ollamaProbing ? (
                    <Loader2 className="size-3.5 animate-spin" aria-hidden="true" />
                  ) : (
                    <RefreshCw className="size-3.5" aria-hidden="true" />
                  )}
                  <span>{ollamaProbing ? "Checking..." : "Re-scan"}</span>
                </Button>
              </div>
              <CardDescription>{ollamaStatus}</CardDescription>
            </CardHeader>
            <CardContent className="space-y-3">
              {ollamaModels.length > 0 ? (
                <div className="flex flex-wrap gap-2">
                  {ollamaModels.map((modelName) => (
                    <Button
                      key={modelName}
                      type="button"
                      size="sm"
                      variant={
                        selectedAiLabel.includes(modelName)
                          ? "default"
                          : "outline"
                      }
                      onClick={() => {
                        setActiveModel("ollama", modelName);
                        setSelectedAiLabel(`Local · Ollama (${modelName})`);
                        toast.success(`Selected ${modelName}`);
                      }}
                    >
                      {modelName}
                    </Button>
                  ))}
                </div>
              ) : (
                <div className="rounded-lg border bg-secondary/50 p-3.5 text-xs space-y-2">
                  <p className="font-medium text-foreground">
                    Install Ollama, run one command, and allow this site:
                  </p>
                  <div className="flex items-center justify-between gap-2 rounded-md border bg-card px-3 py-2 font-mono text-[11px]">
                    <code>
                      OLLAMA_ORIGINS=* ollama run qwen2.5-coder:7b
                    </code>
                    <Button
                      type="button"
                      size="xs"
                      variant="ghost"
                      aria-label="Copy Ollama command"
                      onClick={() => {
                        void navigator.clipboard?.writeText(
                          "OLLAMA_ORIGINS=* ollama run qwen2.5-coder:7b"
                        );
                        toast.success("Copied Ollama command");
                      }}
                    >
                      <Copy className="size-3.5" aria-hidden="true" />
                    </Button>
                  </div>
                </div>
              )}
            </CardContent>
          </Card>

          {/* Optional Browser-Encrypted API Key Vault */}
          <Card className="workshop-card">
            <CardHeader>
              <CardTitle className="flex items-center gap-2 text-base">
                <KeyRound className="size-4 text-primary" aria-hidden="true" />
                Optional: Add a free or paid API key
              </CardTitle>
              <CardDescription>
                Your keys stay in this browser, locked with a passphrase we
                never see.
              </CardDescription>
            </CardHeader>
            <CardContent className="space-y-4">
              <div className="flex flex-wrap gap-2">
                {PROVIDER_LINKS.map((provider) => (
                  <Button
                    key={provider.id}
                    type="button"
                    size="sm"
                    variant={
                      selectedProvider === provider.id ? "default" : "outline"
                    }
                    onClick={() => setSelectedProvider(provider.id)}
                  >
                    {provider.name}
                  </Button>
                ))}
              </div>

              <div className="flex flex-wrap items-center gap-2 text-xs text-muted-foreground">
                {PROVIDER_LINKS.filter((p) => p.id === selectedProvider).map(
                  (p) => (
                    <span key={p.id}>
                      {p.hint} ·{" "}
                      <a
                        href={p.url}
                        target="_blank"
                        rel="noreferrer"
                        className="text-primary underline"
                      >
                        Get {p.name} key
                      </a>
                    </span>
                  )
                )}
              </div>

              <form onSubmit={handleSaveVaultKey} className="grid gap-3 sm:grid-cols-2">
                <div className="space-y-1">
                  <label
                    htmlFor="onboarding-key"
                    className="text-xs font-medium text-muted-foreground"
                  >
                    API Key
                  </label>
                  <Input
                    id="onboarding-key"
                    type="password"
                    value={apiKeyInput}
                    onChange={(e) => setApiKeyInput(e.target.value)}
                    placeholder="Paste API key..."
                  />
                </div>
                <div className="space-y-1">
                  <label
                    htmlFor="onboarding-passphrase"
                    className="text-xs font-medium text-muted-foreground"
                  >
                    Create Vault Passphrase
                  </label>
                  <Input
                    id="onboarding-passphrase"
                    type="password"
                    value={passphrase}
                    onChange={(e) => setPassphrase(e.target.value)}
                    placeholder="Local passphrase to encrypt key"
                  />
                </div>
                <div className="sm:col-span-2 flex flex-wrap items-center justify-between gap-2 pt-1">
                  <span className="inline-flex items-center gap-1.5 text-xs text-muted-foreground">
                    <Lock className="size-3.5 text-primary" aria-hidden="true" />
                    Encrypted with WebCrypto AES-GCM before saving to IndexedDB.
                  </span>
                  <Button type="submit" size="sm" disabled={savingKey}>
                    {savingKey ? "Encrypting..." : "Encrypt & Save Key"}
                  </Button>
                </div>
              </form>
            </CardContent>
          </Card>

          <div className="flex flex-wrap items-center justify-between gap-3">
            <Button
              type="button"
              variant="ghost"
              onClick={() => setStep(1)}
              className="gap-1.5"
            >
              <ArrowLeft className="size-4" aria-hidden="true" />
              <span>Back</span>
            </Button>

            <div className="flex flex-wrap gap-2">
              <Button
                type="button"
                variant="outline"
                onClick={() => {
                  setActiveModel("mock", "mock-architect-1");
                  setSelectedAiLabel("Demo AI (Built-in Mock)");
                  setStep(3);
                }}
              >
                Use built-in demo AI for now
              </Button>
              <Button type="button" onClick={() => setStep(3)} className="gap-1.5">
                <span>Continue</span>
                <ArrowRight className="size-4" aria-hidden="true" />
              </Button>
            </div>
          </div>
        </div>
      ) : null}

      {step === 3 ? (
        <Card className="workshop-card">
          <CardHeader>
            <CardTitle className="flex items-center gap-2 text-lg">
              <CheckCircle2 className="size-5 text-primary" aria-hidden="true" />
              You&apos;re ready to build
            </CardTitle>
            <CardDescription>
              You can change your lens or AI provider anytime from the top bar.
            </CardDescription>
          </CardHeader>
          <CardContent className="space-y-4">
            <div className="grid gap-3 sm:grid-cols-2">
              <div className="rounded-lg border bg-secondary/40 p-3.5">
                <p className="text-xs text-muted-foreground">Default Lens</p>
                <p className="mt-1 text-sm font-semibold capitalize">{lens}</p>
              </div>
              <div className="rounded-lg border bg-secondary/40 p-3.5">
                <p className="text-xs text-muted-foreground">Active AI</p>
                <p className="mt-1 text-sm font-semibold">{selectedAiLabel}</p>
              </div>
            </div>

            <div className="flex items-center justify-between pt-2">
              <Button
                type="button"
                variant="ghost"
                onClick={() => setStep(2)}
                className="gap-1.5"
              >
                <ArrowLeft className="size-4" aria-hidden="true" />
                <span>Back</span>
              </Button>
              <Button type="button" onClick={() => void handleFinish()} className="gap-1.5">
                <span>Start building</span>
                <ArrowRight className="size-4" aria-hidden="true" />
              </Button>
            </div>
          </CardContent>
        </Card>
      ) : null}
    </div>
  );
}
