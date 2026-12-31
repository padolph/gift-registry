/** Saves a file to the person's device. Only for the browser. */
export function saveFile(file: Blob, name: string): void {
  const link = document.createElement('a');
  link.href = URL.createObjectURL(file);
  link.download = name;
  link.click();
  // Safari needs the address to stay valid for a moment.
  setTimeout(() => URL.revokeObjectURL(link.href), 60_000);
}

/** Today where the person is, as YYYY-MM-DD, for a file name. */
export function today(): string {
  // The Swedish date format happens to be YYYY-MM-DD.
  return new Date().toLocaleDateString('sv-SE');
}
