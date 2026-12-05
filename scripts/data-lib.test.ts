import { describe, expect, it } from 'vitest';
import {
  addEntry,
  candidatesOf,
  cleanGloss,
  cleanPos,
  emptyDictionary,
  glossMatches,
  Lemmatizer,
  tokenize,
  type Dictionary,
} from './data-lib.ts';

function sampleDictionary(): Dictionary {
  const dict = emptyDictionary();
  const entries = [
    { word: 'venir', pos: 'verb', pos_title: 'Verbe', senses: [{ glosses: ['Venir.'] }] },
    { word: 'viene', pos: 'verb', pos_title: 'Forme de verbe', senses: [{ glosses: ['…'], form_of: [{ word: 'venir' }] }] },
    { word: 'vino', pos: 'noun', pos_title: 'Nom commun', senses: [{ glosses: ['Vin.'] }] },
    { word: 'vino', pos: 'verb', pos_title: 'Forme de verbe', senses: [{ glosses: ['…'], form_of: [{ word: 'venir' }] }] },
    { word: 'vinos', pos: 'noun', pos_title: 'Forme de nom commun', senses: [{ glosses: ['…'], form_of: [{ word: 'vino' }] }] },
    { word: 'comer', pos: 'verb', pos_title: 'Verbe', senses: [{ glosses: ['Manger.'] }] },
    { word: 'como', pos: 'conj', pos_title: 'Conjonction', senses: [{ glosses: ['Comme'] }] },
    { word: 'como', pos: 'verb', pos_title: 'Forme de verbe', senses: [{ glosses: ['…'], form_of: [{ word: 'comer' }] }] },
    { word: 'ser', pos: 'verb', pos_title: 'Verbe', senses: [{ glosses: ['Être.'] }] },
    { word: 'ir', pos: 'verb', pos_title: 'Verbe', senses: [{ glosses: ['Aller.'] }] },
    { word: 'fue', pos: 'verb', pos_title: 'Forme de verbe', senses: [{ form_of: [{ word: 'ser' }] }, { form_of: [{ word: 'ir' }] }] },
    { word: 'María', pos: 'name', pos_title: 'Prénom', senses: [{ glosses: ['Marie.'] }] },
  ];
  for (const entry of entries) addEntry(dict, entry);
  return dict;
}

describe('cleanPos', () => {
  it('drops the number Wiktionary adds to repeated sections', () => {
    expect(cleanPos('Nom commun 2')).toBe('Nom commun');
    expect(cleanPos('Verbe')).toBe('Verbe');
  });
});

describe('cleanGloss', () => {
  it('drops the final period but keeps ellipses', () => {
    expect(cleanGloss('Saison.')).toBe('Saison');
    expect(cleanGloss('Et cetera...')).toBe('Et cetera...');
  });

  it('puts labels in front', () => {
    expect(cleanGloss('Allô.', ['Mexique'])).toBe('(Mexique) Allô');
  });
});

describe('addEntry', () => {
  it('keeps meanings of dictionary words and links inflected forms to them', () => {
    const dict = sampleDictionary();
    expect(dict.meanings.get('vino')).toEqual([{ pos: 'Nom commun', glosses: ['Vin'] }]);
    expect([...dict.formOf.get('vino')!]).toEqual(['venir']);
    expect([...dict.formOf.get('fue')!]).toEqual(['ser', 'ir']);
  });

  it('skips proper names and multi-word expressions', () => {
    const dict = sampleDictionary();
    addEntry(dict, { word: 'a menudo', pos: 'adv', pos_title: 'Locution adverbiale', senses: [{ glosses: ['Souvent.'] }] });
    expect(dict.meanings.has('María')).toBe(false);
    expect(dict.meanings.has('a menudo')).toBe(false);
  });

  it('merges senses from several entries with the same part of speech', () => {
    const dict = emptyDictionary();
    addEntry(dict, { word: 'banco', pos_title: 'Nom commun 1', senses: [{ glosses: ['Banc.'] }] });
    addEntry(dict, { word: 'banco', pos_title: 'Nom commun 2', senses: [{ glosses: ['Banque.'] }] });
    expect(dict.meanings.get('banco')).toEqual([{ pos: 'Nom commun', glosses: ['Banc', 'Banque'] }]);
  });
});

describe('candidatesOf', () => {
  const dict = sampleDictionary();

  it('gives the word itself and the words it is a form of', () => {
    expect(candidatesOf(dict, 'vino')).toEqual(['vino', 'venir']);
    expect(candidatesOf(dict, 'fue')).toEqual(['ser', 'ir']);
    expect(candidatesOf(dict, 'viene')).toEqual(['venir']);
  });

  it('never treats a function word as a verb form', () => {
    expect(candidatesOf(dict, 'como')).toEqual(['como']);
  });

  it('knows nothing about unknown words', () => {
    expect(candidatesOf(dict, 'xyz')).toEqual([]);
  });
});

describe('Lemmatizer', () => {
  const dict = sampleDictionary();
  const frequencies: [string, number][] = [
    ['como', 1000],
    ['vino', 300],
    ['venir', 100],
    ['viene', 100],
    ['vinos', 50],
    ['comer', 40],
    ['fue', 10],
  ];
  const lemmatizer = new Lemmatizer(dict, frequencies);

  it('gives an ambiguous form what is left after the verb takes a typical share', () => {
    // venir's certain forms average 100, so venir is expected to take 200 of the 300.
    const shares = lemmatizer.shares('vino');
    expect(shares.get('venir')).toBeCloseTo(2 / 3);
    expect(shares.get('vino')).toBeCloseTo(1 / 3);
  });

  it('ranks dictionary words by the counts of all their forms', () => {
    // como 1000, venir 100+100+200, vino 100+50, comer 40, ser 5, ir 5
    expect(lemmatizer.rank()).toEqual(['como', 'venir', 'vino', 'comer', 'ir', 'ser']);
  });

  it('uses the French translation to pick between candidates', () => {
    expect(lemmatizer.lemmaInSentence('vino', "J'aime le vin.")).toBe('vino');
    expect(lemmatizer.lemmaInSentence('Vino', 'Il est venu hier.')).toBe('venir');
  });

  it('returns the only candidate, or nothing for unknown words', () => {
    expect(lemmatizer.lemmaInSentence('viene', 'Il vient.')).toBe('venir');
    expect(lemmatizer.lemmaInSentence('xyz', '')).toBeUndefined();
  });
});

describe('glossMatches', () => {
  it('matches short words exactly and long words on their first five letters', () => {
    expect(glossMatches('Vin', ['le', 'vin'])).toBe(true);
    expect(glossMatches('Vin', ['il', 'vint'])).toBe(false);
    expect(glossMatches('Enseigner', ['il', 'enseigne'])).toBe(true);
  });

  it('ignores common French words', () => {
    expect(glossMatches('Avoir', ['avoir'])).toBe(false);
  });
});

describe('tokenize', () => {
  it('finds words with accents and their positions', () => {
    expect(tokenize('¿Qué pasó, Ñoño?')).toEqual([
      { text: 'Qué', start: 1, end: 4 },
      { text: 'pasó', start: 5, end: 9 },
      { text: 'Ñoño', start: 11, end: 15 },
    ]);
  });
});
