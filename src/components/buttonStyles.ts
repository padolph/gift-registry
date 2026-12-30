const base =
  'inline-flex min-h-11 items-center justify-center gap-2 rounded-full font-semibold transition-colors disabled:opacity-40';

export const buttonStyles = {
  primary: `${base} px-5 bg-accent text-on-accent hover:opacity-90`,
  secondary: `${base} px-5 border border-line bg-background text-foreground hover:bg-surface`,
  quiet: `${base} text-accent hover:bg-surface px-3`,
  danger: `${base} text-danger hover:bg-surface px-3`,
  icon: 'text-muted hover:bg-surface hover:text-foreground inline-flex size-11 items-center justify-center rounded-full transition-colors disabled:opacity-30',
} as const;
