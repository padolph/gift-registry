import { useId, type ComponentProps, type ReactNode } from 'react';

interface FieldProps {
  id: string;
  label: string;
  error: string | undefined;
  children: ReactNode;
}

function Field({ id, label, error, children }: FieldProps) {
  return (
    <div className="grid gap-1.5">
      <label htmlFor={id} className="font-semibold">
        {label}
      </label>
      {children}
      {error && (
        <p id={`${id}-error`} className="text-danger text-sm font-medium">
          {error}
        </p>
      )}
    </div>
  );
}

const describeError = (id: string, error: string | undefined) => ({
  id,
  'aria-invalid': error ? true : undefined,
  'aria-describedby': error ? `${id}-error` : undefined,
});

const boxStyles =
  'bg-background aria-[invalid=true]:border-danger min-h-11 w-full rounded-xl border border-muted/60 px-3.5 text-base';

interface TextFieldProps extends Omit<ComponentProps<'input'>, 'id' | 'className'> {
  label: string;
  error?: string;
}

export function TextField({ label, error, ...input }: TextFieldProps) {
  const id = useId();
  return (
    <Field id={id} label={label} error={error}>
      <input
        {...input}
        {...describeError(id, error)}
        className={`${boxStyles} file:my-1.5 file:mr-3 file:min-h-8 file:rounded-full file:border-0 file:bg-surface file:px-3 file:font-semibold file:text-foreground`}
      />
    </Field>
  );
}

interface TextAreaFieldProps extends Omit<ComponentProps<'textarea'>, 'id' | 'className'> {
  label: string;
  error?: string;
}

/** For text that can take several lines. */
export function TextAreaField({ label, error, ...textarea }: TextAreaFieldProps) {
  const id = useId();
  return (
    <Field id={id} label={label} error={error}>
      <textarea {...textarea} {...describeError(id, error)} className={`${boxStyles} block py-2.5`} />
    </Field>
  );
}
