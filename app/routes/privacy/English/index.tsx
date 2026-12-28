import Link from 'components/Link';
import Email from 'components/Email';

import type { Section } from 'components/Contents';
import type { PrivacyProps } from '../types';

import styles from '../privacy.module.scss';

// the rail's map of this page, at module level so its identity is stable — see the same list
// on /help. this page is a list of answers, so the rail is also the list of questions: an
// entry here is what somebody arriving with one thing to check reads before anything else
export const sections: Section[] = [
  { id: 'top', label: 'What this knows' },
  { id: 'without', label: 'Without an account' },
  { id: 'account', label: 'With an account' },
  { id: 'others', label: 'What others see' },
  { id: 'third-parties', label: 'Who else gets it' },
  { id: 'cookies', label: 'Cookies' },
  { id: 'deleting', label: 'Copies and deletion' },
  { id: 'who', label: 'Who is behind it' },
  { id: 'rights', label: 'Where you stand' },
  { id: 'terms', label: 'Using the site' },
];

// what is kept, by whom, and how to be rid of it. it is written in /help's voice rather than a
// lawyer's for the same reason that page is: somebody reading this wants an answer, and a page
// that hides one behind six paragraphs of "including but not limited to" is what makes people
// assume the worst.
//
// **every claim here is checkable against the schema**, and that is the rule for editing it:
// the list of what an account carries is server/schema.mts and server/authSchema.mts read out
// loud, the cookies are constants/cookies.ts and local storage is `LETTERS` in
// utils/anonymousState.ts and `TOUR` in routes/home/Tour/seen.ts, and the race paragraph is
// what RacerView actually carries. add a column that holds something about a person and this
// page is part of the change — in every language it is written in
const English = ({ controller, analytics, changed }: PrivacyProps) => (
  <section className={`prose ${styles.page}`}>
    <h1 id="top">What this app knows about you</h1>

    <p className="prose-lead">
      An email address, if you make an account, and a record of your typing — which keys you
      miss and how long you take to reach them. Nothing else, no advertising, and nothing that
      follows you onto other sites. Below is the whole of it in detail, because the short
      version is the part nobody believes.
    </p>

    <h2 id="without">Without an account</h2>

    <p>
      In Learn and Practice, nothing you type reaches the server. Your settings and your progress
      through Learn — the level in each language, whether its exam is passed, and how far through
      the advice you are — are compressed into a cookie in this browser called
      <code>tt_anonymous_state</code>, and it lasts a year. The score for each letter is kept
      beside it, in this browser’s local storage under <code>tt_anonymous_letters</code>: there
      is more of it than a cookie holds, and the server never needs it. A second cookie,
      <code>tt_anonymous_id</code>, is a random string whose only job is to let a race tell you
      apart from the other people in it. None of this is a login and none of it says who you
      are: anyone can write their own.
    </p>

    <p>
      A race is different, because the server is what runs it. As you type, the characters you got
      right and the number you missed go there, and that is what moves your lane. Without an
      account they are held in memory with the race, gone a minute after it ends, and never
      written down.
    </p>

    <p>
      No session you type is recorded either. The statistics page is behind an account because
      those numbers have to live somewhere that is not this browser — so a lesson typed without
      one is counted for the readout in front of you and then dropped.
    </p>

    <p>
      With an account or without, one more thing can reach the server, and only when something goes
      wrong in this browser: a script on the page fails, or the browser refuses to load something
      the page didn’t ask for. Then it sends what failed, the page’s address without anything
      after a <code>?</code> in it, and which browser it is — and, if a browser extension has put
      elements of its own into the page, their names, which is how a password manager’s doing is
      told apart from ours. That goes into the server’s log —
      which keeps about the last 30 megabytes and writes over the oldest — and into a mail to the
      site’s own inbox, so the bug gets found and fixed. Nothing in it says who you are, and the
      address it came from is not written down.
    </p>

    <p>
      Make an account, and the first time you sign in on this browser, what it has kept — your
      settings, each course’s level, whether its exam is passed, and the letter scores — is sent
      to the server and written into the account, and the copy in the browser is cleared. Only
      into what the account doesn’t have yet: a course it has already started, and settings
      already changed on it, stay as they are, and whatever was not taken is cleared all the
      same.
    </p>

    <h2 id="account">With an account</h2>

    <p>Then there are rows in a database, and these are all of them.</p>

    <ul>
      <li>
        <strong>Your email address</strong>, and — if you signed up with one — your password
        stored as a hash rather than as the password. The <em>name</em> on the account starts as
        the part of your address before the <code>@</code> until you set a real one
        in <Link to="/settings/account">your profile</Link> — and the <em>Bio</em> beside it is
        kept too, if you write one. The <em>Avatar</em> you pick there is kept as the name of a
        picture, and only your own header draws it.
      </li>
      <li>
        <strong>What you have set</strong>: the keyboard layout, the theme and the palette each
        of its two halves wears, the unit you read speed in, how the line and the board on screen
        are drawn, and the sounds and the metronome.
      </li>
      <li>
        <strong>Your progress through Learn</strong>, kept apart for each language — English,
        Russian and German: the level you have reached in each, whether you have passed its exam,
        and for each letter how often it has been asked for, how often you missed it, how long it
        usually takes you to reach, and what that comes to.
      </li>
      <li>
        <strong>One row per finished run</strong> — a lesson, a passage, a race: which mode,
        which layout, when it started and ended, and how many keys and typos it took.
      </li>
      <li>
        <strong>Per character inside that run</strong>: how often you hit it, how often you
        missed it, and how long you spent reaching for it. And pairs — which key you pressed
        when a different one was asked for.
      </li>
      <li>
        <strong>Your races</strong>: where you came in, out of how many, how long it took, how
        far you got, and which animal you were.
      </li>
    </ul>

    <p>
      The last two are more than a typing tutor usually keeps, and they are the point rather
      than a side effect: <b>Missed most</b> and <b>Slowest to reach</b> at the top of your
      statistics are the only things that read them, and without them that page would have
      nothing to tell you to work on next. What is <em>not</em> kept is what you typed — the
      passages come from a catalogue the app ships, and the tally is per character rather than a
      transcript.
    </p>

    <p>
      One more, and it belongs to the sign-in machinery rather than to the tutor: each session
      you open records the address it came from and which browser it was. That is what lets you
      be signed in on a laptop and a phone at once, and what lets an old session expire.
    </p>

    <h2 id="others">What other people can see</h2>

    <p>
      Only in a race, only while it is running, and only this: the animal name you were handed
      for that race, how far along the text you are, how fast you are going and how many errors
      you have made. Your address never goes to another racer, and the id they see is minted for
      that one race and means nothing outside it. The animal is drawn fresh every race, so being
      the Otter twice is a coincidence rather than a name.
    </p>

    <h2 id="third-parties">Who else gets it</h2>

    <p>
      Nobody buys it. There is no advertising, no tracking pixel and no social button on any page
      of this site. Nothing here is sold, and there is nobody to sell it to.
    </p>

    <p>
      Three services are involved because they have to be: the site and its PostgreSQL database
      run on a server rented from Hetzner, in the EU; the two emails it ever sends — confirm
      your address, reset your password — go out through Gmail; and a letter you write to{' '}
      <Email /> passes through Cloudflare on its way to that same Gmail inbox. None of them is
      handed anything beyond what it needs for that.
    </p>

    {analytics && (
      <p>
        Cloudflare also counts visits, and that one is a choice rather than a need: it is how
        this site finds out whether anybody comes, and from where. Each page you open tells
        Cloudflare its address, the page you came from, your browser and how quickly the page
        loaded, and Cloudflare works out a country from your IP address. It sets no cookie and
        keeps nothing in your browser, so it cannot tell today’s visit from tomorrow’s, and what
        comes back here is totals — so many visits, to these pages, from these countries —
        never a list of who. Block it if you like; the site works exactly the same without it.
      </p>
    )}

    <p>
      There is one more, and only if you choose it. Press <b>Continue with Google</b> and Google
      is told you are signing in here; this app is told your email address, the name on that
      Google account, the link to its profile picture and whether the address is confirmed. It
      also keeps the tokens Google hands back with the sign-in, which is how the sign-in
      machinery records that Google vouched for you — nothing here uses them to ask Google for
      anything else, and nothing shows the picture. Nothing about your typing goes back the
      other way, and the password stays Google’s — this app never sees it. Signing in with an
      address and a password instead keeps Google out of it entirely.
    </p>

    <h2 id="cookies">Cookies</h2>

    <p>
      Three, and not one of them is for tracking. Signed in, you carry better-auth’s session
      cookie, which is <code>httpOnly</code>, so script on the page cannot read it. Signed out,
      you carry the two named above. All three are what makes the app work at all, which is why
      there is no cookie banner on this site: consent is for the cookies that are not. The letter
      scores in local storage are the same kind of thing — they stay in this browser, and nothing
      reads them but the page. So is <code>tt_tour</code> beside them, with an account or without: a
      number that says which of Learn’s first hints you have been shown, so that they don’t come
      back.
    </p>

    <h2 id="deleting">Getting a copy, or getting rid of it</h2>

    <p>
      Delete the account on <Link to="/settings/account">your account page</Link> and everything
      above goes with it in the same moment — settings, progress, every session, every keystroke
      tally, every race. There is no archive and no thirty-day grace period. Without an account,
      clearing this browser’s cookies and site data for this site is the same thing.
    </p>

    <p>
      For a copy of what is stored, or to have something corrected, write to <Email />. One
      person reads that address, and it is the same person who would run the query.
    </p>

    {controller && (
      <>
        <h2 id="who">Who is behind it</h2>

        <p>
          That one person is {controller.name}, and the postal address is {controller.address}.
          In the GDPR’s words that is the controller — whoever answers for everything on this
          page. A letter sent there does arrive, but <Email /> is quicker.
        </p>
      </>
    )}

    <h2 id="rights">Where you stand</h2>

    <p>
      Said plainly, because this is the part such a page exists for: your address and password
      are held because you asked for an account, and everything else is held because it is the
      app — none of it is collected for a purpose you did not come here for, which is why
      nothing here asks you to consent to anything. You can have a copy, have it corrected, or
      delete the lot yourself. If you are in the EU or the UK and think any of that is wrong,
      you can complain to your national data protection authority — though writing
      to <Email /> first will be faster.
    </p>

    <h2 id="terms">Using the site</h2>

    <p>
      There is no separate page of terms, because there is almost nothing to put on one. The app
      is free, there is nothing to pay for and nothing to cancel, and it is offered as it is —
      one person builds it in the evenings, so it can be wrong, and it can briefly not be there
      at all. What is left is the obvious: an account used to attack the site or anybody on it
      will be closed.
    </p>

    <p className={styles.foot}>
      Last changed on {changed}. If any of this changes, this page changes with it and that
      date moves. There is more about how the app works
      on <Link to="/help">the help page</Link>.
    </p>
  </section>
);

export default English;
