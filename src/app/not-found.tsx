import Link from 'next/link';
import { buttonStyles } from '@/components/buttonStyles';

export default function NotFoundPage() {
  return (
    <main className="mx-auto grid min-h-dvh max-w-md place-content-center justify-items-start gap-4 px-5">
      <h1 className="text-4xl font-bold tracking-tight">There’s nothing here</h1>
      <p className="text-muted text-lg">The page may have moved, or it isn’t open to you.</p>
      <Link href="/" className={buttonStyles.primary}>
        Go to events
      </Link>
    </main>
  );
}
