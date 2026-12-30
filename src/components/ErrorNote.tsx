interface ErrorNoteProps {
  children?: string | null;
}

/** Always present, so screen readers announce the message when it appears. */
export function ErrorNote({ children }: ErrorNoteProps) {
  return (
    <p role="alert" className="text-danger font-medium empty:hidden">
      {children}
    </p>
  );
}
