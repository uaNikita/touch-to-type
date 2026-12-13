import { useActions, useSelector } from 'store/react';
import { Moon, Sun } from 'lucide-react';
import { useTranslation } from 'react-i18next';
import { useSystemScheme } from 'components/useSystemScheme';

import styles from './theme-toggle.module.scss';

// one button that flips what is on screen. it shows what it will do rather than what is on —
// the moon while the page is light.
//
// a visitor starts on `system`, which follows their own setting, and the button only leaves it
// for a theme the system is not showing. a click that lands on the one the system shows goes
// back to `system` instead, so two clicks undo one and there is no third state to find.
//
// the write goes through processSetUserSettings like every other preference, so it lands in the
// cookie for an anonymous visitor and in user_settings for a signed-in one. that is what makes
// the server able to paint <html> with the right theme before the first byte; the dom write
// that follows the click is in root.tsx, since <html> is above the tree this renders in
const ThemeToggle = () => {
  const { t } = useTranslation();

  const theme = useSelector(({ user }) => user.theme);
  const system = useSystemScheme();

  const { processSetUserSettings } = useActions();

  const shown = theme === 'system' ? system : theme;
  const next = shown === 'dark' ? 'light' : 'dark';
  const label = t(`header.theme.${next}`);

  // both icons are drawn and the stylesheet hides one. on `system` only the browser knows
  // which theme is showing, and a server-rendered icon would be the wrong one until hydration
  return (
    <button
      type="button"
      className={`icon-button icon-button_boxed ${styles.root}`}
      onClick={() => processSetUserSettings({ theme: next === system ? 'system' : next })}
      title={label}
      aria-label={label}
    >
      <Moon className={styles.moon} />
      <Sun className={styles.sun} />
    </button>
  );
};

export default ThemeToggle;
