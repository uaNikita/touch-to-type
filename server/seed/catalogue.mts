// the catalogue's contents, and the script that puts them in the database: `npm run db-seed`.
//
// this is content rather than schema, so it is a script and not a migration — a migration would
// mean a new one every time a text is added, and drizzle's journal is a poor place to keep
// prose. over a catalogue that already has rows it only adds a language that has none, and
// changes nothing else unless you say `--replace`: `typing_sessions.text_id` points at these ids,
// and re-seeding on top would quietly rewrite what a visitor has typed.
//
// every row here is a sentence somebody might be glad to have read. that is the whole rule the
// catalogue is written to, and it is a rule about the race as much as about practice: the two
// modes draw on the same rows, and a race is the one place a visitor is handed a text while
// somebody else is watching them type it. there used to be a third kind here, `random-words` —
// a line of nouns joined out of the scraped corpus — and what it actually produced was
// `losing best bhva depicted michaud vancouver`: scraped proper nouns and fragments, with
// nothing to follow and nothing to remember. a drill of that shape is what the learn mode is
// for, and its words come from a curated list.
//
// node runs this file itself, so every relative import names its extension and nothing here
// goes through an alias.

import { pathToFileURL } from 'node:url';

import db, { closeDatabase } from '../database.mts';
import { texts } from '../schema.mts';

import { TEXT_MAX_LENGTH, TEXT_MIN_LENGTH, TEXT_SOURCES } from '../../constants/texts.ts';
import type { TextSource } from '../../constants/texts.ts';
import { LANGUAGE_NAMES } from '../../constants/languages/types.ts';
import type { LanguageName } from '../../constants/languages/types.ts';

interface Seed {
  content: string;
  source: TextSource;
  language: LanguageName;
}

// one group per source, and the type is what makes a new source impossible to half-add: adding a
// value to TEXT_SOURCES without writing anything under it is a typecheck error here rather than
// a language that quietly has fewer texts than the other one
type Groups = Record<TextSource, string[]>;

// quotes are unattributed on purpose. `source` says what kind of writing a text is, which is all
// the mode needs, and a wrong name under a right sentence is worse than no name at all.
// motivational and facts are written for this app, so there is nothing to attribute
const english: Groups = {
  quotes: [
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

    'The obstacle is the way, which sounds like a riddle right up until the day you notice that '
    + 'the difficult part of a thing is also the only door into it.',

    'Perfection is not attainable, but if you chase perfection you will catch excellence, and '
    + 'excellence turns out to be plenty for very nearly everything.',

    'A ship in harbour is safe, but that is not what ships are built for, and on a long enough '
    + 'view it is not what anybody else is built for either.',

    'Nothing worth having comes without some kind of fight. You have to go through the years '
    + 'when nothing is working to arrive at the ones where it does.',
  ],

  motivational: [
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

    'Progress is not a straight line and nobody ever promised that it would be. A bad session is '
    + 'data, and the next one is where you get to spend it.',

    'Type the word, not the letters. Once a common word travels as one movement, whole sentences '
    + 'begin arriving faster than you could spell them out.',

    'Comfort is where the practice stops working. Push the pace until it feels slightly wrong, '
    + 'hold it there, and let your accuracy catch up with you.',

    'Ten minutes today beats an hour next Sunday. Hands remember how often far better than they '
    + 'remember how long, and they forgive a short session.',
  ],

  facts: [
    'Honey never spoils. Archaeologists have opened jars sealed in Egyptian tombs three thousand '
    + 'years ago and found the contents perfectly edible.',

    'An octopus has three hearts and blue blood. Two of them pump to the gills and the third to '
    + 'the body, and it stops beating whenever the animal swims.',

    'A day on Venus is longer than its year. The planet turns so slowly that it finishes a whole '
    + 'orbit of the sun before it completes a single rotation.',

    'Sharks are older than trees. They had been swimming for tens of millions of years before '
    + 'the first thing any of us would call a tree stood up on land.',

    'The Eiffel Tower grows in summer. Iron expands in the heat, so the top of it stands some '
    + 'fifteen centimetres higher in July than it does in January.',

    'Lake Baikal holds a fifth of all the unfrozen fresh water on the surface of the earth, '
    + 'and it is deep enough to swallow the tallest building anybody has ever managed to build.',

    'A cloud can weigh several hundred tonnes. It floats not because the water in it stopped '
    + 'being water, but because the air underneath it is heavier still.',

    'The moon is drifting away from us by about four centimetres a year, so every eclipse you '
    + 'have watched was a little larger than the ones your grandchildren get.',

    'Sound travels roughly four times faster in water than in air, which is how one whale can '
    + 'hold a conversation with another a hundred kilometres away.',

    'Your stomach replaces its own lining every few days. Without that, the acid it holds would '
    + 'start digesting the organ producing it inside of a week.',

    'Wombats leave cube-shaped droppings. The animal packs them into that shape so that they sit '
    + 'on a rock or a log without rolling off, which is how it marks its ground.',

    'Bananas are berries and strawberries are not. Botany draws its lines around the way a fruit '
    + 'forms, and almost nothing in the supermarket agrees with it.',
  ],
};

