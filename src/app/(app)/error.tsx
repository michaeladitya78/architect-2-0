"use client";

import { ErrorState } from "@/components/common/state-view";

export default function AppError({
  error,
  reset,
}: {
  error: Error & { digest?: string };
  reset: () => void;
}) {
  return (
    <div className="mx-auto max-w-5xl py-10">
      <ErrorState
        title="Unable to load view"
        description={
          error.message ||
          "An unexpected error occurred while rendering this screen."
        }
        onRetry={reset}
      />
    </div>
  );
}
