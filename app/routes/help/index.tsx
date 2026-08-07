import { Link } from 'react-router';

import { copy, pageMeta } from 'constants/meta';
import Email from 'components/Email';

import type { Route } from './+types/index';

import styles from './help.module.scss';

export const meta = (args: Route.MetaArgs) => pageMeta(args, copy.help);

const Block = () => (
  /* eslint-disable @stylistic/max-len */
  <section className={styles.help}>
    <h1>Help</h1>
    <em>Touch to type</em> is app which help you to typing text faster with smaller amount of typos. You can use it without registration, but in this case your progress will be kept in your browser. So if for example you
    move to another browser or clear your browser data you lose all your statistic and choosed options. If you want to prevent this, please create your account with
    registration <Link to="/authorization/sign-up">page</Link>.

    <h2>Modes</h2>

    <ul>
      <li>
        <p>
          <strong>Learn</strong>. The alphabet a letter at a time, in the order the letters appear in English. Level one starts with five of them and every level after that adds one more, so a lesson only ever asks for
          letters you have already met. Each letter carries a mastery score out of 100, recalculated after every lesson and weighted towards how you have typed recently — so a bad day fades rather than following you around.
          Lessons are built out of real words, and the words you are given lean towards the letters you are weakest on. When every unlocked letter is above the threshold, the next letter unlocks.
        </p>
      </li>
      <li>
        <p><strong>Practice</strong>. Real passages, one after another, out of a catalogue the app ships. Finish one and the next one arrives on its own.</p>
      </li>
      <li>
        <p><strong>Game</strong>. Type the words before they cross the screen.</p>
      </li>
      <li>
        <p><strong>Race</strong>. Type the same text against other people, in real time.</p>
      </li>
    </ul>

    <h2>Options</h2>
    <p>Here you can change your <i>Keyboard layout</i> if needed.</p>

    <h2>Statistic</h2>
    <p>A session is saved when a run ends — a finished lesson, a finished text, a finished game. You can see your statistic in different charts on the corresponding page.</p>

    <h2>Other</h2>
    Right now <em>Touch to type</em> is free app. Only one person works on it - me. In this case I can lose sight of some user expirience limitations or some critical bugs. I will be very apprisiate if you
    write to my email.

    <p>
      So generaly I want to say:
      <br />
      <em>Found bug? Have a question? Whan to help? Write to <Email /></em>.
    </p>
  </section>
  /* eslint-enable @stylistic/max-len */
);

export default Block;
