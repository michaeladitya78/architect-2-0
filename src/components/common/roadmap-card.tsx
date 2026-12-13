import Link from "next/link";
import { ArrowLeft, Sparkles } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { buttonVariants } from "@/components/ui/button";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { cn } from "@/lib/utils";

export interface RoadmapCardProps {
  feature: string;
  promise?: string;
  className?: string;
  showBackHome?: boolean;
}

export function RoadmapCard({
  feature,
  promise = "This capability is planned on the full production roadmap while Showcase mode keeps the core loop offline-safe.",
  className,
  showBackHome = true,
}: RoadmapCardProps) {
  return (
    <Card className={cn("workshop-card max-w-2xl", className)}>
      <CardHeader className="space-y-2">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <span className="flex size-8 items-center justify-center rounded-lg bg-accent text-accent-foreground">
              <Sparkles className="size-4" aria-hidden="true" />
            </span>
            <CardTitle className="text-base font-semibold">{feature}</CardTitle>
          </div>
          <Badge
            variant="outline"
            className="border-info/40 bg-info/10 text-info text-[11px] font-medium"
          >
            Planned
          </Badge>
        </div>
        <CardDescription className="text-sm">{promise}</CardDescription>
      </CardHeader>
      {showBackHome ? (
        <CardContent className="pt-0">
          <Link
            href="/home"
            className={buttonVariants({ variant: "outline", size: "sm" })}
          >
            <ArrowLeft className="size-3.5" aria-hidden="true" />
            <span>Back to Home</span>
          </Link>
        </CardContent>
      ) : null}
    </Card>
  );
}
