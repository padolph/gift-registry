'use client';

import Link from 'next/link';
import { useState } from 'react';
import { buttonStyles } from '@/components/buttonStyles';
import { ChangeStatus } from '@/components/ChangeStatus';
import { Choice } from '@/components/Choice';
import { TextField } from '@/components/TextField';
import { useProtectedChange } from '@/components/useProtectedChange';
import type { PersonName } from '@/lib/admin';
import { addPersonAction } from '../../actions';
import { InviteLinkCard } from '../InviteLinkCard';
import { PartnerField, readPartner } from '../PartnerField';

interface AddPersonFormProps {
  /** Who the new person could share spending with. */
  partners: PersonName[];
}

export function AddPersonForm({ partners }: AddPersonFormProps) {
  const change = useProtectedChange();
  const [added, setAdded] = useState<{ name: string; link: string } | null>(null);

  function submit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const data = new FormData(event.currentTarget);
    const name = String(data.get('name')).trim();
    void change.run({
      change: () => addPersonAction({ name, isAdmin: data.has('isAdmin'), partnerId: readPartner(data) }),
      onSuccess: ({ link }) => setAdded({ name, link }),
    });
  }

  if (added) {
    return (
      <div className="grid justify-items-start gap-4">
        <InviteLinkCard {...added} />
        <Link href="/admin" className={buttonStyles.secondary}>
          Done
        </Link>
      </div>
    );
  }
  return (
    <form noValidate onSubmit={submit} className="grid gap-4">
      <TextField
        label="Name"
        name="name"
        maxLength={60}
        autoComplete="off"
        autoFocus
        error={change.failure?.field === 'name' ? change.failure.error : undefined}
      />
      <Choice
        type="checkbox"
        name="isAdmin"
        label="Make this person an admin"
        detail="Admins can manage people and events. They can’t see who bought what."
      />
      {partners.length > 0 && (
        <PartnerField
          options={partners}
          error={change.failure?.field === 'partnerId' ? change.failure.error : undefined}
        />
      )}
      <ChangeStatus change={change} />
      {!change.mustConfirm && (
        <button type="submit" disabled={change.busy} className={`${buttonStyles.primary} justify-self-start`}>
          Add and create a link
        </button>
      )}
    </form>
  );
}
