import { redirect } from 'next/navigation';
import { requireDesignPreview } from './requireDesignPreview';

export default function DesignPage() {
  requireDesignPreview();
  redirect('/design/sign-in');
}
