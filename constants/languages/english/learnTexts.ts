// the learn mode's connected prose, in the order its marks open. a passage is one thought in a
// line or two, and a lesson near the end of the course is a few of them. which ones depends on
// what is open, so the first group has nothing but capitals and full stops, and each group after
// it adds a mark, more than once to a passage where the sentence can carry it. the facts are
// facts: look one up before adding it.
//
// nothing here may use a character the course does not teach: no digits, no quotation marks, no
// dash, no curly apostrophe
export const passages = [
  'The kettle clicks off and the house goes quiet. For ten whole minutes nobody needs anything from you.',
  'Snow fell all night. By morning the street had forgotten every footprint and every car.',
  'Bread is flour and water and salt. The rest is time and somebody willing to get up early.',
  'The last train leaves at midnight. Plan the evening around it or bring good shoes.',
  'Honey can wait for years in the cupboard. The bees dry it so well that nothing can grow in it.',
  'An octopus has three hearts. Two push blood through the gills and the third looks after everything else.',
  'Write the date on the back of every photo. In thirty years somebody will thank you. It may well be you.',
  'A cat sleeps for most of the day and still looks tired at dinner.',
  'The word typewriter sits entirely on the top row of the keyboard. Try it and see.',
  'The keys f and j have small bumps. They are there so your fingers can find home without your eyes.',
  'Light from the sun takes about eight minutes to reach you. The warmth on your face is old news.',
  'Sharks are older than trees. They were hunting in the sea long before the first forest stood.',
  'The first computer mouse was a wooden box with one button and two wheels.',
  'Venus spins so slowly that its day is longer than its year.',
  'A frozen lake hums and cracks as it settles. People drive for hours just to listen.',
  'The lazy way is often the clever one. Somebody just had to look for it.',
  'Queue is the letter q followed by four that say nothing.',
  'Oxford had students before the Aztecs had an empire.',
  'Rain again. The garden is pleased.',

  'Pack a coat, a book and an apple. Everything else can be bought, borrowed or laughed about later.',
  'If the queue is long, the food is either very good, very cheap, or very slow.',
  'First you learn the rules, then the exceptions, and then why there were rules at all.',
  'The moon is leaving us, slowly, at about the speed your fingernails grow.',
  'Jazz was once called noise. Give it one quiet evening, a soft chair and no phone, and then decide.',
  'Botanically, a banana is a berry. A strawberry, for all its name, is not.',
  'An old clock ticks in the hall, four minutes slow, and nobody dares to fix it. The whole family is late together.',
  'Every summer the Eiffel Tower grows a little, as the iron warms, and every winter it shrinks back.',

  'Don\'t wait for a quiet week. There isn\'t one, so start on an ordinary Tuesday and don\'t tell anyone.',
  'My neighbour\'s dog knows every car on the road. He\'s only ever wrong about the postman\'s.',
  'A snail has thousands of teeth. You\'d never guess, and it won\'t say.',
  'They\'re digging up the road again. Nobody\'s sure why, and the signs aren\'t helping.',
  'Grandfather\'s watch doesn\'t run, but he winds it every night. He says it\'s good manners.',
  'It\'s Monday\'s fault, and we\'ll say no more. Tuesday\'s looking better, and Friday\'s just excellent.',
  'The cake didn\'t rise, the candles wouldn\'t light and the guests were late. It\'s still everyone\'s favourite party.',
  'You can\'t fold a sheet of paper in half more than a few times. You won\'t believe it until you\'ve tried.',

  'She kept a second-hand bike, a half-finished novel and a well-fed, bad-tempered cat.',
  'It was a one-way street in a one-horse town, so we saw all of it twice before we found the hotel.',
  'Grandma\'s hand-me-down recipe is stained, half-legible and, as far as anyone knows, perfect.',
  'The rain-soaked, last-minute, two-day trip is the one we still talk about.',
  'A left-handed guitar isn\'t just a right-handed one turned over. Ask anyone who\'s tried.',
  'Zip up. It\'s a red-nose, cold-fingers, hot-chocolate sort of day.',
  'The ten-minute job took a three-hour trip to the shop, a long-lost screwdriver and a brother-in-law.',
  'Take the long-term view. In ten years this half-baked plan will be a joke, and quite a good one.',

  'Who left the light on? Who ate the last biscuit? It wasn\'t the cat, though she looks guilty.',
  'What would you do with an extra hour? Read? Sleep? Most of us would lose it before lunch.',
  'Have you ever read the whole menu, then ordered the usual? You\'re in good company.',
  'Why is the sky blue? Air scatters blue light far more than it does red, so the blue comes at you from everywhere.',
  'Is a tomato a fruit? Is a cucumber? The botanist says yes, the cook says no, and the salad doesn\'t care.',
  'How big is a just-in-case bag? Always one size bigger than the trip.',
  'Where do odd socks go? Why only one of each? It\'s a well-kept secret, and the washing machine isn\'t talking.',
  'Why do zebras have stripes? To confuse lions? The best guess so far is flies, which find stripes hard to land on.',
  'Tea or coffee? Window or aisle? Some days the small questions are quite enough.',
];

// what the exam is typed from, one whole text at a time. each carries every letter and mark of the
// course, or a visitor could pass without once reaching for a j, and fills the exam's five lines —
// store/index.test.ts holds them to both
export const exams = [
  'Nobody remembers the exact day it happened. One week you were hunting for every key, and the next your hands just knew the way. It\'s quiet, this kind of progress. It hides in half-finished lessons and lazy evenings, and then it is simply there. Who would have guessed it on the first morning?',
  'The baker on our street gets up at four, long before the first bus. He doesn\'t own a mixer. Every loaf is kneaded by hand, the way his grandmother did it, and left to rise in a well-worn basket. Does it make a difference? Just look at the size of the queue outside, whatever the weather.',
  'If you want to see the stars, don\'t hurry. Eyes need about half an hour in the dark before the faintest ones appear, and one quick look at a phone puts you back where you began. Bring an extra jumper and something hot to drink. Then lie down in a far-off field and just gaze. Have you tried it lately?',
  'A letter takes longer than a message, and that\'s the best of it. You choose the paper, cross out a clumsy phrase and leave a hand-drawn map in the corner. Five days later someone finds an envelope on the mat. When did a quick text last make anybody freeze in the hall, just to read it again?',
  'Learning to ride a bike looks impossible, right until it isn\'t. You wobble, you graze a knee, you blame the road. Then somebody lets go of the saddle, and you are too busy to notice. Do you ever forget it? Not really. It\'s a quiet, well-kept skill, and it just waits for the next sunny day.',
];
