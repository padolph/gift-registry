'use client';

import { useRouter } from 'next/navigation';
import { useState } from 'react';
import { buttonStyles } from '@/components/buttonStyles';
import { ChangeStatus } from '@/components/ChangeStatus';
import { Choice } from '@/components/Choice';
import { TextField } from '@/components/TextField';
import { useProtectedChange } from '@/components/useProtectedChange';
import { WrappingPaper } from '@/components/WrappingPaper';
import type { EventSettings } from '@/lib/admin';
import { WRAP_NAMES, WRAPS, type Wrap } from '@/lib/wraps';
import { saveEventAction, setArchivedAction } from '../actions';

interface EventFormProps {
  /** Leave out to add a new event. */
  event?: EventSettings;
  /** Everyone who could have a list. */
  people: { id: string; name: string }[];
}

export function EventForm({ event, people }: EventFormProps) {
  const router = useRouter();
  const change = useProtectedChange();
  const [everyone, setEveryone] = useState(!event || event.listOwnerIds === 'everyone');
  const chosen = event && event.listOwnerIds !== 'everyone' ? event.listOwnerIds : [];
  const errorFor = (field: string) => (change.failure?.field === field ? change.failure.error : undefined);

  function submit(submitted: React.FormEvent<HTMLFormElement>) {
    submitted.preventDefault();
    const data = new FormData(submitted.currentTarget);
    void change.run({
      change: () =>
        saveEventAction(event?.id ?? null, {
          name: String(data.get('name')),
          date: String(data.get('date')),
          wrap: data.get('wrap') as Wrap,
          listOwnerIds: everyone ? 'everyone' : data.getAll('listOwnerIds').map(String),
        }),
      onSuccess: () => router.push('/admin'),
    });
  }

  if (event?.archived) {
    return (
      <div className="grid gap-4">
        <p className="text-lg">This event is archived. People can still look at it, but nothing in it can change.</p>
        <ChangeStatus change={change} />
        <button
          type="button"
          disabled={change.busy}
          onClick={() => change.run({ change: () => setArchivedAction(event.id, false), onSuccess: () => router.refresh() })}
          className={`${buttonStyles.primary} justify-self-start`}
        >
          Reopen event
        </button>
      </div>
    );
  }

  return (
    <form noValidate onSubmit={submit} className="grid gap-6">
      <TextField
        label="Name"
        name="name"
        maxLength={80}
        autoComplete="off"
        autoFocus={!event}
        defaultValue={event?.name}
        error={errorFor('name')}
      />
      <TextField label="Date" name="date" type="date" defaultValue={event?.date} error={errorFor('date')} />

      <fieldset>
        <legend className="mb-2 font-semibold">Wrapping paper</legend>
        <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
          {WRAPS.map((wrap) => (
            <label
              key={wrap}
              data-wrap={wrap}
              className="border-line has-checked:border-accent has-focus-visible:outline-accent cursor-pointer overflow-hidden rounded-xl border-2 has-focus-visible:outline-3 has-focus-visible:outline-offset-2"
            >
              <span className="relative block h-16">
                <WrappingPaper wrap={wrap} ribbon={false} />
              </span>
              <span className="flex min-h-11 items-center gap-2 px-3">
                <input
                  type="radio"
                  name="wrap"
                  value={wrap}
                  defaultChecked={wrap === (event?.wrap ?? 'confetti')}
                  className="accent-accent size-4 outline-none"
                />
                {/* The key is one of the four names above. */}
                {/* eslint-disable-next-line security/detect-object-injection */}
                {WRAP_NAMES[wrap]}
              </span>
            </label>
          ))}
        </div>
      </fieldset>

      <fieldset aria-describedby="owners-error">
        <legend className="mb-1 font-semibold">Who has a gift list?</legend>
        <Choice
          type="radio"
          name="who"
          label="Everyone"
          detail="Including people you add later. Good for a holiday."
          checked={everyone}
          onChange={() => setEveryone(true)}
        />
        <Choice
          type="radio"
          name="who"
          label="Only certain people"
          detail="Everyone else can still see the event and buy gifts. Good for a birthday."
          checked={!everyone}
          onChange={() => setEveryone(false)}
        />
        {!everyone && (
          <div className="border-line mt-1 ml-2 border-l-2 pl-5">
            {people.map(({ id, name }) => (
              <Choice
                key={id}
                type="checkbox"
                name="listOwnerIds"
                value={id}
                label={name}
                defaultChecked={chosen.includes(id)}
              />
            ))}
          </div>
        )}
        <p id="owners-error" role="alert" className="text-danger mt-1 text-sm font-medium empty:hidden">
          {errorFor('listOwnerIds')}
        </p>
      </fieldset>

      <ChangeStatus change={change} />
      <div className="flex flex-wrap gap-2">
        <button type="submit" disabled={change.busy} className={buttonStyles.primary}>
          {event ? 'Save changes' : 'Add event'}
        </button>
        {event && (
          <button
            type="button"
            disabled={change.busy}
            onClick={() => change.run({ change: () => setArchivedAction(event.id, true), onSuccess: () => router.push('/admin') })}
            className={`${buttonStyles.secondary} sm:ml-auto`}
          >
            Archive event
          </button>
        )}
      </div>
    </form>
  );
}
