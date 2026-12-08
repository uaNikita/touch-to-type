import { PureComponent } from 'react';
import classNames from 'classnames';

import styles from './email.module.scss';

interface EmailProps {
  className?: string;
}

class Email extends PureComponent<EmailProps> {
  name = 'hello';

  domain = 'touchtotype';

  tld = 'com';

  handleClick = () => window.location.assign(`mailto:${this.name}@${this.domain}.${this.tld}`);

  render() {
    const { props: { className } } = this;

    return (
      <button
        type="button"
        className={classNames('link', styles.email, className)}
        data-name={this.name}
        data-domain={this.domain}
        data-tld={this.tld}
        onClick={this.handleClick}
        aria-label="Write email"
      />
    );
  }
}

export default Email;
