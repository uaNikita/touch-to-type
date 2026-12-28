import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import classNames from 'classnames';

import Avatar from 'components/Avatar';
import Button from 'components/Button';
import Modal from 'components/Modal';
import type { AvatarName } from 'constants/avatars';
import { useFetchActions, useSelector, useUserActions } from 'store/react';
import type { FetchActions } from 'store/slices/fetch';
import type { UserActions } from 'store/slices/user';

import Sheet from './Sheet';

import styles from './avatar-picker.module.scss';

// how long the next save waits after an answer. an arrow key held down walks a picture every
// few dozen milliseconds, and better-auth allows a hundred requests in ten seconds
const SAVE_GAP_MS = 400;

type Actions = Pick<FetchActions, 'fetchJSON'> & Pick<UserActions, 'setUserState'>;

// the store shows a choice the moment it is pressed, and the account takes it a moment later.
//
// one request is out at a time. a press while it is out, or in the gap after its answer, waits,
// and only the newest of those goes next, so walking the sheet with the arrows sends a few
// requests rather than one per picture passed. `saved` is what the account holds, so a save that
// does not land puts back what the header wore before, unless something newer was pressed
// meanwhile, whose own answer decides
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

// the picture worn, and the way to change it. the sheet of them is longer than the rest of the
// page, so it opens in a window over it, and none of the pictures is loaded until it does
const AvatarPicker = () => {
  const { avatar, nickname } = useSelector(({ user }) => ({
    avatar: user.avatar,
    // empty once a 401 elsewhere has cleared the store under the open page
    nickname: user.name || user.email || '',
  }));

  const { fetchJSON } = useFetchActions();
  const { setUserState } = useUserActions();
  const { t } = useTranslation();

  // one per visit to the page, so what it is sending and what it last saved stay its own. it is
  // here rather than in the sheet, which can close and open again with a save still out
  const [save] = useState(() => saverFor({ fetchJSON, setUserState }, avatar));
  const [open, setOpen] = useState(false);

  const choose = (next: AvatarName | null) => {
    setUserState({ avatar: next });
    save(next);
  };

  return (
    <>
      <div className="field">
        <span className={classNames('field__label', styles.label)}>
          {t('settings.avatar.label')}
        </span>

        <div className={styles.current}>
          <Avatar className={styles.worn} avatar={avatar} nickname={nickname} />

          <Button onClick={() => setOpen(true)}>{t('settings.avatar.change')}</Button>
        </div>
      </div>

      {open && (
        <Modal onClose={() => setOpen(false)} label={t('settings.avatar.label')}>
          <Sheet avatar={avatar} nickname={nickname} onChoose={choose} />
        </Modal>
      )}
    </>
  );
};

export default AvatarPicker;
