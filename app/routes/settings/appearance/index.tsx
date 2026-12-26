import { useTranslation } from 'react-i18next';

import { useActions, useSelector } from 'store/react';
import Segmented from 'components/Segmented';
import Setting from 'components/Setting';

import { SETTING_VALUES } from 'constants/defaultState';
import { site } from 'constants/site';

import Palettes from './Palettes';

import styles from './appearance.module.scss';

// the colours of the whole page: which theme is on, and what each of the two looks like. the
// theme is the header's switch again, written out in words — it belongs here as much as there,
// since a palette means nothing without knowing when it shows. there is no preview under the
// group as the other two tabs have, because the page itself is one, and each swatch is drawn in
// the palette it offers
const AppearanceOptions = () => {
  const { t } = useTranslation();

  const { theme, lightPalette, darkPalette } = useSelector(({ user }) => ({
    theme: user.theme,
    lightPalette: user.lightPalette,
    darkPalette: user.darkPalette,
  }));

  const { processSetUserSettings } = useActions();

  return (
    <div className={styles.root}>
      <Setting title={t('options.theme.title')} hint={t('options.theme.hint')}>
        <Segmented
          name={t('options.theme.title')}
          value={theme}
          onChange={value => processSetUserSettings({ theme: value })}
          options={SETTING_VALUES.theme.map(value => ({
            value,
            label: t(`header.theme.${value}`),
          }))}
        />
      </Setting>

      <Setting title={t('options.lightPalette.title')} hint={t('options.lightPalette.hint')}>
        <Palettes
          kind="light"
          name={t('options.lightPalette.title')}
          value={lightPalette}
          onChange={value => processSetUserSettings({ lightPalette: value })}
          options={SETTING_VALUES.lightPalette.map(value => ({
            value,
            label: t(`options.palette.light.${value}`, { site }),
          }))}
        />
      </Setting>

      <Setting title={t('options.darkPalette.title')} hint={t('options.darkPalette.hint')}>
        <Palettes
          kind="dark"
          name={t('options.darkPalette.title')}
          value={darkPalette}
          onChange={value => processSetUserSettings({ darkPalette: value })}
          options={SETTING_VALUES.darkPalette.map(value => ({
            value,
            label: t(`options.palette.dark.${value}`, { site }),
          }))}
        />
      </Setting>
    </div>
  );
};

export default AppearanceOptions;
