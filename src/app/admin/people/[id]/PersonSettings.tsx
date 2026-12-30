'use client';

import { useState } from 'react';
import { buttonStyles } from '@/components/buttonStyles';
import { ChangeStatus } from '@/components/ChangeStatus';
import { TextField } from '@/components/TextField';
import { useProtectedChange } from '@/components/useProtectedChange';
import type { Person, PersonName } from '@/lib/admin';
import { createLinkAction, renamePersonAction, setActiveAction, setAdminAction, setPartnerAction } from '../../actions';
import { InviteLinkCard } from '../InviteLinkCard';
import { PartnerField, readPartner } from '../PartnerField';

interface PersonSettingsProps {
  person: Person;
  /** Who they could share spending with, including any current partner. */
  partners: PersonName[];
  isViewer: boolean;
}

export function PersonSettings({ person, partners, isViewer }: PersonSettingsProps) {
  return (
    <div className="grid gap-8">
      <NameForm person={person} />
      {person.status !== 'off' && partners.length > 0 && <SharingForm person={person} partners={partners} />}
      {isViewer ? (
        <p className="text-muted">
          This is you. To change your own role or turn off your account, ask another admin. Your passkeys are on the
          Account page.
        </p>
      ) : (
        <>
          {person.status !== 'off' && <LinkSection person={person} />}
          <AccessSection person={person} />
        </>
      )}
    </div>
  );
}

interface SectionProps {
  person: Person;
}

function NameForm({ person }: SectionProps) {
  const change = useProtectedChange();
  const [saved, setSaved] = useState(false);

  function submit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const name = String(new FormData(event.currentTarget).get('name'));
    setSaved(false);
    void change.run({ change: () => renamePersonAction(person.id, name), onSuccess: () => setSaved(true) });
  }

  return (
    <form noValidate onSubmit={submit} className="grid gap-3">
      <TextField
        label="Name"
        name="name"
        maxLength={60}
        autoComplete="off"
        defaultValue={person.name}
        error={change.failure?.field === 'name' ? change.failure.error : undefined}
      />
      <ChangeStatus change={change} />
      {!change.mustConfirm && (
        <button type="submit" disabled={change.busy} className={`${buttonStyles.secondary} justify-self-start`}>
          Save name
        </button>
      )}
      <p role="status" className="empty:hidden">
        {saved && 'Saved.'}
      </p>
    </form>
  );
}

function SharingForm({ person, partners }: SectionProps & { partners: PersonName[] }) {
  const change = useProtectedChange();
  const [saved, setSaved] = useState(false);

  function submit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const partnerId = readPartner(new FormData(event.currentTarget));
    setSaved(false);
    void change.run({ change: () => setPartnerAction(person.id, partnerId), onSuccess: () => setSaved(true) });
  }

  return (
    <form noValidate onSubmit={submit} className="grid grid-cols-1 gap-3">
      <PartnerField
        options={partners}
        current={person.partner}
        error={change.failure?.field === 'partnerId' ? change.failure.error : undefined}
      />
      <ChangeStatus change={change} />
      {!change.mustConfirm && (
        <button type="submit" disabled={change.busy} className={`${buttonStyles.secondary} justify-self-start`}>
          Save sharing
        </button>
      )}
      <p role="status" className="empty:hidden">
        {saved && 'Saved.'}
      </p>
    </form>
  );
}

function LinkSection({ person }: SectionProps) {
  const change = useProtectedChange();
  const [asking, setAsking] = useState(false);
  const [link, setLink] = useState<string | null>(null);
  const joined = person.status === 'joined';

  function create() {
    void change.run({
      change: () => createLinkAction(person.id),
      onSuccess: (result) => {
        setAsking(false);
        setLink(result.link);
      },
    });
  }

  if (link) return <InviteLinkCard name={person.name} link={link} />;
  return (
    <section aria-labelledby="link" className="grid gap-3">
      <h2 id="link" className="text-2xl font-bold tracking-tight">
        Sign-in link
      </h2>
      <p className="text-muted">
        {joined && `${person.name} has joined. If they lose their device, create a new link so they can get back in.`}
        {person.status === 'invited' && `${person.name} has a link but hasn’t used it. A new link replaces it.`}
        {person.status === 'needs-link' && `${person.name} can’t sign in until you send them a new link.`}
      </p>
      {asking && (
        <p>
          <strong>{person.name} will be signed out everywhere right away,</strong> and their passkeys will stop working.
        </p>
      )}
      <ChangeStatus change={change} />
      {!change.mustConfirm && (
        <div className="flex flex-wrap gap-2">
          <button
            type="button"
            onClick={() => (joined && !asking ? setAsking(true) : create())}
            disabled={change.busy}
            className={asking ? buttonStyles.danger : buttonStyles.primary}
          >
            {asking ? 'Sign out and create link' : 'Create a new link'}
          </button>
          {asking && (
            <button type="button" onClick={() => setAsking(false)} disabled={change.busy} className={buttonStyles.quiet}>
              Cancel
            </button>
          )}
        </div>
      )}
    </section>
  );
}

function AccessSection({ person }: SectionProps) {
  const change = useProtectedChange();
  const [asking, setAsking] = useState(false);
  const off = person.status === 'off';

  function setActive(active: boolean) {
    void change.run({ change: () => setActiveAction(person.id, active), onSuccess: () => setAsking(false) });
  }

  return (
    <section aria-labelledby="access" className="grid gap-3">
      <h2 id="access" className="text-2xl font-bold tracking-tight">
        Access
      </h2>
      <p className="text-muted">
        {off
          ? `${person.name}’s account is off. They can’t sign in, and their lists are hidden.`
          : person.isAdmin
            ? `${person.name} is an admin and can manage people and events.`
            : `${person.name} can see everyone’s lists and keep their own.`}
      </p>
      {asking && (
        <p>
          <strong>{person.name} will be signed out right away,</strong> and their lists will be hidden. Gifts they
          bought stay marked as bought. You can turn the account back on later.
        </p>
      )}
      <ChangeStatus change={change} />
      {!change.mustConfirm && (
        <div className="flex flex-wrap gap-2">
          {off && (
            <button type="button" onClick={() => setActive(true)} disabled={change.busy} className={buttonStyles.primary}>
              Turn account on
            </button>
          )}
          {!off && !asking && (
            <>
              <button
                type="button"
                onClick={() => change.run({ change: () => setAdminAction(person.id, !person.isAdmin), onSuccess: () => {} })}
                disabled={change.busy}
                className={buttonStyles.secondary}
              >
                {person.isAdmin ? 'Remove as admin' : 'Make an admin'}
              </button>
              <button type="button" onClick={() => setAsking(true)} disabled={change.busy} className={buttonStyles.danger}>
                Turn account off
              </button>
            </>
          )}
          {asking && (
            <>
              <button type="button" onClick={() => setActive(false)} disabled={change.busy} className={buttonStyles.danger}>
                Turn off {person.name}’s account
              </button>
              <button type="button" onClick={() => setAsking(false)} disabled={change.busy} className={buttonStyles.quiet}>
                Cancel
              </button>
            </>
          )}
        </div>
      )}
    </section>
  );
}
