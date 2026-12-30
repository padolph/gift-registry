/** What a change returns. Nothing in it may hint to a list owner that a gift was bought. */
export type ChangeResult = { success: true } | { success: false; error: string };

export const ARCHIVED: ChangeResult = { success: false, error: 'This event is archived, so nothing in it can change.' };
