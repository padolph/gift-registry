import type { Metadata } from 'next';
import { redirect } from 'next/navigation';
import { SignInButton } from '@/components/SignInButton';
import { WelcomeCard } from '@/components/WelcomeCard';
import { getViewer } from '@/lib/auth';

export const metadata: Metadata = { title: 'Sign in – Gift Registry' };

export default async function SignInPage() {
  if (await getViewer()) redirect('/');
  return (
    <WelcomeCard title="Gift Registry">
      <p className="text-muted mt-2 text-lg">Lists for the people you love. No spoilers.</p>
      <SignInButton />
      <p className="text-muted mt-4">New here, or lost your phone? Ask your family’s admin for a link.</p>
    </WelcomeCard>
  );
}
