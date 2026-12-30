import type { Metadata } from 'next';
import { AppShell } from '@/components/AppShell';
import { SignOutButton } from '@/components/SignOutButton';
import { listPasskeys, requireViewer } from '@/lib/auth';
import { navFor } from '@/lib/navigation';
import { registry } from '@/lib/registry';
import { OtherDevices } from './OtherDevices';
import { PasskeyManager } from './PasskeyManager';

export const metadata: Metadata = { title: 'Account – Gift Registry' };

const dateFormat = new Intl.DateTimeFormat('en-US', { dateStyle: 'long' });

export default async function AccountPage() {
  const viewer = await requireViewer();
  const [passkeys, partner] = await Promise.all([listPasskeys(viewer), registry.getPartner(viewer.id)]);
  return (
    <AppShell nav={navFor(viewer)} current="/account">
      <div className="mx-auto max-w-3xl px-5 sm:px-8">
        <h1 className="pt-4 text-4xl font-bold tracking-tight">{viewer.name}</h1>

        <section aria-labelledby="passkeys" className="mt-8">
          <h2 id="passkeys" className="text-2xl font-bold tracking-tight">
            Passkeys
          </h2>
          {passkeys.length === 1 && (
            <p className="bg-surface mt-3 rounded-2xl p-4">
              <strong>Add a second passkey.</strong> If you lose this device, you can still get in with another one.
            </p>
          )}
          <PasskeyManager
            passkeys={passkeys.map(({ id, name, addedOn }) => ({
              id,
              name,
              detail: addedOn ? `Added ${dateFormat.format(addedOn)}` : 'Passkey',
            }))}
          />
          <p className="text-muted mt-4">
            Your phone may already share this passkey with your other Apple or Google devices. For a different kind of
            device, open this site there, sign in by scanning the code with your phone, then add a passkey on this page.
          </p>
        </section>

        {partner && (
          <section aria-labelledby="sharing" className="mt-10">
            <h2 id="sharing" className="text-2xl font-bold tracking-tight">
              Shared spending
            </h2>
            <p className="text-muted mt-3 wrap-anywhere">
              You share spending with {partner}. You each see what the other bought for everyone else, and one total for
              both of you. Gifts for each other always stay secret. An admin can change this.
            </p>
          </section>
        )}

        <section aria-labelledby="devices" className="mt-10 grid gap-4">
          <h2 id="devices" className="text-2xl font-bold tracking-tight">
            Signed-in devices
          </h2>
          <p className="text-muted">You stay signed in on each device for 30 days.</p>
          <OtherDevices />
          <SignOutButton />
        </section>
      </div>
    </AppShell>
  );
}
