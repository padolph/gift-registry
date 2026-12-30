import { useId } from 'react';
import type { Wrap } from '@/lib/wraps';

interface WrappingPaperProps {
  wrap: Wrap;
  /** Leave the ribbon off for a small sample of the paper. */
  ribbon?: boolean;
}

function Motif({ wrap }: Pick<WrappingPaperProps, 'wrap'>) {
  switch (wrap) {
    case 'confetti':
      return (
        <>
          <circle cx="14" cy="16" r="5" fill="var(--motif)" />
          <circle cx="52" cy="54" r="5" fill="var(--motif-2)" />
          <rect x="44" y="10" width="14" height="5" rx="2.500" fill="var(--motif-2)" transform="rotate(38 51 12)" />
          <rect x="10" y="50" width="14" height="5" rx="2.500" fill="var(--ribbon)" transform="rotate(-32 17 52)" />
          <circle cx="34" cy="35" r="2.500" fill="var(--ribbon)" />
        </>
      );
    case 'pine':
      return (
        <>
          <path d="M18 8l9 13h-5l8 12H6l8-12H9z" fill="var(--motif)" />
          <path d="M54 42l9 13h-5l8 12H42l8-12h-5z" fill="var(--motif)" />
          <circle cx="54" cy="16" r="2.800" fill="var(--motif-2)" />
          <circle cx="18" cy="52" r="2.800" fill="var(--motif-2)" />
          <circle cx="36" cy="37" r="1.800" fill="var(--motif-2)" />
        </>
      );
    case 'stripe':
      return (
        <>
          <rect width="72" height="16" fill="var(--motif)" />
          <rect y="24" width="72" height="4" fill="var(--motif-2)" />
          <rect y="36" width="72" height="16" fill="var(--motif)" />
          <rect y="60" width="72" height="4" fill="var(--motif-2)" />
        </>
      );
    case 'stars':
      return (
        <>
          <path d="M18 6l3 9 9 3-9 3-3 9-3-9-9-3 9-3z" fill="var(--motif)" />
          <path d="M54 42l3 9 9 3-9 3-3 9-3-9-9-3 9-3z" fill="var(--motif-2)" />
          <circle cx="54" cy="16" r="2" fill="var(--motif-2)" />
          <circle cx="16" cy="54" r="2" fill="var(--motif)" />
        </>
      );
  }
}

function Ribbon() {
  return (
    <>
      {/* Percentages place the ribbon, and nested drawings keep the bow's shape. */}
      <svg x="76%" y="0" width="1" height="100%" overflow="visible">
        <rect x="-15" width="30" height="100%" fill="var(--ribbon)" />
        <rect x="9" width="6" height="100%" fill="var(--ribbon-shade)" />
      </svg>
      <svg x="0" y="38%" width="100%" height="1" overflow="visible">
        <rect y="-15" width="100%" height="30" fill="var(--ribbon)" />
        <rect y="9" width="100%" height="6" fill="var(--ribbon-shade)" />
      </svg>
      <svg x="76%" y="38%" width="1" height="1" overflow="visible">
        <path d="M-4 4C-18 30-30 44-44 56l24 2 6 18C2 54 6 30 6 6z" fill="var(--ribbon-shade)" />
        <path d="M4 4c14 26 26 40 40 52l-24 2-6 18C-2 54-6 30-6 6z" fill="var(--ribbon)" />
        <path d="M0 0C-18-44-72-52-74-22S-30 14 0 0z" fill="var(--ribbon)" />
        <path d="M0 0c18-44 72-52 74-22S30 14 0 0z" fill="var(--ribbon)" />
        <path d="M-8-4C-24-28-56-34-58-19S-28 4-8-4z" fill="var(--ribbon-shade)" />
        <path d="M8-4C24-28 56-34 58-19S28 4 8-4z" fill="var(--ribbon-shade)" />
        <rect x="-13" y="-14" width="26" height="27" rx="9" fill="var(--ribbon)" />
        <path d="M5-13h1a8 8 0 0 1 7 8v10a8 8 0 0 1-7 8H5z" fill="var(--ribbon-shade)" />
      </svg>
    </>
  );
}

/**
 * Wrapping paper with a ribbon and bow, filling its positioned parent. Drawn with
 * SVG attributes because the security policy blocks inline styles.
 */
export function WrappingPaper({ wrap, ribbon = true }: WrappingPaperProps) {
  const patternId = `paper-${useId()}`;
  return (
    <svg aria-hidden="true" className="absolute inset-0 size-full">
      <pattern id={patternId} width="72" height="72" patternUnits="userSpaceOnUse"
        patternTransform={wrap === 'stripe' ? 'rotate(-45)' : undefined}>
        <Motif wrap={wrap} />
      </pattern>
      <rect width="100%" height="100%" fill="var(--paper)" />
      <rect width="100%" height="100%" fill={`url(#${patternId})`} />

      {ribbon && <Ribbon />}
    </svg>
  );
}
