import classNames from 'classnames';

import { avatarUrl } from 'constants/avatars';
import type { AvatarName } from 'constants/avatars';

import styles from './avatar.module.scss';

interface AvatarProps {
  avatar: AvatarName | null;
  // what the letter is taken from when there is no picture: the name, or the address
  nickname: string;
  className?: string;
}

// the account's picture, or the first letter of its name when it has not picked one — both in
// the same ring, so the header does not change shape when a picture is chosen. the size is the
// caller's, through --avatar-size, since the header and the picker draw it at two.
//
// it is a drawing and never a label: wherever it stands for a control, the control carries the
// name, so the picture is alt="" in both places it is drawn
const Avatar = ({ avatar, nickname, className }: AvatarProps) => (
  <span className={classNames(styles.avatar, className)}>
    {avatar
      ? <img className={styles.picture} src={avatarUrl(avatar)} alt="" />
      : nickname[0]}
  </span>
);

export default Avatar;
