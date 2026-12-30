'use client';

import { useState } from 'react';
import { buttonStyles } from '@/components/buttonStyles';
import { ChangeStatus } from '@/components/ChangeStatus';
import { TextField } from '@/components/TextField';
import { useProtectedChange } from '@/components/useProtectedChange';
import { passphraseSchema } from '@/lib/passphrase';
import { requestBackup, saveFile } from './backupClient';

export function DownloadBackup() {
  const change = useProtectedChange();
  const [passphrase, setPassphrase] = useState('');
  const [again, setAgain] = useState('');
  const [errors, setErrors] = useState<{ passphrase?: string; again?: string }>({});
  const [saved, setSaved] = useState(false);

  function submit(event: React.FormEvent) {
    event.preventDefault();
    setSaved(false);
    const parsed = passphraseSchema.safeParse(passphrase);
    if (!parsed.success) {
      setErrors({ passphrase: parsed.error.issues[0]?.message });
      return;
    }
    if (passphrase !== again) {
      setErrors({ again: 'These don’t match.' });
      return;
    }
    setErrors({});
    void change.run({
      change: () => requestBackup(passphrase),
      onSuccess: ({ file }) => {
        // The Swedish date format happens to be YYYY-MM-DD.
        saveFile(file, `gift-registry-${new Date().toLocaleDateString('sv-SE')}.backup`);
        setPassphrase('');
        setAgain('');
        setSaved(true);
      },
    });
  }

  return (
    <form noValidate onSubmit={submit} className="grid gap-4">
      <TextField
        label="Passphrase"
        type="password"
        autoComplete="new-password"
        value={passphrase}
        error={errors.passphrase ?? (change.failure?.field === 'passphrase' ? change.failure.error : undefined)}
        onChange={(event) => setPassphrase(event.target.value)}
      />
      <TextField
        label="Passphrase again"
        type="password"
        autoComplete="new-password"
        value={again}
        error={errors.again}
        onChange={(event) => setAgain(event.target.value)}
      />
      <ChangeStatus change={change} />
      <button type="submit" disabled={change.busy} className={`${buttonStyles.primary} w-full sm:w-fit`}>
        Download backup
      </button>
      <p role="status" className="font-medium empty:hidden">
        {saved && 'Backup saved. Keep the passphrase somewhere safe, such as a password manager.'}
      </p>
    </form>
  );
}