// russian is written rather than translated, for the same reason the quotes are unattributed: a
// sentence carried across a language by hand reads like neither of them. only letters, commas
// and full stops, which is every punctuation mark both russian layouts actually have a key for
const russian: Groups = {
  quotes: [
    'Дорога в тысячу ли начинается с первого шага, и тот, кто так и не вышел из дома, навсегда '
    + 'останется ровно там, откуда собирался идти.',

    'Мы есть то, что мы делаем постоянно. Мастерство складывается не из поступков, а из '
    + 'привычки, собранной из мелочей, которым никто не догадывается аплодировать.',

    'Упади семь раз, поднимись восемь. Считать не так важно, как вставать, а вставать становится '
    + 'легче каждый раз, когда выясняется, что это возможно.',

    'Лучшее время посадить дерево было двадцать лет назад. Второе лучшее время сейчас, и оно '
    + 'остается свободным каждый день, сколько бы лет ни прошло.',

    'Наше знание похоже на каплю, а незнание на целый океан. Приятно тут одно, что капля '
    + 'растет ровно столько, сколько человек согласен плавать.',

    'Познание себя начинает всякую мудрость и остается самой долгой ее частью, ведь нет '
    + 'никого, кто менее охотно говорит вам правду, чем вы сами.',

    'Дело не в том, что я так умен. Просто я остаюсь с задачей дольше остальных, и почти все, что '
    + 'похоже на талант, сводится к отказу уйти на трудном месте.',

    'Хорошо получается только то, что любишь, а узнать, что именно, можно только если '
    + 'перебирать занятия, пока одно из них не откажется вас отпускать.',
  ],

  motivational: [
    'Скорость приходит как побочный эффект. Попадайте в нужную клавишу каждый раз, и темп '
    + 'появится сам, в одну из недель, когда вы перестанете его измерять.',

    'Руки учатся, пока вам скучно. Скучную середину упражнения не стоит пропускать, именно '
    + 'там и происходит вся работа, а не в тех местах, которые кажутся полезными.',

    'Замедляйтесь, пока ошибки не закончатся, и оставайтесь там подольше. Плохо выученная точность '
    + 'станет привычкой, которую придется разучивать дважды.',

    'Смотрите на экран, а не на пальцы. Примерно неделю будет хуже, а потом станет никак, и '
    + 'ровно ради этого все и затевалось.',

    'Одна трудная буква стоит десяти простых. Найдите клавишу, на которой вы медлите, и отдайте ей '
    + 'время, которое собирались потратить на знакомые.',

    'В первый день хорошо не печатает никто, и плохо не печатает никто вечно. Между этими двумя '
    + 'фразами лежит некоторое число ничем не примечательных вечеров.',

    'Отдых входит в тренировку. Уставшие руки не учатся ничему, а короткая прогулка вылечила '
    + 'больше плато, чем еще один час того же упражнения.',

    'Клавиатуре все равно, что вы о ней сегодня думаете. Сядьте, наберите один текст аккуратно, и '
    + 'пусть на сегодня этого будет достаточно.',
  ],

  facts: [
    'Мед не портится. Археологи открывали сосуды, запечатанные в египетских усыпальницах три '
    + 'тысячи лет назад, и содержимое оказывалось вполне съедобным.',

    'У осьминога три сердца и синяя кровь. Два качают ее к жабрам, третье к телу, и оно '
    + 'останавливается всякий раз, когда осьминог плывет.',

    'Сутки на Венере длиннее года. Планета вращается так медленно, что успевает обойти солнце '
    + 'раньше, чем завершает один поворот вокруг своей оси.',

    'Акулы старше деревьев. Они плавали уже десятки миллионов лет, когда на суше встало первое '
    + 'растение, которое мы согласились бы назвать деревом.',

    'Байкал держит пятую часть всей незамерзшей пресной воды на поверхности земли, '
    + 'и он достаточно глубок, чтобы спрятать в себе самое высокое здание, какое сумели построить '
    + 'люди.',

    'Эйфелева башня летом выше. Железо расширяется в жару, и вершина стоит примерно на пятнадцать '
    + 'сантиметров выше в июле, чем в январе.',

    'Облако весит несколько сотен тонн. Оно держится не потому, что вода в нем перестала быть '
    + 'водой, а потому, что воздух под ним еще тяжелее.',

    'Луна отходит от нас примерно на четыре сантиметра в год. Каждое затмение, которое вы видели, '
    + 'было чуть больше того, что достанется вашим внукам.',
  ],
};

