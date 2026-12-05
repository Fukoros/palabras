# Data

Built by `npm run build-data` (see `scripts/build-data.ts`). Licensed under CC BY-SA 4.0, see [LICENSE](LICENSE).

## words.json

An array of Spanish dictionary words, most frequent first, from frequency rank 1001 to 8000
(the 1000 most common words are left out).

```json
{
  "word": "bosque",
  "rank": 1010,
  "meanings": [{ "pos": "Nom commun", "glosses": ["Forêt, bois"] }],
  "sentences": [[867019, 19, 25]]
}
```

- `meanings`: French Wiktionary meanings, grouped by part of speech.
- `sentences`: up to 20 example sentences as `[sentence ID, start, end]`. `start` and `end`
  are the position of the word (in any form, e.g. *bosques*) in the Spanish text. Empty when
  Tatoeba has no sentence for the word.

## sentences.json

An object keyed by the Tatoeba ID of the Spanish sentence:

```json
{ "1234": ["Spanish text", "spanish author", 5678, "French text", "french author"] }
```

The French sentence is a Tatoeba translation of the Spanish one. An author is `null` when unknown.
