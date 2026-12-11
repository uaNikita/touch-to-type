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

import type { GuideSection } from './guide';

// a piece of advice that /guide backs with a study carries the section that does, and the page
// draws a link to it. advice a study contradicts is rewritten rather than linked — sleep "locking
// in" a skill and slowing down to break a plateau were both here, and both are gone
export interface Advice {
  text: string;
  why?: GuideSection;
}

// in the order a first visit meets it, so the most needed comes first
export const ADVICE: (string | Required<Advice>)[] = [
  { text: 'Once a key is no longer new, keep your eyes on the screen even when it is hard to find. Looking is quicker today, and that is exactly what makes it hard to give up.', why: 'looking' },
  { text: 'Rest your fingers on A S D F and J K L ;. The small bumps on F and J are there so you can find your place without looking.', why: 'hands' },
  { text: 'Not sure of a key you have met before? Look at the keyboard on the screen rather than the one under your hands, and your eyes stay with the line.', why: 'looking' },
  { text: 'Each key belongs to one finger. Borrowing a neighbour feels quicker today and gets in your way later.', why: 'fingers' },
  'After each key, let the finger come back to the home row. Every reach then starts from the same place, and that is what your fingers learn.',
  'Keep your fingers curved, as if holding something small and round, so the tips meet the keys rather than the flat of the finger.',
  { text: 'In a lesson, a miss costs more than a slow key, because the letter waits until you land it. Here, ease off until the misses stop, and push your speed in Practice.', why: 'pace' },
  'A letter’s score is how often you hit it and how quickly you reach it. At the pace of a finger that knows the way, the time costs nothing; slower, and the score comes down in proportion, so a letter that takes twice as long keeps half. It is not a race.',
  'When a letter goes wrong, keep going. There is nothing to undo: the line simply waits for the right key.',
  'Press the space bar with a thumb, and let it rest just above the bar. A word then ends without either hand leaving its row.',
  'Sit with your feet flat and your forearms roughly level with the keys. Hunching over the keyboard tires your shoulders long before it tires your fingers.',
  'Don’t try to space every key evenly. Skilled typists are uneven: easy pairs fly and awkward ones take longer. What to get rid of is the hesitation, not the unevenness.',
  'Move only the finger that types. The rest of the hand stays near its keys, ready for the next one.',
  'For the top row, reach up with the finger rather than lifting the whole hand. It comes back to the home row on its own.',
  'For the bottom row, curl the finger down and in rather than sliding the whole hand towards you.',
  { text: 'It is normal for touch typing to feel slower than your old way for a while. It overtakes it, and then it stays ahead.', why: 'looking' },
  'If you used to type with two fingers, the old habit will try to come back whenever you hurry. Notice it, and slow down.',
  'When you’re unsure of a key, pause and find it rather than guess. A lucky guess teaches your fingers no more than a miss does.',
  'After a miss, don’t strike again straight away. A wrong letter usually means the finger went to the wrong place, so find the right one first.',
  'Press lightly. A key struck harder goes down no sooner, and only tires your hands.',
  'Let your wrists float while you type rather than resting on the desk. Planted wrists turn every reach into a stretch.',
  'Each index finger covers two columns. The inner one — T G B on the left, Y H N on the right — is where the wrong hand most often turns up.',
  'B belongs to the left index finger, even though it sits right in the middle. Reaching for it with the right hand is one of the commonest habits to unlearn.',
  { text: 'The first days are the slowest, and that says nothing except that they are the first days.', why: 'plateaus' },
  'Speed dips when a new letter arrives: it is the slowest key you have, and it turns up more often. It comes back as the letter settles in.',
  'The words in a lesson lean on the letters you find hardest. If a lesson feels unkind, that is why, and it means it is working.',
  'When one key keeps catching you out, slow down for that key alone. The letters around it can keep your usual pace.',
  'A new letter arrives only once every letter before it is steady. If one is taking its time, the row of letters above the line shows which.',
  'A letter’s score leans on your recent lessons more than old ones, so one bad lesson moves it only a little. Get it right for a while and the number follows.',
  { text: 'Keep the keyboard flat, with its little feet folded away. Raising the back bends your wrists up for every key you press.', why: 'body' },
  'Sit facing roughly the middle of the letter keys rather than the middle of the whole keyboard. Both hands then reach their rows evenly.',
  'Sit close enough that your elbows hang loosely at your sides rather than reaching forward to the keys.',
  'Now and then, notice your shoulders and your jaw. If they have crept up or tightened, let them go: tension slows the fingers it means to help.',
  'Breathe. It is easy to hold your breath through a hard word without noticing, and it shows up in your shoulders.',
  'Your little fingers are the weakest and have the most keys to cover, so they are usually the last to catch up. Give them the time.',
  'The ring finger shares tendons with its neighbours and is hard to move on its own. If it is your slowest, that is anatomy, not effort.',
  'Words that change hands, like “the”, come quickest. Words typed with one hand, like “were” or “only”, are slow for everyone — that is the keyboard, not you.',
  'When two letters in a row need the same finger, as in “ed” or “ce”, there is no way around the pause between them. Don’t rush it.',
  'Hit each key with a short tap and let it go. A key held down is a finger that can’t start the next one.',
  'Type what is there, not what you expect. A familiar word with one unusual letter is where the eyes skip ahead and the fingers follow them.',
  { text: 'Pairs of letters that come together often — th, he, in, er — soon start arriving as one movement. Let them; that is your fingers learning words instead of keys.', why: 'words' },
  'If a word trips you up every time, it is usually one pair of letters inside it. Find the pair, and the word gets easy.',
  'Don’t try to fix everything at once. Pick one thing for a sitting, like eyes on the screen or a thumb on the space bar, and let the rest be.',
  'Some days you will be slower than the day before. That is normal, and it says very little about where you will be next week.',
  'A long stare at the line dries your eyes. Blink, and look at something far away now and then; it rests them.',
  'If your chair has armrests, keep them low enough that they don’t push your shoulders up.',
  'Put the top of the screen at about eye level and straight ahead, so reading the line doesn’t bend your neck.',
  'Keep your nails short enough that the pad of the finger, not the nail, meets the key.',
  'Shake out your hands between lessons, and stretch your fingers gently. Stiff fingers miss more.',
  'Cold hands are slow hands. On a cold morning the first lesson is often the clumsiest, and that is the weather, not you.',
  { text: 'Tiredness hides skill you already have; it doesn’t take it away. Stop for the night, and it will be there in the morning.', why: 'rest' },
  { text: 'A little every day teaches your fingers more than a long sitting once a week.', why: 'sessions' },
  { text: 'Spread your practice over days rather than piling it into one. Your fingers remember better what they meet again after a pause.', why: 'sessions' },
  'Practise when you are fresh rather than at the end of a long day, when you can. A tired mind makes more mistakes, and your fingers learn those too.',
  'Keep the same time of day for practice if you can. A habit with its own place in the day is easier to keep.',
  { text: 'If the misses suddenly start piling up, that is tiredness talking. Stop for a while rather than pushing through.', why: 'rest' },
  'If you’re frustrated, stop for the day. Tomorrow starts fresh, and it usually goes better.',
  'Judge your progress over a week, not over one lesson. One lesson is a coin toss; a week is a direction.',
  { text: 'Don’t compare your speed with anyone else’s. Compare it with your own from last week.', why: 'goals' },
  'Your speed now is not your speed for good. Everyone who types fast was once exactly this slow.',
  'Nobody types without mistakes. Fast typists miss too; they just carry on.',
  { text: 'A week where the number won’t move is a plateau. It usually ends when you change something, not when you try harder at the same thing.', why: 'plateaus' },
  { text: 'When your speed stalls, push it: a few passages in Practice a little faster than is comfortable, misses and all. Then ease off a touch and clean them up.', why: 'pace' },
  'Speed is mostly not hesitating. Your fingers already move fast enough; what takes the time is deciding where to go.',
  'Learning a movement often feels like nothing is happening, and then suddenly something has. Both parts are the learning.',
  { text: 'Your hands learn the keyboard before your head does. Trust a finger that moves on its own, even when you couldn’t say where the key is.', why: 'hands' },
  'Notice when a letter stops needing a thought. That moment is the progress, whatever the figures say.',
  'If a lesson feels easy, notice that too. One day every lesson will feel like it.',
  { text: 'The lessons are words rather than rows of one key, because mixing letters is harder and it sticks better.', why: 'words' },
  'Letters you meet rarely, like q, x and z, take longer to settle simply because they come round less often.',
  'Your left hand types more than your right, in English and in Russian alike. Don’t be surprised if it tires first.',
  { text: 'Typing outside the lessons counts too. Write your next email without looking, slowly if you must.', why: 'keeping' },
  { text: 'When you type outside the lessons, the old habits will be waiting. Slow and right still counts for more than quick and looking.', why: 'keeping' },
  'Learn on the keyboard you type on most, if you can. Your fingers learn the distances of the board under them.',
  'A laptop keyboard and a desk one are laid out the same where it matters, so what you learn on one carries over to the other.',
  'A slow, steady beat can help while a new letter settles in. The Metronome in the gear beside the line keeps one; switch it off once the letter stops needing a thought.',
  'The gear beside the keyboard has a Keystroke sound, a click for every key that lands. Hearing a key go in is one less reason to look down at it.',
  'The line can be set the way you read best: another font, a heavier weight, a different caret. The gear beside the line has them.',
  'If the marks between words distract you, Whitespace in the gear beside the line can hide them.',
  'Light or dark, whichever is easier on your eyes. The switch is in the header.',
  'After a miss, the keyboard on the screen shows the key you hit. With Next key on, it also shows the one the line was waiting for.',
  'Now and then, try a lesson with one of the keyboard’s hints switched off in the gear beside it. If it goes nearly as well, leave it off.',
  'The Finger colours on the screen keyboard are a map. Once you know which finger owns a key without looking at the colour, the map has done its job.',
  'Typing fast is a side effect. The point is to stop thinking about the keyboard, so your attention can stay on what you’re writing.',
  'Enter belongs to the right little finger, a reach out to the right. Bring the finger straight back to ; after.',
  'Punctuation sits mostly under the right hand: the comma under the middle finger, the full stop under the ring finger. Learn them as carefully as the letters.',
  'The numbers are the longest reach on the board. Use the same finger for each column as for the letters below it.',
  'For a capital, hold Shift with the little finger of the other hand. The hand typing the letter then never has to stretch for both.',
  'A long word is only short pieces. Type it in the chunks your fingers already know.',
  'Once the letters come without searching, let your eyes run a word ahead of your fingers. That is what turns letters into words.',
  'Keep both hands on their keys even when one has nothing to do. A hand that drifts away has to find its place again.',
  'Practice gives you real sentences, with capitals and punctuation. Try it once the letters feel familiar.',
  'Race is the same typing against other people. It is good fun with a friend, and a fair test of whether you look down under pressure.',
  'With an account, the statistic page lists the keys you miss most. That list is a better guide than how a lesson felt.',
  'The statistic page also lists the keys you are slowest to reach. They are usually the far ones, and the far ones come last.',
  'Typing in your head counts a little too: on a walk, picture which finger each letter of a word would take.',
  'Stand up and move between sittings. Hands recover better when the rest of you moves too.',
  { text: 'If your hands or wrists start to ache, stop for a while. A break is part of the practice, not time taken from it.', why: 'body' },
  'You don’t have to think about every letter forever. That is the whole point: one day you won’t.',
];

