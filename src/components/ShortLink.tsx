import { safeLink } from '@/lib/links';
import { Icon } from './Icon';

interface ShortLinkProps {
  href: string;
  /** Tells screen readers which link this is, because they all look the same. */
  about: string;
}

export function ShortLink({ href, about }: ShortLinkProps) {
  return (
    // The padding makes it easier to tap without making the line taller.
    <a
      href={href}
      target="_blank"
      rel="noopener noreferrer"
      className="text-accent -my-2.5 inline-block max-w-full py-2.5 font-semibold underline-offset-4 hover:underline"
    >
      link
      <span className="sr-only">{` ${about} (opens in a new tab)`}</span>
      <Icon name="external" className="ml-1 inline size-4 align-[-0.125em]" />
    </a>
  );
}

/** Shows each web address in some text as a short link. */
export function TextWithLinks({ text, about }: { text: string; about: string }) {
  // Splitting on a group keeps the addresses, at every odd position.
  return text.split(/(https?:\/\/[^\s<>"“”]*[^\s<>"“”.,;:!?)\]])/i).map((part, index) => {
    const link = index % 2 === 1 ? safeLink(part) : null;
    // The parts never move, so their position identifies them.
    return link ? <ShortLink key={index} href={link} about={about} /> : part;
  });
}
