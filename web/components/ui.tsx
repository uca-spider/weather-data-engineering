import { AlertTriangle, RefreshCw } from "lucide-react";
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
  eyebrow,
  title,
  description,
  children,
}: {
  eyebrow?: string;
  title: string;
  description?: string;
  children?: ReactNode;
}) {
  return (
    <div className="mb-7 flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
      <div>
        {eyebrow ? <p className="label-caps mb-1.5">{eyebrow}</p> : null}
        <h1 className="font-display text-2xl font-bold tracking-tight sm:text-3xl">
          {title}
        </h1>
        {description ? (
          <p className="mt-1.5 max-w-2xl text-sm text-muted-foreground">{description}</p>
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
    <div className="card card-pad flex flex-col items-start gap-3 border-danger/30 bg-danger/5">
      <div className="flex items-center gap-2 text-danger">
        <AlertTriangle className="h-5 w-5" />
        <h2 className="font-display text-base font-semibold">{title}</h2>
      </div>
      <p className="text-sm text-muted-foreground">
        {message ?? "The weather API did not respond. Check the Cloud Run service and try again."}
      </p>
      <p className="inline-flex items-center gap-1.5 text-xs text-muted-foreground">
        <RefreshCw className="h-3.5 w-3.5" />
        Data is cached for 5 minutes; reload the page to retry.
      </p>
    </div>
  );
}

export function Skeleton({ className }: { className?: string }) {
  return <div className={cn("animate-pulse rounded-lg bg-muted", className)} />;
}
