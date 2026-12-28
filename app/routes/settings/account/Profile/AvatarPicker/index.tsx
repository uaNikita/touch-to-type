import { useState } from 'react';
import type { ReactNode } from 'react';
import { useTranslation } from 'react-i18next';
import classNames from 'classnames';

import Avatar from 'components/Avatar';
import { AVATAR_THEMES, AVATARS, avatarUrl } from 'constants/avatars';
import type { AvatarName } from 'constants/avatars';
import { useFetchActions, useSelector, useUserActions } from 'store/react';
import type { FetchActions } from 'store/slices/fetch';
import type { UserActions } from 'store/slices/user';

import styles from './avatar-picker.module.scss';

// how long the next save waits after an answer. an arrow key held down walks a picture every
// few dozen milliseconds, and better-auth allows a hundred requests in ten seconds
const SAVE_GAP_MS = 400;

type Actions = Pick<FetchActions, 'fetchJSON'> & Pick<UserActions, 'setUserState'>;

// the store shows a choice the moment it is pressed, and the account takes it a moment later.
//
// one request is out at a time. a press while it is out, or in the gap after its answer,
// waits, and only the newest of those goes next — so walking the sheet with the arrows sends a
// few requests rather than one per picture passed, and the answers come back in the order the
// presses were made. `saved` is what the account holds, so a save that does not land puts back
// what the header wore before — unless something newer was pressed meanwhile, whose own answer
// decides
const saverFor = ({ fetchJSON, setUserState }: Actions, initial: AvatarName | null) => {
  let saved = initial;
  let wanted = initial;
  let sending = false;

  const send = () => {
    if (sending || wanted === saved) {
      return;
    }

    const next = wanted;

    sending = true;

    // keepalive, so a press right before a reload is not lost with the page
    fetchJSON('/api/auth/update-user', { body: { avatar: next }, keepalive: true })
      // a rejection has already been put on screen by fetchJSON
      .then(res => res.ok, () => false)
      .then(ok => {
        if (ok) {
          saved = next;
        }
        else if (wanted === next) {
          wanted = saved;
          setUserState({ avatar: saved });
        }

        setTimeout(() => {
          sending = false;
          send();
        }, SAVE_GAP_MS);
      });
  };

  return (next: AvatarName | null) => {
    wanted = next;
    send();
  };
};

// every picture in constants/avatars.ts, by theme, and the letter ahead of them. a choice
// applies as it is pressed, like a setting, and the header changes with it.
//
// the sheet is shut until asked for, so the page opens on the one picture worn rather than on
// all of them, and loads none of the others. it stays open through a choice: the arrows choose
// as they walk, and shutting it on a change would end the walk at its first step.
//
// the options are native radios sharing one name, which is what makes the whole sheet one
// stop for Tab and lets the arrows walk it with no script of ours. the input lies over its
// picture unseen, so a press anywhere on the circle is a press on the radio
const AvatarPicker = () => {
  const { avatar, nickname } = useSelector(({ user }) => ({
    avatar: user.avatar,
    // empty once a 401 elsewhere has cleared the store under the open page
    nickname: user.name || user.email || '',
  }));

  const { fetchJSON } = useFetchActions();
  const { setUserState } = useUserActions();
  const { t } = useTranslation();

  // one per visit to the page, so what it is sending and what it last saved stay its own
  const [save] = useState(() => saverFor({ fetchJSON, setUserState }, avatar));
  const [open, setOpen] = useState(false);

  const choose = (next: AvatarName | null) => {
    setUserState({ avatar: next });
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
    <div className="field">
      <span className={classNames('field__label', styles.label)} id="avatar-label">
        {t('settings.avatar.label')}
      </span>

      <div className={styles.picker}>
        <div className={styles.current}>
          <Avatar className={styles.worn} avatar={avatar} nickname={nickname} />
          <button type="button" className="link" aria-expanded={open} onClick={() => setOpen(!open)}>
            {open ? t('settings.avatar.hide') : t('settings.avatar.show')}
          </button>
        </div>

        {open && (
          <div className={styles.sheet} role="radiogroup" aria-labelledby="avatar-label">
            {group('letter', t('settings.avatar.themes.letter'), option(null, t('settings.avatar.letter')))}

            {AVATAR_THEMES.map(theme => group(
              theme,
              t(`settings.avatar.themes.${theme}`),
              (Object.keys(AVATARS[theme]) as AvatarName[])
                .map(name => option(name, t(`settings.avatar.names.${name}`))),
            ))}
          </div>
        )}
      </div>
    </div>
  );
};

export default AvatarPicker;
