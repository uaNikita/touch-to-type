import { useState } from 'react';
import classNames from 'classnames';
import type { ReactNode } from 'react';
import { data } from 'react-router';
import { FormProvider } from 'react-hook-form';
import {
  ALargeSmall, Settings, Type, X,
} from 'lucide-react';

import { useActions } from 'store/react';
import Button from 'components/Button';
import useAppForm from 'components/Form/useAppForm';
import ThemeSwitch from 'components/Header/ThemeSwitch';
import LayoutPicker from 'components/KeypadSettings/LayoutPicker';
import Link from 'components/Link';
import Loader from 'components/Loader';
import Modal from 'components/Modal';
import RenderField from 'components/RenderField';
import Segmented from 'components/Segmented';
import Setting from 'components/Setting';
import Grid from 'components/Setting/Grid';
import Group from 'components/Setting/Group';
import Slider from 'components/Slider';
import { useLocale } from 'components/useLocale';
import DayPickerField from '../statistic/DayPickerField';
import Checkbox from 'components/Checkbox';
import RadioGroup from 'components/RadioGroup';
import Combobox from './Drafts';

import type { FieldMeta } from 'components/Form/types';
import type { KeyboardName } from 'constants/languages/types';

// the sign-in screen's sheet, for the fields drawn inside its class below: it is global and only
// its own component imports it, so a page that does not render that component has to
import 'components/AuthPage/auth-page.scss';

import styles from './kit.module.scss';

// every control the app draws, on one page, out of the real components on the real tokens — so
// a change to one is seen beside all the others, in either theme and any palette. it is a tool
// for whoever works on the app rather than a page for visitors: it answers only in development,
// a 404 everywhere else, which is also why its headings are literals rather than message keys
export const loader = () => {
  if (!import.meta.env.DEV) {
    throw data(null, { status: 404 });
  }

  return null;
};

export { default as ErrorBoundary } from 'components/NotFound/boundary';

export const meta = () => [
  { title: 'Kit' },
  { name: 'robots', content: 'noindex' },
];

const Section = ({ title, children }: { title: string; children: ReactNode }) => (
  <section className={styles.section}>
    <h2 className={styles.heading}>{title}</h2>
    {children}
  </section>
);

// one specimen and the state it is in, written under it
const Specimen = ({ label, children }: { label: string; children: ReactNode }) => (
  <div className={styles.specimen}>
    {children}
    <span className={styles.label}>{label}</span>
  </div>
);

const META: FieldMeta = {
  active: false,
  touched: false,
  valid: true,
  submitting: false,
  submitFailed: false,
  asyncValidating: false,
};

// RenderField without a form around it: the states are what the specimens are about, so each
// one is handed the meta that draws it rather than earning it by being typed into. a field's
// name is a document-wide id, which is why every specimen has its own
const FieldSpecimen = ({
  name, label, type = 'text', initial = '', meta, placeholder, children,
}: {
  name: string;
  label: string;
  type?: string;
  initial?: string;
  meta?: Partial<FieldMeta>;
  placeholder?: string;
  children?: ReactNode;
}) => {
  const [value, setValue] = useState(initial);

  return (
    <RenderField
      input={{
        name,
        value,
        onChange: e => setValue((e as { target: HTMLInputElement }).target.value),
        onBlur: () => {},
        onFocus: () => {},
      }}
      meta={{ ...META, ...meta }}
      label={label}
      type={type}
      placeholder={placeholder}
    >
      {children}
    </RenderField>
  );
};

// the date field is the one that cannot stand alone: it is a Field inside, so it needs a form
const DateSpecimen = () => {
  const methods = useAppForm<{ kitFrom: string }>(() => ({}), { defaultValues: { kitFrom: '' } });
  const locale = useLocale();

  return (
    <FormProvider {...methods}>
      <DayPickerField
        name="kitFrom"
        label="Date"
        placeholder="yyyy-MM-dd"
        locale={locale}
        setValue={methods.setValue}
        onChange={() => {}}
      />
    </FormProvider>
  );
};

