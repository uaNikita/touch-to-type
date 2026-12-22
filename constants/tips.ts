// what somebody sitting beside you would say about technique, and a few people who said the
// same thing better. none of it states a number of this app's (those are on the cards and in
// /help), so none of it goes stale when a constant moves. a control is named the way its row
// names it, so the advice can be followed.
//
// two lists, because they are read at two different moments. the advice sits beside the learn
// mode's figures and is read between lessons, hands still on the keys. a quote goes on the veil
// over a line nobody is typing into, in learn and practice both, for someone who has stepped
// away and has a moment. one count walks both, so each comes round again only once the rest of
// its own list has

import type { Locale } from 'utils/locale';
import type en from './i18n/en.json';
import type { GuideSection } from './guide';

import germanQuotes from './quotes/de';
import englishQuotes from './quotes/en';
import russianQuotes from './quotes/ru';

// the words are `advice.items` in the message files, under these ids. the order and the links
// stay here, since they are the same in every language
type AdviceId = keyof typeof en.advice.items;

// a piece of advice that /guide backs with a study carries the section that does, and the page
// draws a link to it. advice a study contradicts is rewritten rather than linked — sleep "locking
// in" a skill and slowing down to break a plateau were both here, and both are gone
export interface Advice {
  id: AdviceId;
  why?: GuideSection;
}

// in the order a first visit meets it, so the most needed comes first
const ADVICE: (AdviceId | Required<Advice>)[] = [
  { id: 'eyesOnScreen', why: 'looking' },
  { id: 'homeRow', why: 'hands' },
  { id: 'screenKeyboard', why: 'looking' },
  { id: 'oneFinger', why: 'fingers' },
  'comeBack',
  'curved',
  { id: 'missCostsMore', why: 'pace' },
  'letterScore',
  'keepGoing',
  'thumbOnSpace',
  'sitting',
  'uneven',
  'onlyTheFinger',
  'topRow',
  'bottomRow',
  { id: 'slowerAtFirst', why: 'looking' },
  'oldHabit',
  'pauseNotGuess',
  'afterAMiss',
  'pressLightly',
  'floatingWrists',
  'innerColumn',
  'middleKey',
  { id: 'firstDays', why: 'plateaus' },
  'newLetterDip',
  'unkindLessons',
  'oneKeySlow',
  'steadyFirst',
  'recentLessons',
  { id: 'flatKeyboard', why: 'body' },
  'faceTheLetters',
  'elbows',
  'shoulders',
  'breathe',
  'littleFingers',
  'ringFinger',
  'alternatingHands',
  'sameFinger',
  'shortTap',
  'typeWhatIsThere',
  { id: 'pairs', why: 'words' },
  'trickyWord',
  'oneThing',
  'slowerDays',
  'eyes',
  'armrests',
  'screenHeight',
  'nails',
  'shakeOut',
  'coldHands',
  { id: 'tiredness', why: 'rest' },
  { id: 'littleEveryDay', why: 'sessions' },
  { id: 'spread', why: 'sessions' },
  'fresh',
  'sameTime',
  { id: 'missesPileUp', why: 'rest' },
  'frustrated',
  'week',
  { id: 'compare', why: 'goals' },
  'notForGood',
  'nobodyPerfect',
  { id: 'plateau', why: 'plateaus' },
  { id: 'pushIt', why: 'pace' },
  'hesitation',
  'nothingHappening',
  { id: 'trustHands', why: 'hands' },
  'noThought',
  'easyLesson',
  { id: 'mixedWords', why: 'words' },
  'rareLetters',
  'leftHand',
  { id: 'outside', why: 'keeping' },
  { id: 'oldHabitsWaiting', why: 'keeping' },
  'sameKeyboard',
  'laptop',
  'metronome',
  'sound',
  'lineLook',
  'whitespace',
  'theme',
  'missShown',
  'hintOff',
  'fingerColours',
  'sideEffect',
  'enter',
  'punctuation',
  'numbers',
  'capitals',
  'longWord',
  'readAhead',
  'bothHands',
  'practice',
  'race',
  'missedMost',
  'slowest',
  'inYourHead',
  'standUp',
  { id: 'ache', why: 'body' },
  'oneDay',
];

// a type rather than an interface, so it can be handed to t() as the values a message takes
export type Quote = {
  text: string;
  // who said it, and for a line spoken by a character, the book it is spoken in
  author: string;
};

// every one is there to keep somebody going, to cheer them up, or to say something true about how
// a skill is learned — a fine line about anything else stays out. and every one is a line its
// author is on record for, in a book, a letter or a speech, or as told by somebody who heard it:
// a famous line with a doubtful source stays out too, however well it would fit. a translated
// line is one common translation of it, and the list is shuffled by theme so two neighbours
// rarely say the same thing.
//
// a list per language rather than a translation per line: a line is kept only in a form its
// readers can trust, so the lists need not be the same length
const QUOTES: Record<Locale, Quote[]> = {
  en: englishQuotes, ru: russianQuotes, de: germanQuotes,
};

// what a count has reached. the count runs on past the end of any list, so whoever holds it
// never has to know how long they are
export const adviceAt = (count: number): Advice => {
  const advice = ADVICE[count % ADVICE.length];

  return typeof advice === 'string' ? { id: advice } : advice;
};

export const quoteAt = (locale: Locale, count: number): Quote => {
  const quotes = QUOTES[locale];

  return quotes[count % quotes.length];
};
