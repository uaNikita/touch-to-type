import React, { Component } from 'react';
import _ from 'lodash';
import classNames from 'classnames';
import * as RadixSlider from '@radix-ui/react-slider';

// radix models a multi-thumb range, so the value crosses its boundary as an array.
// the wrapper holds the value itself rather than passing defaultValue through,
// because the marks need to know which of them the thumb has already passed
class Block extends Component {
  constructor(props) {
    super(props);

    const { defaultValue } = props;

    this.state = {
      value: defaultValue,
    };
  }

  onValueChangeHandler = ([value]) => {
    const {
      props: {
        onChange,
      },
    } = this;

    this.setState({ value });

    onChange(value);
  };

  // radix has no notion of marks, so the labels are ours, placed by the same
  // percentage it gives the thumb. one per step is all either call site asks for
  renderMarks = (min, max, step, value) => (
    <span className="slider__marks">
      {_.range(min, max + step, step).map(mark => (
        <span
          key={mark}
          className={classNames('slider__mark', { slider__mark_active: mark <= value })}
          style={{ left: `${((mark - min) * 100) / (max - min)}%` }}
        >
          {mark}
        </span>
      ))}
    </span>
  );

  render() {
    const {
      props: {
        className,
        marks,
        max,
        min,
        step = 1,
        vertical,
      },
      state: {
        value,
      },
    } = this;

    return (
      <RadixSlider.Root
        className={classNames('slider', className)}
        orientation={vertical ? 'vertical' : 'horizontal'}
        min={min}
        max={max}
        step={step}
        value={[value]}
        onValueChange={this.onValueChangeHandler}
      >
        <RadixSlider.Track className="slider__track">
          <RadixSlider.Range className="slider__range" />
        </RadixSlider.Track>

        <RadixSlider.Thumb className="slider__thumb" />

        {marks && this.renderMarks(min, max, step, value)}
      </RadixSlider.Root>
    );
  }
}

export default Block;
