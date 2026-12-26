import type { ComponentType } from 'react';

import { pageMeta } from 'constants/meta';
import { dateOf } from 'constants/i18n';
import Contents from 'components/Contents';
import { useLocale } from 'components/useLocale';
import { readable } from 'components/KeyboardNeeded/keyboardless';

import English, { sections as englishSections } from './English';
import Russian, { sections as russianSections } from './Russian';
import German, { sections as germanSections } from './German';

import type { Section } from 'components/Contents';
import type { Locale } from 'utils/locale';
import type { Route } from './+types/index';
import type { PrivacyProps } from './types';

import getConfig from '../../../server/config.mts';

export const meta = (args: Route.MetaArgs) => pageMeta(args, 'privacy');

// what is kept about a person has to be readable on whatever they read it on
export const handle = readable;

// who answers for the data is a deployment fact rather than copy: it comes out of
// CONTROLLER_NAME and CONTROLLER_ADDRESS, so somebody's postal address never lands in a
// committed file, and whoever deploys the site names themselves. both or nothing — a name
// without an address is not what GDPR asks for
//
// the analytics paragraph is the same kind of fact: it is true only where app/root.tsx renders
// the beacon, so it is drawn on the same condition
export const loader = () => {
  const { name, address } = getConfig('controller');

  return {
    controller: name && address ? { name, address } : null,
    analytics: Boolean(getConfig('analyticsToken')),
  };
};

// the date is the honest half of a changelog nobody keeps. move it whenever a paragraph stops
// being true, in either language — it is written once so the two cannot disagree about it
const CHANGED = new Date(2026, 11, 26);

// written once per language, like /help, and for the same reason: it is prose that has to read
// as an answer. what the two share is the ids, the loader's facts and the date
//
// the rail's lists are built here rather than per render, so their identity is stable —
// `components/Contents` re-reads the page whenever it changes. a deployment that names nobody
// has no 'who' section to point at
interface Page {
  Body: ComponentType<PrivacyProps>;
  sections: Section[];
  unnamed: Section[];
}

const page = (Body: Page['Body'], sections: Section[]): Page => ({
  Body, sections, unnamed: sections.filter(({ id }) => id !== 'who'),
});

const PAGES: Record<Locale, Page> = {
  en: page(English, englishSections),
  ru: page(Russian, russianSections),
  de: page(German, germanSections),
};

const Privacy = ({ loaderData: { controller, analytics } }: Route.ComponentProps) => {
  const locale = useLocale();
  const { Body, sections, unnamed } = PAGES[locale];

  return (
    <div className="prose-page">
      <Body controller={controller} analytics={analytics} changed={dateOf(locale, CHANGED)} />

      <div className="prose-rail"><Contents sections={controller ? sections : unnamed} /></div>
    </div>
  );
};

export default Privacy;