// german is written rather than translated too, and keeps to the same marks russian does —
// letters, commas and full stops — though its layout has a key for more. the quotes are
// proverbs, carried on a sentence further, as russian's are
const german: Groups = {
  quotes: [
    'Übung macht den Meister. Das Sprichwort verschweigt nur, dass der Meister die meiste Zeit '
    + 'gar nicht merkt, wie er einer wird.',

    'Aller Anfang ist schwer, aber er ist auch der einzige Teil, den man nicht überspringen kann. '
    + 'Wer ihn hinter sich hat, hat das Schwerste geschafft.',

    'Steter Tropfen höhlt den Stein. Nicht durch Kraft, sondern weil er nie aufhört, und das ist '
    + 'eine Fähigkeit, die jeder lernen kann.',

    'Gut Ding will Weile haben. Was schnell entsteht, vergeht oft genauso schnell, und was langsam '
    + 'wächst, hält meistens länger.',

    'Rom wurde auch nicht an einem Tag erbaut. Aber an jedem einzelnen Tag hat jemand einen Stein '
    + 'auf den anderen gesetzt.',

    'Wer rastet, der rostet. Das gilt für Gelenke genauso wie für Finger, und für den Kopf '
    + 'vielleicht am allermeisten.',

    'Eile mit Weile. Wer zu schnell tippt, verbringt die gewonnene Zeit mit der Rücktaste und '
    + 'kommt am Ende später an als alle anderen.',

    'Ohne Fleiß kein Preis. Nur ist der Fleiß selten so anstrengend, wie man ihn sich vorher '
    + 'ausmalt, sobald man einmal angefangen hat.',
  ],

  motivational: [
    'Die Hände lernen, während du dich langweilst. Die langweilige Mitte einer Übung ist genau der '
    + 'Teil, in dem die eigentliche Arbeit passiert.',

    'Werde langsamer, bis die Fehler verschwinden, und bleib eine Weile dort. Ungenau Gelerntes '
    + 'wird zur Gewohnheit, die man zweimal verlernen muss.',

    'Schau auf den Bildschirm, nicht auf die Finger. Etwa eine Woche lang wird es schlechter, '
    + 'danach besser, und genau darum geht es.',

    'Ein schwieriger Buchstabe ist zehn leichte wert. Such die Taste, bei der du zögerst, und gib '
    + 'ihr die Zeit, die du für die bekannten eingeplant hattest.',

    'Am ersten Tag tippt niemand gut, und niemand tippt für immer schlecht. Zwischen diesen beiden '
    + 'Sätzen liegen ein paar ganz gewöhnliche Abende.',

    'Pausen gehören zum Training. Müde Hände lernen nichts, und ein kurzer Spaziergang hat schon '
    + 'mehr Stillstand beendet als eine weitere Stunde Übung.',

    'Der Tastatur ist egal, was du heute von ihr hältst. Setz dich hin, tipp einen Text sorgfältig '
    + 'ab, und lass das für heute genug sein.',

    'Zehn Minuten am Tag bringen mehr als zwei Stunden am Sonntag. Die Finger behalten kurze, '
    + 'häufige Besuche besser als lange, seltene.',
  ],

  facts: [
    'Honig enthält so wenig Wasser, dass Bakterien darin kaum überleben. Gut verschlossen hält er '
    + 'sich jahrelang, ohne zu verderben.',

    'Ein Oktopus hat drei Herzen und blaues Blut. Zwei Herzen pumpen das Blut durch die Kiemen, '
    + 'das dritte versorgt den restlichen Körper.',

    'Die Venus dreht sich so langsam um sich selbst, dass ein Tag dort länger dauert als ein ganzes '
    + 'Jahr, also ein Umlauf um die Sonne.',

    'Haie gab es schon, bevor es Bäume gab. Sie schwammen durch die Meere, lange bevor an Land der '
    + 'erste Wald wuchs.',

    'Bananen sind botanisch gesehen Beeren, Erdbeeren dagegen nicht. Die Botanik zieht ihre Grenzen '
    + 'nach dem Aufbau der Frucht, nicht nach dem Geschmack.',

    'Der Eiffelturm ist im Sommer einige Zentimeter höher als im Winter, weil sich sein Eisen in '
    + 'der Wärme ausdehnt und in der Kälte wieder zusammenzieht.',

    'Das Licht der Sonne braucht etwa acht Minuten bis zur Erde. Wer einen Sonnenuntergang '
    + 'betrachtet, sieht also eine Sonne, die acht Minuten alt ist.',

    'In der Schweiz schreibt man seit Jahrzehnten kein ß mehr. Dort steht Strasse statt Straße, '
    + 'und das Schweizer Hochdeutsch kommt bestens ohne ihn aus.',
  ],
};

