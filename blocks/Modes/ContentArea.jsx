import { Component } from 'react';
import _ from 'lodash';

import { closestEl, normalizeString } from 'Utils';

class Block extends Component {
  setStartTypingTime = (() => {
    const {
      props: {
        setStartTypingTime,
      },
    } = this;

    return _.once(() => setStartTypingTime(Date.now()));
  })();

  keyDownHandler = e => {
    const {
      props: {
        typeChar,
      },
    } = this;

    if (closestEl(e.target, '.drop-down')) {
      return;
    }

    if (e.which === 32) {
      e.preventDefault();

      this.setStartTypingTime();

      typeChar(String.fromCharCode(e.which));
    }
  };

  keyPressHandler = e => {
    const {
      props: {
        typeChar,
      },
    } = this;

    let char = false;

    if (!closestEl(e.target, '.drop-down') && e.which !== 32) {
      this.setStartTypingTime();

      // Enter arrives as \r, while a line break inside a text is stored as \n
      char = normalizeString(String.fromCharCode(e.which));

      typeChar(char);
    }

    // Game compares the character against the word it is showing
    return char;
  };
}

export default Block;
