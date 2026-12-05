// Pure helpers for build-data.ts. No file or network access here, so they can be tested.

/** One line of the kaikki.org JSONL extract (only the fields we use). */
export interface KaikkiEntry {
  word: string;
  pos?: string;
  pos_title?: string;
  senses?: {
    glosses?: string[];
    raw_tags?: string[];
    form_of?: { word: string }[];
  }[];
}

export interface Meaning {
  /** Part of speech as written in the French Wiktionary, e.g. "Nom commun". */
  pos: string;
  glosses: string[];
}

/** Parts of speech we never want as vocabulary words. */
const SKIPPED_POS = new Set(['name', 'character', 'symbol', 'prefix', 'suffix', 'infix']);

/**
 * What the dictionary knows about Spanish words:
 * - `meanings`: dictionary words (lemmas) and their French meanings
 * - `formOf`: inflected form → the dictionary words it comes from
 */
export interface Dictionary {
  meanings: Map<string, Meaning[]>;
  formOf: Map<string, Set<string>>;
}

export function emptyDictionary(): Dictionary {
  return { meanings: new Map(), formOf: new Map() };
}

/** "Nom commun 2" → "Nom commun" */
export function cleanPos(posTitle: string): string {
  return posTitle.replace(/\s+\d+$/, '').trim();
}

/** Trims a gloss and drops its final period. Regional or usage labels go in front: "(Mexique) Allô". */
export function cleanGloss(gloss: string, labels: string[] = []): string {
  let text = gloss.trim().replace(/\s+/g, ' ');
  if (text.endsWith('.') && !text.endsWith('...')) text = text.slice(0, -1).trim();
  if (labels.length > 0) text = `(${labels.join(', ')}) ${text}`;
  return text;
}

/** Adds one kaikki entry to the dictionary. */
export function addEntry(dict: Dictionary, entry: KaikkiEntry): void {
  const word = entry.word;
  if (!word || word.includes(' ') || SKIPPED_POS.has(entry.pos ?? '')) return;

  const glosses: string[] = [];
  for (const sense of entry.senses ?? []) {
    if (sense.form_of && sense.form_of.length > 0) {
      for (const target of sense.form_of) {
        if (!target.word || target.word === word) continue;
        let set = dict.formOf.get(word);
        if (!set) dict.formOf.set(word, (set = new Set()));
        set.add(target.word);
      }
      continue;
    }
    const raw = sense.glosses?.join(' ') ?? '';
    if (!raw.trim()) continue;
    const gloss = cleanGloss(raw, sense.raw_tags ?? []);
    if (gloss && !glosses.includes(gloss)) glosses.push(gloss);
  }
  if (glosses.length === 0) return;

  const pos = cleanPos(entry.pos_title ?? entry.pos ?? '');
  const meanings = dict.meanings.get(word) ?? [];
  const same = meanings.find((m) => m.pos === pos);
  if (same) {
    for (const g of glosses) if (!same.glosses.includes(g)) same.glosses.push(g);
  } else {
    meanings.push({ pos, glosses });
  }
  dict.meanings.set(word, meanings);
}

/** Parts of speech that are much more common than any verb form spelled the same ("como", "entre", "sobre"). */
const FUNCTION_POS = /^(Adverbe|Locution adverbiale|Conjonction|Préposition|Pronom|Article|Déterminant|Adjectif (démonstratif|possessif|indéfini|numéral))/;

/**
 * All dictionary words a written form could belong to: the form itself if it is a
 * dictionary word, plus every word it is an inflected form of ("vino" → vino, venir).
 * A function word wins alone: "como" is never counted as a form of comer.
 */
export function candidatesOf(dict: Dictionary, form: string): string[] {
  const self = dict.meanings.get(form);
  if (self?.some((m) => FUNCTION_POS.test(m.pos))) return [form];
  const result = self ? [form] : [];
  for (const target of dict.formOf.get(form) ?? []) {
    if (dict.meanings.has(target) && !result.includes(target)) result.push(target);
  }
  return result;
}

/** Lowercases Spanish text the way the frequency list does. */
export function normalize(text: string): string {
  return text.toLocaleLowerCase('es');
}

export interface Token {
  text: string;
  start: number;
  end: number;
}

/** Splits a sentence into words, keeping where each word sits in the sentence. */
export function tokenize(sentence: string): Token[] {
  const tokens: Token[] = [];
  for (const match of sentence.matchAll(/[\p{L}\p{M}]+/gu)) {
    const start = match.index;
    tokens.push({ text: match[0], start, end: start + match[0].length });
  }
  return tokens;
}

