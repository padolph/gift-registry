'use client';

import { buttonStyles } from '@/components/buttonStyles';

interface ErrorPageProps {
  reset: () => void;
}

export default function ErrorPage({ reset }: ErrorPageProps) {
  return (
    <main className="mx-auto grid min-h-dvh max-w-md place-content-center gap-4 px-5">
      <h1 className="text-4xl font-bold tracking-tight">Something went wrong</h1>
      <p className="text-muted text-lg">The page couldn’t load. Try again in a moment.</p>
      <button type="button" onClick={reset} className={buttonStyles.primary}>
        Try again
      </button>
    </main>
  );
}
