import Link from 'components/Link';
import Email from 'components/Email';

import type { Section } from 'components/Contents';
import type { PrivacyProps } from '../types';

import styles from '../privacy.module.scss';

export const sections: Section[] = [
  { id: 'top', label: 'Was die App weiß' },
  { id: 'without', label: 'Ohne Konto' },
  { id: 'account', label: 'Mit Konto' },
  { id: 'others', label: 'Was andere sehen' },
  { id: 'third-parties', label: 'Wer es noch bekommt' },
  { id: 'cookies', label: 'Cookies' },
  { id: 'deleting', label: 'Kopie und Löschung' },
  { id: 'who', label: 'Wer dahintersteht' },
  { id: 'rights', label: 'Deine Rechte' },
  { id: 'terms', label: 'Nutzung der Seite' },
];

// the english page in german, claim for claim — see the comment there for the rule that every
// sentence is checkable against the schema. the gdpr's own german words are used where it has
// them: DSGVO, Verantwortlicher, Aufsichtsbehörde
const German = ({ controller, analytics, changed }: PrivacyProps) => (
  <section className={`prose ${styles.page}`}>
    <h1 id="top">Was diese App über dich weiß</h1>

    <p className="prose-lead">
      Eine E-Mail-Adresse, wenn du ein Konto anlegst, und eine Aufzeichnung deines Tippens —
      welche Tasten du verfehlst und wie lange du brauchst, um sie zu erreichen. Sonst nichts,
      keine Werbung und nichts, was dir auf andere Seiten folgt. Unten steht alles im Detail,
      denn der kurzen Fassung glaubt niemand.
    </p>

    <h2 id="without">Ohne Konto</h2>

    <p>
      Beim Lernen und beim Üben erreicht nichts, was du tippst, den Server. Deine Einstellungen
      und dein Fortschritt beim Lernen — die Stufe in jeder Sprache, ob ihre Prüfung bestanden
      ist und wie weit du in den Ratschlägen bist — werden komprimiert in einem Cookie in diesem
      Browser namens{' '}
      <code>tt_anonymous_state</code> gespeichert, und es hält ein Jahr. Die Punkte für jeden
      Buchstaben liegen daneben, im lokalen Speicher dieses Browsers unter{' '}
      <code>tt_anonymous_letters</code>: Es sind mehr, als in ein Cookie passen, und der Server
      braucht sie nie. Ein zweites Cookie, <code>tt_anonymous_id</code>, ist eine zufällige
      Zeichenfolge, deren einzige Aufgabe es ist, dich in einem Rennen von den anderen zu
      unterscheiden. Nichts davon ist eine Anmeldung, und nichts davon sagt, wer du bist: Jeder
      kann sich seine eigenen schreiben.
    </p>

    <p>
      Bei einem Rennen ist das anders, denn der Server führt es durch. Während du tippst, gehen die
      richtig getippten Zeichen und die Zahl deiner Fehler dorthin, und danach bewegt sich deine
      Bahn. Ohne Konto liegen sie zusammen mit dem Rennen im Arbeitsspeicher, sind eine Minute nach
      dessen Ende weg und werden nirgends aufgeschrieben.
    </p>

    <p>
      Auch keine Sitzung, die du tippst, wird aufgezeichnet. Die Statistikseite gibt es nur mit
      Konto, weil diese Zahlen irgendwo liegen müssen, das nicht dieser Browser ist — eine ohne
      Konto getippte Lektion wird also für die Anzeige vor dir gezählt und dann verworfen.
    </p>

    <p>
      Mit Konto oder ohne kann noch eine Sache den Server erreichen, und nur, wenn in diesem
      Browser etwas schiefgeht: Ein Skript auf der Seite scheitert, oder der Browser weigert
      sich, etwas zu laden, worum die Seite nicht gebeten hat. Dann schickt er, was gescheitert
      ist, die Adresse der Seite ohne alles hinter einem <code>?</code> und welcher Browser es
      ist — und, falls eine Browsererweiterung eigene Elemente in die Seite gesetzt hat, deren
      Namen: So lässt sich das Werk eines Passwortmanagers von unserem unterscheiden. Das landet
      im Protokoll des Servers — es behält etwa die letzten 30 Megabyte und überschreibt das
      Älteste — und in einer Mail an das Postfach der Seite, damit der Fehler gefunden und
      behoben wird. Nichts davon sagt, wer du bist, und die Adresse, von der die Meldung kam,
      wird nirgends aufgeschrieben.
    </p>

    <p>
      Legst du ein Konto an und meldest dich zum ersten Mal in diesem Browser an, wird, was er
      gespeichert hat — deine Einstellungen, die Stufe jedes Kurses, ob seine Prüfung bestanden
      ist, und die Punkte der Buchstaben —, an den Server geschickt und ins Konto geschrieben, und
      die Kopie im Browser wird gelöscht. Nur in das, was das Konto noch nicht hat: Ein Kurs, der
      dort schon begonnen ist, und Einstellungen, die dort schon geändert wurden, bleiben, wie sie
      sind, und was nicht übernommen wurde, wird trotzdem gelöscht.
    </p>

    <h2 id="account">Mit Konto</h2>

    <p>Dann gibt es Zeilen in einer Datenbank, und das hier sind alle.</p>

    <ul>
      <li>
        <strong>Deine E-Mail-Adresse</strong> und — wenn du dich mit einem registriert hast —
        dein Passwort, gespeichert als Hash statt als Passwort. Der <em>Name</em> des Kontos ist
        zunächst der Teil deiner Adresse vor dem <code>@</code>, bis du in{' '}
        <Link to="/settings/account">deinem Profil</Link> einen echten einträgst — und das Feld{' '}
        <em>Über mich</em> daneben wird ebenfalls gespeichert, wenn du etwas hineinschreibst.
        Der <em>Avatar</em>, den du dort wählst, wird als Name eines Bildes gespeichert, und nur
        deine eigene Kopfzeile zeigt ihn.
      </li>
      <li>
        <strong>Was du eingestellt hast</strong>: die Tastaturbelegung, das Farbschema und die
        Palette, die jede seiner beiden Hälften trägt, die Einheit für dein Tempo, wie die Zeile
        und die Tastatur auf dem Bildschirm gezeichnet werden, die Töne und das Metronom.
      </li>
      <li>
        <strong>Dein Fortschritt beim Lernen</strong>, getrennt für jede Sprache — Englisch,
        Russisch und Deutsch: die Stufe, die du in jeder erreicht hast, ob du ihre Prüfung
        bestanden hast, und für jeden Buchstaben, wie oft er verlangt wurde, wie oft du ihn
        verfehlt hast, wie lange du normalerweise brauchst, um ihn zu erreichen, und was das
        ergibt.
      </li>
      <li>
        <strong>Eine Zeile pro abgeschlossenem Durchgang</strong> — eine Lektion, ein Text, ein
        Rennen: welcher Modus, welche Belegung, wann er begann und endete und wie viele Tasten und
        Tippfehler er gebraucht hat.
      </li>
      <li>
        <strong>Pro Zeichen innerhalb dieses Durchgangs</strong>: wie oft du es getroffen hast,
        wie oft du es verfehlt hast und wie lange du gebraucht hast, um es zu erreichen. Und Paare
        — welche Taste du gedrückt hast, als eine andere verlangt war.
      </li>
      <li>
        <strong>Deine Rennen</strong>: dein Platz, von wie vielen, wie lange es gedauert hat, wie
        weit du gekommen bist und welches Tier du warst.
      </li>
    </ul>

    <p>
      Die letzten beiden sind mehr, als ein Tipptrainer üblicherweise speichert, und sie sind der
      Sinn der Sache statt einer Nebenwirkung: <b>Am häufigsten verfehlt</b> und{' '}
      <b>Am langsamsten erreicht</b> oben in deiner Statistik sind das Einzige, was sie liest, und
      ohne sie hätte diese Seite dir nichts zu sagen, woran du als Nächstes arbeiten kannst. Was{' '}
      <em>nicht</em> gespeichert wird, ist, was du getippt hast — die Texte kommen aus einem
      Katalog, den die App mitbringt, und gezählt wird pro Zeichen statt mitgeschrieben.
    </p>

    <p>
      Eins noch, und das gehört zur Anmeldetechnik statt zum Trainer: Jede Sitzung, die du
      öffnest, speichert die Adresse, von der sie kam, und welcher Browser es war. Damit kannst du
      auf einem Laptop und einem Handy zugleich angemeldet sein, und damit kann eine alte Sitzung
      ablaufen.
    </p>

    <h2 id="others">Was andere sehen können</h2>

    <p>
      Nur in einem Rennen, nur solange es läuft, und nur das: den Tiernamen, den du für dieses
      Rennen bekommen hast, wie weit du im Text bist, wie schnell du gerade bist und wie viele
      Fehler du gemacht hast. Deine Adresse geht nie an einen anderen Teilnehmer, und die
      Kennung, die sie sehen, wird für dieses eine Rennen erzeugt und bedeutet außerhalb davon
      nichts. Das Tier wird für jedes Rennen neu gezogen, zweimal der Otter zu sein ist also
      Zufall und kein Name.
    </p>

    <h2 id="third-parties">Wer es noch bekommt</h2>

    <p>
      Niemand kauft es. Es gibt keine Werbung, kein Tracking-Pixel und keinen Social-Media-Button
      auf irgendeiner Seite dieser Website. Hier wird nichts verkauft, und es gibt niemanden, an
      den man es verkaufen könnte.
    </p>

    <p>
      Drei Dienste sind beteiligt, weil sie es sein müssen: Die Website und ihre
      PostgreSQL-Datenbank laufen auf einem bei Hetzner gemieteten Server in der EU; die zwei
      E-Mails, die sie überhaupt verschickt — deine Adresse bestätigen, dein Passwort
      zurücksetzen —, gehen über Gmail hinaus; und ein Brief, den du an <Email /> schreibst, läuft
      auf dem Weg in dasselbe Gmail-Postfach über Cloudflare. Keiner von ihnen bekommt mehr, als
      er dafür braucht.
    </p>

    {analytics && (
      <p>
        Cloudflare zählt außerdem Besuche, und das ist eine Entscheidung statt einer
        Notwendigkeit: So erfährt diese Website, ob überhaupt jemand kommt und woher. Jede Seite,
        die du öffnest, nennt Cloudflare ihre Adresse, die Seite, von der du kamst, deinen
        Browser und wie schnell die Seite geladen hat, und Cloudflare leitet aus deiner IP-Adresse
        ein Land ab. Es setzt kein Cookie und speichert nichts in deinem Browser, kann den
        heutigen Besuch also nicht vom morgigen unterscheiden, und was hier ankommt, sind
        Summen — so viele Besuche, auf diesen Seiten, aus diesen Ländern —, nie eine Liste, wer.
        Blockier es ruhig; die Seite funktioniert ohne genauso.
      </p>
    )}

    <p>
      Es gibt noch einen, und nur, wenn du ihn wählst. Drückst du <b>Weiter mit Google</b>,
      erfährt Google, dass du dich hier anmeldest; diese App erfährt deine E-Mail-Adresse, den
      Namen dieses Google-Kontos, den Link zu seinem Profilbild und ob die Adresse bestätigt ist.
      Sie speichert auch die Tokens, die Google mit der Anmeldung zurückgibt — damit hält die
      Anmeldetechnik fest, dass Google für dich gebürgt hat; nichts hier benutzt sie, um Google
      nach irgendetwas anderem zu fragen, und nichts zeigt das Bild. Nichts über dein Tippen geht
      den umgekehrten Weg, und das Passwort bleibt bei Google — diese App sieht es nie. Wer sich
      stattdessen mit Adresse und Passwort anmeldet, lässt Google ganz außen vor.
    </p>

    <h2 id="cookies">Cookies</h2>

    <p>
      Drei, und keins davon dient dem Tracking. Angemeldet trägst du das Sitzungs-Cookie von
      better-auth, das <code>httpOnly</code> ist, Skripte auf der Seite können es also nicht
      lesen. Abgemeldet trägst du die beiden oben genannten. Alle drei sind das, was die App
      überhaupt funktionieren lässt, und deshalb gibt es auf dieser Website keinen Cookie-Banner:
      Einwilligung braucht es für die Cookies, die das nicht tun. Die Punkte der Buchstaben im
      lokalen Speicher sind dieselbe Art von Sache — sie bleiben in diesem Browser, und nichts
      außer der Seite liest sie. Daneben liegt, mit Konto oder ohne, <code>tt_tour</code>: eine
      Zahl, die sagt, welche der ersten Hinweise beim Lernen du nicht mehr brauchst, damit sie
      nicht wiederkommen.
    </p>

    <h2 id="deleting">Eine Kopie bekommen oder alles loswerden</h2>

    <p>
      Lösch das Konto auf <Link to="/settings/account">deiner Kontoseite</Link>, und alles oben
      Genannte verschwindet im selben Moment mit — Einstellungen, Fortschritt, jede Sitzung, jede
      Zählung deiner Anschläge, jedes Rennen. Es gibt kein Archiv und keine dreißigtägige
      Schonfrist. Ohne Konto ist es dasselbe, die Cookies und Website-Daten dieses Browsers für
      diese Seite zu löschen.
    </p>

    <p>
      Für eine Kopie dessen, was gespeichert ist, oder um etwas berichtigen zu lassen, schreib an{' '}
      <Email />. Diese Adresse liest eine Person, und es ist dieselbe, die die Abfrage ausführen
      würde.
    </p>

    {controller && (
      <>
        <h2 id="who">Wer dahintersteht</h2>

        <p>
          Diese eine Person ist {controller.name}, und die Postanschrift lautet{' '}
          {controller.address}. In den Worten der DSGVO ist das der Verantwortliche — wer für
          alles auf dieser Seite einsteht. Ein Brief dorthin kommt an, aber <Email /> geht
          schneller.
        </p>
      </>
    )}

    <h2 id="rights">Deine Rechte</h2>

    <p>
      Klar gesagt, denn dafür gibt es eine solche Seite: Deine Adresse und dein Passwort werden
      gespeichert, weil du ein Konto wolltest, und alles andere, weil es die App ist — nichts
      davon wird für einen Zweck erhoben, für den du nicht hergekommen bist, und deshalb bittet
      dich hier nichts um eine Einwilligung. Du kannst eine Kopie bekommen, etwas berichtigen
      lassen oder alles selbst löschen. Wenn du in der EU oder im Vereinigten Königreich bist und
      findest, dass davon etwas nicht stimmt, kannst du dich bei der Datenschutz-Aufsichtsbehörde
      deines Landes beschweren — eine Nachricht an <Email /> geht aber vorher schneller.
    </p>

    <h2 id="terms">Nutzung der Seite</h2>

    <p>
      Es gibt keine eigene Seite mit Nutzungsbedingungen, weil fast nichts daraufzuschreiben
      wäre. Die App ist kostenlos, es gibt nichts zu bezahlen und nichts zu kündigen, und sie wird
      angeboten, wie sie ist — eine Person baut sie abends, also kann sie sich irren, und sie kann
      kurz gar nicht da sein. Übrig bleibt das Offensichtliche: Ein Konto, mit dem die Seite oder
      jemand auf ihr angegriffen wird, wird geschlossen.
    </p>

    <p className={styles.foot}>
      Zuletzt geändert am {changed}. Wenn sich etwas davon ändert, ändert sich diese Seite mit,
      und das Datum rückt weiter. Mehr darüber, wie die App funktioniert, steht auf{' '}
      <Link to="/help">der Hilfeseite</Link>.
    </p>
  </section>
);

export default German;
