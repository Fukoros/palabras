// Rebuilds app/data/ from the original sources.
//
//   npm run build-data
//
// Downloads go to .cache/ (gitignored) and are reused on the next run.
// Needs Node.js 23.6+ (runs TypeScript directly) and the `bzip2` command.

import { spawn } from 'node:child_process';
import { createReadStream, createWriteStream, existsSync, mkdirSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { rename } from 'node:fs/promises';
import { createInterface } from 'node:readline';
import { Readable } from 'node:stream';
import { pipeline } from 'node:stream/promises';
import { fileURLToPath } from 'node:url';
import {
  addEntry,
  emptyDictionary,
  Lemmatizer,
  tokenize,
  type Dictionary,
  type KaikkiEntry,
  type Meaning,
} from './data-lib.ts';

const ROOT = join(dirname(fileURLToPath(import.meta.url)), '..');
const CACHE = join(ROOT, '.cache');
const OUT = join(ROOT, 'data');

/** Skip the most common words: an intermediate learner knows them. */
const FIRST_RANK = 1001;
const LAST_RANK = 8000;
/** At most this many sentences per word, shortest useful ones first. */
const MAX_SENTENCES_PER_WORD = 20;
/** Sentences longer than this (in words) are hard to read on a phone. */
const MAX_SENTENCE_WORDS = 20;

const SOURCES = {
  dictionary: {
    file: 'kaikki.org-dictionary-Espagnol.jsonl',
    url: 'https://kaikki.org/frwiktionary/Espagnol/kaikki.org-dictionary-Espagnol.jsonl',
  },
  frequency: {
    file: 'es_50k.txt',
    url: 'https://raw.githubusercontent.com/hermitdave/FrequencyWords/master/content/2018/es/es_50k.txt',
  },
  spanish: {
    file: 'spa_sentences_detailed.tsv.bz2',
    url: 'https://downloads.tatoeba.org/exports/per_language/spa/spa_sentences_detailed.tsv.bz2',
  },
  french: {
    file: 'fra_sentences_detailed.tsv.bz2',
    url: 'https://downloads.tatoeba.org/exports/per_language/fra/fra_sentences_detailed.tsv.bz2',
  },
  links: {
    file: 'spa-fra_links.tsv.bz2',
    url: 'https://downloads.tatoeba.org/exports/per_language/spa/spa-fra_links.tsv.bz2',
  },
} as const;

type SourceName = keyof typeof SOURCES;

async function download(name: SourceName): Promise<string> {
  const { file, url } = SOURCES[name];
  const path = join(CACHE, file);
  if (existsSync(path)) return path;
  console.log(`Downloading ${url}`);
  const response = await fetch(url);
  if (!response.ok || !response.body) throw new Error(`${url}: HTTP ${response.status}`);
  const partial = `${path}.part`;
  await pipeline(Readable.fromWeb(response.body), createWriteStream(partial));
  await rename(partial, path);
  return path;
}

/** Reads a text file line by line; .bz2 files are decompressed with the bzip2 command. */
async function* lines(path: string): AsyncGenerator<string> {
  let input: NodeJS.ReadableStream;
  if (path.endsWith('.bz2')) {
    const child = spawn('bzip2', ['-dc', path], { stdio: ['ignore', 'pipe', 'inherit'] });
    input = child.stdout;
  } else {
    input = createReadStream(path);
  }
  for await (const line of createInterface({ input, crlfDelay: Infinity })) {
    if (line) yield line;
  }
}

async function readDictionary(path: string): Promise<Dictionary> {
  const dict = emptyDictionary();
  for await (const line of lines(path)) addEntry(dict, JSON.parse(line) as KaikkiEntry);
  return dict;
}

async function readFrequencies(path: string): Promise<[string, number][]> {
  const result: [string, number][] = [];
  for await (const line of lines(path)) {
    const [form, count] = line.split(' ');
    if (form && count) result.push([form, Number(count)]);
  }
  return result;
}

interface TatoebaSentence {
  id: number;
  text: string;
  author: string | null;
}

async function readTatoeba(path: string, keep?: Set<number>): Promise<Map<number, TatoebaSentence>> {
  const result = new Map<number, TatoebaSentence>();
  for await (const line of lines(path)) {
    const [id, , text, author] = line.split('\t');
    const n = Number(id);
    if (keep && !keep.has(n)) continue;
    result.set(n, { id: n, text: text.trim(), author: author === '\\N' || !author ? null : author });
  }
  return result;
}

async function readLinks(path: string): Promise<Map<number, number[]>> {
  const result = new Map<number, number[]>();
  for await (const line of lines(path)) {
    const [es, fr] = line.split('\t').map(Number);
    const list = result.get(es) ?? [];
    list.push(fr);
    result.set(es, list);
  }
  return result;
}

/** One word of the output. `sentences` holds [sentence id, start, end] of the word in the sentence. */
interface OutputWord {
  word: string;
  rank: number;
  meanings: Meaning[];
  sentences: [number, number, number][];
}

async function main() {
  mkdirSync(CACHE, { recursive: true });
  mkdirSync(OUT, { recursive: true });
  const paths = {} as Record<SourceName, string>;
  for (const name of Object.keys(SOURCES) as SourceName[]) paths[name] = await download(name);

  console.log('Reading the dictionary…');
  const dict = await readDictionary(paths.dictionary);
  console.log(`  ${dict.meanings.size} dictionary words, ${dict.formOf.size} inflected forms`);

  console.log('Ranking words by frequency…');
  const lemmatizer = new Lemmatizer(dict, await readFrequencies(paths.frequency));
  const ranked = lemmatizer.rank();
  const words = new Map<string, OutputWord>();
  ranked.slice(FIRST_RANK - 1, LAST_RANK).forEach((word, i) => {
    words.set(word, { word, rank: FIRST_RANK + i, meanings: dict.meanings.get(word)!, sentences: [] });
  });
  console.log(`  ${ranked.length} ranked, keeping ranks ${FIRST_RANK}–${LAST_RANK}`);

  console.log('Reading Tatoeba…');
  const links = await readLinks(paths.links);
  const spanish = await readTatoeba(paths.spanish, new Set(links.keys()));
  const frenchIds = new Set([...links.values()].flat());
  const french = await readTatoeba(paths.french, frenchIds);

  // The French translation with the smallest id (usually the oldest, most checked one).
  const firstTranslation = (id: number) =>
    links
      .get(id)
      ?.filter((f) => french.has(f))
      .sort((a, b) => a - b)
      .map((f) => french.get(f)!)[0];

  // Attach each Spanish sentence that has a French translation to the words it contains.
  const candidates = new Map<string, { id: number; start: number; end: number; length: number }[]>();
  for (const sentence of spanish.values()) {
    const translation = firstTranslation(sentence.id);
    if (!translation) continue;
    const tokens = tokenize(sentence.text);
    if (tokens.length > MAX_SENTENCE_WORDS) continue;
    const seen = new Set<string>();
    for (const token of tokens) {
      const lemma = lemmatizer.lemmaInSentence(token.text, translation.text);
      if (!lemma || !words.has(lemma) || seen.has(lemma)) continue;
      seen.add(lemma);
      const list = candidates.get(lemma) ?? [];
      list.push({ id: sentence.id, start: token.start, end: token.end, length: tokens.length });
      candidates.set(lemma, list);
    }
  }

  // Prefer sentences of 4+ words (enough context), then shorter ones, then older ones.
  const score = (length: number) => (length < 4 ? 100 + length : length);
  const usedSentences = new Set<number>();
  for (const [lemma, list] of candidates) {
    list.sort((a, b) => score(a.length) - score(b.length) || a.id - b.id);
    const chosen = list.slice(0, MAX_SENTENCES_PER_WORD);
    words.get(lemma)!.sentences = chosen.map((c) => [c.id, c.start, c.end]);
    for (const c of chosen) usedSentences.add(c.id);
  }

  // Sentences: { "<es id>": [es text, es author, fr id, fr text, fr author] }
  const sentencesOut: Record<number, [string, string | null, number, string, string | null]> = {};
  for (const id of [...usedSentences].sort((a, b) => a - b)) {
    const es = spanish.get(id)!;
    const fr = firstTranslation(id)!;
    sentencesOut[id] = [es.text, es.author, fr.id, fr.text, fr.author];
  }

  const wordsOut = [...words.values()];
  writeFileSync(join(OUT, 'words.json'), JSON.stringify(wordsOut));
  writeFileSync(join(OUT, 'sentences.json'), JSON.stringify(sentencesOut));

  const withSentences = wordsOut.filter((w) => w.sentences.length > 0).length;
  console.log(`Wrote ${wordsOut.length} words (${withSentences} with sentences) and ${usedSentences.size} sentences to data/`);
}

main().catch((error: unknown) => {
  console.error(error);
  process.exit(1);
});
