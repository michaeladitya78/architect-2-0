import { RoadmapCard } from "@/components/common/roadmap-card";

export default function SettingsSecretsPage() {
  return (
    <div className="mx-auto max-w-4xl space-y-4">
      <div>
        <h1 className="text-2xl font-semibold tracking-tight">
          Secrets &amp; Environment Variables
        </h1>
        <p className="text-sm text-muted-foreground">
          Project-level encrypted variables for sandboxed apps and deployments.
        </p>
      </div>
      <RoadmapCard
        feature="Encrypted Environment Secrets"
        promise="Per-project environment secret injection (client-encrypted, never stored plaintext on server) is planned; LLM API keys already work in Models & Vault."
      />
    </div>
  );
}
