import Link from 'next/link';
import { buttonStyles } from '@/components/buttonStyles';
import { GiftTag } from '@/components/GiftTag';
import { Icon } from '@/components/Icon';
import { WrappingPaper } from '@/components/WrappingPaper';
import { requireDesignPreview } from '../requireDesignPreview';

export default function SignInSample() {
  requireDesignPreview();
  return (
    <main data-wrap="confetti" className="relative grid min-h-dvh place-items-end p-5 pb-10 sm:place-items-center">
      <WrappingPaper wrap="confetti" />
      <GiftTag className="w-full max-w-md sm:p-8 sm:pl-14">
        <h1 className="text-4xl font-bold tracking-tight">Gift Registry</h1>
        <p className="text-muted mt-2 text-lg">Lists for the people you love. No spoilers.</p>
        <div className="mt-6 grid gap-2">
          <Link href="/design/events" className={buttonStyles.primary}>
            <Icon name="key" /> Sign in with a passkey
          </Link>
          <Link href="/design/events" className={buttonStyles.quiet}>
            Use a password instead
          </Link>
        </div>
        <p className="text-muted mt-4">New here, or lost your phone? Ask your family’s admin for an invite link.</p>
      </GiftTag>
    </main>
  );
}
