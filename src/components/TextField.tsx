import { useId, type ComponentProps } from 'react';

interface TextFieldProps extends Omit<ComponentProps<'input'>, 'id' | 'className'> {
  label: string;
  error?: string;
}

export function TextField({ label, error, ...input }: TextFieldProps) {
  const id = useId();
  return (
    <div className="grid gap-1.5">
      <label htmlFor={id} className="font-semibold">
        {label}
      </label>
      <input
        {...input}
        id={id}
        aria-invalid={error ? true : undefined}
        aria-describedby={error ? `${id}-error` : undefined}
        className="bg-background aria-[invalid=true]:border-danger min-h-11 w-full rounded-xl border border-muted/60 px-3.5 text-base file:my-1.5 file:mr-3 file:min-h-8 file:rounded-full file:border-0 file:bg-surface file:px-3 file:font-semibold file:text-foreground"
      />
      {error && (
        <p id={`${id}-error`} className="text-danger text-sm font-medium">
          {error}
        </p>
      )}
    </div>
  );
}
