import { AlertTriangle } from "lucide-react";
import type { ReactNode } from "react";

import { cn } from "@/lib/cn";
import { statusStyle } from "@/lib/weather";

export function StatusPill({
  status,
  className,
}: {
  status: string;
  className?: string;
}) {
  const style = statusStyle(status);
  return (
    <span className={cn("pill", style.pill, className)}>
      <span className={cn("h-1.5 w-1.5 rounded-full", style.dot)} />
      {status.toUpperCase()}
    </span>
  );
}

export function PageIntro({
  title,
  description,
  children,
}: {
  title: string;
  description?: string;
  children?: ReactNode;
}) {
  return (
    <div className="mb-6 flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
      <div>
        <h1 className="text-xl font-semibold tracking-tight sm:text-2xl">{title}</h1>
        {description ? (
          <p className="mt-1 max-w-2xl text-sm text-muted-foreground">{description}</p>
        ) : null}
      </div>
      {children ? <div className="flex shrink-0 items-center gap-2">{children}</div> : null}
    </div>
  );
}

export function ErrorPanel({
  title = "Unable to load data",
  message,
}: {
  title?: string;
  message?: string;
}) {
  return (
    <div className="card card-pad flex flex-col items-start gap-2 border-failed/30 bg-failed/5">
      <div className="flex items-center gap-2 text-failed">
        <AlertTriangle className="h-4 w-4" />
        <h2 className="text-sm font-semibold">{title}</h2>
      </div>
      <p className="text-sm text-muted-foreground">
        {message ?? "The weather API did not respond. Check the Cloud Run service and try again."}
      </p>
      <p className="text-xs text-muted-foreground">
        Data is cached for 5 minutes; reload the page to retry.
      </p>
    </div>
  );
}

export function Skeleton({ className }: { className?: string }) {
  return <div className={cn("animate-pulse rounded-md bg-muted", className)} />;
}
