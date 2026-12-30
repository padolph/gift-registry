import { GiftTag } from './GiftTag';
import { WrappingPaper } from './WrappingPaper';

interface WelcomeCardProps {
  title: string;
  children: React.ReactNode;
}

/** The full-screen parcel that people see before they're signed in. */
export function WelcomeCard({ title, children }: WelcomeCardProps) {
  return (
    <main data-wrap="confetti" className="relative grid min-h-dvh place-items-end p-5 pb-10 sm:place-items-center">
      <WrappingPaper wrap="confetti" />
      <GiftTag className="w-full max-w-md sm:p-8 sm:pl-14">
        <h1 className="text-4xl font-bold tracking-tight">{title}</h1>
        {children}
      </GiftTag>
    </main>
  );
}
