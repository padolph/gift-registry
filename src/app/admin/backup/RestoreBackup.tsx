'use client';

import { useEffect, useRef, useState } from 'react';
import { buttonStyles } from '@/components/buttonStyles';
import { ChangeStatus } from '@/components/ChangeStatus';
import { TextField } from '@/components/TextField';
import { useProtectedChange } from '@/components/useProtectedChange';
import type { BackupSummary, ServerCopy } from '@/lib/backup';
import { goToSignIn, requestCheck, requestRestore, type RestoreSource } from './backupClient';
import { formatMoment, LocalTime } from './LocalTime';

interface RestoreBackupProps {
  copies: ServerCopy[];
}

interface Checked {
  source: RestoreSource;
  summary: BackupSummary;
}

const count = (n: number, one: string, many: string) => `${n} ${n === 1 ? one : many}`;

/** Restoring always takes two steps: see what's in the backup, then replace everything. */
export function RestoreBackup({ copies }: RestoreBackupProps) {
  const change = useProtectedChange();
  const [checked, setChecked] = useState<Checked | null>(null);
  const [file, setFile] = useState<File | null>(null);
  const [fileMissing, setFileMissing] = useState(false);
  const [passphrase, setPassphrase] = useState('');

  const check = (source: RestoreSource) =>
    change.run({
      change: () => requestCheck(source),
      onSuccess: ({ summary }) => setChecked({ source, summary }),
    });

  if (checked) {
    return (
      <ConfirmRestore
        {...checked}
        change={change}
        onConfirm={() => change.run({ change: () => requestRestore(checked.source), onSuccess: goToSignIn })}
        onCancel={() => setChecked(null)}
      />
    );
  }

  return (
    <div className="grid gap-4">
      <form
        noValidate
        className="grid gap-4"
        onSubmit={(event) => {
          event.preventDefault();
          setFileMissing(!file);
          if (file) void check({ kind: 'file', file, passphrase });
        }}
      >
        <TextField
          label="Backup file"
          type="file"
          error={fileMissing ? 'Choose a backup file.' : undefined}
          onChange={(event) => {
            setFile(event.target.files?.[0] ?? null);
            setFileMissing(false);
          }}
        />
        <TextField
          label="Passphrase for this file"
          type="password"
          autoComplete="off"
          value={passphrase}
          onChange={(event) => setPassphrase(event.target.value)}
        />
        <button type="submit" disabled={change.busy} className={`${buttonStyles.secondary} w-full sm:w-fit`}>
          Check this file
        </button>
      </form>
      <ChangeStatus change={change} />
      <h3 className="pt-4 text-lg font-bold">Copies on the server</h3>
      <p className="text-muted">
        The server makes one every night and keeps two weeks of them. It also makes one before each restore.
      </p>
      {copies.length > 0 && (
        <ul className="divide-line border-line divide-y border-y">
          {copies.map(({ name, kind, madeAt }) => (
            <li key={name} className="flex min-h-16 items-center justify-between gap-4 py-2">
              <span>
                <span className="block font-semibold">
                  <LocalTime iso={madeAt} />
                </span>
                <span className="text-muted text-sm">{kind === 'nightly' ? 'Nightly copy' : 'Made before a restore'}</span>
              </span>
              <button
                type="button"
                aria-label={`Restore the copy from ${formatMoment(madeAt, 'UTC')} UTC`}
                disabled={change.busy}
                className={buttonStyles.quiet}
                onClick={() => check({ kind: 'copy', name })}
              >
                Restore
              </button>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}

interface ConfirmRestoreProps extends Checked {
  change: ReturnType<typeof useProtectedChange>;
  onConfirm: () => void;
  onCancel: () => void;
}

function ConfirmRestore({ summary, change, onConfirm, onCancel }: ConfirmRestoreProps) {
  const heading = useRef<HTMLHeadingElement>(null);
  useEffect(() => heading.current?.focus(), []);

  return (
    <div className="bg-surface grid gap-3 rounded-2xl p-5">
      <h3 ref={heading} tabIndex={-1} className="text-lg font-bold outline-none">
        Replace everything with this backup?
      </h3>
      <p>
        It was made on <LocalTime iso={summary.madeAt} /> and has {count(summary.people, 'person', 'people')} and{' '}
        {count(summary.events, 'event', 'events')}.
      </p>
      <p>
        Everything added or changed since then goes away, including gifts marked as bought. Everyone is signed out,
        and people and passkeys go back to how they were. The server keeps a copy of today’s data first.
      </p>
      {!summary.youCanSignIn && (
        <p className="text-danger font-medium">
          You don’t have a passkey in this backup. To get back in, you’d need someone with access to the server to
          create a new link for an admin.
        </p>
      )}
      <ChangeStatus change={change} />
      <div className="flex flex-wrap gap-2">
        <button type="button" disabled={change.busy} className={buttonStyles.danger} onClick={onConfirm}>
          Replace everything
        </button>
        <button type="button" disabled={change.busy} className={buttonStyles.secondary} onClick={onCancel}>
          Cancel
        </button>
      </div>
    </div>
  );
}
