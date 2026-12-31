'use client';

import { buttonStyles } from '@/components/buttonStyles';
import { TextAreaField } from '@/components/TextField';
import { useCopy } from '@/components/useCopy';
import { writeInstructions } from '@/lib/giftList/aiInstructions';

interface AiInstructionsProps {
  /** The names of the gifts on the list now, so the AI can recognize them. */
  names: string[];
}

/**
 * Helps someone turn their own document into a list with their own AI. The app itself
 * never sends anything to an AI.
 */
export function AiInstructions({ names }: AiInstructionsProps) {
  const { copied, copy } = useCopy();
  const instructions = writeInstructions(names);
  return (
    <div className="bg-surface grid grid-cols-1 gap-3 rounded-2xl p-5">
      <h3 className="text-lg font-bold">Is your list in a document?</h3>
      <ol className="grid list-decimal gap-1 pl-5">
        <li>Copy the instructions below.</li>
        <li>Paste them into Gemini or another AI chat, and attach your document.</li>
        <li>Copy its whole answer, then paste it under “List to import”.</li>
      </ol>
      <button type="button" className={`${buttonStyles.primary} w-full sm:w-fit`} onClick={() => copy(instructions)}>
        Copy instructions
      </button>
      <p role="status" className="empty:hidden">
        {copied === 'yes' && 'Copied. Paste them into your AI chat, and attach your document there.'}
        {copied === 'failed' && 'Your browser didn’t allow copying. Select the instructions and copy them yourself.'}
      </p>
      {copied === 'failed' && (
        <TextAreaField label="Instructions" readOnly rows={5} value={instructions} onFocus={(event) => event.target.select()} />
      )}
      <p className="text-muted text-sm">
        The AI service will see your document and the names of the gifts already on your list. It may keep them or
        learn from them, so take out anything private first.
      </p>
      <details className="text-sm">
        <summary className="text-accent min-h-6 cursor-pointer font-semibold">If links go missing</summary>
        <p className="pt-2">
          An AI can’t always see links that are hidden behind words. If your document is in Google Docs, open it on a
          computer, choose File, Download, Markdown (.md), and attach that file instead. It keeps every link.
        </p>
      </details>
    </div>
  );
}
