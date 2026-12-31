import type { ItemInput } from '@/lib/itemInput';

/**
 * Spots gifts that are already on a list, or in an import twice. It only compares what
 * the owner typed, so it can't reveal anything about what was bought.
 */
export interface Match {
  /** "similar" is only a guess, so a person should decide. */
  kind: 'same' | 'similar';
  where: 'list' | 'import';
  item: ItemInput;
}

/** For each added gift, the closest match on the list or earlier among the added ones. */
export function findMatches(list: ItemInput[], added: ItemInput[]): (Match | null)[] {
  const known = list.map((item) => ({ where: 'list' as const, item, traits: describe(item) }));
  const earlier: { where: 'import'; item: ItemInput; traits: Traits }[] = [];
  return added.map((item) => {
    const traits = describe(item);
    const matches = [...known, ...earlier].flatMap((other) => {
      const kind = compare(other.traits, traits);
      return kind ? [{ kind, where: other.where, item: other.item }] : [];
    });
    earlier.push({ where: 'import', item, traits });
    return matches.find(({ kind }) => kind === 'same') ?? matches[0] ?? null;
  });
}

interface Traits {
  words: Set<string>;
  /** The words in a fixed order, or the name itself if it has none, such as an emoji. */
  name: string;
  link: { page: string; ending: string } | null;
}

const SMALL_WORDS = new Set(['a', 'an', 'the', 'of', 'for', 'and', 'or', 'in', 'with', 'to', 'my', 'some', 'please']);

function describe({ name, link }: ItemInput): Traits {
  const plain = name.normalize('NFKD').replace(/[\p{M}'’]/gu, '').toLowerCase();
  const words = new Set(
    (plain.match(/[\p{L}\p{N}]+/gu) ?? [])
      .filter((word) => !SMALL_WORDS.has(word))
      .map((word) => (word.length > 3 && /[^s]s$/.test(word) ? word.slice(0, -1) : word)),
  );
  return { words, name: [...words].sort().join(' ') || plain.trim(), link: describeLink(link) };
}

/** Says where a visitor came from, not which page they get. */
const TRACKING = /^(utm_.*|gad_.*|mc_.*|gclid|gclsrc|gbraid|wbraid|fbclid|msclkid|igshid|srsltid|ref|ref_|referrer|_ga|_gl)$/;
const AMAZON_PRODUCT = /\/(?:dp|gp\/product|gp\/aw\/d)\/([a-z0-9]{10})(?=\/|$)/i;

function describeLink(link: string | null): Traits['link'] {
  if (!link || !URL.canParse(link)) return null;
  const url = new URL(link);
  const host = url.host.replace(/^(www|m)\./, '');
  const product = /^amazon\./.test(host) ? AMAZON_PRODUCT.exec(url.pathname)?.[1] : undefined;
  if (product) return { page: `${host}/${product.toUpperCase()}`, ending: '' };
  const path = url.pathname.replace(/\/+$/, '');
  // A shop's front page says nothing about which gift it is.
  if (!path) return null;
  const query = [...url.searchParams].filter(([key]) => !TRACKING.test(key)).map((pair) => pair.join('='));
  return { page: `${host}${path}`, ending: query.sort().join('&') };
}

function compare(a: Traits, b: Traits): Match['kind'] | null {
  const samePage = a.link !== null && a.link.page === b.link?.page;
  const sameLink = samePage && a.link?.ending === b.link?.ending;
  const goElsewhere = a.link !== null && b.link !== null && !samePage;
  const similarName = a.name === b.name || areSimilar(a.words, b.words);
  if (a.name === b.name && !goElsewhere) return 'same';
  if (sameLink && similarName) return 'same';
  return similarName || samePage ? 'similar' : null;
}

/** At least two thirds of the shorter name's words are in the longer one. */
function areSimilar(a: Set<string>, b: Set<string>): boolean {
  const shorter = Math.min(a.size, b.size);
  return shorter > 0 && [...a].filter((word) => b.has(word)).length / shorter >= 2 / 3;
}
