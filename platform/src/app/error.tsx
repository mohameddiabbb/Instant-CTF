"use client";

export default function ErrorPage({ reset }: { error: Error & { digest?: string }; reset: () => void }) {
  // The error message is never shown: it may contain internal details.
  return (
    <div className="mx-auto max-w-md pt-16 text-center">
      <h1 className="text-xl font-semibold">Something went wrong</h1>
      <p className="mt-2 text-sm text-muted">Please try again. If it keeps happening, tell your instructor.</p>
      <button className="btn mt-6" onClick={() => reset()}>Try again</button>
    </div>
  );
}
