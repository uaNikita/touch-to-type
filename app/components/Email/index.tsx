import classNames from 'classnames';
import { useTranslation } from 'react-i18next';

import styles from './email.module.scss';

interface EmailProps {
  className?: string;
}

const name = 'hello';
const domain = 'touchtotype';
const tld = 'com';

const Email = ({ className }: EmailProps) => {
  const { t } = useTranslation();

  return (
    <button
      type="button"
      className={classNames('link', styles.email, className)}
      data-name={name}
      data-domain={domain}
      data-tld={tld}
      onClick={() => window.location.assign(`mailto:${name}@${domain}.${tld}`)}
      aria-label={t('footer.email')}
    />
  );
};

export default Email;
