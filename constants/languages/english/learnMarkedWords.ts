// the learn mode's words with a mark inside them, which learnWords.json leaves out because it is
// letters only. the apostrophe and the hyphen live inside a word rather than after it, so they
// cannot be added to a word the way a full stop or a capital is — these are where those two are
// practised, and they turn up only once the level has opened every unit they are spelled with.
//
// common contractions, and compounds people actually hyphenate. `I` is a capital, so the four
// that carry it wait for capitals as well
export default [
  'don\'t', 'can\'t', 'won\'t', 'isn\'t', 'aren\'t', 'wasn\'t', 'weren\'t', 'hasn\'t',
  'haven\'t', 'hadn\'t', 'doesn\'t', 'didn\'t', 'couldn\'t', 'wouldn\'t', 'shouldn\'t',
  'it\'s', 'that\'s', 'there\'s', 'here\'s', 'what\'s', 'who\'s', 'let\'s', 'he\'s', 'she\'s',
  'we\'re', 'you\'re', 'they\'re', 'we\'ve', 'you\'ve', 'they\'ve', 'we\'ll', 'you\'ll',
  'they\'ll', 'he\'ll', 'she\'ll', 'it\'ll', 'you\'d', 'he\'d', 'she\'d', 'we\'d', 'they\'d',
  'o\'clock', 'I\'m', 'I\'ve', 'I\'ll', 'I\'d',

  'well-known', 'part-time', 'full-time', 'long-term', 'short-term', 'self-made', 'one-way',
  'two-way', 'so-called', 'up-to-date', 'follow-up', 'real-time', 'high-level', 'low-cost',
  'old-fashioned', 'warm-up', 'step-by-step', 'face-to-face', 'day-to-day', 'brother-in-law',
  'twenty-one', 'thirty-two', 'forty-five', 'ninety-nine', 'x-ray', 'self-aware', 'half-time',
  'left-handed', 'right-handed', 'first-class', 'second-hand', 'all-in-one',
];