const Kit = () => {
  const [size, setSize] = useState<'s' | 'm' | 'l'>('m');
  const [face, setFace] = useState<'sans' | 'serif'>('sans');
  const [keyboard, setKeyboard] = useState<KeyboardName>('english');
  const [tab, setTab] = useState(0);
  const [modal, setModal] = useState(false);

  const { setGlobalMessage } = useActions();

  return (
    <div className={styles.root}>
      <h1 className={styles.title}>Kit</h1>
      <p className={styles.intro}>
        Every control the app draws, out of the real components. Only answered in development.
      </p>
      <Section title="Theme">
        <div className={styles.row}>
          <Specimen label="ThemeSwitch — writes the real setting">
            <ThemeSwitch />
          </Specimen>
          <Specimen label="palettes">
            <Link to="/settings/appearance">/settings/appearance</Link>
          </Specimen>
        </div>
      </Section>

      <Section title="Buttons">
        <div className={styles.row}>
          <Specimen label="Button">
            <Button>Start</Button>
          </Specimen>
          <Specimen label="disabled">
            <Button disabled>Start</Button>
          </Specimen>
          <Specimen label="isLoader">
            <Button isLoader>Start</Button>
          </Specimen>
          <Specimen label="to — a link drawn as a button">
            <Button to="/practice">Practice</Button>
          </Specimen>
          <Specimen label=".link — a text button">
            <button type="button" className="link">Try again</button>
          </Specimen>
          <Specimen label="Link">
            <Link to="/help">Help</Link>
          </Specimen>
        </div>
      </Section>

      <Section title="Icon buttons">
        <div className={styles.row}>
          <Specimen label=".icon-button">
            <button type="button" className="icon-button" aria-label="Close">
              <X />
            </button>
          </Specimen>
          <Specimen label=".icon-button_boxed — the header's">
            <button type="button" className="icon-button icon-button_boxed" aria-label="Settings">
              <Settings />
            </button>
          </Specimen>
        </div>
      </Section>

      <Section title="Choices">
        <div className={styles.row}>
          <Specimen label="Segmented">
            <Segmented
              name="Size"
              value={size}
              onChange={setSize}
              options={[
                { value: 's', label: 'small' },
                { value: 'm', label: 'medium' },
                { value: 'l', label: 'large' },
              ]}
            />
          </Specimen>
          <Specimen label="Segmented with icons">
            <Segmented
              name="Face"
              value={face}
              onChange={setFace}
              options={[
                { value: 'sans', label: 'sans', Icon: Type },
                { value: 'serif', label: 'serif', Icon: ALargeSmall },
              ]}
            />
          </Specimen>
          <Specimen label="LayoutPicker — local state, not the setting">
            <LayoutPicker value={keyboard} onChange={setKeyboard} />
          </Specimen>
        </div>
      </Section>

      <Section title="Sliders">
        <div className={styles.column}>
          <Specimen label="Slider">
            <Slider
              name="Interval"
              valueText={ms => `${ms} ms`}
              className={styles.slider}
              min={200}
              max={2000}
              step={50}
              defaultValue={600}
              onChange={() => {}}
            />
          </Specimen>
          <Specimen label="Slider with marks">
            {/* the marks hang under the track rather than taking room of their own */}
            <span className={styles.marked}>
              <Slider
                name="Level"
                className={styles.slider}
                marks
                min={1}
                max={5}
                defaultValue={3}
                onChange={() => {}}
              />
            </span>
          </Specimen>
        </div>
      </Section>

      <Section title="Fields — as on the account page">
        <div className={styles.fields}>
          <FieldSpecimen name="kitText" label="Text" placeholder="placeholder" />
          <FieldSpecimen name="kitActive" label="Focused" initial="typing" meta={{ active: true }} />
          <FieldSpecimen name="kitValid" label="Valid" initial="name@example.com" meta={{ touched: true }} />
          <FieldSpecimen
            name="kitHint"
            label="Hint while typing"
            initial="name@"
            meta={{ touched: true, valid: false, error: 'Enter a whole address' }}
          />
          <FieldSpecimen
            name="kitError"
            label="Error after a submit"
            initial="name@example.com"
            meta={{
              touched: true, valid: false, submitFailed: true, error: 'No account has this address',
            }}
          />
          <FieldSpecimen name="kitPassword" label="Password" type="password" initial="secret" />
          <FieldSpecimen name="kitSelect" label="Select" type="select" initial="race">
            <option value="">all</option>
            <option value="practice">practice</option>
            <option value="race">race</option>
          </FieldSpecimen>
          <DateSpecimen />
          <FieldSpecimen name="kitArea" label="Textarea" type="textarea" initial="A few lines of text." />
        </div>
      </Section>

      {/* the field stacks on the sign-in screen, which restyles it from the outside — so the same
          component is drawn here inside the class that does it */}
      <Section title="Fields — as on the sign-in screen">
        <div className={classNames('auth-page__form', styles.fields)}>
          <FieldSpecimen name="kitAuthEmail" label="Email" placeholder="you@example.com" />
          <FieldSpecimen name="kitAuthFocused" label="Focused" initial="typing" meta={{ active: true }} />
          <FieldSpecimen
            name="kitAuthError"
            label="Error after a submit"
            initial="name@example.com"
            meta={{
              touched: true, valid: false, submitFailed: true, error: 'No account has this address',
            }}
          />
          <FieldSpecimen name="kitAuthPassword" label="Password" type="password" initial="secret" />
        </div>
      </Section>

      <Section title="Checkboxes and radios">
        <div className={styles.row}>
          <Specimen label="Checkbox">
            <div className={styles.column}>
              <Checkbox label="Remember me" defaultChecked />
              <Checkbox label="Send me the weekly summary" />
              <Checkbox label="Disabled, ticked" defaultChecked disabled />
              <Checkbox label="Disabled" disabled />
            </div>
          </Specimen>
          <Specimen label="RadioGroup">
            <RadioGroup
              legend="Lesson length"
              defaultValue="medium"
              options={[
                { value: 'short', label: 'short' },
                { value: 'medium', label: 'medium' },
                { value: 'long', label: 'long' },
                { value: 'endless', label: 'endless', disabled: true },
              ]}
            />
          </Specimen>
        </div>
      </Section>

      <Section title="Drafts — not used in the app yet">
        <div className={styles.row}>
          <Specimen label="combobox — type, ↑ ↓, Enter, Esc">
            <Combobox
              label="Country"
              options={[
                'Austria', 'Belgium', 'Czechia', 'Denmark', 'Estonia', 'Finland', 'France', 'Germany',
                'Italy', 'Latvia', 'Lithuania', 'Netherlands', 'Norway', 'Poland', 'Spain', 'Sweden',
              ]}
            />
          </Specimen>
        </div>
      </Section>

      <Section title="Tabs">
        <nav className={styles.tabs}>
          {['keypad', 'text', 'appearance'].map((name, index) => (
            <button
              key={name}
              type="button"
              className={index === tab ? 'submenu-link submenu-link_selected' : 'submenu-link'}
              onClick={() => setTab(index)}
            >
              {name}
            </button>
          ))}
        </nav>
      </Section>

      <Section title="A settings group">
        <Grid>
          <Group>
            <Setting title="A row" hint="What the choice does, in the visitor's terms.">
              <Segmented
                name="A row"
                value={size}
                onChange={setSize}
                options={[{ value: 's', label: 'off' }, { value: 'm', label: 'on' }]}
              />
            </Setting>
            <Setting title="Another row" hint="In the same group, so under the first.">
              <Segmented
                name="Another row"
                value={face}
                onChange={setFace}
                options={[{ value: 'sans', label: 'sans' }, { value: 'serif', label: 'serif' }]}
              />
            </Setting>
          </Group>
          <Group>
            <Setting title="A row of another group" hint="In a column of its own.">
              <LayoutPicker value={keyboard} onChange={setKeyboard} />
            </Setting>
          </Group>
        </Grid>
      </Section>

      <Section title="Feedback">
        <div className={styles.row}>
          <Specimen label="Loader — a page waiting">
            <span className={styles.loader}><Loader /></span>
          </Specimen>
          <Specimen label="GlobalMessage">
            <Button onClick={() => setGlobalMessage('Something to say for five seconds')}>Show</Button>
          </Specimen>
          <Specimen label="Modal">
            <Button onClick={() => setModal(true)}>Open</Button>
          </Specimen>
        </div>
      </Section>

      {modal && (
        <Modal onClose={() => setModal(false)} label="Kit">
          <p>A modal. Escape, the corner or a click outside closes it.</p>
          <Button onClick={() => setModal(false)}>Close</Button>
        </Modal>
      )}
    </div>
  );
};

export default Kit;
