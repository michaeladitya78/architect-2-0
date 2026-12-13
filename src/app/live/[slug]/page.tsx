import { Suspense } from "react";
import Link from "next/link";
import { Compass } from "lucide-react";
import { RoadmapCard } from "@/components/common/roadmap-card";
import { LoadingState, SimulatedBadge } from "@/components/common/state-view";

async function LiveReleaseContent({
  params,
}: {
  params: Promise<{ slug: string }>;
}) {
  const { slug } = await params;

  return (
    <div className="mx-auto max-w-3xl space-y-6 py-8">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="space-y-1">
          <div className="flex items-center gap-2">
            <h1 className="text-2xl font-semibold tracking-tight">
              Live App: <span className="font-mono text-lg">{slug}</span>
            </h1>
            <SimulatedBadge label="Showcase Hosting" />
          </div>
          <p className="text-sm text-muted-foreground">
            Public release endpoint for published Architect 2.0 applications.
          </p>
        </div>
      </div>

      <RoadmapCard
        feature={`Published Host Route (/live/${slug})`}
        promise="One-click simulated hosting and live released iframe playback for published apps will light up once builds are wired."
      />
    </div>
  );
}

export default function LiveSlugPage({
  params,
}: {
  params: Promise<{ slug: string }>;
}) {
  return (
    <div className="flex min-h-screen flex-col bg-background text-foreground">
      <header className="flex h-14 items-center justify-between border-b bg-card px-6">
        <Link
          href="/home"
          className="flex items-center gap-2 text-sm font-semibold"
        >
          <span className="flex size-7 items-center justify-center rounded-lg bg-primary text-primary-foreground">
            <Compass className="size-4" aria-hidden="true" />
          </span>
          <span>Architect 2.0</span>
        </Link>
        <span className="text-xs text-muted-foreground">
          Made with Architect 2.0
        </span>
      </header>

      <main className="flex-1 px-4">
        <Suspense fallback={<LoadingState title="Loading live deployment" />}>
          <LiveReleaseContent params={params} />
        </Suspense>
      </main>
    </div>
  );
}
