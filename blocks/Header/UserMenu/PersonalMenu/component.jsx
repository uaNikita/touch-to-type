import React, { Component } from 'react';
import { Link } from 'react-router-dom';

import styles from './personal-menu.module.styl';

const personal = [
  {
    pathname: '/settings',
    text: 'Settings',
  },
  {
    pathname: '/authorization/sign-out',
    text: 'Sign out',
  },
];

class Block extends Component {
  state = {
    menuOpened: false,
  };

  componentDidMount() {
    document.addEventListener('click', this.closeIfNeeded);
  }

  componentWillUnmount() {
    document.removeEventListener('click', this.closeIfNeeded);
  }

  closeIfNeeded = e => {
    let el = e.target;

    // traverse parents
    while (el) {
      if (el && el.matches(`.${styles.menu}`)) {
        break;
      }

      el = el.parentElement;
    }

    if (!el) {
      this.setState({
        menuOpened: false,
      });
    }
  };

  handleUserMenu = () => {
    const {
      state: {
        menuOpened,
      },
    } = this;

    this.setState({
      menuOpened: !menuOpened,
    });
  };

  render() {
    const {
      props: {
        location,
        email,
        name,
      },
      state: {
        menuOpened,
      },
    } = this;

    const nickname = name || email;

    const links = personal.map(({ pathname, text }) => {
      const re = new RegExp(`^${pathname}`);

      const linkProps = {
        className: styles.item,
      };

      return re.test(location.pathname)
        ? (
          <span key={pathname} {...linkProps}>
            {text}
          </span>
        )
        : (
          <Link key={pathname} {...linkProps} to={pathname}>
            {text}
          </Link>
        );
    });

    return (
      <div className={`drop-down ${styles.menu}`}>
        <button
          type="button"
          className={`drop-down__button ${styles.button}`}
          onClick={this.handleUserMenu}
        >
          <span className={styles.avatar}>
            {nickname[0]}
          </span>
        </button>

        {menuOpened && (
          <nav className="drop-down__dd">
            {links}
          </nav>
        )}
      </div>
    );
  }
}

export default Block;