/**
 * Decides which dictionary word a written form stands for, using word frequencies.
 *
 * A form that can only be one word is certain. For an ambiguous form, each word it is an
 * inflected form of is expected to account for a typical share of that word's uses: twice the
 * average count of its certain forms (common forms like "enseña" are well above average). Whatever the form's count has beyond that goes to the
 * form as a word of its own. So "cola" (tail) keeps most of its count, while "enseña"
 * (ensign) gives most of its count to enseñar.
 */
export class Lemmatizer {
  readonly dict: Dictionary;
  private readonly frequencies: [string, number][];
  private readonly counts = new Map<string, number>();
  /** Average count of each dictionary word's certain forms. */
  private readonly typicalFormCount = new Map<string, number>();

  constructor(dict: Dictionary, frequencies: [string, number][]) {
    this.dict = dict;
    this.frequencies = frequencies.map(([form, count]) => [normalize(form), count]);
    const certain = new Map<string, { total: number; forms: number }>();
    for (const [form, count] of this.frequencies) {
      this.counts.set(form, (this.counts.get(form) ?? 0) + count);
      const candidates = candidatesOf(dict, form);
      if (candidates.length !== 1) continue;
      const c = certain.get(candidates[0]) ?? { total: 0, forms: 0 };
      c.total += count;
      c.forms += 1;
      certain.set(candidates[0], c);
    }
    for (const [lemma, c] of certain) this.typicalFormCount.set(lemma, c.total / c.forms);
  }

  /** How likely each candidate word is for this form, summing to 1. */
  shares(form: string): Map<string, number> {
    const candidates = candidatesOf(this.dict, form);
    const others = candidates.filter((c) => c !== form);
    const weights = new Map(others.map((c) => [c, 2 * (this.typicalFormCount.get(c) ?? 1)]));
    if (candidates.includes(form)) {
      const expected = [...weights.values()].reduce((a, b) => a + b, 0);
      weights.set(form, Math.max(1, (this.counts.get(form) ?? 0) - expected));
    }
    const total = [...weights.values()].reduce((a, b) => a + b, 0);
    return new Map(candidates.map((c) => [c, weights.get(c)! / total]));
  }

  /** Dictionary words from most to least frequent. Forms the dictionary doesn't know are dropped. */
  rank(): string[] {
    const totals = new Map<string, number>();
    for (const [form, count] of this.frequencies) {
      for (const [lemma, share] of this.shares(form)) {
        totals.set(lemma, (totals.get(lemma) ?? 0) + count * share);
      }
    }
    return [...totals.entries()]
      .sort((a, b) => b[1] - a[1] || (a[0] < b[0] ? -1 : 1))
      .map(([lemma]) => lemma);
  }

  /**
   * The dictionary word a word of a Spanish sentence stands for, or undefined if unknown.
   * When the form is ambiguous and exactly one candidate has a meaning found in the
   * French translation, that one wins ("Me gusta el vino" / "J'aime le vin" → vino).
   * Otherwise the most frequent candidate wins.
   */
  lemmaInSentence(form: string, frenchTranslation: string): string | undefined {
    const shares = this.shares(normalize(form));
    if (shares.size <= 1) return shares.keys().next().value;
    const frenchWords = tokenize(normalize(frenchTranslation)).map((t) => t.text);
    const matching = [...shares.keys()].filter((lemma) =>
      this.dict.meanings.get(lemma)!.some((m) => m.glosses.some((g) => glossMatches(g, frenchWords))),
    );
    if (matching.length === 1) return matching[0];
    return [...shares.entries()].sort((a, b) => b[1] - a[1])[0][0];
  }
}

const FRENCH_STOPWORDS = new Set(
  ('les des une dans pour par avec sur sous qui que quoi dont est sont être avoir fait faire ' +
    'son sa ses leur leurs cette ces cet tout tous toute toutes sens etc pas plus très bien aussi ' +
    'quelqu quelque chose personne forme verbe nom mot')
    .split(' '),
);

/**
 * True if a content word of the gloss appears in the French words.
 * Short words must match exactly ("vin" ≠ "vint"); longer ones share their first 5 letters
 * ("enseigner" ~ "enseigne").
 */
export function glossMatches(gloss: string, frenchWords: string[]): boolean {
  for (const { text } of tokenize(normalize(gloss))) {
    if (text.length < 3 || FRENCH_STOPWORDS.has(text)) continue;
    for (const word of frenchWords) {
      if (text.length < 5 || word.length < 5 ? word === text : word.slice(0, 5) === text.slice(0, 5)) return true;
    }
  }
  return false;
}
