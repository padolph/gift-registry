import { useId, type ComponentProps } from 'react';
import { Icon } from './Icon';

interface SelectFieldProps extends Omit<ComponentProps<'select'>, 'id' | 'className'> {
  label: string;
  detail: string;
  error?: string;
}

export function SelectField({ label, detail, error, children, ...select }: SelectFieldProps) {
  const id = useId();
  return (
    <div className="grid grid-cols-1 gap-1.5">
      <label htmlFor={id} className="font-semibold">
        {label}
      </label>
      {/* Safari ignores the height of its own style of select, so this draws the arrow instead. */}
      <div className="relative">
        <select
          {...select}
          id={id}
          aria-invalid={error ? true : undefined}
          aria-describedby={error ? `${id}-detail ${id}-error` : `${id}-detail`}
          className="bg-background aria-[invalid=true]:border-danger min-h-11 w-full appearance-none rounded-xl border border-muted/60 pr-10 pl-3.5 text-base"
        >
          {children}
        </select>
        <Icon name="right" className="text-muted pointer-events-none absolute top-1/2 right-3 size-5 -translate-y-1/2 rotate-90" />
      </div>
      <p id={`${id}-detail`} className="text-muted text-sm">
        {detail}
      </p>
      {error && (
        <p id={`${id}-error`} className="text-danger text-sm font-medium">
          {error}
        </p>
      )}
    </div>
  );
}
