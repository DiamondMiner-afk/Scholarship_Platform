import Link from "next/link";

export default function NotFound() {
  return (
    <div className="container-page py-20 text-center">
      <h1 className="h1">Page not found</h1>
      <p className="muted mt-2">It may have been removed or renamed.</p>
      <Link href="/scholarships" className="btn-primary mt-6">Browse scholarships</Link>
    </div>
  );
}
