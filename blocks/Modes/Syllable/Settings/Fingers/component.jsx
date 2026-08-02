import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import _ from 'lodash';
import classNames from 'classnames';

import { useActions, useSelector } from 'ReduxUtils/react';
import { getFingersSet } from 'Utils';
import Key from 'Blocks/Key/component';
import Slider from 'Blocks/Slider/component';

const Block = () => {
  const {
    keys,
    fingersSet,
    example,
    options: {
      maxLettersInWord,
      setSize,
    },
  } = useSelector(({ main, syllable: { fingers } }) => ({
    keys: main.keys,
    fingersSet: getFingersSet(main.keys),
    example: fingers.example,
    options: fingers.options,
  }));

  const {
    processSetUserSettings,
    processSetSyllableSettings,
    generateAndSetLessonForMode,
    setCurrentLessonFromCurrentMode,
  } = useActions();

  const updateOptions = options => {
    processSetSyllableSettings({ fingers: { options } });

    generateAndSetLessonForMode('fingers');
  };

  const start = () => {
    processSetUserSettings({ mode: 'syllable' });

    processSetSyllableSettings({ mode: 'fingers' });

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
    onChange: v => updateOptions({ maxLettersInWord: v }),
  }));

  const handleChangeSetSize = newSetSize => updateOptions({ setSize: newSetSize });

  const handleStart = () => {
    start();

    navigate('/syllable');
  };

  let selectedLetters = _.clone(fingersSet);

  selectedLetters.splice(setSize);

  selectedLetters = _.concat(...selectedLetters);

  const keyNodes = keys.map(obj => {
    let className = 'keyboard__key';

    if (obj.type === 'letter') {
      if (selectedLetters.indexOf(obj.key) + 1) {
        className = classNames(className, 'keyboard__key_selected');
      }
    }
    else {
      className = classNames(className, 'keyboard__key_disabled');
    }

    let { finger } = obj;

    if (finger === 'index') {
      finger = `${obj.hand}-${finger}`;
    }

    const keyProps = {
      className,
      'data-key': obj.id,
      'data-finger': finger,
    };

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

  const setSizeSliderProps = {
    min: 1,
    max: fingersSet.length,
    marks: true,
    defaultValue: setSize,
    onChange: handleChangeSetSize,
  };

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

      <div className="syllable__item">
        <p className="syllable__label">Extend fingers set:</p>

        <div className="syllable__item-ctrl syllable__item-ctrl-range">
          <Slider {...setSizeSliderProps} />
        </div>
      </div>

      <div className="keyboard">
        {keyNodes}
      </div>
    </>
  );
};

export default Block;
