import { SelectField } from '@/components/SelectField';
import type { PersonName } from '@/lib/admin';

interface PartnerFieldProps {
  /** Everyone who could be chosen, including the current partner. */
  options: PersonName[];
  current?: PersonName | null;
  error?: string;
}

export function PartnerField({ options, current, error }: PartnerFieldProps) {
  return (
    <SelectField
      label="Shares spending with"
      name="partnerId"
      detail="Each sees what they’ve spent together on other people. Gifts for each other stay secret."
      defaultValue={current?.id ?? ''}
      error={error}
    >
      <option value="">Nobody</option>
      {options.map(({ id, name }) => (
        <option key={id} value={id}>
          {name}
        </option>
      ))}
    </SelectField>
  );
}

/** Reads the choice from a submitted form. Null means nobody. */
export function readPartner(data: FormData): string | null {
  const value = data.get('partnerId');
  return typeof value === 'string' && value !== '' ? value : null;
}
