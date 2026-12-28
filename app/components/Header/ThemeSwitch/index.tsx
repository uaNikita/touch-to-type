import { useSelector, useUserActions } from 'store/react';
import { Monitor, Moon, Sun } from 'lucide-react';
import { useTranslation } from 'react-i18next';
import Segmented from 'components/Segmented';

import { SETTING_VALUES } from 'constants/defaultState';

import type { LucideIcon } from 'lucide-react';
import type { Theme } from 'constants/defaultState';

const ICONS: Record<Theme, LucideIcon> = {
  system: Monitor,
  light: Sun,
  dark: Moon,
};

// the three themes as three positions, and the one that is on is the one stored — which the
// server knows, so the switch is right in the first byte even while `system` leaves the colours
// themselves to the browser.
//
// the write goes through processSetUserSettings like every other preference, so it lands in the
// cookie for an anonymous visitor and in user_settings for a signed-in one. that is what makes
// the server able to paint <html> with the right theme before the first byte; the dom write
// that follows a press is in root.tsx, since <html> is above the tree this renders in
const ThemeSwitch = () => {
  const { t } = useTranslation();

  const theme = useSelector(({ user }) => user.theme);

  const { processSetUserSettings } = useUserActions();

  return (
    <Segmented
      name={t('header.theme.name')}
      value={theme}
      onChange={value => processSetUserSettings({ theme: value })}
      options={SETTING_VALUES.theme.map(value => ({
        value,
        label: t(`header.theme.${value}`),
        Icon: ICONS[value],
      }))}
    />
  );
};

export default ThemeSwitch;
