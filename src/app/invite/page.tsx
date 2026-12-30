import type { Metadata } from 'next';
import { SignOutButton } from '@/components/SignOutButton';
import { WelcomeCard } from '@/components/WelcomeCard';
import { getViewer } from '@/lib/auth';
import { InviteWelcome } from './InviteWelcome';

export const metadata: Metadata = { title: 'Join – Gift Registry' };

export default async function InvitePage() {
  const viewer = await getViewer();
  if (!viewer) return <InviteWelcome />;
  return (
    <WelcomeCard title={`You’re signed in as ${viewer.name}`}>
      <p className="text-muted mt-2 mb-6 text-lg">To use this link for someone else, sign out first.</p>
      <SignOutButton reload />
    </WelcomeCard>
  );
}
