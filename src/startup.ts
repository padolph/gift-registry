import { getAuth } from '@/lib/auth';
import { startNightlyCopies } from '@/lib/backup';
import { checkDatabase } from '@/lib/registry';

/** Stops the server right away if the database or the settings are unusable. */
try {
  await checkDatabase();
  getAuth();
  startNightlyCopies();
} catch (error) {
  console.error('The app could not start.', error);
  process.exit(1);
}
