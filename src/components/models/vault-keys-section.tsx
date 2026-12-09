"use client";

import { useCallback, useEffect, useState } from "react";
import {
  KeyRound,
  Loader2,
  Lock,
  Plus,
  Trash2,
  Unlock,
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
import { EmptyState } from "@/components/common/state-view";
import { ensureSeededDemoData, getDb } from "@/lib/db";
import { getModelAdapter } from "@/lib/models/registry";
import { useWorkspaceUIStore } from "@/lib/store/workspace-ui";
import { decryptSecret, encryptSecret } from "@/lib/vault/crypto";
import { useVaultSessionStore } from "@/lib/vault/store";
import type {
  ModelProviderId,
  VaultProviderId,
  VaultSecretRecord,
} from "@/types/models";

const PROVIDERS: Array<{
  id: VaultProviderId;
  name: string;
  adapterId: ModelProviderId;
  defaultModel: string;
  placeholder: string;
}> = [
  {
    id: "openai",
    name: "OpenAI",
    adapterId: "openai-compat",
    defaultModel: "gpt-4.1-mini",
    placeholder: "sk-...",
  },
  {
    id: "anthropic",
    name: "Anthropic",
    adapterId: "anthropic",
    defaultModel: "claude-sonnet-4-5",
    placeholder: "sk-ant-...",
  },
  {
    id: "gemini",
    name: "Google Gemini",
    adapterId: "gemini",
    defaultModel: "gemini-2.5-flash",
    placeholder: "AIza...",
  },
  {
    id: "openrouter",
    name: "OpenRouter / Custom",
    adapterId: "openai-compat",
    defaultModel: "qwen/qwen-2.5-coder-32b-instruct",
    placeholder: "sk-or-...",
  },
];

export function VaultKeysSection() {
  const passphrase = useVaultSessionStore((s) => s.passphrase);
  const unlockedKeys = useVaultSessionStore((s) => s.unlockedKeys);
  const setUnlocked = useVaultSessionStore((s) => s.setUnlocked);
  const setDecryptedKey = useVaultSessionStore((s) => s.setDecryptedKey);
  const removeDecryptedKey = useVaultSessionStore((s) => s.removeDecryptedKey);
  const lockVault = useVaultSessionStore((s) => s.lockVault);
  const setActiveModel = useWorkspaceUIStore((s) => s.setActiveModel);

  const [records, setRecords] = useState<VaultSecretRecord[]>([]);
  const [loading, setLoading] = useState(true);
  const [unlockInput, setUnlockInput] = useState("");
  const [selectedProvider, setSelectedProvider] =
    useState<VaultProviderId>("gemini");
  const [apiKeyInput, setApiKeyInput] = useState("");
  const [baseUrlInput, setBaseUrlInput] = useState("");
  const [testingId, setTestingId] = useState<string | null>(null);

  const fetchRecords = useCallback(async () => {
    await ensureSeededDemoData();
    return getDb().vaultSecrets.toArray();
  }, []);

  const loadRecords = useCallback(async () => {
    setLoading(true);
    try {
      setRecords(await fetchRecords());
    } catch {
      toast.error("Failed to read encrypted vault from IndexedDB.");
    } finally {
      setLoading(false);
    }
  }, [fetchRecords]);

  useEffect(() => {
    let cancelled = false;
    void fetchRecords()
      .then((rows) => {
        if (!cancelled) setRecords(rows);
      })
      .catch(() => {
        if (!cancelled) {
          toast.error("Failed to read encrypted vault from IndexedDB.");
        }
      })
      .finally(() => {
        if (!cancelled) setLoading(false);
      });
    return () => {
      cancelled = true;
    };
  }, [fetchRecords]);

  const handleUnlock = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!unlockInput.trim()) {
      toast.error("Enter a vault passphrase first.");
      return;
    }
    const decryptedMap: Partial<Record<VaultProviderId, string>> = {};
    try {
      for (const rec of records) {
        const plain = await decryptSecret(rec, unlockInput.trim());
        decryptedMap[rec.provider] = plain;
      }
      setUnlocked(unlockInput.trim(), decryptedMap);
      setUnlockInput("");
      toast.success(
        records.length > 0
          ? `Vault unlocked (${records.length} key${records.length === 1 ? "" : "s"} ready).`
          : "Vault unlocked. You can now add encrypted API keys."
      );
    } catch (error) {
      toast.error(
        error instanceof Error ? error.message : "Wrong vault passphrase."
      );
    }
  };

  const handleAddKey = async (e: React.FormEvent) => {
    e.preventDefault();
    const activePass = passphrase ?? unlockInput.trim();
    if (!activePass) {
      toast.error("Unlock or enter a passphrase above first.", {
        description:
          "Keys are encrypted client-side with AES-GCM before storing.",
      });
      return;
    }
    if (!apiKeyInput.trim()) {
      toast.error("Paste an API key to save.");
      return;
    }

    try {
      const encrypted = await encryptSecret(apiKeyInput.trim(), activePass);
      const now = new Date().toISOString();
      const providerMeta = PROVIDERS.find((p) => p.id === selectedProvider);
      const record: VaultSecretRecord = {
        id: `vault-${selectedProvider}`,
        provider: selectedProvider,
        label: providerMeta?.name ?? selectedProvider,
        baseUrl: baseUrlInput.trim() || undefined,
        encryptedBase64: encrypted.encryptedBase64,
        ivBase64: encrypted.ivBase64,
        saltBase64: encrypted.saltBase64,
        keyHint: encrypted.keyHint,
        createdAt: now,
        updatedAt: now,
      };
      await getDb().vaultSecrets.put(record);
      setUnlocked(activePass);
      setDecryptedKey(selectedProvider, apiKeyInput.trim());
      setApiKeyInput("");
      setBaseUrlInput("");
      await loadRecords();
      toast.success(`${record.label} key encrypted & saved in browser.`);
    } catch (error) {
      toast.error(
        error instanceof Error ? error.message : "Could not save encrypted key."
      );
    }
  };

  const handleRemove = async (rec: VaultSecretRecord) => {
    await getDb().vaultSecrets.delete(rec.id);
    removeDecryptedKey(rec.provider);
    await loadRecords();
    toast.success(`Removed ${rec.label} key.`);
  };

  const handleTestKey = async (rec: VaultSecretRecord) => {
    const plain = unlockedKeys[rec.provider];
    if (!plain) {
      toast.error("Unlock the vault first to test this key.");
      return;
    }
    const meta = PROVIDERS.find((p) => p.id === rec.provider);
    if (!meta) return;

    setTestingId(rec.id);
    const adapter = getModelAdapter(meta.adapterId);
    const baseUrl =
      rec.baseUrl ??
      (rec.provider === "openrouter"
        ? "https://openrouter.ai/api/v1"
        : undefined);
    const res = await adapter.testConnection({ apiKey: plain, baseUrl });
    setTestingId(null);

    await getDb().routerLogs.put({
      id: `log-${crypto.randomUUID().slice(0, 8)}`,
      timestamp: new Date().toISOString(),
      provider: meta.adapterId,
      modelId: meta.defaultModel,
      status: res.ok ? "ok" : "error",
      latencyMs: res.latencyMs,
      tokensUsed: 0,
      message: `${rec.label} key check: ${res.detail}`,
    });

    if (res.ok) {
      setActiveModel(meta.adapterId, res.models[0] ?? meta.defaultModel);
      toast.success(`${rec.label} verified (${res.latencyMs}ms)`);
    } else {
      toast.error(`${rec.label} check failed`, { description: res.detail });
    }
  };

  return (
    <section aria-labelledby="vault-keys-heading" className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 id="vault-keys-heading" className="text-lg font-semibold">
            Encrypted API Key Vault
          </h2>
          <p className="text-xs text-muted-foreground">
            Encrypted in your browser with AES-GCM. Keys never leave your device
            to Architect servers.
          </p>
        </div>

        <Badge variant={passphrase ? "default" : "outline"} className="gap-1">
          {passphrase ? (
            <>
              <Unlock className="size-3" aria-hidden="true" />
              Vault Unlocked
            </>
          ) : (
            <>
              <Lock className="size-3" aria-hidden="true" />
              Vault Locked
            </>
          )}
        </Badge>
      </div>

      {/* Unlock / Lock Bar */}
      <Card className="workshop-card">
        <CardContent className="flex flex-wrap items-center justify-between gap-3 p-4">
          {passphrase ? (
            <>
              <p className="text-xs text-muted-foreground">
                Vault is unlocked in memory for this tab session. Lock anytime
                to clear decrypted keys from RAM.
              </p>
              <Button
                type="button"
                size="sm"
                variant="outline"
                onClick={() => {
                  lockVault();
                  toast.info("Vault locked — decrypted keys cleared from memory.");
                }}
              >
                <Lock className="size-3.5" aria-hidden="true" />
                <span>Lock Vault</span>
              </Button>
            </>
          ) : (
            <form
              onSubmit={(e) => void handleUnlock(e)}
              className="flex w-full flex-wrap items-center gap-2"
            >
              <Input
                type="password"
                aria-label="Vault passphrase"
                value={unlockInput}
                onChange={(e) => setUnlockInput(e.target.value)}
                placeholder={
                  records.length > 0
                    ? "Enter passphrase to unlock saved keys..."
                    : "Create a passphrase to initialize your local key vault..."
                }
                className="flex-1 min-w-56"
              />
              <Button type="submit" size="sm">
                <Unlock className="size-3.5" aria-hidden="true" />
                <span>{records.length > 0 ? "Unlock Vault" : "Create & Unlock"}</span>
              </Button>
            </form>
          )}
        </CardContent>
      </Card>

      {/* Add Key Form */}
      <Card className="workshop-card">
        <CardHeader className="pb-3">
          <CardTitle className="flex items-center gap-2 text-sm">
            <Plus className="size-4 text-primary" aria-hidden="true" />
            Add or Update Provider Key
          </CardTitle>
          <CardDescription className="text-xs">
            Direct browser-to-provider calls only.
          </CardDescription>
        </CardHeader>
        <CardContent>
          <form onSubmit={(e) => void handleAddKey(e)} className="space-y-3">
            <div className="flex flex-wrap gap-2">
              {PROVIDERS.map((p) => (
                <Button
                  key={p.id}
                  type="button"
                  size="xs"
                  variant={selectedProvider === p.id ? "default" : "outline"}
                  onClick={() => setSelectedProvider(p.id)}
                >
                  {p.name}
                </Button>
              ))}
            </div>

            <div className="grid gap-2 sm:grid-cols-3">
              <Input
                type="password"
                aria-label="Provider API key"
                value={apiKeyInput}
                onChange={(e) => setApiKeyInput(e.target.value)}
                placeholder={
                  PROVIDERS.find((p) => p.id === selectedProvider)?.placeholder
                }
              />
              <Input
                type="url"
                aria-label="Optional custom base URL"
                value={baseUrlInput}
                onChange={(e) => setBaseUrlInput(e.target.value)}
                placeholder="Optional base URL (for OpenRouter/vLLM)"
              />
              <Button type="submit" size="sm">
                <KeyRound className="size-3.5" aria-hidden="true" />
                <span>Encrypt &amp; Save</span>
              </Button>
            </div>
          </form>
        </CardContent>
      </Card>

      {/* Saved Keys List */}
      {loading ? (
        <div className="workshop-card p-6 text-xs text-muted-foreground">
          Loading encrypted vault entries...
        </div>
      ) : records.length === 0 ? (
        <EmptyState
          icon={<KeyRound className="size-5" aria-hidden="true" />}
          title="No API keys stored yet"
          description="Add a provider key above when you want to use cloud models. Built-in Demo AI and local Ollama work without any keys."
        />
      ) : (
        <div className="grid gap-3 md:grid-cols-2">
          {records.map((rec) => {
            const isUnlocked = Boolean(unlockedKeys[rec.provider]);
            return (
              <Card key={rec.id} className="workshop-card">
                <CardContent className="flex items-center justify-between gap-3 p-4">
                  <div className="min-w-0 space-y-1">
                    <div className="flex items-center gap-2">
                      <span className="text-sm font-semibold">{rec.label}</span>
                      <Badge variant={isUnlocked ? "default" : "outline"}>
                        {isUnlocked ? "Unlocked" : "Encrypted"}
                      </Badge>
                    </div>
                    <p className="font-mono text-xs text-muted-foreground">
                      {rec.keyHint}
                    </p>
                  </div>

                  <div className="flex items-center gap-1.5">
                    <Button
                      type="button"
                      size="xs"
                      variant="outline"
                      disabled={testingId === rec.id}
                      onClick={() => void handleTestKey(rec)}
                    >
                      {testingId === rec.id ? (
                        <Loader2
                          className="size-3 animate-spin"
                          aria-hidden="true"
                        />
                      ) : (
                        "Test"
                      )}
                    </Button>
                    <Button
                      type="button"
                      size="icon-xs"
                      variant="ghost"
                      aria-label={`Remove ${rec.label} key`}
                      onClick={() => void handleRemove(rec)}
                    >
                      <Trash2
                        className="size-3.5 text-destructive"
                        aria-hidden="true"
                      />
                    </Button>
                  </div>
                </CardContent>
              </Card>
            );
          })}
        </div>
      )}
    </section>
  );
}
