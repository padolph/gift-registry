/** A problem with a backup that the admin can act on. The message is safe to show. */
export class BackupError extends Error {
  constructor(message: string) {
    super(message);
    this.name = 'BackupError';
  }
}
