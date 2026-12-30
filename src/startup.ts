import { checkDatabase } from '@/lib/registry';

/** Stops the server right away if the database can't be opened or updated. */
try {
  await checkDatabase();
} catch (error) {
  console.error('The database could not be opened.', error);
  process.exit(1);
}
