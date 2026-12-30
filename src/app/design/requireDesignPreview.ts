import { notFound } from 'next/navigation';
import { isDesignPreviewEnabled } from '@/lib/designPreview';

/** Every sample page calls this first, because a guard in a layout does not stop the page's content being sent. */
export function requireDesignPreview(): void {
  if (!isDesignPreviewEnabled(process.env)) notFound();
}
