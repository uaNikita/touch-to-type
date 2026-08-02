import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import classNames from 'classnames';

import { useActions, useSelector } from 'ReduxUtils/react';
import Key from 'Blocks/Key/component';
import Slider from 'Blocks/Slider/component';

const Block = () => {
  const {
    keys,
    example,
    options: {
      maxLettersInWord,
      letters,
    },
  } = useSelector(({ main, syllable: { free } }) => ({
    keys: main.keys,
    example: free.example,
    options: free.options,
  }));

  const {
    processSetUserSettings,
    processSetSyllableSettings,
    generateAndSetLessonForMode,
    setCurrentLessonFromCurrentMode,
  } = useActions();

  const updateOptions = options => {
    processSetSyllableSettings({ free: { options } });

    generateAndSetLessonForMode('free');
  };

  const start = () => {
    processSetUserSettings({ mode: 'syllable' });

    processSetSyllableSettings({ mode: 'free' });

    setCurrentLessonFromCurrentMode();
  };

  const navigate = useNavigate();

  // the slider is uncontrolled, so these are built once from the value it mounts
  // with — the same thing the constructor used to do
  const [maxLettersInWordSliderProps] = useState(() => ({
    min: 3,
    max: 10,
    marks: true,
    defaultValue: maxLettersInWord,
    onChange: value => updateOptions({ maxLettersInWord: value }),
  }));

  const updateKey = (action, key) => updateOptions({
    letters: [action, key],
  });

  const handleStart = () => {
    start();

    navigate('/syllable');
  };

  const keyNodes = keys.map(obj => {
    let className = 'keyboard__key';

    const keyProps = {
      'data-key': obj.id,
      'data-finger': obj.finger === 'index' ? `${obj.hand}-${obj.finger}` : obj.finger,
    };

    if (obj.type === 'letter') {
      if (letters.indexOf(obj.key) + 1) {
        if (letters.length > 1) {
          keyProps.onClick = () => updateKey('remove', obj.key);
        }

        className = classNames(className, 'keyboard__key_selected');
      }
      else {
        keyProps.onClick = () => updateKey('add', obj.key);
      }
    }
    else {
      className = classNames(className, 'keyboard__key_disabled');
    }

    keyProps.className = className;

    return (
      <Key
        key={obj.id}
        type={obj.type}
        char={obj.key}
        shiftChar={obj.shiftKey}
        {...keyProps}
      />
    );
  });

  const keyboardClassName = classNames(
    'keyboard',
    'syllable__keyboard-free',
    {
      'syllable__keyboard-free_last': letters.length === 1,
    },
  );

  return (
    <>
      <button
        type="button"
        className="button"
        onClick={handleStart}
      >
        Start
      </button>

      <h4 className="syllable__title">Example</h4>

      <p className="syllable__view">{example}</p>

      <h4 className="syllable__title">Settings</h4>

      <div className="syllable__item">
        <p className="syllable__label">Max word length:</p>
        <div className="syllable__item-ctrl syllable__item-ctrl-range">
          <Slider {...maxLettersInWordSliderProps} />
        </div>
      </div>

      <div className={keyboardClassName}>
        {keyNodes}
      </div>
    </>
  );
};

export default Block;
