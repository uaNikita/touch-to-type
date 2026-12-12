import { useActions, useSelector } from 'store/react';
import { Moon, Sun } from 'lucide-react';
import { useTranslation } from 'react-i18next';

import styles from './theme-toggle.module.scss';

// one button, because there are two themes and nothing to choose between beyond them. it shows
// what it will do rather than what is on — the moon while the light theme is.
//
// the write goes through processSetUserSettings like every other preference, so it lands in the
// cookie for an anonymous visitor and in user_settings for a signed-in one. that is what makes
// the server able to paint <html> with the right theme before the first byte; the dom write
// that follows the click is in root.tsx, since <html> is above the tree this renders in
const ThemeToggle = () => {
  const { t } = useTranslation();

  const theme = useSelector(({ user }) => user.theme);

  const { processSetUserSettings } = useActions();

  const next = theme === 'dark' ? 'light' : 'dark';
  const label = t(`header.theme.${next}`);

  return (
    <button
      type="button"
      className={`icon-button icon-button_boxed ${styles.root}`}
      onClick={() => processSetUserSettings({ theme: next })}
      title={label}
      aria-label={label}
    >
      {theme === 'dark' ? <Sun /> : <Moon />}
    </button>
  );
};

export default ThemeToggle;
