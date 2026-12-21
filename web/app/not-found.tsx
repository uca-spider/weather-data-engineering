import Link from "next/link";

export default function NotFound() {
  return (
    <div className="card card-pad mx-auto mt-10 max-w-xl space-y-3">
      <p className="label-caps">404</p>
      <h1 className="text-lg font-semibold">Page not found</h1>
      <p className="text-sm text-muted-foreground">
        The page you are looking for does not exist in this dashboard.
      </p>
      <Link href="/" className="btn w-fit">
        Back to overview
      </Link>
    </div>
  );
}
