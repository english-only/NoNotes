import Link from "next/link";

export const metadata = { title: "Offline" };

export default function OfflinePage() {
  return (
    <main className="mx-auto flex min-h-dvh w-full max-w-xl flex-col items-center justify-center gap-4 px-6 text-center">
      <p className="text-xs font-medium tracking-caps text-primary uppercase">
        Offline
      </p>
      <h1 className="font-heading text-3xl font-semibold tracking-[-0.03em]">
        This page is not cached.
      </h1>
      <p className="max-w-md text-sm leading-6 text-muted-foreground">
        Your study data is still stored locally and is safe. Return to the
        dashboard to keep reviewing cards that were already downloaded.
      </p>
      <Link
        className="rounded-md bg-primary px-4 py-2 text-sm font-medium text-primary-foreground"
        href="/dashboard"
      >
        Back to dashboard
      </Link>
    </main>
  );
}
