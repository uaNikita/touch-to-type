// the catalogue's contents, and the script that puts them in the database: `npm run db-seed`.
//
// this is content rather than schema, so it is a script and not a migration — a migration would
// mean a new one every time a text is added, and drizzle's journal is a poor place to keep
// prose. it refuses to run over a catalogue that already has rows: `typing_sessions.text_id`
// points at these ids, and re-seeding on top would quietly rewrite what a visitor has typed.
//
// node runs this file itself, so every relative import names its extension and nothing here
// goes through an alias.

import fs from 'node:fs';
import path from 'node:path';
import { pathToFileURL } from 'node:url';

import _ from 'lodash';

import db, { closeDatabase } from '../database.mts';
import { texts } from '../schema.mts';

import { TEXT_MAX_LENGTH, TEXT_MIN_LENGTH } from '../../constants/texts.ts';
import type { TextSource } from '../../constants/texts.ts';
import type { LanguageName } from '../../constants/languages/types.ts';

interface Seed {
  content: string;
  source: TextSource;
  language: LanguageName;
}

// unattributed on purpose. `source` says what kind of writing a text is, which is all the mode
// needs, and a wrong name under a right sentence is worse than no name at all
const quotes = [
  'A journey of a thousand miles begins with a single step, and the traveller who never sets '
  + 'out will always be standing exactly where they started.',

  'We are what we repeatedly do. Excellence, then, is not an act but a habit, built out of the '
  + 'small and unremarkable things nobody thinks to applaud.',

  'The only way to do great work is to love what you do, and the only way to find that out is '
  + 'to keep doing things until something refuses to let go of you.',

  'Knowing yourself is the beginning of all wisdom, and the part of it that takes longest, '
  + 'because there is nobody less willing to be honest with you than you.',

  'Fall seven times and stand up eight. The counting matters less than the standing, and the '
  + 'standing gets easier every time you find out that it is possible.',

  'It is not that I am so clever, only that I stay with problems longer. Most of what looks '
  + 'like talent is simply refusing to walk away at the difficult part.',

  'The best time to plant a tree was twenty years ago. The second best time is now, and the '
  + 'second best time has never once stopped being available to anyone.',

  'What we know is a drop, and what we do not know is an ocean. The pleasant surprise is that '
  + 'the drop keeps growing for as long as you are willing to swim.',
];

// written for this app rather than quoted from anywhere, so there is nothing to attribute
const motivational = [
  'Speed is a side effect. Aim at the right key every single time and the pace arrives on its '
  + 'own, quietly, some week when you were not measuring it.',

  'Your hands learn while you are bored. The dull middle of a drill is not the part to skip; it '
  + 'is the part where the work is actually happening.',

  'Slow down until the mistakes stop, then stay there a while. Accuracy practised badly is a '
  + 'habit you will have to unlearn twice before it goes.',

  'Look at the screen, not at your fingers. It feels worse for about a week and then it feels '
  + 'like nothing at all, which is exactly the point of it.',

  'One difficult letter is worth ten easy ones. Find the key that makes you hesitate and give '
  + 'it the time you were about to spend on the ones you know.',

  'Nobody types well on the first day, and nobody types badly forever. The only thing that '
  + 'separates those two sentences is a number of unremarkable afternoons.',

  'Rest is part of the training. Hands that ache learn nothing, and a short walk has fixed more '
  + 'plateaus than another hour of the same drill ever has.',

  'The keyboard does not care how you feel about it today. Sit down, type one passage properly, '
  + 'and let that be enough for the day if it needs to be.',
];

// how many word drills to generate per language
const RANDOM_WORD_TEXTS = 12;

// a drill rather than a sentence: words from the scraped corpus, joined until the line is long
// enough to be a real run. the corpus is a frequency map and nothing here reads the frequency,
// which is the same choice utils/generateLearnLesson makes
const wordsLine = (pool: string[]): string => {
  let line = '';

  while (line.length < TEXT_MIN_LENGTH) {
    const next = line ? `${line} ${_.sample(pool)!}` : _.sample(pool)!;

    // one more word would take it past the ceiling. starting over beats cutting a word in
    // half, and with words this short it happens rarely enough not to matter
    if (next.length > TEXT_MAX_LENGTH) {
      return wordsLine(pool);
    }

    line = next;
  }

  return line;
};

// read with fs rather than imported: node wants an import attribute for json, and a seed script
// is not worth the ceremony. cwd is the project root for every way this is started
const nounsFor = (language: LanguageName): string[] => {
  const file = path.join(process.cwd(), 'constants', 'languages', language, 'nouns.json');

  return Object.keys(JSON.parse(fs.readFileSync(file, 'utf8')) as Record<string, number>);
};

export const catalogue = (): Seed[] => {
  const english: Seed[] = [
    ...quotes.map(content => ({ content, source: 'quotes' as const, language: 'english' as const })),
    ...motivational.map(content => ({
      content,
      source: 'motivational' as const,
      language: 'english' as const,
    })),
  ];

  // russian gets word drills and nothing else for now: the corpus is scraped and the prose above
  // is not translated, so there is nothing honest to put under the other two sources yet
  const words = (['english', 'russian'] as const).flatMap(language => {
    const pool = nounsFor(language);

    return _.times(RANDOM_WORD_TEXTS, (): Seed => ({
      content: wordsLine(pool),
      source: 'random-words',
      language,
    }));
  });

  return [...english, ...words];
};

// the same bounds as the check constraint on the column. failing here names the offending text;
// failing in postgres names the constraint and leaves you counting characters by hand
export const validate = (rows: Seed[]) => {
  const bad = rows.filter(
    ({ content }) => content.length < TEXT_MIN_LENGTH || content.length > TEXT_MAX_LENGTH,
  );

  if (bad.length) {
    throw new Error(
      `${bad.length} text(s) outside ${TEXT_MIN_LENGTH}-${TEXT_MAX_LENGTH} characters:\n`
      + bad.map(({ content }) => `  ${content.length}: ${content.slice(0, 60)}…`).join('\n'),
    );
  }
};

const seed = async () => {
  const rows = catalogue();

  validate(rows);

  const existing = await db.$count(texts);

  if (existing) {
    // eslint-disable-next-line no-console
    console.log(
      `texts already has ${existing} row(s) — nothing done. empty the table first if you mean `
      + 'to replace the catalogue, and remember that typing_sessions.text_id points at these ids.',
    );

    return;
  }

  await db.insert(texts).values(rows);

  // eslint-disable-next-line no-console
  console.log(`seeded ${rows.length} texts.`);
};

// only when node was pointed at this file. `catalogue` and `validate` are exported above so that
// a check — or a test — can call them without going anywhere near the database
if (import.meta.url === pathToFileURL(process.argv[1]).href) {
  await seed();

  // the pool holds live sockets, and a script that does not end it hangs instead of exiting
  await closeDatabase();
}
