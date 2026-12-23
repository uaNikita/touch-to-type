import type { ComponentType } from 'react';

import { pageMeta } from 'constants/meta';
import Contents from 'components/Contents';
import { useLocale } from 'components/useLocale';
import { readable } from 'components/KeyboardNeeded/keyboardless';

import English, { sections as englishSections } from './English';
import Russian, { sections as russianSections } from './Russian';
import German, { sections as germanSections } from './German';

import type { Section } from 'components/Contents';
import type { Locale } from 'utils/locale';
import type { Route } from './+types/index';

export const meta = (args: Route.MetaArgs) => pageMeta(args, 'help');

// read on a phone as well as anywhere, so a phone is not shown the notice in its place
export const handle = readable;

// the page is written once per language rather than translated key by key: it is prose with
// links and figures inside its sentences, and each language says some things the other does not
// need to — the russian course comes first in russian, speed is in characters a minute there.
// the ids are the one thing both must share, since ModeHead links to `/help#<mode>` in either
const PAGES: Record<Locale, { Body: ComponentType; sections: Section[] }> = {
  en: { Body: English, sections: englishSections },
  ru: { Body: Russian, sections: russianSections },
  de: { Body: German, sections: germanSections },
};

const Help = () => {
  const { Body, sections } = PAGES[useLocale()];

  return (
    <div className="prose-page">
      <Body />

      <div className="prose-rail"><Contents sections={sections} /></div>
    </div>
  );
};

export default Help;
