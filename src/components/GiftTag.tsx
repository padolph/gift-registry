interface GiftTagProps {
  children: React.ReactNode;
  className?: string;
}

/** The label tied to a parcel. */
export function GiftTag({ children, className = '' }: GiftTagProps) {
  return (
    <div className={`bg-background text-foreground relative rounded-2xl p-5 pl-11 shadow-lg shadow-black/25 ${className}`}>
      <span aria-hidden="true" className="absolute top-6 left-4 size-3.5 rounded-full bg-(--paper) shadow-inner shadow-black/40" />
      {children}
    </div>
  );
}
