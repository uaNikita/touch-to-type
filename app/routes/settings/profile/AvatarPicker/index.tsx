import { useEffect, useState } from 'react';
import type { ReactNode } from 'react';
import { useTranslation } from 'react-i18next';
import classNames from 'classnames';
import * as _ from 'lodash-es';

import Avatar from 'components/Avatar';
import { AVATAR_THEMES, AVATARS, avatarUrl } from 'constants/avatars';
import type { AvatarName } from 'constants/avatars';
import { useActions, useSelector } from 'store/react';

import styles from './avatar-picker.module.scss';

// what a press has to wait for before it is sent: the arrow keys walk the radios one press per
// picture, and walking a row should cost one request rather than one per picture passed
const SAVE_DELAY_MS = 400;

type Actions = Pick<ReturnType<typeof useActions>, 'fetchJSON' | 'setUserState'>;

// the store shows a choice the moment it is pressed, and the account takes it a moment later.
// `saved` is what the account holds in between, so a save that does not land puts back what
// the header wore before rather than leaving it on a picture nobody kept
const saverFor = ({ fetchJSON, setUserState }: Actions, initial: AvatarName | null) => {
  let saved = initial;

  const undo = () => setUserState({ avatar: saved });

  return _.debounce((next: AvatarName | null) => {
    fetchJSON('/api/auth/update-user', { body: { avatar: next } })
      .then(res => {
        if (res.ok) {
          saved = next;
        }
        else {
          undo();
        }
      })
      // fetchJSON has already said on screen that the request failed
      .catch(undo);
  }, SAVE_DELAY_MS);
};

// every picture in constants/avatars.ts, by theme, and the letter ahead of them. a choice
// applies as it is pressed, like a setting, and the header changes with it.
//
// the options are native radios sharing one name, which is what makes the whole sheet one
// stop for Tab and lets the arrows walk it with no script of ours. the input lies over its
// picture unseen, so a press anywhere on the circle is a press on the radio
const AvatarPicker = () => {
  const { avatar, nickname } = useSelector(({ user }) => ({
    avatar: user.avatar,
    // both are nullable in the store, but the settings layout only renders for an account
    nickname: (user.name || user.email)!,
  }));

  const actions = useActions();
  const { t } = useTranslation();

  // one per visit to the page, so its pending press and what it last saved stay its own
  const [save] = useState(() => saverFor(actions, avatar));

  // leaving the page inside the delay still saves what was picked last
  useEffect(() => () => {
    save.flush();
  }, [save]);

  const choose = (next: AvatarName | null) => {
    actions.setUserState({ avatar: next });
    save(next);
  };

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
        onChange={() => choose(value)}
        aria-label={label}
      />
      {value
        ? <img className={styles.picture} src={avatarUrl(value)} alt="" loading="lazy" />
        : <Avatar className={styles.letter} avatar={null} nickname={nickname} />}
    </label>
  );

  const group = (id: string, title: string, options: ReactNode) => (
    <div key={id} className={styles.theme} role="group" aria-labelledby={`avatar-${id}`}>
      <p className={styles.kicker} id={`avatar-${id}`}>{title}</p>
      <div className={styles.options}>{options}</div>
    </div>
  );

  return (
    <div className={classNames('field', styles.field)}>
      <span className="field__label" id="avatar-label">{t('settings.avatar.label')}</span>

      <div className={styles.picker} role="radiogroup" aria-labelledby="avatar-label">
        {group('letter', t('settings.avatar.themes.letter'), option(null, t('settings.avatar.letter')))}

        {AVATAR_THEMES.map(theme => group(
          theme,
          t(`settings.avatar.themes.${theme}`),
          (Object.keys(AVATARS[theme]) as AvatarName[])
            .map(name => option(name, t(`settings.avatar.names.${name}`))),
        ))}
      </div>
    </div>
  );
};

export default AvatarPicker;
