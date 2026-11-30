// what somebody sitting beside you would say about technique, and a few people who said the
// same thing better. none of it states a number of this app's (those are on the cards and in
// /help), so none of it goes stale when a constant moves.
//
// two lists, because they are read at two different moments. the advice sits beside the learn
// mode's figures and is read between lessons, hands still on the keys. a quote goes on the veil
// over a line nobody is typing into, in learn and practice both, for someone who has stepped
// away and has a moment. one count walks both, so each comes round again only once the rest of
// its own list has

// in the order a first visit meets it, so the most needed comes first
export const ADVICE: string[] = [
  'Keep your eyes on the screen, even when a key is hard to find. A slow key found without looking teaches your fingers more than a quick one you looked for.',
  'Rest your fingers on A S D F and J K L ;. The small bumps on F and J are there so you can find your place without looking.',
  'After each key, let the finger come back to the home row. Every reach then starts from the same place, and that is what your fingers learn.',
  'A miss costs more than a slow key, because the letter waits until you land it. Slow down to the pace where the misses stop.',
  'Your letters are scored on accuracy, not on speed. Get them right and the speed turns up on its own.',
  'Aim for an even rhythm rather than bursts. A pace you can hold for the whole line ends up faster than one you can’t.',
  'Each key belongs to one finger. Borrowing a neighbour feels quicker today and gets in your way later.',
  'Speed dips when a new letter arrives: it is the slowest key you have, and it turns up more often. It comes back as the letter settles in.',
  'Press lightly. A key struck harder goes down no sooner, and only tires your hands.',
  'Let your wrists float while you type rather than resting on the desk. Planted wrists turn every reach into a stretch.',
  'A little every day teaches your fingers more than a long sitting once a week.',
  'If your hands or wrists start to ache, stop for a while. A break is part of the practice, not time taken from it.',
];

export interface Quote {
  text: string;
  author: string;
}

// every one is a line its author is on record for. a famous line with a doubtful source stays
// out, however well it would fit
export const QUOTES: Quote[] = [
  {
    text: 'The things we have to learn before we can do them, we learn by doing them.',
    author: 'Aristotle',
  },
  {
    text: 'Be quick, but don’t hurry.',
    author: 'John Wooden',
  },
  {
    text: 'Civilization advances by extending the number of important operations which we can perform without thinking about them.',
    author: 'Alfred North Whitehead',
  },
  {
    text: 'Great works are performed not by strength but by perseverance.',
    author: 'Samuel Johnson',
  },
  {
    text: 'If you would be a good reader, read; if a writer, write.',
    author: 'Epictetus',
  },
  {
    text: 'Dripping water hollows out stone.',
    author: 'Ovid',
  },
];

// what a count has reached, as it reads on screen. the count runs on past the end of either
// list, so whoever holds it never has to know how long they are
export const adviceAt = (count: number) => ADVICE[count % ADVICE.length];

export const quoteAt = (count: number) => {
  const { text, author } = QUOTES[count % QUOTES.length];

  return `“${text}” — ${author}`;
};
