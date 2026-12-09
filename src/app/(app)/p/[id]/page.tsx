import { Suspense } from "react";
import { LoadingState } from "@/components/common/state-view";
import { WorkspaceShellPreview } from "@/components/workspace/workspace-shell-preview";

async function WorkspaceContent({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = await params;
  return <WorkspaceShellPreview projectId={id} />;
}

export default function ProjectWorkspacePage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  return (
    <Suspense fallback={<LoadingState title="Loading project workspace" />}>
      <WorkspaceContent params={params} />
    </Suspense>
  );
}
