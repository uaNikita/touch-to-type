// the catalogue's contents, and the script that puts them in the database: `npm run db-seed`.
//
// this is content rather than schema, so it is a script and not a migration — a migration would
// mean a new one every time a text is added, and drizzle's journal is a poor place to keep
// prose. it makes the table say what this file says, and nothing more than that: a text already
// there keeps its row, because `typing_sessions.text_id` points at these ids. so a deploy can run
// it every time, and an edited text is the old one gone and a new one in its place — the sessions
// typed on the old one keep their keystrokes and forget which text they were.
//
// every row here is a sentence somebody might be glad to have read. that is the whole rule the
// catalogue is written to, and it is a rule about the race as much as about practice: the two
// modes draw on the same rows, and a race is the one place a visitor is handed a text while
// somebody else is watching them type it. don't add random words: a drill of that shape is
// what the learn mode is for, and its words come from a curated list.
//
// node runs this file itself, so every relative import names its extension and nothing here
// goes through an alias.

import { pathToFileURL } from 'node:url';

import { inArray } from 'drizzle-orm';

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

    'Little by little, the bird builds its nest. No single twig looks like a home, and yet one '
    + 'evening there is somewhere warm to come back to.',

    'Smooth seas never made a skilled sailor. Nobody asks for the rough ones, but it is always '
    + 'those that turn up later in the stories.',

    'Many hands make light work, and one pair of patient hands, given enough evenings, will '
    + 'usually get to the end of the same work as well.',

    'A watched pot never boils, or at least it never seems to. Put the lid on, do something '
    + 'useful, and let time get on with its half of the job.',

    'Measure twice and cut once. The second measurement feels like wasted time only until the day '
    + 'it saves you a whole plank of good wood.',

    'The darkest hour is just before the dawn, people say. It is not strictly true of the sky, but '
    + 'it has kept a great many people walking.',

    'Old habits die hard, which is bad news about the poor ones and very good news about every '
    + 'good one you take the trouble to build.',

    'You cannot step into the same river twice. The water has moved on and so have you, which is '
    + 'the best reason there is to go back and try.',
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

    'Read a few words ahead of your hands. The eyes choose the road, the fingers only follow it, '
    + 'and they do it better when nothing surprises them.',

    'A mistake is a message with an address on it. It names the exact key that needs your '
    + 'attention, which is more than most teachers can do.',

    'Keep your shoulders down and your wrists loose. Tension never made anybody faster, it only '
    + 'makes the last ten minutes longer than the first.',

    'There will be an evening when you finish a line and realise you never thought about a single '
    + 'key. Everything before it was the way there.',

    'Do not race the person at the next desk. Race the version of you that sat down here last '
    + 'month, because that is the only fair contest around.',

    'An even pace beats a fast start. Let every key take about the same time, and the words will '
    + 'begin to walk instead of stumbling.',

    'When a word keeps tripping you, type it slowly three times and move on. Persistence is useful '
    + 'here, and stubbornness is not.',

    'Stop while it is still going well. Tomorrow is easier to begin when the last thing your hands '
    + 'remember is a line that came out clean.',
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

    'Light needs a little over eight minutes to get here from the sun, so the sun you see is '
    + 'always the sun as it was eight minutes ago.',

    'The shortest war in history was over in less than an hour. Britain and Zanzibar fought it one '
    + 'August morning, and it ended well before lunch.',

    'Oxford was teaching students before the Aztecs had founded their capital. The university is '
    + 'older than the city by more than two centuries.',

    'Scotland has the unicorn as its national animal. It has stood on the royal arms for '
    + 'centuries, and it is usually drawn wearing a golden chain.',

    'The word robot is Czech, and it comes from a play written about a century ago. Its root means '
    + 'forced labour, the work a serf owed to a landlord.',

    'Antarctica is the largest desert on the planet. What makes a desert is how little falls from '
    + 'the sky, and in the middle of it almost nothing does.',

    'The word typewriter can be typed on the top row of a qwerty keyboard alone, and very few '
    + 'English words of that length can say the same.',

    'Crows remember faces. Years after being trapped, birds in one city still scolded anybody '
    + 'wearing the mask their captors had worn that day.',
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

    'Капля камень точит. Не силой, а тем, что падает снова и снова, и камень в этом споре всегда '
    + 'сдается первым.',

    'Тише едешь, дальше будешь. Тот, кто спешит, дважды возвращается за забытым и приезжает позже '
    + 'того, кто просто не торопился.',

    'Повторение мать учения. Мать эта скучная, зато надежная, и все, что вы умеете делать не '
    + 'задумываясь, вырастила именно она.',

    'Глаза боятся, а руки делают. Страшной работа выглядит только целиком, а по кусочкам в ней не '
    + 'оказывается ничего особенного.',

    'Семь раз отмерь, один раз отрежь. Лишняя минута с линейкой кажется потерянной ровно до того '
    + 'дня, когда она спасает всю доску.',

    'Не ошибается тот, кто ничего не делает. Остальные ошибаются каждый день, и по этим ошибкам '
    + 'легче всего понять, куда идти дальше.',

    'Под лежачий камень вода не течет. Иногда достаточно сдвинуть его совсем немного, а остальное '
    + 'вода уже сделает сама.',

    'Москва не сразу строилась. Сначала был деревянный частокол на холме, и никто из тех, кто его '
    + 'ставил, не видел целого города.',

    'В одну реку нельзя войти дважды. Вода успела уйти, да и вы уже не тот человек, и это хорошая '
    + 'причина попробовать еще раз.',

    'Терпение и труд все перетрут. Про талант в этой пословице нет ни слова, и за все эти годы '
    + 'никто не счел это ошибкой.',

    'Без труда не вытащишь и рыбку из пруда. Зато тот, кто сидит у пруда с утра, знает о нем '
    + 'больше любого советчика с берега.',

    'Утро вечера мудренее. То, что вечером казалось тупиком, утром часто оказывается обычной '
    + 'дверью, которую вы тянули не в ту сторону.',
  ],

  motivational: [
    'Скорость приходит как побочный эффект. Попадайте в нужную клавишу каждый раз, и темп '
    + 'появится сам, в одну из недель, когда вы перестанете его измерять.',

    'Руки учатся, пока вам скучно. Скучную середину упражнения не стоит пропускать, именно '
    + 'там и происходит вся работа, а не в тех местах, которые кажутся полезными.',

    'Замедляйтесь, пока ошибки не закончатся, и оставайтесь там подольше. Плохо выученная точность '
    + 'станет привычкой, которую придется разучивать дважды.',

    'Смотрите на экран, а не на пальцы. Примерно неделю будет хуже, а потом вы перестанете это '
    + 'замечать, и ровно ради этого все и затевалось.',

    'Одна трудная буква стоит десяти простых. Найдите клавишу, на которой вы медлите, и отдайте ей '
    + 'время, которое собирались потратить на знакомые.',

    'В первый день хорошо не печатает никто, и плохо не печатает никто вечно. Между этими двумя '
    + 'фразами лежит некоторое число ничем не примечательных вечеров.',

    'Отдых входит в тренировку. Уставшие руки не учатся ничему, а короткая прогулка вылечила '
    + 'больше плато, чем еще один час того же упражнения.',

    'Клавиатуре все равно, что вы о ней сегодня думаете. Сядьте, наберите один текст аккуратно, и '
    + 'пусть на сегодня этого будет достаточно.',

    'Читайте чуть впереди того, что печатаете. Дорогу выбирают глаза, а пальцы идут следом, и идут '
    + 'они ровнее, когда ничто не застает их врасплох.',

    'Ошибка приходит с точным адресом. Она называет клавишу, которой не хватает внимания, а это '
    + 'больше, чем умеют многие учителя.',

    'Опустите плечи и расслабьте кисти. Напряжение еще никого не сделало быстрее, от него только '
    + 'последние десять минут длиннее первых.',

    'Однажды вы допечатаете строку и поймете, что не думали ни об одной клавише. Все, что было до '
    + 'этого вечера, было дорогой к нему.',

    'Не соревнуйтесь с соседом. Сравнивайте себя с собой месяц назад, потому что только в этом '
    + 'сравнении условия действительно равны.',

    'Ровный темп лучше быстрого начала. Пусть каждая клавиша занимает примерно одинаковое время, и '
    + 'слова перестанут спотыкаться.',

    'Если слово каждый раз сбивает вас с ритма, наберите его медленно три раза и идите дальше. '
    + 'Упорство здесь полезно, а упрямство нет.',

    'Заканчивайте, пока еще получается. Завтра будет легче начать, если последним руки запомнили '
    + 'чистую строку, а не усталость.',

    'Десять минут сегодня полезнее часа в воскресенье. Руки гораздо лучше помнят, как часто с ними '
    + 'занимались, чем как долго.',

    'Печатайте слово, а не буквы. Когда привычное слово становится одним движением, фраза '
    + 'складывается сама, и о буквах вы больше не вспоминаете.',

    'Прогресс не похож на прямую линию, и никто не обещал, что будет. Неудачный день дает вам '
    + 'сведения, а пригодятся они уже на следующем.',

    'Там, где удобно, рост заканчивается. Прибавьте темп, пока не станет чуть неловко, подержите '
    + 'его, и точность понемногу вас догонит.',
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

    'Свет от солнца идет до нас чуть больше восьми минут. Поэтому мы всегда видим солнце таким, '
    + 'каким оно было восемь минут назад.',

    'Самая короткая война в истории длилась меньше часа. Британия и Занзибар начали ее '
    + 'августовским утром и закончили задолго до обеда.',

    'Антарктида считается самой большой пустыней на планете. Пустыню делает не жара, а сухость, и '
    + 'в глубине материка снега выпадает совсем мало.',

    'Ботаники считают ягодой банан, а клубнику не считают. Им важно, из чего вырастает плод, а не '
    + 'то, на какой полке он лежит в магазине.',

    'Слово робот придумали в Чехии около ста лет назад для одной пьесы. Оно происходит от слова, '
    + 'которым называли подневольный труд крестьян.',

    'Вороны запоминают человеческие лица. Птицы, которых однажды поймали, годами ругались на маску '
    + 'ловца и научили этому других.',

    'Оксфордский университет старше столицы ацтеков. Студентов в нем учили уже больше двухсот лет, '
    + 'когда ацтеки основали свой город посреди озера.',

    'Звук в воде бежит примерно вчетверо быстрее, чем в воздухе. Отчасти поэтому киты слышат друг '
    + 'друга на огромных расстояниях.',

    'Поезд из Москвы во Владивосток идет почти неделю и проходит больше девяти тысяч километров. '
    + 'За это время часы за окном уходят вперед на семь часов.',

    'Снег кажется белым, хотя сами льдинки прозрачны. Свет отражается от множества их граней, и до '
    + 'глаза доходят сразу все цвета.',

    'Кошки спят больше половины суток. Они охотники, а охотнику выгодно беречь силы и тратить их '
    + 'короткими рывками.',

    'Марианская впадина глубже, чем высок Эверест. Если поставить гору на ее дно, над вершиной '
    + 'осталось бы еще около двух километров воды.',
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

    'Der Weg ist das Ziel. Wer unterwegs nur auf die Uhr schaut, kommt zwar an, hat aber vom Weg '
    + 'selbst kaum etwas mitbekommen.',

    'Es ist noch kein Meister vom Himmel gefallen. Wer heute mühelos arbeitet, hat früher einfach '
    + 'länger geübt, als man ihm ansieht.',

    'Morgenstund hat Gold im Mund, heißt es. Wer lieber abends lernt, findet das Gold eben später, '
    + 'denn es liegt den ganzen Tag herum.',

    'Wer nicht wagt, der nicht gewinnt. Meistens kostet der Versuch weniger, als man in der Nacht '
    + 'davor befürchtet hat.',

    'Aus Fehlern wird man klug. Deshalb ist einer nicht genug, und wer sich keinen erlaubt, lernt '
    + 'am Ende am langsamsten.',

    'Viele Wege führen nach Rom. Einer ist kürzer und einer schöner, aber ankommen wird nur, wer '
    + 'sich für einen entscheidet.',

    'Kleinvieh macht auch Mist. Zehn Minuten hier und eine Viertelstunde dort, und am Ende des '
    + 'Jahres ist daraus etwas Großes geworden.',

    'Was lange währt, wird endlich gut. Das gilt für Käse, für Freundschaften und für alles, was '
    + 'die Hände lernen sollen.',

    'Man steigt nie zweimal in denselben Fluss. Das Wasser ist ein anderes und man selbst auch, '
    + 'und genau darum lohnt sich der zweite Versuch.',

    'In der Ruhe liegt die Kraft. Das merkt man spätestens dann, wenn man in Eile etwas sucht, das '
    + 'die ganze Zeit vor einem lag.',

    'Auch die längste Reise beginnt mit dem ersten Schritt. Über den zweiten spricht niemand, '
    + 'dabei kommt es gerade auf ihn an.',

    'Der Apfel fällt nicht weit vom Stamm. Was danach aus ihm wird, hängt aber vom Boden ab, und '
    + 'den kann man sich manchmal aussuchen.',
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

    'Das Tempo kommt von allein. Triff jedes Mal die richtige Taste, und irgendwann bist du '
    + 'schneller, ohne dass du darauf geachtet hast.',

    'Lies ein paar Wörter voraus. Die Augen suchen den Weg, die Finger folgen nur, und sie folgen '
    + 'besser, wenn nichts sie überrascht.',

    'Ein Fehler ist eine Nachricht mit genauer Adresse. Er nennt dir die Taste, die Aufmerksamkeit '
    + 'braucht, und das kann kaum ein Lehrer so gut.',

    'Lass die Schultern sinken und die Handgelenke locker. Anspannung hat noch niemanden schneller '
    + 'gemacht, nur die letzten Minuten länger.',

    'Eines Abends tippst du eine Zeile zu Ende und merkst, dass du an keine einzige Taste gedacht '
    + 'hast. Alles davor war der Weg dorthin.',

    'Miss dich nicht mit anderen. Vergleich dich mit dir selbst vor einem Monat, denn nur dort '
    + 'sind die Bedingungen wirklich gleich.',

    'Ein gleichmäßiges Tempo schlägt einen schnellen Start. Gib jeder Taste ungefähr gleich viel '
    + 'Zeit, und die Wörter hören auf zu stolpern.',

    'Wenn dich ein Wort immer wieder aus dem Takt bringt, tipp es dreimal langsam und mach dann '
    + 'weiter. Ausdauer hilft, Sturheit nicht.',

    'Hör auf, solange es gut läuft. Morgen fängt es sich leichter an, wenn deine Hände sich '
    + 'zuletzt an eine saubere Zeile erinnern.',

    'Tipp das Wort und nicht die Buchstaben. Sobald ein häufiges Wort eine einzige Bewegung ist, '
    + 'fügen sich ganze Sätze wie von selbst.',

    'Fortschritt ist keine gerade Linie. Ein schlechter Tag zeigt dir nur, woran es hakt, und am '
    + 'nächsten kannst du genau dort weitermachen.',

    'Wo es bequem ist, hört das Lernen auf. Zieh das Tempo an, bis es sich etwas wacklig anfühlt, '
    + 'und lass die Genauigkeit nachkommen.',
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

    'Der kürzeste Krieg der Geschichte dauerte weniger als eine Stunde. Großbritannien und '
    + 'Sansibar führten ihn an einem Morgen im August.',

    'Die größte Wüste der Erde ist die Antarktis. Eine Wüste erkennt man nicht an der Hitze, '
    + 'sondern daran, wie wenig Niederschlag fällt.',

    'Das Wort Roboter stammt aus einem tschechischen Theaterstück. Es geht auf ein Wort zurück, '
    + 'das die Zwangsarbeit der Bauern bezeichnete.',

    'Krähen merken sich Gesichter. Wer sie einmal gefangen hat, wird noch Jahre später beschimpft, '
    + 'sogar von Vögeln, die gar nicht dabei waren.',

    'Die Universität Oxford ist älter als die Hauptstadt der Azteken. Dort wurde schon über '
    + 'zweihundert Jahre gelehrt, als die Stadt entstand.',

    'Schall ist im Wasser etwa viermal so schnell wie in der Luft. Auch deshalb hören sich Wale '
    + 'über Entfernungen von vielen Kilometern.',

    'Eine Wolke kann mehrere hundert Tonnen wiegen. Sie schwebt trotzdem, weil ihre Tropfen winzig '
    + 'sind und aufsteigende Luft sie trägt.',

    'Der Mond entfernt sich jedes Jahr um knapp vier Zentimeter von der Erde. In ferner Zukunft '
    + 'wird er die Sonne nicht mehr ganz verdecken.',

    'Der Marianengraben ist tiefer, als der Mount Everest hoch ist. Stünde der Berg darin, lägen '
    + 'über dem Gipfel noch rund zwei Kilometer Wasser.',

    'Schnee sieht weiß aus, obwohl jeder Kristall durchsichtig ist. An den vielen Flächen wird das '
    + 'Licht in allen Farben zurückgeworfen.',

    'Der Kölner Dom war erst nach über sechshundert Jahren fertig. Jahrhundertelang stand auf dem '
    + 'halben Turm ein mittelalterlicher Kran.',

    'Auf deutschen Tastaturen sind Z und Y gegenüber den englischen vertauscht. Das Z kommt im '
    + 'Deutschen sehr oft vor, das Y dagegen kaum.',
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

  const keyOf = ({ language, content }: Pick<Seed, 'language' | 'content'>) => (
    `${language}:${content}`
  );

  const existing = await db
    .select({ id: texts.id, language: texts.language, content: texts.content })
    .from(texts);

  const there = new Set(existing.map(keyOf));
  const written = new Set(rows.map(keyOf));

  const added = rows.filter(row => !there.has(keyOf(row)));
  const gone = existing.filter(row => !written.has(keyOf(row))).map(({ id }) => id);

  await db.transaction(async tx => {
    if (gone.length) {
      await tx.delete(texts).where(inArray(texts.id, gone));
    }

    if (added.length) {
      await tx.insert(texts).values(added);
    }
  });

  // eslint-disable-next-line no-console
  console.log(
    `texts: ${added.length} added, ${gone.length} removed, ${existing.length - gone.length} left alone.`,
  );
};

// only when node was pointed at this file. `catalogue` and `validate` are exported above so that
// a check — or a test — can call them without going anywhere near the database
if (import.meta.url === pathToFileURL(process.argv[1]).href) {
  await seed();

  // the pool holds live sockets, and a script that does not end it hangs instead of exiting
  await closeDatabase();
}
