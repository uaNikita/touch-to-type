import { PureComponent } from 'react';
import classNames from 'classnames';

import styles from './email.module.scss';

interface BlockProps {
  className?: string;
}

class Block extends PureComponent<BlockProps> {
  name = 'info';

  domain = 'touchtotype';

  tld = 'com';

  handleClick = () => window.location.assign(`mailto:${this.name}@${this.domain}.${this.tld}`);

  render() {
    const { props: { className } } = this;

    return (
      <button
        type="button"
        className={classNames('link', styles.email, className)}
        data-name="info"
        data-domain="touchtotype"
        data-tld="com"
        onClick={this.handleClick}
        aria-label="Write email"
      />
    );
  }
}

export default Block;