export interface Quote {
  text: string;
  // who said it, and for a line spoken by a character, the book it is spoken in
  author: string;
}

// every one is there to keep somebody going, to cheer them up, or to say something true about how
// a skill is learned — a fine line about anything else stays out. and every one is a line its
// author is on record for, in a book, a letter or a speech, or as told by somebody who heard it:
// a famous line with a doubtful source stays out too, however well it would fit. a translated
// line is one common translation of it, and the list is shuffled by theme so two neighbours
// rarely say the same thing
export const QUOTES: Quote[] = [
  {
    text: 'The things we have to learn before we can do them, we learn by doing them.',
    author: 'Aristotle',
  },
  {
    text: 'A journey of a thousand miles begins with a single step.',
    author: 'Laozi',
  },
  {
    text: 'Be quick, but don’t hurry.',
    author: 'John Wooden',
  },
  {
    text: 'If you add only a little to a little and do this often, soon that little will become great.',
    author: 'Hesiod',
  },
  {
    text: 'Civilization advances by extending the number of important operations which we can perform without thinking about them.',
    author: 'Alfred North Whitehead',
  },
  {
    text: 'Make haste slowly.',
    author: 'Augustus',
  },
  {
    text: 'Great works are performed not by strength, but perseverance.',
    author: 'Samuel Johnson',
  },
  {
    text: 'The great thing, then, in all education, is to make our nervous system our ally instead of our enemy.',
    author: 'William James',
  },
  {
    text: 'If you would be a good reader, read; if a writer, write.',
    author: 'Epictetus',
  },
  {
    text: 'Ever tried. Ever failed. No matter. Try again. Fail again. Fail better.',
    author: 'Samuel Beckett',
  },
  {
    text: 'Do the thing, and you shall have the power.',
    author: 'Ralph Waldo Emerson',
  },
  {
    text: 'Without haste, but without rest.',
    author: 'Johann Wolfgang von Goethe',
  },
  {
    text: 'There is no easy way from the earth to the stars.',
    author: 'Seneca',
  },
  {
    text: 'I believe that we learn by practice.',
    author: 'Martha Graham',
  },
  {
    text: 'Dripping water hollows out stone.',
    author: 'Ovid',
  },
  {
    text: 'Write quickly and you will never write well, write well and you will soon write quickly.',
    author: 'Quintilian',
  },
  {
    text: 'Wisely and slow; they stumble that run fast.',
    author: 'William Shakespeare, Romeo and Juliet',
  },
  {
    text: 'Men become builders by building and lyre-players by playing the lyre.',
    author: 'Aristotle',
  },
  {
    text: 'Do not be desirous to have things done quickly. Desire to have things done quickly prevents their being done thoroughly.',
    author: 'Confucius',
  },
  {
    text: 'Isn’t it nice to think that tomorrow is a new day with no mistakes in it yet?',
    author: 'L. M. Montgomery, Anne of Green Gables',
  },
  {
    text: 'Habit is habit, and not to be flung out of the window by any man, but coaxed down-stairs a step at a time.',
    author: 'Mark Twain',
  },
  {
    text: 'When I first began cutting up oxen, all I could see was the ox itself. After three years I no longer saw the whole ox.',
    author: 'Zhuangzi',
  },
  {
    text: 'True ease in writing comes from art, not chance, as those move easiest who have learn’d to dance.',
    author: 'Alexander Pope',
  },
  {
    text: 'He has half the deed done, who has made a beginning.',
    author: 'Horace',
  },
  {
    text: 'O snail, climb Mount Fuji, but slowly, slowly.',
    author: 'Kobayashi Issa',
  },
  {
    text: 'If a thing is worth doing, it is worth doing badly.',
    author: 'G. K. Chesterton',
  },
  {
    text: 'No great thing is created suddenly, any more than a bunch of grapes or a fig.',
    author: 'Epictetus',
  },
  {
    text: 'The great doesn’t happen through impulse alone, and is a succession of little things that are brought together.',
    author: 'Vincent van Gogh',
  },
  {
    text: 'Without the accumulation of half-steps, a thousand miles cannot be covered.',
    author: 'Xunzi',
  },
  {
    text: 'Experience is the name every one gives to their mistakes.',
    author: 'Oscar Wilde, Lady Windermere’s Fan',
  },
  {
    text: 'Nothing is stronger than habit.',
    author: 'Ovid',
  },
  {
    text: 'Beginners should not hold two arrows. Each time you shoot, think only of hitting the mark with this one arrow.',
    author: 'Yoshida Kenkō',
  },
  {
    text: 'To learn and at due times to repeat what one has learnt, is that not after all a pleasure?',
    author: 'Confucius',
  },
  {
    text: 'Toil triumphed over every obstacle, unrelenting Toil.',
    author: 'Virgil',
  },
  {
    text: 'Little strokes fell great oaks.',
    author: 'Benjamin Franklin',
  },
  {
    text: 'It is not because things are difficult that we do not dare; it is because we do not dare that they are difficult.',
    author: 'Seneca',
  },
  {
    text: 'Begin at the beginning, and go on till you come to the end: then stop.',
    author: 'Lewis Carroll, Alice’s Adventures in Wonderland',
  },
  {
    text: 'Few things are impossible to diligence and skill.',
    author: 'Samuel Johnson',
  },
  {
    text: 'In the beginner’s mind there are many possibilities, but in the expert’s there are few.',
    author: 'Shunryu Suzuki',
  },
  {
    text: 'Never suffer an exception to occur till the new habit is securely rooted in your life.',
    author: 'William James',
  },
  {
    text: 'Hasten slowly, and without losing heart, put your work twenty times upon the anvil.',
    author: 'Nicolas Boileau',
  },
  {
    text: 'One swallow does not make a summer, nor does one day.',
    author: 'Aristotle',
  },
  {
    text: 'I was obliged to be industrious. Whoever is equally industrious will succeed equally well.',
    author: 'Johann Sebastian Bach',
  },
  {
    text: 'Things won are done; joy’s soul lies in the doing.',
    author: 'William Shakespeare, Troilus and Cressida',
  },
  {
    text: 'Deal with the difficult while it is still easy, and with the great while it is still small.',
    author: 'Laozi',
  },
  {
    text: 'If a thing is difficult to be accomplished by thyself, do not think that it is impossible for man: but if anything is possible for man… think that this can be attained by thyself too.',
    author: 'Marcus Aurelius',
  },
  {
    text: 'Making one cut and then giving up, not even a piece of rotten wood can be severed; if one keeps at it, even metal and stone can be engraved.',
    author: 'Xunzi',
  },
  {
    text: 'The strongest of all warriors are these two — Time and Patience.',
    author: 'Leo Tolstoy, War and Peace',
  },
  {
    text: 'It is not enough to know, we must also apply; it is not enough to will, we must also do.',
    author: 'Johann Wolfgang von Goethe',
  },
  {
    text: 'Well-being is attained by little and little, and nevertheless it is no little thing itself.',
    author: 'Zeno of Citium',
  },
  {
    text: 'I’m not afraid of storms, for I’m learning how to sail my ship.',
    author: 'Louisa May Alcott, Little Women',
  },
  {
    text: 'Every habit and faculty is maintained and increased by the corresponding actions: the habit of walking by walking, the habit of running by running.',
    author: 'Epictetus',
  },
  {
    text: 'To win a race, the swiftness of a dart availeth not without a timely start.',
    author: 'Jean de La Fontaine',
  },
  {
    text: 'Knowledge must come through action; thou canst have no test which is not fanciful, save by trial.',
    author: 'Sophocles',
  },
  {
    text: 'How poor are they that have not patience! What wound did ever heal but by degrees?',
    author: 'William Shakespeare, Othello',
  },
  {
    text: 'Learning without thought is labour lost; thought without learning is perilous.',
    author: 'Confucius',
  },
  {
    text: 'The reward of a thing well done is to have done it.',
    author: 'Ralph Waldo Emerson',
  },
  {
    text: 'Never a day without a line.',
    author: 'a proverb Pliny the Elder traces to Apelles',
  },
  {
    text: 'If you hear a voice within you say ‘you are not a painter,’ then by all means paint, lad, and that voice will be silenced.',
    author: 'Vincent van Gogh',
  },
  {
    text: 'Perseverance is more prevailing than violence; and many things which cannot be overcome when they are together, yield themselves up when taken little by little.',
    author: 'Plutarch',
  },
  {
    text: 'The beginning is the most important part of any work.',
    author: 'Plato',
  },
  {
    text: 'Learn to labor and to wait.',
    author: 'Henry Wadsworth Longfellow',
  },
  {
    text: 'Be patient and tough; some day this pain will be useful to you.',
    author: 'Ovid',
  },
  {
    text: 'The mechanic, who wishes to do his work well, must first sharpen his tools.',
    author: 'Confucius',
  },
  {
    text: 'If you have great talents, industry will improve them; if you have but moderate abilities, industry will supply their deficiency.',
    author: 'Joshua Reynolds',
  },
  {
    text: 'Nothing will ever be attempted, if all possible objections must be first overcome.',
    author: 'Samuel Johnson',
  },
  {
    text: 'Perhaps one day it will be a pleasure to remember even these things.',
    author: 'Virgil',
  },
  {
    text: 'As long as you live, keep learning how to live.',
    author: 'Seneca',
  },
  {
    text: 'Genius is one per cent inspiration, ninety-nine per cent perspiration.',
    author: 'Thomas Edison',
  },
  {
    text: 'I often tell young ladies, that no excellence in music is to be acquired without constant practice.',
    author: 'Jane Austen, Pride and Prejudice',
  },
  {
    text: 'Never in any case whatever is a genuine effort of the attention wasted.',
    author: 'Simone Weil',
  },
  {
    text: 'To travel hopefully is a better thing than to arrive.',
    author: 'Robert Louis Stevenson',
  },
  {
    text: 'To dig the well to a depth of seventy-two cubits, and stop without reaching the spring, is after all throwing away the well.',
    author: 'Mencius',
  },
  {
    text: 'Don’t let what you cannot do interfere with what you can do.',
    author: 'John Wooden',
  },
  {
    text: 'They can because they think they can.',
    author: 'Virgil',
  },
  {
    text: 'Genius (which means transcendent capacity of taking trouble, first of all)',
    author: 'Thomas Carlyle',
  },
  {
    text: 'The best thing for being sad is to learn something.',
    author: 'T. H. White, The Once and Future King',
  },
  {
    text: 'The best way out is always through.',
    author: 'Robert Frost, A Servant to Servants',
  },
  {
    text: 'Seize the very first possible opportunity to act on every resolution you make.',
    author: 'William James',
  },
  {
    text: 'How use doth breed a habit in a man!',
    author: 'William Shakespeare, The Two Gentlemen of Verona',
  },
  {
    text: 'Learning must never stop.',
    author: 'Xunzi',
  },
  {
    text: 'That’s the reason they’re called lessons, because they lessen from day to day.',
    author: 'Lewis Carroll, Alice’s Adventures in Wonderland',
  },
  {
    text: 'Between us and goodness the gods have placed the sweat of our brows.',
    author: 'Hesiod',
  },
  {
    text: 'Inspiration is for amateurs — the rest of us just show up and get to work.',
    author: 'Chuck Close',
  },
  {
    text: 'It is not your duty to finish the work, but neither are you free to desist from it.',
    author: 'Rabbi Tarfon',
  },
  {
    text: 'The true art of memory is the art of attention.',
    author: 'Samuel Johnson',
  },
  {
    text: 'The roots of education are bitter, but the fruit is sweet.',
    author: 'Aristotle, as Diogenes Laertius tells it',
  },
  {
    text: 'The heights by great men reached and kept were not attained by sudden flight, but they, while their companions slept, were toiling upward in the night.',
    author: 'Henry Wadsworth Longfellow',
  },
  {
    text: 'Work is no disgrace: it is idleness which is a disgrace.',
    author: 'Hesiod',
  },
  {
    text: 'Craftsmen do not hold their apprentices down to theories; they put them to work without delay so that they may learn to forge metal by forging, to carve by carving, to paint by painting.',
    author: 'John Amos Comenius',
  },
  {
    text: 'Learning is not attained by chance, it must be sought for with ardour and attended to with diligence.',
    author: 'Abigail Adams',
  },
  {
    text: 'Never forget the beginner’s mind.',
    author: 'Zeami',
  },
  {
    text: 'Do not disturb thyself by thinking of the whole of thy life.',
    author: 'Marcus Aurelius',
  },
  {
    text: 'Diligence is the mother of good luck.',
    author: 'Benjamin Franklin',
  },
  {
    text: 'It is good to have an end to journey toward; but it is the journey that matters, in the end.',
    author: 'Ursula K. Le Guin',
  },
  {
    text: '…so that experience, from taking thought, might little by little forge all manner of skills.',
    author: 'Virgil',
  },
  {
    text: 'If not now, when?',
    author: 'Hillel',
  },
  {
    text: 'Ah, but a man’s reach should exceed his grasp, or what’s a heaven for?',
    author: 'Robert Browning',
  },
  {
    text: 'There are more things likely to frighten us than there are to crush us; we suffer more often in imagination than in reality.',
    author: 'Seneca',
  },
  {
    text: 'To strive, to seek, to find, and not to yield.',
    author: 'Alfred, Lord Tennyson',
  },
];

// what a count has reached, as it reads on screen. the count runs on past the end of either
// list, so whoever holds it never has to know how long they are
export const adviceAt = (count: number): Advice => {
  const advice = ADVICE[count % ADVICE.length];

  return typeof advice === 'string' ? { text: advice } : advice;
};

export const quoteAt = (count: number) => {
  const { text, author } = QUOTES[count % QUOTES.length];

  return `“${text}” — ${author}`;
};
