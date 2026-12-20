import Link from "next/link";

export default function NotFound() {
  return (
    <div className="card card-pad mx-auto mt-10 max-w-xl space-y-4 text-center">
      <p className="label-caps">404</p>
      <h1 className="font-display text-xl font-bold">Page not found</h1>
      <p className="text-sm text-muted-foreground">
        The page you are looking for does not exist in this dashboard.
      </p>
      <Link href="/" className="btn mx-auto">
        Back to overview
      </Link>
    </div>
  );
}
