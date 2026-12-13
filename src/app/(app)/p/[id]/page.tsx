import { Suspense } from "react";
import { LoadingState } from "@/components/common/state-view";
import { ProjectWorkspace } from "@/components/workspace/project-workspace";

async function WorkspaceContent({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = await params;
  return <ProjectWorkspace projectId={id} />;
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
