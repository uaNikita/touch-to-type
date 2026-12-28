import type { ReactNode } from 'react';
import { useTranslation } from 'react-i18next';
import classNames from 'classnames';

import Avatar from 'components/Avatar';
import { AVATAR_THEMES, AVATARS, avatarUrl } from 'constants/avatars';
import type { AvatarName } from 'constants/avatars';

import styles from './sheet.module.scss';

interface SheetProps {
  avatar: AvatarName | null;
  nickname: string;
  onChoose: (next: AvatarName | null) => void;
}

// every picture in constants/avatars.ts, by theme, and the letter ahead of them. a choice
// applies as it is pressed, like a setting, and the header changes with it. it does not close the
// window: the arrows choose as they walk, and closing on a change would end the walk at its first
// step.
//
// the options are native radios sharing one name, which is what makes the whole sheet one
// stop for Tab and lets the arrows walk it with no script of ours. the input lies over its
// picture unseen, so a press anywhere on the circle is a press on the radio
const Sheet = ({ avatar, nickname, onChoose }: SheetProps) => {
  const { t } = useTranslation();

  const option = (value: AvatarName | null, label: string) => (
    <label
      key={value ?? 'letter'}
      className={classNames(styles.option, { [styles.chosen]: value === avatar })}
      title={label}
    >
      <input
        className={styles.input}
        type="radio"
        name="avatar"
        checked={value === avatar}
        onChange={() => onChoose(value)}
        aria-label={label}
      />
      {value
        ? <img className={styles.picture} src={avatarUrl(value)} alt="" loading="lazy" />
        : <Avatar className={styles.letter} avatar={null} nickname={nickname} />}
    </label>
  );

  const group = (id: string, title: string, options: ReactNode) => (
    <div key={id} role="group" aria-labelledby={`avatar-${id}`}>
      <p className={styles.kicker} id={`avatar-${id}`}>{title}</p>
      <div className={styles.options}>{options}</div>
    </div>
  );

  return (
    <div className={styles.sheet} role="radiogroup" aria-label={t('settings.avatar.label')}>
      {group('letter', t('settings.avatar.themes.letter'), option(null, t('settings.avatar.letter')))}

      {AVATAR_THEMES.map(theme => group(
        theme,
        t(`settings.avatar.themes.${theme}`),
        (Object.keys(AVATARS[theme]) as AvatarName[])
          .map(name => option(name, t(`settings.avatar.names.${name}`))),
      ))}
    </div>
  );
};

export default Sheet;
