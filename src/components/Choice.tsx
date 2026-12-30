import type { ComponentProps } from 'react';

interface ChoiceProps extends Omit<ComponentProps<'input'>, 'className' | 'type'> {
  type: 'checkbox' | 'radio';
  label: string;
  detail?: string;
}

/** A checkbox or radio button whose whole row can be tapped. */
export function Choice({ label, detail, ...input }: ChoiceProps) {
  return (
    <label className="flex min-h-11 cursor-pointer items-start gap-3 py-2.5">
      <input {...input} className="accent-accent mt-0.5 size-5 shrink-0" />
      <span>
        {label}
        {detail && <span className="text-muted block text-sm">{detail}</span>}
      </span>
    </label>
  );
}
