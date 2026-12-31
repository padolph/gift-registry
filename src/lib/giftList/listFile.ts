import { itemLimits, type ItemInput } from '@/lib/itemInput';
import { safeLink } from '@/lib/links';
import { parsePrice, type ParsedPrice } from '@/lib/money';

/**
 * A gift list as plain text that people can keep, move to another event, or have
 * written by something else. It holds only what the owner typed. What's read here
 * could come from anywhere, so the server checks every gift again before saving it.
 */
const FORMAT = 'gift-registry-list';
const VERSION = 1;
export const MAX_CHARACTERS = 2_000_000;
/** How many places in some text to look for a list, when there's chat around it. */
const MAX_TRIES = 50;

export interface ImportedGift {
  item: ItemInput;
  /** What couldn't be kept as it was written. */
  notes: string[];
}

export type ReadResult = { success: true; gifts: ImportedGift[]; skipped: string[] } | { success: false; error: string };

export function writeListFile(items: ItemInput[]): string {
  const gifts = items.map(({ name, description, link, priceCents, comment }) => ({
    name,
    description,
    link,
    price: priceCents === null ? null : priceCents / 100,
    comment,
  }));
  return `${JSON.stringify({ format: FORMAT, version: VERSION, gifts }, null, 2)}\n`;
}

export function readListFile(text: string): ReadResult {
  if (text.trim() === '') return refuse('Paste a list first, or choose a file.');
  if (text.length > MAX_CHARACTERS) return refuse('This is too big to be a gift list.');
  const list = findList(text) ?? findList(repair(text));
  if (!list) {
    return refuse('This doesn’t look like a gift list. Copy all of it, from the first { to the last }, and try again.');
  }
  if (list.version > VERSION) return refuse('This list came from a newer version of the app. Update the app first.');
  if (list.gifts.length === 0) return refuse('There are no gifts in this list.');
  if (list.gifts.length > itemLimits.items) return refuse(`A list can have up to ${itemLimits.items} gifts.`);

  const gifts: ImportedGift[] = [];
  const skipped: string[] = [];
  for (const [index, value] of list.gifts.entries()) {
    const gift = isRecord(value) ? readGift(value) : null;
    if (gift) gifts.push(gift);
    else skipped.push(`Gift ${index + 1} has no name.`);
  }
  return { success: true, gifts, skipped };
}

const refuse = (error: string): ReadResult => ({ success: false, error });

const isRecord = (value: unknown): value is Record<string, unknown> =>
  typeof value === 'object' && value !== null && !Array.isArray(value);

interface FoundList {
  version: number;
  gifts: unknown[];
}

function asList(json: unknown): FoundList | null {
  if (Array.isArray(json)) return json.every(isRecord) ? { version: VERSION, gifts: json } : null;
  if (!isRecord(json) || !Array.isArray(json.gifts)) return null;
  return { version: typeof json.version === 'number' ? json.version : VERSION, gifts: json.gifts };
}

function parse(text: string): FoundList | null {
  try {
    return asList(JSON.parse(text));
  } catch {
    return null;
  }
}

/** Finds the list in some text, which may have a code block or a chat reply around it. */
function findList(text: string): FoundList | null {
  const whole = parse(text.replace(/^\ufeff/, ''));
  if (whole) return whole;
  let start = text.search(/[{[]/);
  for (let tries = 0; start !== -1 && tries < MAX_TRIES; tries += 1) {
    const end = findEnd(text, start);
    const list = end === -1 ? null : parse(text.slice(start, end));
    if (list) return list;
    const next = text.slice(start + 1).search(/[{[]/);
    start = next === -1 ? -1 : start + 1 + next;
  }
  return null;
}

/** Where the bracket at `start` is closed, ignoring brackets inside quotes. */
function findEnd(text: string, start: number): number {
  let depth = 0;
  let quoted = false;
  for (let index = start; index < text.length; index += 1) {
    const character = text.charAt(index);
    if (quoted && character === '\\') index += 1;
    else if (character === '"') quoted = !quoted;
    else if (!quoted && '{['.includes(character)) depth += 1;
    else if (!quoted && '}]'.includes(character)) depth -= 1;
    if (depth === 0) return index + 1;
  }
  return -1;
}

/** Undoes what chat apps and word processors do to JSON. Only for text that can't be read as it is. */
function repair(text: string): string {
  return text
    .replace(/[“”„]/g, '"')
    .replace(/\u00a0/g, ' ')
    .replace(/,(\s*[}\]])/g, '$1');
}

function readText(value: unknown): string {
  return typeof value === 'string' || typeof value === 'number' ? String(value).trim() : '';
}

function readGift(value: Record<string, unknown>): ImportedGift | null {
  const fullName = readText(value.name).replace(/\s+/g, ' ');
  if (!fullName) return null;
  const notes: string[] = [];
  const cut = (text: string, field: 'description' | 'comment'): string => {
    // eslint-disable-next-line security/detect-object-injection -- The field is one of the two above.
    const max = itemLimits[field];
    if (text.length > max) notes.push(`The ${field} was too long, so the end is missing.`);
    return shorten(text, max);
  };

  const name = shorten(fullName, itemLimits.name);
  let description = readText(value.description);
  if (name !== fullName) {
    notes.push('The name was too long, so the full name is in the description.');
    description = description ? `${fullName}. ${description}` : fullName;
  }
  description = cut(description, 'description');
  const comment = cut(readText(value.comment), 'comment') || null;

  const written = readLink(value.link);
  const link = written.length <= itemLimits.link ? safeLink(written) : null;
  if (written && !link) notes.push(`The link wasn’t a full web address, so it’s left out: ${shorten(written, 60)}`);

  const price = readPrice(value.price);
  if (!price.valid) notes.push('The price couldn’t be read, so it’s left out.');
  return { item: { name, description, link, priceCents: price.valid ? price.cents : null, comment }, notes };
}

/** Some chat apps write a link as [text](address) or <address>. */
function readLink(value: unknown): string {
  const text = readText(value);
  if (text.startsWith('[') && text.endsWith(')') && text.includes('](')) return text.slice(text.indexOf('](') + 2, -1);
  if (text.startsWith('<') && text.endsWith('>')) return text.slice(1, -1);
  return text;
}

function readPrice(value: unknown): ParsedPrice {
  if (value === null || value === undefined) return { valid: true, cents: null };
  if (typeof value === 'number') return parsePrice(value.toFixed(2));
  return typeof value === 'string' ? parsePrice(value) : { valid: false };
}

/** Ends at a whole word where it can, and never in the middle of an emoji. */
function shorten(text: string, max: number): string {
  if (text.length <= max) return text;
  const start = text.slice(0, max - 1).replace(/[\ud800-\udbff]$/, '');
  const lastSpace = start.lastIndexOf(' ');
  return `${(lastSpace > max / 2 ? start.slice(0, lastSpace) : start).trimEnd()}…`;
}
