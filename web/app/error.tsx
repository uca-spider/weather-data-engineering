"use client";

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
    <div className="card card-pad mx-auto mt-10 max-w-xl space-y-3">
      <p className="label-caps text-failed">Error</p>
      <h1 className="text-lg font-semibold">Something went wrong</h1>
      <p className="text-sm text-muted-foreground">
        The dashboard could not render this page. This usually means the weather API is
        unreachable or returned an unexpected response.
      </p>
      <button type="button" onClick={reset} className="btn">
        Try again
      </button>
    </div>
  );
}
