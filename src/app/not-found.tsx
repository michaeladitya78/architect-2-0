import Link from "next/link";
import { Compass } from "lucide-react";
import { buttonVariants } from "@/components/ui/button";

export default function NotFoundPage() {
  return (
    <div className="flex min-h-screen flex-col items-center justify-center bg-background p-6 text-center text-foreground">
      <div className="workshop-card max-w-md space-y-4 p-8">
        <div className="mx-auto flex size-10 items-center justify-center rounded-lg bg-primary text-primary-foreground">
          <Compass className="size-5" aria-hidden="true" />
        </div>
        <div className="space-y-1.5">
          <h1 className="text-xl font-semibold">Page not found</h1>
          <p className="text-sm text-muted-foreground">
            That route doesn&apos;t exist in Architect 2.0 yet. Jump back to
            Home to start or inspect a project.
          </p>
        </div>
        <Link href="/home" className={buttonVariants({ size: "sm" })}>
          Return to Home
        </Link>
      </div>
    </div>
  );
}
