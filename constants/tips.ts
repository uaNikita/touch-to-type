// what somebody sitting beside you would say about technique, and a few people who said the same
// thing better. no advice states a number of this app's, so none goes stale when a constant moves,
// and a control is named the way its row names it.
//
// two lists, because they are read at two different moments: the advice between lessons, hands
// still on the keys, and a quote on the veil over a line nobody is typing into. one count walks
// both, so each comes round again only once the rest of its own list has

import type { Locale } from 'utils/locale';
import type en from './i18n/en.json';
import type { GuideSection } from './guide';

import germanQuotes from './quotes/de';
import englishQuotes from './quotes/en';
import russianQuotes from './quotes/ru';

// the words are `advice.items` in the message files, under these ids. the order and the links are
// the same in every language
type AdviceId = keyof typeof en.advice.items;

// advice that /guide backs with a study carries the section that does, and the page draws a link to
// it. advice a study contradicts is rewritten rather than linked, so nothing here says that sleep
// "locks in" a skill or that slowing down breaks a plateau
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

// a type rather than an interface, so that t() takes it as the values of a message
export type Quote = {
  text: string;
  // who said it, and for a line spoken by a character, the book it is spoken in
  author: string;
};

// every one keeps somebody going, cheers them up, or says something true about how a skill is
// learned. and every one is a line its author is on record for, in a book, a letter or a speech, or
// as told by somebody who heard it: a famous line with a doubtful source stays out. shuffled by
// theme, so two neighbours rarely say the same thing.
//
// a list per language rather than a translation per line: a line is kept only in a form its readers
// can trust, so the lists need not be the same length
const QUOTES: Record<Locale, Quote[]> = {
  en: englishQuotes, ru: russianQuotes, de: germanQuotes,
};

// the count runs on past the end of any list, so whoever holds it never has
// to know how long they are
export const adviceAt = (count: number): Advice => {
  const advice = ADVICE[count % ADVICE.length];

  return typeof advice === 'string' ? { id: advice } : advice;
};

export const quoteAt = (locale: Locale, count: number): Quote => {
  const quotes = QUOTES[locale];

  return quotes[count % quotes.length];
};
