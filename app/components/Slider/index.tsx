import { Component } from 'react';
import * as _ from 'lodash-es';
import classNames from 'classnames';
import * as RadixSlider from '@radix-ui/react-slider';

interface SliderProps {
  // what the slider sets, for a screen reader: the title beside it is not a <label> and names
  // nothing, so without this the thumb was announced as "slider, 600" and no more
  name: string;
  // the value as a phrase, units and all — "600 ms between beats" rather than the bare number
  valueText?: (value: number) => string;
  className?: string;
  marks?: boolean;
  min: number;
  max: number;
  step?: number;
  defaultValue: number;
  vertical?: boolean;
  onChange: (value: number) => void;
}

interface SliderState {
  value: number;
}

// radix models a multi-thumb range, so the value crosses its boundary as an array.
// the wrapper holds the value itself rather than passing defaultValue through,
// because the marks need to know which of them the thumb has already passed
class Slider extends Component<SliderProps, SliderState> {
  constructor(props: SliderProps) {
    super(props);

    const { defaultValue } = props;

    this.state = {
      value: defaultValue,
    };
  }

  onValueChangeHandler = ([value]: number[]) => {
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
  renderMarks = (min: number, max: number, step: number, value: number) => (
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
        name,
        valueText,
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

        <RadixSlider.Thumb
          className="slider__thumb"
          aria-label={name}
          aria-valuetext={valueText?.(value)}
        />

        {marks && this.renderMarks(min, max, step, value)}
      </RadixSlider.Root>
    );
  }
}

export default Slider;
