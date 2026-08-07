import { Component } from 'react';

import SignIn from 'components/SignInForm';
import { CircleUserRound } from 'lucide-react';

import styles from './sign-in.module.scss';

interface BlockState {
  menuOpened: boolean;
}

class Block extends Component<object, BlockState> {
  state = {
    menuOpened: false,
  };

  componentDidMount() {
    document.addEventListener('click', this.closeIfNeeded);
  }

  componentWillUnmount() {
    document.removeEventListener('click', this.closeIfNeeded);
  }

  closeIfNeeded = (e: MouseEvent) => {
    let el = e.target as Element | null;

    // a click inside the drop-down leaves it open, so look for it on the way up
    while (el) {
      if (el && el.matches(`.${styles.root}`)) {
        break;
      }

      el = el.parentElement;
    }

    if (!el) {
      this.setState({ menuOpened: false });
    }
  };

  hanldeClickMenu = () => {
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
      state: {
        menuOpened,
      },
    } = this;

    return (
      <div className={`drop-down ${styles.root}`}>
        <button
          type="button"
          className={`drop-down__button ${styles.button}`}
          onClick={this.hanldeClickMenu}
          aria-label="Drop down"
        >
          <CircleUserRound />
        </button>
        {menuOpened && <SignIn className={`drop-down__dd ${styles.dropDown}`} />}
      </div>
    );
  }
}

export default Block;
