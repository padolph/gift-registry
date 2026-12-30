const PATHS = {
  gift: 'M4 11h16v9H4zM3 7h18v4H3zM12 7v13M12 7C9 7 7 6 7 4.500S10 2.500 12 7c2-4.500 5-4 5-2.500S15 7 12 7',
  bag: 'M5 8h14l1 12H4zM9 10V7a3 3 0 0 1 6 0v3',
  people: 'M9 11a3.500 3.500 0 1 0 0-7 3.500 3.500 0 0 0 0 7M2.500 20c0-4 3-6 6.500-6s6.500 2 6.500 6M16 4.500a3.500 3.500 0 0 1 0 6.500M18 14.500c2 .8 3.500 2.600 3.500 5.500',
  person: 'M12 12a4 4 0 1 0 0-8 4 4 0 0 0 0 8M4.500 21c0-4.500 3.500-6.500 7.500-6.500s7.500 2 7.500 6.500',
  check: 'M4.500 12.500l5 5 10-11',
  up: 'M12 19V5M6 11l6-6 6 6',
  down: 'M12 5v14M6 13l6 6 6-6',
  right: 'M9 5l7 7-7 7',
  external: 'M13 5h6v6M19 5l-9 9M10 6H5v13h13v-5',
  plus: 'M12 5v14M5 12h14',
  key: 'M8 15a4 4 0 1 1 3.600-5.700L20 9.300v4h-3v-1.500h-5.300A4 4 0 0 1 8 15M7.500 11h.01',
} as const;

export type IconName = keyof typeof PATHS;

interface IconProps {
  name: IconName;
  className?: string;
}

/** Decorative only. The control around it must carry the text. */
export function Icon({ name, className = 'size-5' }: IconProps) {
  return (
    <svg viewBox="0 0 24 24" className={`shrink-0 ${className}`} aria-hidden="true" fill="none" stroke="currentColor"
      strokeWidth="1.800" strokeLinecap="round" strokeLinejoin="round">
      {/* The name is limited to the keys above. */}
      {/* eslint-disable-next-line security/detect-object-injection */}
      <path d={PATHS[name]} />
    </svg>
  );
}
