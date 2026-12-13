import { LocalModelsSection } from "@/components/models/local-models-section";
import { VaultKeysSection } from "@/components/models/vault-keys-section";
import { LimitsRouterSection } from "@/components/models/limits-router-section";
import { MockStoryRunner } from "@/components/models/mock-story-runner";
import { Separator } from "@/components/ui/separator";

export default function ModelsPage() {
  return (
    <div className="mx-auto max-w-6xl space-y-8">
      <div className="space-y-1">
        <h1 className="text-2xl font-semibold tracking-tight">
          Model Hub &amp; Encrypted Vault
        </h1>
        <p className="text-sm text-muted-foreground">
          Switch seamlessly across Demo AI, local Ollama/WebGPU models, and
          browser-encrypted BYOK providers without changing your project.
        </p>
      </div>

      <MockStoryRunner />
      <Separator />
      <LocalModelsSection />
      <Separator />
      <VaultKeysSection />
      <Separator />
      <LimitsRouterSection />
    </div>
  );
}
