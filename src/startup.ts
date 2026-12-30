import { getAuth, removeExpiredSignIns } from '@/lib/auth';
import { keepTodaysCopy } from '@/lib/backup';
import { checkDatabase } from '@/lib/registry';

const HOUR = 60 * 60 * 1000;

/** Runs a chore now and then every hour. A failure is logged and tried again next time. */
function everyHour(name: string, chore: () => unknown): void {
  const run = async () => {
    try {
      await chore();
    } catch (error) {
      console.error(`${name} failed.`, error);
    }
  };
  void run();
  setInterval(run, HOUR).unref();
}

/** Stops the server right away if the database or the settings are unusable. */
try {
  await checkDatabase();
  getAuth();
} catch (error) {
  console.error('The app could not start.', error);
  process.exit(1);
}

everyHour('The daily copy', keepTodaysCopy);
everyHour('Removing expired sign-ins', removeExpiredSignIns);
