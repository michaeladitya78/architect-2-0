import { Suspense } from "react";
import Link from "next/link";
import { Compass } from "lucide-react";
import { LiveAppViewer } from "@/components/deploy/live-app-viewer";
import { LoadingState } from "@/components/common/state-view";

async function LiveReleaseContent({
  params,
}: {
  params: Promise<{ slug: string }>;
}) {
  const { slug } = await params;
  return <LiveAppViewer slug={slug} />;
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
