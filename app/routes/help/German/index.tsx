import { useTranslation } from 'react-i18next';

import Link from 'components/Link';
import { guideHref } from 'constants/guide';
import Email from 'components/Email';
import Keypad from 'components/Keypad';

import Bands from '../Bands';
import ModeMap from '../ModeMap';

import type { Section } from 'components/Contents';

import styles from '../help.module.scss';

export const sections: Section[] = [
  { id: 'top', label: 'So funktioniert es' },
  { id: 'basics', label: 'Die Grundlagen' },
  { id: 'modes', label: 'Die drei Modi' },
  { id: 'learn', label: 'Lernen', nested: true },
  { id: 'practice', label: 'Üben', nested: true },
  { id: 'race', label: 'Rennen', nested: true },
  { id: 'numbers', label: 'Die Zahlen' },
  { id: 'settings', label: 'Einstellungen' },
  { id: 'stats', label: 'Deine Statistik' },
  { id: 'account', label: 'Dein Konto' },
  { id: 'contact', label: 'Fehler und Ideen' },
];

// the english page, retold for somebody reading german: the german course comes first, since
// /de starts on that layout, and speed is in Anschläge a minute, the way german schools and
// typing exams count it. the ids are the english page's, since ModeHead links to them
const German = () => {
  const { t } = useTranslation();

  return (
    <section className={`prose ${styles.help}`}>
      <h1 id="top">So funktioniert es</h1>

      <p className="prose-lead">
        Hallo. <em>Touch to Type</em> ist ein Ort, an dem deine Finger die Tastatur lernen, damit
        sich dein Kopf um das kümmern kann, was du eigentlich schreiben wolltest. Du brauchst kein
        Konto und musst nichts einrichten — drück eine Taste, und du hast angefangen.
      </p>

      <p>
        Auf dieser Seite geht es um die App. Wie man übt, steht auf einer eigenen Seite:{' '}
        <Link to="/guide">Wie man tippen lernt</Link>.
      </p>

      <h2 id="basics">Fünf Dinge, die überall gelten</h2>

      <p>Wo auch immer du in der App tippst, gilt dieselbe kleine Abmachung.</p>

      <ul>
        <li>
          <strong>Die Zeile muss zuhören.</strong> Öffne einen Modus, und sie tut es schon. Klick
          woanders hin, und ein Schleier erscheint mit den Worten{' '}
          <em>Klicke oder drücke Enter, um loszulegen…</em> — tu eins von beidem, und du bist
          wieder drin.
        </li>
        <li>
          <strong>Es gibt keine Rücktaste.</strong> Eine falsche Taste wird gezählt, und der Cursor
          bleibt genau, wo er war, und zwar rot, bis du den Buchstaben triffst. Shift, Escape und
          die Pfeiltasten werden ebenfalls still übergangen, und eine gedrückt gehaltene Taste zählt
          einmal, so wird nichts, was du aus Versehen drückst, zum Fehler. Tab ist die eine
          Ausnahme: Damit verlässt du die Zeile, wie auf jeder Seite, und Enter bringt dich zurück.
        </li>
        <li>
          <strong>Shift gehört zur anderen Hand.</strong> Ein Großbuchstabe oder ein Zeichen, das
          auf seiner Taste über einem anderen sitzt, wie ? oder !, nimmt die Shift-Taste auf der
          anderen Seite: die rechte für A, die linke für P. Drückst du die falsche, wartet die Zeile
          einfach, ohne einen Fehler zu zählen, und ein Hinweis darüber sagt, welche Shift-Taste
          sie will. Derselbe Hinweis sagt dir, wenn die Feststelltaste an ist — die Zeile nimmt
          nichts an, bis sie aus ist, weil sonst jeder Buchstabe falsch groß- oder kleingeschrieben
          herauskäme.
        </li>
        <li>
          <strong>Die Tastatur auf dem Bildschirm ist deinen Händen einen Schritt voraus.</strong>
          {' '}
          Sie lässt die Taste, die du als Nächstes brauchst, blau leuchten, färbt den Finger, dem
          sie gehört, und blinkt rot, wenn du danebentriffst. Versuch, nicht auf deine echte
          Tastatur zu schauen. Das ist der ganze Trick, und es ist der einzige Teil, der wirklich
          schwer ist.{' '}
          <Link to={guideHref('looking')}>Wann ein Blick nach unten in Ordnung ist</Link>.
        </li>
        <li>
          <strong>Nichts zu speichern und nichts abzuschicken.</strong> Einstellungen gelten in dem
          Moment, in dem du sie drückst, und ein Durchgang wird festgehalten, wenn du ihn beendest.
        </li>
      </ul>

      <figure className={styles.figure}>
        <Keypad settings={false} />

        <figcaption>
          Das ist deine eigene Tastatur und kein Bild davon — die Belegung, auf der du bist, so
          gezeichnet, wie du sie eingestellt hast. Keine Taste leuchtet, weil hier nichts getippt
          wird: Die blaue erscheint, sobald eine Lektion beginnt.
        </figcaption>
      </figure>

      <h2 id="modes">Die drei Modi</h2>

      <ModeMap />

      <p>
        Darunter teilen sie sich die Tastatur, die Einstellungen und die Statistik, deshalb ist
        nichts, was du in einem lernst, im anderen verschwendet.
      </p>

      <section id="learn" className={styles.mode}>
        <h3>
          Lernen <span className={styles.tag}>{t('help.modes.learn')}</span>
        </h3>

        <p>
          Das ist die Eingangstür — die Startseite —, und hier passiert der größte Teil des
          eigentlichen Lernens.{' '}
          <strong>Auf einer deutschen Belegung ist es ein deutscher Kurs.</strong>
          {' '}
          Stufe eins gibt dir fünf Buchstaben, <b>e n r i s</b>, und jede Stufe
          danach bringt genau einen dazu, in der Reihenfolge, in der das Deutsche sie wirklich
          benutzt. Sechsundzwanzig Stufen führen durch das ganze Alphabet, die Umlaute und{' '}
          <b>ß</b> eingeschlossen, und am Ende steht <b>q</b>. Fünf weitere folgen, je eine:
          Großbuchstaben, dann das Komma, der Punkt, der Bindestrich und das Fragezeichen. Das
          Komma kommt zuerst, weil das Deutsche mehr Kommas setzt als Punkte, und einen Apostroph
          gibt es nicht, weil das Deutsche ihn kaum je braucht. Kleinbuchstaben allein ergeben
          keinen Satz, und alles, was du außerhalb dieser Seite tippen wirst, sind Sätze.
          Einunddreißig Stufen insgesamt.
        </p>

        <p>
          Großbuchstaben zählen hier mehr als in jedem anderen Kurs, weil jedes deutsche Nomen
          einen trägt. Deshalb warten die Nomen auf die Stufe der Großbuchstaben, statt bis dahin
          falsch und klein getippt zu werden, und die Lektionen davor bestehen aus Verben,
          Adjektiven und den kleinen Wörtern.
        </p>

        <p>
          <strong>Auf einer englischen Belegung ist es ein englischer Kurs</strong>, mit eigenen
          Stufen. Stufe eins ist <b>e t a o i</b>, das Alphabet dauert zweiundzwanzig Stufen, und
          sechs weitere folgen: Großbuchstaben, dann Punkt, Komma, Apostroph, Bindestrich und
          Fragezeichen. Achtundzwanzig Stufen insgesamt.{' '}
          <strong>Auf einer russischen Belegung ist es ein russischer Kurs</strong>: Stufe eins ist
          {' '}<b>о е а и н</b>, das Alphabet dauert
          neunundzwanzig Stufen und endet auf <b>ё</b> — dem seltensten Buchstaben im Druck, weil
          gedrucktes Russisch meist <b>е</b> an seine Stelle setzt —, und danach kommen dieselben
          fünf Zeichen in derselben Reihenfolge wie im Deutschen. Vierunddreißig Stufen insgesamt.
          Jeder Kurs behält seinen eigenen Fortschritt: Wechselst du die Belegung, geht es bei
          jedem dort weiter, wo du aufgehört hast.
        </p>

        <p>
          Die meisten Lektionen bestehen aus echten Wörtern, geschrieben nur aus Buchstaben, die du
          schon kennst — und jeder davon, der noch unter 85 liegt, bekommt so viel Platz in der
          Lektion wie alle, die du schon gelernt hast, zusammen. Ein einzelner steckt in der Hälfte
          der Wörter, zwei in je etwa einem Drittel, egal wie selten sie sind, also bekommt{' '}
          <b>q</b> genauso viel deiner Zeit wie <b>n</b>. Was einen Buchstaben zurückhält, spielt
          keine Rolle: Einer, den du immer wieder verfehlst, und einer, den du sauber, aber noch
          nicht oft genug getippt hast, teilen sich die Lektion zu gleichen Teilen. Darauf musst du
          nicht achten. Es folgt dir einfach still.
        </p>

        <p>
          <strong>Ungefähr jede dritte Lektion besteht stattdessen aus Buchstabenfolgen.</strong>
          {' '}
          Das sind die Verbindungen, auf die sich die Sprache am meisten stützt — <b>ch</b>,{' '}
          <b>ei</b>, <b>sch</b> im Deutschen, <b>er</b>, <b>th</b>, <b>ing</b> im Englischen,{' '}
          <b>ст</b>, <b>но</b>, <b>про</b> im Russischen — und die, bei denen ein einzelner Finger
          sich zweimal bewegen muss, wie <b>ed</b> oder <b>un</b>, jede viermal hintereinander
          getippt und später noch einmal. Nichts davon ist ein Wort, und das ist Absicht:
          Schnelles Tippen besteht aus solchen Verbindungen, und Wörter streifen sie nur. Welche
          Art als Nächstes kommt, entscheidet der Zufall, außer direkt nachdem ein Buchstabe
          freigeschaltet wurde — dann besteht die nächste Lektion immer aus seinen
          Buchstabenfolgen, bevor es mit Wörtern weitergeht. Ein Hinweis unten sagt es dir, wenn
          eine beginnt, außer direkt nach einem neuen Buchstaben, wenn dessen eigene Karte vor dir
          liegt. Jede andere Lektion mit Buchstabenfolgen teilt ihre Verbindungen so auf wie eine
          Lektion mit Wörtern ihre Wörter. Solange ein Zeichen unter 85 liegt, das in keiner
          Verbindung vorkommt, wie das Komma, bekommst du stattdessen Wörter.
        </p>

        <p>
          Eine Lektion mit Buchstabenfolgen bewegt die Punkte deiner Buchstaben wie jede andere.
          Für den Tempopfeil und deine Statistik zählt sie aber nicht: <b>ed ed ed</b> geht
          schneller als Wörter und würde dir schmeicheln.
        </p>

        <p>
          <strong>Gegen Ende weichen die Wörter den Sätzen.</strong>
          {' '}
          Sobald Großbuchstaben und Punkt freigeschaltet sind, sind zwei von fünf Lektionen Texte:
          ein paar kurze Abschnitte, jeder ein kleiner Gedanke für sich, die sich auf das stützen,
          was noch unter 85 liegt. Zwei weitere bleiben bei Wörtern und eine bei Buchstabenfolgen.
          Ein Text verlangt ein neues Zeichen nur so oft, wie echtes Schreiben es tut, deshalb übst
          du es weiterhin in den Wörtern.
        </p>

        <p>
          <strong>Die Lektionen wachsen mit.</strong> Sie beginnen mit zwei Zeilen, bekommen eine
          Zeile mehr für jedes Drittel des Alphabets, das hinter dir liegt, und sind fünf Zeilen
          lang, sobald die Zeichen freigeschaltet sind — etwa zwei Minuten in dem Tempo, das du bis
          dahin haben wirst. Eine echte Seite verlangt, länger als eine Minute dranzubleiben, und
          das kommt nur vom Tun.
        </p>

        <p>
          <strong>Jeder Buchstabe hat eine Punktzahl bis 100</strong>, und sie besteht aus zwei
          Dingen: wie oft du den Buchstaben triffst und wie lange dein Finger vom Buchstaben davor
          bis zu ihm braucht. Nach jeder Lektion bewegen sich beide darauf zu, wie du ihn gerade
          getippt hast — ungefähr 40 % das Jetzt, 60 % das Vorher, und weniger, wenn er in der
          Lektion nur ein paarmal vorkam. So verbiegt eine einzelne schlechte Lektion die Zahl,
          ohne über sie zu entscheiden, ein Ausrutscher bei einem seltenen Buchstaben bewegt sie
          kaum, und ein guter Lauf zählt etwas.
        </p>

        <p>
          <strong>Eine halbe Sekunde ist die Grenze fürs Tempo.</strong> Erreichst du einen
          Buchstaben in unter 500 Millisekunden, kostet seine Zeit nichts; langsamer, und die
          Punkte sinken im selben Verhältnis, ein Buchstabe, der eine ganze Sekunde braucht,
          behält also die Hälfte. Das ist nicht schnell — es sind etwa 120 Anschläge pro Minute.
          Es ist das Tempo eines Fingers, der weiß, wohin er geht, und nicht von Augen, die nach der
          Taste suchen, und genau diesen Unterschied konnte die Genauigkeit allein nicht sehen: Du
          kannst eine ganze Lektion ohne Fehler tippen und dabei jede Taste suchen.
        </p>

        <p>
          Gemessen werden nur die Buchstaben innerhalb eines Wortes. Im ersten Buchstaben eines
          Wortes steckt auch das Lesen des Wortes, und der Buchstabe nach einem Fehler misst den
          Weg zurück, deshalb sagt keiner von beiden, wie gut du die Taste kennst. Eine Pause
          mitten im Wort zählt höchstens eine Sekunde: Wer zum Nachdenken anhält, bekommt für
          diesen Buchstaben einmal ein „langsam“, und das zieht ihn nicht in den Keller. Lektionen
          mit Buchstabenfolgen werden gar nicht gemessen.
        </p>

        <p>
          <strong>Großbuchstaben haben eine gemeinsame Punktzahl, nicht jeder seine eigene.</strong>
          {' '}
          Ein Großbuchstabe ist sein Buchstabe und Shift zugleich, deshalb zählt
          er für beide, getrennt: Die richtige Taste ohne Shift heißt, der Buchstabe ist getroffen
          und Shift verfehlt. Halte Shift mit dem kleinen Finger der anderen Hand — der, die den
          Buchstaben nicht tippt —, und die Zeile wartet, bis beides stimmt. Nichts, was mit Shift
          getippt wird, wird gemessen, weder ein Großbuchstabe noch ein Fragezeichen: Zwei Hände
          zugleich brauchen länger, und die halbe Sekunde ist für einen Finger gedacht.
        </p>

        <p>
          Punkt, Komma und Fragezeichen stehen am Ende eines Wortes, deshalb setzen die Lektionen
          sie dorthin, sobald sie freigeschaltet sind — und ein Wort nach einem Punkt oder einem
          Fragezeichen beginnt groß, wie ein Satz. Bindestrich und Apostroph stehen innerhalb von
          Wörtern, deshalb kommen sie mit eigenen Wörtern: <b>E-Mail</b>, <b>U-Bahn</b>,{' '}
          <b>T-Shirt</b> im Deutschen, <b>{'don\'t'}</b> und <b>well-known</b> im Englischen.
          Solange ein Zeichen unter 85 liegt, bekommt es seinen Anteil an den Wörtern, genau wie
          ein Buchstabe.
        </p>

        <p>
          Neue Buchstaben brauchen Strecke: Die Punkte bleiben gedeckelt, bis du den Buchstaben
          hundertmal getippt hast. Sauber getippt sind das etwa fünf Lektionen für jeden neuen,
          mit Fehlern mehr. Das ist Absicht — ein Buchstabe, den du hundertmal getippt hast, ist
          einer, den deine Finger kennen, und keiner, bei dem du Glück hattest.
        </p>

        <p>
          <strong>
            Der nächste Buchstabe kommt, sobald höchstens einer deiner freien Buchstaben unter 85
            liegt.
          </strong>
          {' '}
          Das ist die ganze Bedingung. Meistens lernst du also zwei Buchstaben gleichzeitig, und
          ein hartnäckiger Buchstabe hält den Rest nicht auf: Deine Lektionen arbeiten weiter an
          ihm, während neue dazukommen. Sauberes Tippen erledigt das meiste, und die Zeit verlangt
          nur, dass kein Buchstabe mehr gesucht werden muss: ohne Fehler getippt, besteht ein
          Buchstabe bis etwa 590 Millisekunden, mit jedem Fehler bei etwas weniger. Hält ihn seine
          Zeit zurück, zeig mit der Maus darauf — seine Karte sagt es dir. Mit 85 ändert sich auch
          die Tastatur: Ab dann leuchtet diese Taste nur noch auf, wenn du eine Sekunde bei ihr
          zögerst, so hast du die Chance, sie zu finden, ohne dass sie dir gezeigt wird.
        </p>

        <p>
          <strong>Und eine Stufe wird nie zurückgenommen.</strong> Punkte gehen runter wie rauf,
          genau dafür zählen die letzten Lektionen mehr — aber ein Buchstabe, der unter 85 rutscht,
          heißt nur, dass die nächsten Lektionen ihn üben, nicht, dass du verlierst, was du dir
          verdient hast. Zurück auf Stufe 1 geht es nur, wenn du es willst: mit{' '}
          <em>Neu beginnen</em> im Tab <Link to="/settings/courses">Kurse</Link> der
          Einstellungen. Eine
          richtig gute Lektion kann sogar mehr als einen Buchstaben auf einmal
          freischalten. So oder so zeigt dir eine Karte, was freigeschaltet wurde: den Buchstaben,
          den Finger, der ihn erreicht, und ein paar der Wörter, die er mitbringt.
        </p>

        <p>
          Die Reihe von Tasten über der Zeile ist der ganze Kurs, Zeichen inklusive: was frei ist,
          was noch gesperrt ist und wartet, und wie es bei jedem läuft. Ein Punkt markiert einen
          Buchstaben, der noch unter 85 liegt: Der nächste kommt, wenn höchstens ein Punkt übrig
          ist, und deine Lektionen setzen auf die mit Punkt. Zeig auf einen davon, um seine genaue
          Punktzahl zu sehen. Über den Tasten erscheinen am Ende jeder Lektion drei Zahlen —{' '}
          <b>Tempo</b>, <b>Genauigkeit</b> und <b>Punkte</b>.{' '}
          <Link to="#numbers">Was jede davon bedeutet</Link>, steht weiter unten.
        </p>

        <p>
          <strong>Der Kurs endet mit einer Prüfung.</strong> Die letzte Stufe heißt nur, dass alles
          frei ist. Sobald der letzte Punkt weg ist, ist die nächste Lektion die Prüfung: ein Text,
          fünf Zeilen lang, mit jedem Buchstaben und jedem Zeichen des Kurses darin, und die
          Tastatur auf dem Bildschirm bleibt leer — keine Buchstaben auf den Tasten und keine
          leuchtende Taste. Schaffst du ihn mit 95 % Genauigkeit und einer halben Sekunde pro
          Taste oder schneller, hast du den Kurs abgeschlossen. Klappt es nicht, geht nichts
          verloren: Was unter 85 gefallen ist, bekommt seine Lektionen, und die Prüfung kommt
          wieder, so oft wie nötig. Wohin deine Augen schauen, sieht sie nicht, das eine, was dir
          bleibt, ist also, nicht nach unten zu schauen.
        </p>

        <p className={styles.go}><Link to="/">Lektion starten</Link></p>
      </section>

      <section id="practice" className={styles.mode}>
        <h3>
          Üben <span className={styles.tag}>{t('help.modes.practice')}</span>
        </h3>

        <p>
          Beim Lernen übst du die Buchstaben; beim Üben setzt du sie wieder zu Text zusammen. Die
          App gibt dir einen Text — ein Zitat, eine Zeile, die für diese App geschrieben wurde,
          oder etwas, das einfach wahr und wissenswert ist —, und sobald du das letzte Zeichen
          tippst, ist der nächste schon unterwegs. Es gibt keine Liste zum Stöbern und keinen
          Knopf dazwischen: Auszuwählen, was man tippt, wäre eine Entscheidung mehr zwischen dir
          und dem Tippen.
        </p>

        <p>
          Jeder Text ist zwischen 100 und 200 Zeichen lang — ungefähr so lang wie eine Lektion —,
          ein Durchgang ist also immer etwas, das du in einem Zug schaffst, und eine Zeile in
          deiner Statistik bedeutet immer ungefähr gleich viel Arbeit.
        </p>

        <p>
          Angemeldet merkt sich der Katalog, wo du schon warst: Du bekommst keinen Text, den du
          schon getippt hast, bevor du nicht alle durch hast, und dann beginnt die Runde von vorn,
          statt dir zu sagen, dass nichts mehr da ist. Die Texte folgen deiner Belegung, auf
          Deutsch, Englisch oder Russisch: in dieser Sprache geschrieben statt übersetzt, und nur
          mit Buchstaben, Kommas und Punkten, für die jede Belegung hier eine Taste hat.
        </p>

        <p>
          Ist ein Text fertig, erscheinen drei Zahlen über der Zeile — dein <b>Tempo</b>, deine{' '}
          <b>Genauigkeit</b> und wie viele <b>Texte</b> du in dieser Sitzung geschafft hast. Punkte
          gibt es hier nicht, und <Link to="#numbers">der Abschnitt über die Zahlen</Link> sagt,
          warum.
        </p>

        <p className={styles.go}><Link to="/practice">Zum Üben</Link></p>
      </section>

      <section id="race" className={styles.mode}>
        <h3>
          Rennen <span className={styles.tag}>{t('help.modes.race')}</span>
        </h3>

        <p>
          Öffne <Link to="/race">Rennen</Link>, und du bist schon in einem: in einem Raum, der
          gewartet hat, oder in einem neuen, der für dich geöffnet wurde. Es gibt nichts zu drücken
          — den Modus zu wählen ist schon die ganze Anmeldung. Du trittst als Tier an — Schneller
          Otter, Mutiger Steinbock, Stiller Hase —, eins von vierzig, für jedes Rennen neu gezogen.
        </p>

        <p>
          Dein Tier läuft auf seiner eigenen Bahn, während du tippst, jedes in seiner eigenen Farbe
          — deins ist das goldene, du musst es also nie suchen. Während das Rennen läuft, zeigt eine
          Bahn, wie schnell dieser Teilnehmer gerade ist, und wenig sonst: Wer vorn liegt, sieht man
          daran, wo die Tiere sind, und deine Augen gehören auf den Text. Deine eigenen Fehler
          stehen da vom Startschuss an. Ein Platz und die Fehler aller anderen erscheinen in dem
          Moment, in dem dieser Teilnehmer die Ziellinie überquert, und die Zielflagge bringt den
          Rest. Bis zu fünf von euch können in einem Rennen sein, und von Anfang an wartet eine
          leere Bahn.
        </p>

        <p>
          Der Countdown steht neben dem Wort <b>Rennen</b>: zuerst, worauf gewartet wird und wie
          lange, dann <em>Start in</em>, dann ist der Text live — einer der Texte, die auch das Üben
          verteilt, ein Rennen ist also ein echtes Stück Tippen und kein Sprint. Rennen laufen
          vorerst auf Englisch, egal, worauf deine Tastatur eingestellt ist — eine Sprache hält
          alle im selben Raum statt jeden in einem eigenen. Der Fortschritt aller wird zweimal pro
          Sekunde aktualisiert, du kannst also zusehen, wie die anderen aufholen. Lädst du
          mittendrin neu, bist du genau dort wieder, wo du warst. Ist sonst niemand mehr im Rennen,
          wartet es zehn Sekunden auf dich und endet dann.
        </p>

        <p>
          <strong>Wenn sonst niemand kommt, läuft das Rennen trotzdem.</strong> Der Raum hält die
          Tür fünfzehn Sekunden offen — du kannst den Countdown sehen — und startet dann mit allen,
          die drin sind, und das bist vorerst meist nur du. Kommt jemand dazu, verkürzt das die
          Wartezeit, statt sie zu verlängern: Der Raum hat jetzt ein Rennen, also wartet er fünf
          Sekunden auf Nachzügler und startet. Allein ist es eine Runde gegen die Uhr: Du bekommst
          dein Tempo und deine Fehler und keinen Pokal dafür, niemanden geschlagen zu haben.
        </p>

        <p>
          Ein Pokal erscheint, sobald du die Ziellinie überquerst — Platz eins, zwei oder drei, in
          einem Feld, in dem es jemanden zu schlagen gab. Dein Platz steht dann sofort fest: Wer
          noch tippt, kann nur hinter dir ins Ziel kommen. Unter den Bahnen zeigen wir dir nur einen
          Abstand, den zu deinem direkten Nachbarn in der Wertung — für den lohnt sich ein neuer
          Versuch, und zu wissen, dass du vierzig Sekunden hinter der Spitze lagst, hilft niemandem.
          Niemand wird Letzter genannt. <b>Noch ein Rennen</b>, dort, wo der Countdown war, bringt
          dich direkt in den nächsten Raum.
        </p>

        <p>
          Dein Ergebnis bleibt nach der Zielflagge eine Minute erhalten, ein Neuladen bringt es
          also zurück, statt dich in ein neues Rennen zu werfen — und genauso, wenn du innerhalb
          dieser Minute zu Rennen zurückkommst. Danach ist es weg.
        </p>

        <p>
          Angemeldet wird ein Rennen doppelt festgehalten: als Tippsitzung wie jede andere, es
          zählt also für <Link to="/statistic">deine Statistik</Link>, und als Ergebnis — welcher
          Platz, von wie vielen. Noch verlinkt nichts auf eine Liste davon, du liest ein Ergebnis
          also an der Zielflagge ab.
        </p>

        <p className={styles.aside}>
          <strong>Ganz ehrlich: Ein Rennen lebt nur so lange, wie es läuft.</strong> Der Raum wird
          im Arbeitsspeicher gehalten, ein Neustart der Seite nimmt also jedes laufende Rennen mit,
          und ein Rennen, das so endet, wird nirgends aufgeschrieben. Rennen, die die Zielflagge
          erreichen, bleiben erhalten. Sonst wartet hier nichts darauf, fertig zu werden.
        </p>

        <p className={styles.go}><Link to="/race">An den Start</Link></p>
      </section>

      <h2 id="numbers">Tempo, Genauigkeit, Punkte und Texte</h2>

      <p>
        Lernen und Üben zeigen beide eine kleine Reihe Zahlen über der Zeile: wie dein letzter
        Durchgang lief — eine Lektion im einen, ein Text im anderen —, mit einem Pfeil neben jeder
        Zahl, der zeigt, wohin sie sich bewegt. Solange es keinen Durchgang zum Ablesen gibt,
        stehen dort Striche statt Nullen: Es ist noch nichts passiert, und eine Null wäre eine
        Behauptung über dich. Lass den Mauszeiger auf einer Zahl ruhen, und sie zeigt dir die
        Rechnung, aus der sie kam, mit deinen eigenen Zahlen darin.
      </p>

      <ul>
        <li>
          <strong>Tempo</strong> sind Anschläge pro Minute, kurz A/min — so misst man im Deutschen
          das Schreibtempo, und Leerzeichen zählen mit. Englischsprachige Tests rechnen in Wörtern
          pro Minute, wobei ein Wort fünf Zeichen sind; teile durch fünf, um zu vergleichen, oder
          stell unter <Link to="/settings/appearance">Darstellung</Link> die ganze App auf Wörter um.
          Eine falsch getippte Taste zählt nicht: Sie hat dich schon die Zeit gekostet, die das
          Drücken dauerte, und angerechnet wird ein Tippfehler bei der Genauigkeit darunter. Eine
          Taste bleibt absichtlich weg: Die Uhr startet mit deiner ersten, diese Taste hat also gar
          keine Zeit gekostet, und sie mitzuzählen hieße, dir eine Taste gutzuschreiben, die in null
          Sekunden getippt wurde. Eine Minute mit hundert Tasten ergibt in der Rechnung 99, nicht
          100. So messen Leute, die das Tippen erforschen, das Tempo, und so kann dir ein kurzer
          Durchgang nicht schmeicheln. Die meisten, die jeden Tag tippen, liegen um 200, und der
          Umstieg auf das Zehnfingersystem kostet meist erst Tempo, bevor er es zurückgibt — in den
          ersten Wochen ist es normal, deutlich unter dem zu bleiben, was du vorher geschafft hast.
          <Bands low="200" high="400" />
        </li>
        <li>
          <strong>Genauigkeit</strong> ist der Anteil deiner Anschläge, die richtig waren: die
          richtigen geteilt durch alle Tasten, die du gedrückt hast. Leerzeichen zählen, und jede
          falsche Taste auch — drückst du zwei falsche, bevor du die richtige findest, sind das
          zwei. Es geht nur um diesen einen Durchgang — nicht um deine Geschichte und nicht um
          einen Durchschnitt von irgendwas. Unter 95 % verfehlst du mehr als eine von zwanzig
          Tasten, und langsamer werden behebt das schneller als alles andere.
          <Bands low="95" high="98" unit="%" />
        </li>
        <li>
          <strong>Punkte</strong> sind beides zusammen, und zwar gewichtet statt gerecht: wie viele
          Wörter zu je fünf Anschlägen du geschafft hast, mal wie schnell du sie geschafft hast,
          mal deine Genauigkeit. Die Genauigkeit steckt in allen dreien, und deshalb hat sie in
          dieser Zahl das letzte Wort — 90 % Genauigkeit sind etwa drei Viertel der Punkte wert,
          80 % kaum die Hälfte. Schnell und falsch zu tippen ist hier keine Leistung, und an dieser
          Stelle sagt die App das laut. Eine Lektion zählt höchstens als zwei Zeilen, etwa
          fünfundzwanzig solcher Wörter, egal wie lang sie geworden ist, die Punkte sind also
          ungefähr das Fünffache deines Tempos in A/min, gekürzt um die Genauigkeit — die Skala
          unten sind die beiden oben miteinander multipliziert. Der Pfeil daneben ist der Teil, auf
          den zu achten sich lohnt.
          <Bands low="950" high="1.960" />
        </li>
        <li>
          <strong>Texte</strong> gibt es nur beim Üben, und die Zahl fällt aus der Reihe: Sie liest
          nicht den Durchgang ab, den du gerade gemacht hast, sondern zählt, wie viele du geschafft
          hast, seit du den Modus geöffnet hast, ohne Pfeil daneben — getane Arbeit geht nur in
          eine Richtung. Sie steht dort, wo Lernen die Punkte zeigt, weil ein Text zwischen 100 und
          200 Zeichen lang ist und die Punkte mit der Länge wachsen: Sie würden steigen, wenn der
          Katalog dir einen langen gibt, und nicht, wenn du besser tippst. Das Zählen behauptet
          nur, wie viel du gemacht hast, nicht wie gut.
        </li>
      </ul>

      <p>
        <strong>Der Pfeil ist ein Trend, nicht ein Durchgang gegen einen anderen.</strong> Eine
        einzelne Lektion gegen die davor ist vor allem Glück — das Tempo schwankt ohne jeden Grund
        um fünf, zehn Anschläge. Deshalb setzt der Pfeil deine letzten Durchgänge gegen genauso
        viele davor, jede Taste und jede Sekunde jeder Strecke zusammengenommen: drei gegen drei,
        sobald du sechs hast, bis zu zehn gegen zehn. Kein Pfeil heißt, beide sind gleich
        ausgegangen.
      </p>

      <p>
        <strong>Die Uhr gehört dem Durchgang.</strong> Sie startet mit deinem ersten Anschlag in
        der Lektion oder dem Text vor dir — nicht, als die Seite aufging, und nicht, als du dich
        hingesetzt hast — und stoppt bei seinem letzten Zeichen. Eine Minute nachzudenken, bevor
        du anfängst, kostet dich nichts.
      </p>

      <p>
        Sie hält an, wenn die Zeile es tut. Klick woanders hin oder wechsle in ein anderes Fenster,
        und der Schleier legt sich über die Zeile — die Uhr wartet dahinter und macht dort weiter,
        wo sie aufgehört hat, wenn du zurückkommst. Auch wer vor einer offenen Lektion sitzt und
        nicht tippt, wird erwischt: Eine Pause zwischen zwei Tasten zählt höchstens fünf Sekunden,
        Nachdenken mitten im Wort kostet dich also nicht mehr.
      </p>

      <p>
        Angemeldet merkt sich die Reihe alles: Komm morgen wieder, und sie öffnet mit deinem
        letzten Durchgang, samt Pfeil, gelesen aus den Durchgängen, die dein Konto gespeichert hat.
        Ohne Konto gilt sie für die Sitzung, in der du gerade bist — neu laden, und sie fängt von
        vorn an, wieder mit Strichen. Die Zahl der Texte fängt so oder so von vorn an, weil sie zu
        dieser Sitzung gehört. Was für den langen Blick gespeichert wird, landet in{' '}
        <Link to="/statistic">deiner Statistik</Link>.
      </p>

      <h2 id="settings">Mach es zu deinem</h2>

      <p>
        Zwei kleine Regler-Symbole sitzen beim Tippen am Rand der Spalte, eins neben dem Text und
        eins neben der Tastatur. Danach zu greifen unterbricht nichts — die Zeile behält ihre
        Stelle und wartet auf dich. Alles darin gibt es auch auf der Seite{' '}
        <Link to="/settings">Einstellungen</Link>, falls du lieber alles auf einmal siehst.
      </p>

      <ul>
        <li>
          <strong>Neben dem Text.</strong> Die Schrift und ihr Schnitt — Inter, Source Serif 4 oder
          Source Code Pro, bei der jedes Zeichen gleich breit ist —, ihre Größe, ob Leerzeichen
          markiert werden und womit, die Form des Cursors — Block, Rahmen, Strich oder Unterstrich
          — und ob er zum nächsten Zeichen springt oder gleitet. Und das Metronom: ein Takt zum
          Mittippen, von drei Schlägen pro Sekunde bis zu einem alle zwei Sekunden, so laut, wie du
          magst. Es wartet, bis du zum ersten Mal eine Taste drückst oder klickst — vorher spielt
          ein Browser keinen Ton —, und pausiert, wenn du das Fenster verlässt. Es ist eine Hilfe
          für die ersten Lektionen eines neuen Buchstabens, nicht für immer: Geübtes Tippen ist
          nicht gleichmäßig, weil leichte Paare schneller kommen als unbequeme, und dass Üben im
          Takt irgendwen genauer macht, hat man nicht feststellen können.
        </li>
        <li>
          <strong>Neben der Tastatur.</strong> In welcher Sprache du tippst und auf welcher
          Belegung: QWERTZ für Deutsch; QWERTY, Dvorak oder Colemak für Englisch; ЙЦУКЕН, wie
          Windows oder ein Mac es hat, oder die Schreibmaschinen-Anordnung für Russisch. Stell
          dieselbe in deinem System ein. Dann, welche von vier Zeichnungen die Tastatur trägt:
          flache Tasten, geformte Tastenkappen, Unterstriche ganz ohne Taste oder warm für deine
          linke Hand und kalt für deine rechte. Die ersten drei färben eine Taste nach dem Finger,
          der sie erreicht, die letzte nach der Hand. Dann drei Hilfen, die du ausschalten kannst:
          die Buchstaben auf den Tasten, die Fingerfarben und das Hervorheben der nächsten Taste.
          Das Hervorheben tritt bei einer Taste, die du schon kennst, von selbst zurück — 85 oder
          mehr beim Lernen, und bei der Leertaste, die ein Daumen ohne Hinsehen findet — und
          leuchtet erst nach einer Sekunde Pause auf: lang genug, dass ein Finger, der den Weg
          kennt, zuerst da ist, und früh genug, um einen zu retten, der suchen gegangen ist.
          Wenn du gar nicht mehr auf die Tastatur schaust, nimmt{' '}
          <em>Nur beim Lernen</em> sie beim Üben und im Rennen weg; das Symbol bleibt, also holt
          ein Klick sie zurück. Beim Lernen ist sie immer da, denn dort zeigt dir ein neuer
          Buchstabe seine Taste. Und zwei Töne, beide standardmäßig aus: ein leiser Klick bei
          richtigen Anschlägen und ein tiefer, dumpfer Ton bei falschen, mit einer Lautstärke für
          beide.
        </li>
      </ul>

      <figure className={styles.fonts}>
        <span className={styles.face}>Inter</span>
        <span className={styles.specimen}>Touch to Type</span>

        <span className={styles.face}>Source Serif 4</span>
        <span className={styles.specimen} data-line-font="serif">Touch to Type</span>

        <span className={styles.face}>Source Code Pro</span>
        <span className={styles.specimen} data-line-font="mono">Touch to Type</span>
      </figure>

      <p>
        Diese drei Hilfen sind mehr oder weniger die Schwierigkeitsleiter dieser App. Schalte eine
        aus, wenn du merkst, dass du sie nicht mehr brauchst — zuerst die Buchstaben auszublenden
        ist der klassische Schritt, und die Tastatur verschiebt sich dabei nicht, unter deinen
        Händen bewegt sich also nichts. Der Schalter in der Kopfzeile stellt das Farbschema ein:
        Das Bildschirm-Symbol folgt der Hell- oder Dunkel-Einstellung deines Systems, und so
        startet die Seite auch; Sonne und Mond halten sie hell oder dunkel, egal, was das System
        sagt.
      </p>

      <p>
        Wie jedes der beiden aussieht, wählst du unter{' '}
        <Link to="/settings/appearance">Darstellung</Link>: unsere eigenen Farben oder eins von ein
        paar bekannten Editor-Farbschemata — GitHub, Catppuccin, Solarized und Gruvbox, und Dracula
        für dunkel. Wo eine ihrer Farben zu blass zum bequemen Lesen war, ist sie hier eine Spur
        dunkler oder heller, so liest sich jedes so klar wie unseres.
      </p>

      <h2 id="stats">Was dir deine Statistik sagt</h2>

      <p>
        Eine Sitzung wird festgehalten, wenn ein Durchgang endet — eine fertige Lektion, ein
        fertiger Text. Die Seite gibt es nur mit Konto, weil die Zahlen irgendwo aufbewahrt werden
        müssen, das nicht dieser Browser ist.
      </p>

      <p>
        Ganz oben steht ein Kalender der letzten zwölf Wochen, ein Feld pro Tag. Je länger du an
        einem Tag getippt hast, desto kräftiger seine Farbe — wie viele Minuten jede Stufe
        bedeutet, steht daneben. Es gibt keine Serie, die du halten musst, und nichts wird
        zurückgesetzt, wenn du einen Tag auslässt. Ein ausgelassener Tag kostet dich nichts: ein
        bisschen an vielen Tagen bringt mehr als dieselben Stunden an wenigen. Der Filter lässt
        den Kalender in Ruhe; er zeigt alles, was du getippt hast.
      </p>

      <p>
        Unter dem Filter stehen zwei kurze Listen statt eines Diagramms:{' '}
        <b>Am häufigsten verfehlt</b> und <b>Am langsamsten erreicht</b>. Je fünf Tasten, und zwei
        Reihenfolgen
        statt einer Wertung — eine Taste, die du immer wieder vertippst, und eine, nach der du
        immer wieder suchst, sind verschiedene Probleme, und nur du weißt, welches einen Abend wert
        ist. Eine Taste braucht mindestens zehn Anschläge, bevor sie beurteilt wird. Ein Anschlag
        nach mehr als fünf Sekunden Stille wird nicht gemessen — da hattest du aufgehört zu tippen,
        statt langsam zu greifen —, und der erste eines Durchgangs auch nicht, weil es nichts gab,
        wovon aus man ihn messen konnte; beide bekommen stattdessen die übliche Zeit dieser Taste,
        so schmeicheln sie ihr nicht und ziehen sie nicht herunter. Unter den Listen stehen vier
        Diagramme — Treffer und Tippfehler pro Zeichen und pro Sitzung, das Tempo über die Zeit
        nach Modus und wie lange du drangeblieben bist —, und du kannst alles nach Modus,
        Tastatur und Datum filtern.
      </p>

      <p>
        Der ehrliche Rat: Schau sie nicht jeden Tag an. Tippe eine Woche lang, dann schau. Die
        beiden Listen sind der Teil, der dir sagt, was als Nächstes zu tun ist.
      </p>

      <h2 id="account">Mit Konto oder ohne</h2>

      <p>
        Ohne Konto lebt alles — deine Stufe, die Punkte deiner Buchstaben, deine Einstellungen —
        in diesem Browser, und es hält ein Jahr. Das reicht, um das Zehnfingersystem zu lernen.
        Aber ein anderer Laptop, ein anderer Browser oder ein gelöschter Verlauf setzt dich zurück
        auf Stufe eins, und eine Statistik gibt es nur mit Konto.
      </p>

      <p>
        Wenn du also dranbleiben willst:{' '}
        <Link to="/authorization/sign-up">Leg ein Konto an</Link>. Es braucht eine E-Mail-Adresse
        und sonst nichts, und du fängst nicht von vorn an: Wenn du dich zum ersten Mal in diesem
        Browser anmeldest, ziehen die Stufe und die Punkte deiner Buchstaben aus jedem Kurs ins
        Konto um, zusammen mit deinen Einstellungen, und der Browser gibt seine Kopie auf. Es zieht
        nur um, was im Konto noch nicht begonnen ist — ein Kurs, den das Konto schon hat, behält
        seinen eigenen Fortschritt, und ein Konto, dessen Einstellungen du schon geändert hast,
        behält diese. Hast du schon eins?{' '}
        <Link to="/authorization/sign-in">Melde dich an</Link>.
      </p>

      <h2 id="contact">Einen Fehler gefunden? Eine Idee?</h2>

      <p>
        Das hier baut eine einzelne Person, abends, und deshalb geht manches durch — eine raue
        Kante, ein verwirrender Bildschirm, ein Modus, der nicht das Naheliegende tut. Wenn du auf
        so etwas stößt oder dir wünschst, dass die App etwas kann, was sie nicht kann, schreib an{' '}
        <Email />. Wirklich: So wird am schnellsten etwas repariert, und es ist schön zu wissen,
        dass da draußen jemand tippt.
      </p>

      <p className={styles.sendOff}>Und jetzt tipp etwas. Wir sehen uns auf Stufe 31.</p>
    </section>
  );
};

export default German;
