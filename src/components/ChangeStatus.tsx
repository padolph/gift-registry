import { buttonStyles } from './buttonStyles';
import { ErrorNote } from './ErrorNote';
import { Icon } from './Icon';
import type { ProtectedChange } from './useProtectedChange';

interface ChangeStatusProps {
  change: ProtectedChange;
}

/** Shows what went wrong with a change, and the button to confirm who you are when that's needed. */
export function ChangeStatus({ change: { busy, failure, mustConfirm, confirm } }: ChangeStatusProps) {
  return (
    <>
      {/* A problem with one field is shown next to it instead. */}
      <ErrorNote>{failure && !failure.field ? failure.error : null}</ErrorNote>
      {mustConfirm && (
        <button type="button" onClick={confirm} disabled={busy} className={`${buttonStyles.primary} justify-self-start`}>
          <Icon name="key" /> Confirm it’s you
        </button>
      )}
    </>
  );
}
