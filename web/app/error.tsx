"use client";

import { AlertTriangle } from "lucide-react";
import { useEffect } from "react";

export default function Error({
  error,
  reset,
}: {
  error: Error & { digest?: string };
  reset: () => void;
}) {
  useEffect(() => {
    console.error(error);
  }, [error]);

  return (
    <div className="card card-pad mx-auto mt-10 max-w-xl space-y-4 text-center">
      <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-full bg-danger/10 text-danger">
        <AlertTriangle className="h-6 w-6" />
      </div>
      <h1 className="font-display text-xl font-bold">Something went wrong</h1>
      <p className="text-sm text-muted-foreground">
        The dashboard could not render this page. This usually means the weather API is
        unreachable or returned an unexpected response.
      </p>
      <button type="button" onClick={reset} className="btn mx-auto">
        Try again
      </button>
    </div>
  );
}
