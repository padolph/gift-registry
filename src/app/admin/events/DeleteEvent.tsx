'use client';

import { useRouter } from 'next/navigation';
import { useState } from 'react';
import { buttonStyles } from '@/components/buttonStyles';
import { ChangeStatus } from '@/components/ChangeStatus';
import { useProtectedChange } from '@/components/useProtectedChange';
import { deleteEventAction } from '../actions';

interface DeleteEventProps {
  id: string;
  name: string;
}

/** The warning must never depend on whether anything was bought, because an admin may have a list here too. */
export function DeleteEvent({ id, name }: DeleteEventProps) {
  const router = useRouter();
  const change = useProtectedChange();
  const [asking, setAsking] = useState(false);

  return (
    <section aria-labelledby="delete" className="border-line mt-10 grid grid-cols-1 gap-3 border-t pt-8">
      <h2 id="delete" className="text-2xl font-bold tracking-tight">
        Delete
      </h2>
      <p className={asking ? '' : 'text-muted'}>
        {asking
          ? 'Everyone’s lists for this event, and any record of what people bought or gave, will be deleted for good. You can’t undo this.'
          : 'For an event you don’t need at all, such as a test. Archive an event instead if you want to look back at it.'}
      </p>
      <ChangeStatus change={change} />
      {!change.mustConfirm && (
        <div className="flex flex-wrap gap-2">
          {asking ? (
            <>
              <button
                type="button"
                onClick={() => change.run({ change: () => deleteEventAction(id), onSuccess: () => router.push('/admin') })}
                disabled={change.busy}
                className={`${buttonStyles.danger} max-w-full wrap-anywhere`}
              >
                Delete {name}
              </button>
              <button type="button" onClick={() => setAsking(false)} disabled={change.busy} className={buttonStyles.quiet}>
                Cancel
              </button>
            </>
          ) : (
            <button type="button" onClick={() => setAsking(true)} className={`${buttonStyles.danger} -ml-3`}>
              Delete event
            </button>
          )}
        </div>
      )}
    </section>
  );
}