const groupsFor: Record<LanguageName, Groups> = { english, russian, german };

export const catalogue = (): Seed[] => LANGUAGE_NAMES.flatMap(
  language => TEXT_SOURCES.flatMap(
    source => groupsFor[language][source].map((content): Seed => ({ content, source, language })),
  ),
);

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

  // `--replace` is how a catalogue that has grown reaches a database that already has the old
  // one. it is not the default because of what the delete costs: `text_id` is `on delete set
  // null` in both `typing_sessions` and `race_results`, so every past session forgets which
  // text it was typed on — which the statistic does not mind and `pickText` does, since a
  // visitor is then offered texts they have already been through
  const replace = process.argv.includes('--replace');

  if (existing && !replace) {
    // a language the catalogue has no rows in yet costs nothing to add: no session points at a
    // text that does not exist. this is how a new language reaches a database that has the others
    const there = new Set((await db.selectDistinct({ language: texts.language }).from(texts))
      .map(({ language }) => language));
    const added = rows.filter(({ language }) => !there.has(language));

    if (added.length) {
      await db.insert(texts).values(added);

      // eslint-disable-next-line no-console
      console.log(`added ${added.length} text(s) in ${[...new Set(added.map(({ language }) => language))].join(', ')}, `
        + `and left the ${existing} already there as they were.`);

      return;
    }

    // eslint-disable-next-line no-console
    console.log(
      `texts already has ${existing} row(s) — nothing done. pass --replace to swap the catalogue `
      + 'out, and note that past sessions will lose which text they were typed on.',
    );

    return;
  }

  if (existing) {
    await db.delete(texts);

    // eslint-disable-next-line no-console
    console.log(`removed ${existing} old text(s).`);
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
